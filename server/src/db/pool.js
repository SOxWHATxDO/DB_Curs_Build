/**
 * ============================================================================
 *  МЕСТО ПОДКЛЮЧЕНИЯ К БАЗЕ ДАННЫХ
 * ============================================================================
 *
 *  Строка подключения берётся из DATABASE_URL (см. .env.example). Чтобы
 *  подключить свою БД, измените только DATABASE_URL — остальной код трогать
 *  не нужно: все запросы идут через этот пул.
 *
 *  Примеры:
 *    DATABASE_URL=postgresql:///neon_vault                 — локальный PostgreSQL, peer auth
 *    DATABASE_URL=postgresql://user:pass@localhost:5432/db — логин/пароль
 *    DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
 *
 *  Схема проекта задаётся DB_SCHEMA (по умолчанию neon_vault). Пул выставляет
 *  search_path при подключении, поэтому SQL в репозиториях не содержит
 *  префиксов вида neon_vault.users — имена таблиц остаются простыми.
 *
 *  SSL в production:
 *    Локальная БД и контейнер в одной сети обычно работают без SSL, поэтому
 *    по умолчанию DATABASE_SSL=false. Если база — облачный сервис (Neon,
 *    Supabase, RDS, Azure), задайте DATABASE_SSL=true: пул подключится по TLS.
 *    Для строгой проверки сертификата замените `rejectUnauthorized: false`
 *    на путь к CA (или true, если используется системный набор).
 *    Не включайте SSL «на всякий случай» для локальной БД — соединение упадёт.
 *
 *  Здесь же создаётся единственный экземпляр pg.Pool. В репозиториях нет
 *  собственных пулов и нет конкатенации SQL — только параметры $1, $2, ...
 */
import pg from 'pg';
import { env } from '../config/env.js';
import { withTransaction } from './transaction.js';

const { Pool } = pg;

const isProduction = env.NODE_ENV === 'production';

/**
 * Пул соединений. Один на процесс: pg.Pool сам держит очередь и переиспользует
 * соединения, создавать пул на каждый запрос нельзя.
 */
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  // Startup-параметр PostgreSQL: все запросы сессии ищут таблицы сначала
  // в схеме проекта, затем в public (там живут функции расширений).
  options: `-c search_path=${env.DB_SCHEMA},public`,
  ssl: env.DATABASE_SSL
    ? {
        // Облачные провайдеры часто используют сертификат, выпущенный своим CA.
        // Для курсового проекта достаточно не проверять цепочку; в бою — CA.
        rejectUnauthorized: false,
      }
    : false,
  max: isProduction ? 20 : 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: 'neon-vault-api',
});

/**
 * Ошибка простаивающего соединения (например, БД перезапустили) не должна
 * ронять процесс: pg выбросит его из пула и создаст новое при следующем запросе.
 * Логируем без деталей подключения и без пароля.
 */
pool.on('error', (error) => {
  console.error('[db] ошибка простаивающего соединения:', error.message);
});

/**
 * Короткая обёртка над pool.query: все репозитории используют её.
 * @param {string} text SQL-запрос с плейсхолдерами $1, $2, ...
 * @param {unknown[]} [params] значения параметров
 */
export function query(text, params) {
  return pool.query(text, params);
}

/**
 * Выполняет колбэк в транзакции и отдаёт его результат.
 * При исключении делает ROLLBACK, соединение всегда возвращается в пул.
 * @template T
 * @param {(client: import('pg').PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export { withTransaction };

/** Аккуратно закрывает пул (вызывается из server.js на SIGINT/SIGTERM). */
export function closePool() {
  return pool.end();
}

export default { pool, query, withTransaction, closePool };
