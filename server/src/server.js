/**
 * Запуск HTTP-сервера. Приложение собирается в app.js; здесь — порт, логи,
 * корректное завершение по SIGINT/SIGTERM и закрытие pg.Pool.
 */
import { createApp } from './app.js';
import { env } from './config/env.js';
import { closePool } from './db/pool.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : env.PORT;
  console.log(`NEON VAULT API: http://localhost:${port} (${env.NODE_ENV})`);
  console.log(`База данных: ${env.DATABASE_URL.replace(/\/\/[^/@]+@/, '//***@')}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Порт ${env.PORT} уже занят. Укажите другой PORT в .env.`);
  } else {
    console.error('Не удалось запустить HTTP-сервер:', error.message);
  }
  process.exit(1);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[api] ${signal}: останавливаем сервер...`);

  const force = setTimeout(() => {
    console.error('[api] не удалось завершиться за 10 секунд — принудительный выход');
    process.exit(1);
  }, 10_000);
  force.unref();

  server.close(async (error) => {
    if (error) console.error('[api] ошибка при закрытии сервера:', error.message);

    try {
      await closePool();
    } catch (poolError) {
      console.error('[api] ошибка при закрытии пула БД:', poolError.message);
    }

    clearTimeout(force);
    console.log('[api] сервер остановлен, соединения с БД закрыты');
    process.exit(0);
  });

  server.closeIdleConnections?.();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export default server;
