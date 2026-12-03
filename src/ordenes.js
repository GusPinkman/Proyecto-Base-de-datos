import { inTransaction, pool } from './db.js';
import { amount, date, object, positiveId, RequestError, text } from './validation.js';

const campos = {
  id_equipo: positiveId,
  id_tecnico: positiveId,
  id_estado: positiveId,
  fecha_ingreso: date,
  problema_reportado: (value, label) => text(value, label, 500),
  fecha_entrega: nullable(date),
  costo_estimado: nullable(amount),
  costo_final: nullable(amount),
  observaciones: nullable((value, label) => text(value, label, 255)),
};

const requeridos = ['id_equipo', 'id_tecnico', 'id_estado', 'fecha_ingreso', 'problema_reportado'];
const vistaOrden = `
  SELECT o.*, e.modelo AS equipo, c.nombre AS cliente,
         t.nombre AS tecnico, es.nombre AS estado
  FROM orden_servicio AS o
  JOIN equipo AS e ON e.id_equipo = o.id_equipo
  JOIN cliente AS c ON c.id_cliente = e.id_cliente
  JOIN tecnico AS t ON t.id_tecnico = o.id_tecnico
  JOIN estado_orden AS es ON es.id_estado = o.id_estado`;

function nullable(validate) {
  return (value, label) => value === null ? null : validate(value, label);
}

function validarOrden(body, completa) {
  object(body, 'La orden');
  const datos = {};
  for (const [campo, valor] of Object.entries(body)) {
    if (campo === 'diagnostico' && completa) continue;
    if (!Object.hasOwn(campos, campo)) throw new RequestError(400, `Campo no admitido: ${campo}.`);
    datos[campo] = campos[campo](valor, campo);
  }
  if (completa) {
    for (const campo of requeridos) {
      if (!Object.hasOwn(datos, campo)) throw new RequestError(400, `Falta ${campo}.`);
    }
  } else if (!Object.keys(datos).length) {
    throw new RequestError(400, 'Indica por lo menos un campo para actualizar.');
  }
  return datos;
}

function validarDiagnostico(value) {
  const datos = object(value, 'El diagnóstico');
  return {
    id_tecnico: datos.id_tecnico === undefined ? null : positiveId(datos.id_tecnico, 'diagnostico.id_tecnico'),
    fecha_diagnostico: date(datos.fecha_diagnostico, 'diagnostico.fecha_diagnostico'),
    descripcion: text(datos.descripcion, 'diagnostico.descripcion', 500),
    solucion_recomendada: nullable((v, label) => text(v, label, 500))(
      datos.solucion_recomendada ?? null, 'diagnostico.solucion_recomendada',
    ),
  };
}

async function guardarDiagnostico(db, id, idTecnico, datos) {
  const [result] = await db.execute(`
    INSERT INTO diagnostico
      (id_orden, id_tecnico, fecha_diagnostico, descripcion, solucion_recomendada)
    VALUES (?, ?, ?, ?, ?)`, [
    id, datos.id_tecnico ?? idTecnico, datos.fecha_diagnostico, datos.descripcion, datos.solucion_recomendada,
  ]);
  return result.insertId;
}

async function guardarEstado(db, id, estado, observacion) {
  await db.execute(`
    INSERT INTO historial_estado (id_orden, id_estado, fecha_cambio, observacion)
    VALUES (?, ?, CURRENT_TIMESTAMP, ?)`, [id, estado, observacion]);
}

async function bloquearOrden(db, id) {
  const [[orden]] = await db.execute(`
    SELECT id_orden, id_tecnico, id_estado
    FROM orden_servicio WHERE id_orden = ? FOR UPDATE`, [id]);
  if (!orden) throw new RequestError(404, 'La orden no existe.');
  return orden;
}

async function leerOrden(db, id) {
  const [[orden]] = await db.execute(`${vistaOrden} WHERE o.id_orden = ?`, [id]);
  if (!orden) throw new RequestError(404, 'La orden no existe.');
  const [historial] = await db.execute(`
    SELECT h.id_historial, h.id_estado, es.nombre AS estado, h.fecha_cambio, h.observacion
    FROM historial_estado AS h JOIN estado_orden AS es ON es.id_estado = h.id_estado
    WHERE h.id_orden = ? ORDER BY h.fecha_cambio, h.id_historial`, [id]);
  const [[diagnostico]] = await db.execute(`
    SELECT id_diagnostico, id_tecnico, fecha_diagnostico, descripcion, solucion_recomendada
    FROM diagnostico WHERE id_orden = ?`, [id]);
  return { ...orden, historial, diagnostico: diagnostico ?? null };
}

export async function listarOrdenes(limite, offset) {
  const [rows] = await pool.execute(`${vistaOrden} ORDER BY o.id_orden DESC LIMIT ? OFFSET ?`, [limite, offset]);
  return rows;
}

export function obtenerOrden(id) {
  return inTransaction(db => leerOrden(db, id));
}

export function crearOrden(body) {
  const orden = validarOrden(body, true);
  const diagnostico = validarDiagnostico(body.diagnostico);

  return inTransaction(async db => {
    const [result] = await db.execute(`
      INSERT INTO orden_servicio
        (id_equipo, id_tecnico, id_estado, fecha_ingreso, problema_reportado,
         fecha_entrega, costo_estimado, costo_final, observaciones)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      orden.id_equipo, orden.id_tecnico, orden.id_estado, orden.fecha_ingreso, orden.problema_reportado,
      orden.fecha_entrega ?? null, orden.costo_estimado ?? null, orden.costo_final ?? null, orden.observaciones ?? null,
    ]);
    const id = result.insertId;
    await guardarEstado(db, id, orden.id_estado, 'Registro inicial');
    await guardarDiagnostico(db, id, orden.id_tecnico, diagnostico);
    return leerOrden(db, id);
  });
}

export function editarOrden(id, body) {
  const cambios = validarOrden(body, false);
  const camposActualizados = Object.keys(cambios);
  const asignaciones = camposActualizados.map(campo => `${campo} = ?`).join(', ');
  return inTransaction(async db => {
    const anterior = await bloquearOrden(db, id);
    await db.execute(`UPDATE orden_servicio SET ${asignaciones} WHERE id_orden = ?`, [
      ...camposActualizados.map(campo => cambios[campo]),
      id,
    ]);
    if (cambios.id_estado !== undefined && cambios.id_estado !== anterior.id_estado) {
      await guardarEstado(db, id, cambios.id_estado, 'Cambio de estado desde la API');
    }
    return leerOrden(db, id);
  });
}

export function agregarDiagnostico(id, body) {
  const diagnostico = validarDiagnostico(body);
  return inTransaction(async db => {
    const orden = await bloquearOrden(db, id);
    const idDiagnostico = await guardarDiagnostico(db, id, orden.id_tecnico, diagnostico);
    return { id_diagnostico: idDiagnostico, id_orden: id };
  });
}

export async function eliminarOrden(id) {
  const [result] = await pool.execute('DELETE FROM orden_servicio WHERE id_orden = ?', [id]);
  if (!result.affectedRows) throw new RequestError(404, 'La orden no existe.');
}
