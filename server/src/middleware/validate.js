/**
 * Валидация тела запроса Zod-схемой.
 * Ошибки → 422 { error: { code: 'VALIDATION_ERROR', message, fields } }.
 */
import { AppError } from '../utils/AppError.js';
import { formatZodError } from '../validators/common.js';

/**
 * @param {import('zod').ZodTypeAny} schema
 * @param {'body' | 'query'} [source]
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const input = req[source] ?? {};
    const result = schema.safeParse(input);
    if (!result.success) {
      return next(AppError.validation(formatZodError(result.error)));
    }
    if (source === 'body') {
      req.body = result.data;
    }
    return next();
  };
}

export default validate;
