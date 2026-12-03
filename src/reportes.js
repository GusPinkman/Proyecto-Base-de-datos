import { pool } from './db.js';
import { amount, date, RequestError, text } from './validation.js';

const consultaCobros = `
  SELECT c.id_cliente, c.nombre AS cliente, COUNT(p.id_pago) AS pagos,
         SUM(p.monto) AS monto_total
  FROM pago AS p
  JOIN orden_servicio AS o ON o.id_orden = p.id_orden
  JOIN equipo AS e ON e.id_equipo = o.id_equipo
  JOIN cliente AS c ON c.id_cliente = e.id_cliente
  WHERE p.estado_pago = 'Pagado' AND p.fecha_pago BETWEEN ? AND ?
  GROUP BY c.id_cliente, c.nombre
  HAVING SUM(p.monto) >= ?
  ORDER BY monto_total DESC, c.id_cliente`;

export async function reporteCobros(params) {
  const desde = date(params.get('desde') ?? '1000-01-01', 'desde');
  const hasta = date(params.get('hasta') ?? '9999-12-31', 'hasta');
  const minimo = amount(params.get('minimo') ?? '0', 'minimo');
  const formato = params.get('formato') ?? 'json';
  if (desde > hasta || Number(minimo) < 0 || !['json', 'csv'].includes(formato)) {
    throw new RequestError(400, 'Usa un rango de fechas válido, mínimo no negativo y formato json o csv.');
  }
  const [rows] = await pool.execute(consultaCobros, [desde, hasta, minimo]);
  return { rows, formato };
}

function csvCell(value) {
  let content = String(value ?? '');
  if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(content)) content = `'${content}`;
  return `"${content.replaceAll('"', '""')}"`;
}

export function comoCsv(rows) {
  const campos = ['id_cliente', 'cliente', 'pagos', 'monto_total'];
  const lines = [campos.join(','), ...rows.map(row => campos.map(key => csvCell(row[key])).join(','))];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export async function documentos(params) {
  const especialidad = params.has('especialidad') ? text(params.get('especialidad'), 'especialidad', 100) : null;
  const estado = params.has('estado') ? text(params.get('estado'), 'estado', 50) : null;
  const [rows] = await pool.execute(`
    SELECT datos FROM v_ordenes_documentales
    WHERE (? IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(datos, '$.tecnico.especialidad')) = ?)
      AND (? IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(datos, '$.estado.nombre')) = ?)
    ORDER BY id_orden LIMIT 100`, [especialidad, especialidad, estado, estado]);
  return rows.map(({ datos }) => typeof datos === 'string' ? JSON.parse(datos) : datos);
}
