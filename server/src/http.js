// Errors and input checks shared by the routes.
export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.statusCode = statusCode
  }
}

export const fail = (status, message) => {
  throw new HttpError(status, message)
}

export function str(value, { max = 200, name = 'поле', required = true } = {}) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(400, `Неверное значение: ${name}`)
  return value
}

export const int = (value, { min = 0, max = 1e9, name = 'число' } = {}) =>
  Number.isInteger(value) && value >= min && value <= max ? value : fail(400, `Неверное значение: ${name}`)

export const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
