/**
 * Единый обработчик ошибок.
 * Наружу — только code/message/fields; стеки и SQL пишутся в лог (без паролей
 * и cookie: pino-http настроен на redact).
 */
import { AppError } from '../utils/AppError.js';

/** Ошибки body-parser (битый JSON, слишком большое тело) → понятный JSON. */
function normalizeError(error) {
  if (error instanceof AppError) return error;
  if (error?.type === 'entity.too.large') {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Тело запроса слишком большое');
  }
  if (error?.type === 'entity.parse.failed') {
    return new AppError(400, 'BAD_REQUEST', 'Некорректный JSON в теле запроса');
  }
  return null;
}

export function errorHandler(error, req, res, next) {
  const known = normalizeError(error);
  const isAppError = Boolean(known);
  const status = isAppError ? known.status : 500;
  const code = isAppError ? known.code : 'INTERNAL';
  const message = isAppError ? known.message : 'Внутренняя ошибка сервера';

  const logger = req.log ?? console;

  if (status >= 500) {
    logger.error({ err: error }, 'Необработанная ошибка запроса');
  } else {
    logger.warn({ code, status }, `Отклонён запрос: ${message}`);
  }

  if (res.headersSent) return next(error);

  res.set('Cache-Control', 'no-store');
  const body = { error: { code, message } };
  if (isAppError && known.fields) body.error.fields = known.fields;

  return res.status(status).json(body);
}

export default errorHandler;
