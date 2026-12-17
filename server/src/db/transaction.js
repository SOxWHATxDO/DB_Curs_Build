/**
 * Транзакции.
 *
 * Все изменения, затрагивающие несколько таблиц (игра + требования + связи,
 * отзыв + пересчёт рейтинга), выполняются через withTransaction. Пересчёт
 * games.rating делает триггер reviews_recalc_rating в той же транзакции —
 * дублировать его вручную не нужно.
 */
import { pool } from './pool.js';

/**
 * BEGIN → fn(client) → COMMIT; при ошибке ROLLBACK и проброс исключения.
 * Соединение всегда возвращается в пул.
 *
 * @template T
 * @param {(client: import('pg').PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('[db] не удалось откатить транзакцию:', rollbackError.message);
    }
    throw error;
  } finally {
    client.release();
  }
}

export default { withTransaction };
