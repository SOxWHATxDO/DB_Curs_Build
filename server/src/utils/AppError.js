/**
 * Прикладная ошибка с HTTP-статусом и машинным кодом.
 * Наружу отдаётся только code/message/fields — без стеков и SQL.
 */
export class AppError extends Error {
  /**
   * @param {number} status HTTP-статус
   * @param {string} code машинный код из контракта API
   * @param {string} message сообщение на русском
   * @param {Record<string, string>} [fields] ошибки полей формы
   */
  constructor(status, code, message, fields) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.expose = true;
  }

  static unauthorized(message = 'Требуется вход в аккаунт') {
    return new AppError(401, 'AUTH_REQUIRED', message);
  }

  static forbidden(message = 'Недостаточно прав') {
    return new AppError(403, 'FORBIDDEN', message);
  }

  static notFound(message = 'Страница не найдена') {
    return new AppError(404, 'NOT_FOUND', message);
  }

  static conflict(message, code = 'CONFLICT') {
    return new AppError(409, code, message);
  }

  static validation(fields, message = 'Проверьте поля формы') {
    return new AppError(422, 'VALIDATION_ERROR', message, fields);
  }

  static internal(message = 'Внутренняя ошибка сервера') {
    return new AppError(500, 'INTERNAL', message);
  }
}

export default AppError;
