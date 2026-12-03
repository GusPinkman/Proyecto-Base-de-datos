import assert from 'node:assert/strict';
import { pool } from '../src/db.js';

const base = `http://127.0.0.1:${process.env.PORT ?? 3000}`;

async function call(path, expected, method = 'GET', body) {
  const headers = body === undefined ? {} : { 'Content-Type': 'application/json' };
  const response = await fetch(base + path, { method, headers, body: JSON.stringify(body) });
  const raw = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: ${response.status} ${raw}`);
  console.log(`${method} ${path} -> ${response.status}`);
  return {
    response,
    value: response.headers.get('content-type')?.includes('application/json') ? JSON.parse(raw) : raw,
  };
}

const fecha = new Date().toISOString().slice(0, 10);
const marca = `Demo PCFix ${new Date().toISOString()}`;
const prueba = {
  id_equipo: 1,
  id_tecnico: 1,
  id_estado: 2,
  fecha_ingreso: fecha,
  problema_reportado: marca,
  costo_estimado: '75.00',
  diagnostico: {
    fecha_diagnostico: fecha,
    descripcion: 'Revisión inicial de la fuente de poder',
    solucion_recomendada: 'Probar con una fuente de repuesto',
  },
};

let idCreado;
try {
  console.log('\n1. CRUD, restricciones y transacción');
  await call('/api/salud', 200);
  const invalido = await call('/api/ordenes', 422, 'POST', { ...prueba, costo_estimado: '-1.00' });
  assert.equal(invalido.value.restriccion, 'CHECK');
  console.log('MySQL rechazó el monto negativo por CHECK.');

  const problemaRollback = `${marca} rollback`;
  const incompleto = await call('/api/ordenes', 422, 'POST', {
    ...prueba,
    problema_reportado: problemaRollback,
    diagnostico: { ...prueba.diagnostico, id_tecnico: 2147483647 },
  });
  assert.equal(incompleto.value.restriccion, 'FOREIGN KEY');
  const [[{ total }]] = await pool.execute(
    'SELECT COUNT(*) AS total FROM orden_servicio WHERE problema_reportado = ?', [problemaRollback],
  );
  assert.equal(Number(total), 0);
  console.log('ROLLBACK confirmado. No quedó la orden que falló al guardar el diagnóstico.');

  const creado = await call('/api/ordenes', 201, 'POST', prueba);
  idCreado = creado.value.id_orden;
  assert.ok(idCreado);
  assert.equal(creado.value.historial.length, 1);
  assert.equal(creado.value.diagnostico.descripcion, prueba.diagnostico.descripcion);
  const ruta = `/api/ordenes/${idCreado}`;
  assert.equal(creado.response.headers.get('location'), ruta);
  console.log(`COMMIT confirmado en tres tablas: orden ${idCreado}, historial y diagnóstico.`);

  const duplicado = await call(`${ruta}/diagnostico`, 409, 'POST', prueba.diagnostico);
  assert.equal(duplicado.value.restriccion, 'UNIQUE');
  console.log('MySQL rechazó un segundo diagnóstico para la misma orden por UNIQUE.');

  const listado = await call('/api/ordenes?limite=10', 200);
  assert.ok(listado.value.some(orden => orden.id_orden === idCreado));
  const detalle = await call(ruta, 200);
  assert.equal(detalle.value.problema_reportado, marca);

  const editado = await call(ruta, 200, 'PATCH', {
    id_estado: 3,
    observaciones: 'Se reenviaron los resultados de la revisión',
  });
  assert.equal(editado.value.id_estado, 3);
  assert.equal(editado.value.historial.length, 2);

  await call(ruta, 204, 'DELETE');
  await call(ruta, 404);
  const [hijos] = await pool.execute(`
    SELECT (SELECT COUNT(*) FROM historial_estado WHERE id_orden = ?) AS historial,
           (SELECT COUNT(*) FROM diagnostico WHERE id_orden = ?) AS diagnosticos`, [idCreado, idCreado]);
  assert.equal(Number(hijos[0].historial) + Number(hijos[0].diagnosticos), 0);
  idCreado = undefined;
  console.log('El registro temporal y sus dependencias del CRUD se eliminaron.');

  console.log('\n2. Reporte de cuatro tablas con GROUP BY y HAVING');
  const filtros = 'desde=2026-10-01&hasta=2026-11-30&minimo=100';
  const reporte = await call(`/api/reportes/cobros?${filtros}`, 200);
  assert.ok(reporte.value.length > 0);
  assert.ok(reporte.value.every(row => Number(row.monto_total) >= 100));
  console.table(reporte.value);
  const csv = await call(`/api/reportes/cobros?${filtros}&formato=csv`, 200);
  assert.match(csv.response.headers.get('content-disposition'), /pcfix-cobros\.csv/);
  assert.match(csv.value, /^id_cliente,cliente,pagos,monto_total\r?\n/);
  assert.equal(csv.value.trimEnd().split('\n').length, reporte.value.length + 1);
  console.log('CSV descargable verificado.');

  console.log('\n3. Vista híbrida y filtro de propiedades del documento');
  const params = new URLSearchParams({ especialidad: 'Reparacion de equipos', estado: 'Entregada' });
  const fichas = await call(`/api/ordenes-documentales?${params}`, 200);
  const ficha = fichas.value.find(row => row.id_orden === 5);
  assert.equal(ficha?.estado.nombre, 'Entregada');
  assert.equal(ficha?.tecnico.especialidad, 'Reparacion de equipos');
  assert.equal(ficha?.servicios.length, 3);
  console.log(JSON.stringify(ficha, null, 2));
  console.log('\nDemo verificada de principio a fin.');
} finally {
  try {
    if (idCreado) await call(`/api/ordenes/${idCreado}`, 204, 'DELETE');
  } finally {
    await pool.end();
  }
}
