import { createServer } from 'node:http';
import { pool } from './db.js';
import { agregarDiagnostico, crearOrden, editarOrden, eliminarOrden, listarOrdenes, obtenerOrden } from './ordenes.js';
import { comoCsv, documentos, reporteCobros } from './reportes.js';
import { positiveId, RequestError } from './validation.js';

const MAX_BODY = 32 * 1024;

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    req.resume();
    throw new RequestError(415, 'Envía Content-Type: application/json.');
  }
  if (Number(req.headers['content-length']) > MAX_BODY) {
    req.resume();
    throw new RequestError(413, 'El cuerpo de la solicitud es demasiado grande.');
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > MAX_BODY) {
      req.resume();
      throw new RequestError(413, 'El cuerpo de la solicitud es demasiado grande.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'El cuerpo debe ser JSON válido.');
  }
}

function json(res, status, value, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(value));
}

function responderError(res, error) {
  if (error instanceof RequestError) {
    return json(res, error.status, { error: error.message });
  }
  const erroresSql = {
    1062: [409, 'UNIQUE', 'Ya existe un registro con ese valor único.'],
    1451: [409, 'FOREIGN KEY', 'El registro está vinculado a datos que deben conservarse.'],
    1452: [422, 'FOREIGN KEY', 'El registro relacionado no existe.'],
    3819: [422, 'CHECK', 'Los datos no cumplen una regla de la base de datos.'],
  };
  const info = erroresSql[error.errno];
  if (info) {
    const [status, restriccion, message] = info;
    return json(res, status, { error: message, restriccion, codigo_sql: error.code });
  }
  console.error('Error de PCFix:', error.code ?? error.name);
  return json(res, 500, { error: 'Error interno de PCFix. Revisa la conexión y la consola.' });
}

async function atender(req, res) {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const metodo = req.method;

  if (metodo === 'GET' && pathname === '/api/salud') {
    await pool.query('SELECT 1');
    return json(res, 200, { estado: 'ok', base_de_datos: 'conectada' });
  }

  if (pathname === '/api/ordenes') {
    if (metodo === 'GET') {
      const limite = positiveId(searchParams.get('limite') ?? 50, 'limite');
      const pagina = positiveId(searchParams.get('pagina') ?? 1, 'pagina');
      if (limite > 100) throw new RequestError(400, 'El límite máximo es 100.');
      return json(res, 200, await listarOrdenes(limite, (pagina - 1) * limite));
    }
    if (metodo === 'POST') {
      const orden = await crearOrden(await readJson(req));
      return json(res, 201, orden, { Location: `/api/ordenes/${orden.id_orden}` });
    }
  }

  const ordenPath = pathname.match(/^\/api\/ordenes\/(\d+)$/);
  if (ordenPath) {
    const id = positiveId(ordenPath[1], 'id_orden');
    if (metodo === 'GET') return json(res, 200, await obtenerOrden(id));
    if (metodo === 'PATCH') return json(res, 200, await editarOrden(id, await readJson(req)));
    if (metodo === 'DELETE') {
      await eliminarOrden(id);
      res.writeHead(204);
      return res.end();
    }
  }

  const diagnosticoPath = pathname.match(/^\/api\/ordenes\/(\d+)\/diagnostico$/);
  if (diagnosticoPath && metodo === 'POST') {
    const id = positiveId(diagnosticoPath[1], 'id_orden');
    return json(res, 201, await agregarDiagnostico(id, await readJson(req)));
  }

  if (metodo === 'GET' && pathname === '/api/reportes/cobros') {
    const { rows, formato } = await reporteCobros(searchParams);
    if (formato === 'csv') {
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="pcfix-cobros.csv"',
      });
      return res.end(comoCsv(rows));
    }
    return json(res, 200, rows);
  }

  if (metodo === 'GET' && pathname === '/api/ordenes-documentales') {
    return json(res, 200, await documentos(searchParams));
  }
  throw new RequestError(404, 'Ruta no encontrada.');
}

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe ser un puerto válido.');
const server = createServer((req, res) => {
  atender(req, res).catch(error => responderError(res, error));
});
server.listen(port, '127.0.0.1', () => {
  console.log(`PCFix disponible en http://127.0.0.1:${port}/api/salud`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => pool.end()));
}
