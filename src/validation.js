export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function object(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new RequestError(400, `${label} debe ser un objeto JSON.`);
  }
  return value;
}

export function positiveId(value, label) {
  if (!['string', 'number'].includes(typeof value) || !/^\d+$/.test(String(value))
      || Number(value) < 1 || Number(value) > 2147483647) {
    throw new RequestError(400, `${label} debe ser un entero positivo válido.`);
  }
  return Number(value);
}

export function text(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || [...value].length > max) {
    throw new RequestError(400, `${label} debe tener entre 1 y ${max} caracteres.`);
  }
  return value.trim();
}

export function date(value, label) {
  const parsed = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00Z`)
    : null;
  if (!parsed || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value || value < '1000-01-01') {
    throw new RequestError(400, `${label} debe ser una fecha válida AAAA-MM-DD.`);
  }
  return value;
}

export function amount(value, label) {
  if (!['string', 'number'].includes(typeof value) || !/^-?\d{1,8}(\.\d{1,2})?$/.test(String(value))) {
    throw new RequestError(400, `${label} debe ser un decimal válido con hasta dos decimales.`);
  }
  return String(value);
}
