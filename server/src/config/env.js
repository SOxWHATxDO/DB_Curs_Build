/**
 * Конфигурация сервера.
 *
 * Переменные окружения читаются в таком порядке:
 *   1) то, что уже задано в process.env (например, из командной строки или Docker);
 *   2) `server/.env` — локальные настройки пакета;
 *   3) `<root>/.env` — общие настройки проекта.
 *
 * Уже заданные переменные не перетираются: приоритет у process.env.
 * Пути считаются от расположения этого файла, а не от текущего каталога,
 * поэтому сервер можно запускать из любой директории.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Каталог пакета server. */
export const SERVER_ROOT = path.resolve(here, '../..');
/** Корень проекта (каталог с корневым package.json). */
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

/**
 * Минимальный парсер .env без внешних зависимостей.
 * Поддерживает комментарии `#`, `export KEY=...`, кавычки в одинарном и
 * двойном виде. Не выполняет подстановок и не бросает исключений.
 */
function parseDotenv(text) {
  const result = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const withoutExport = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eq = withoutExport.indexOf('=');
    if (eq === -1) continue;

    const key = withoutExport.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;

    let value = withoutExport.slice(eq + 1).trim();
    if (value.startsWith('"') || value.startsWith("'")) {
      const quote = value[0];
      if (value.endsWith(quote) && value.length >= 2) {
        value = value.slice(1, -1);
        if (quote === '"') {
          value = value.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"');
        }
      }
    } else {
      const comment = value.indexOf(' #');
      if (comment !== -1) value = value.slice(0, comment).trim();
    }

    result[key] = value;
  }
  return result;
}

/** Читает .env, если файл есть, и не перетирает уже заданные переменные. */
function loadEnvFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return;
  }
  const values = parseDotenv(text);
  for (const [key, value] of Object.entries(values)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile(path.join(SERVER_ROOT, '.env'));
loadEnvFile(path.join(PROJECT_ROOT, '.env'));

const rawNodeEnv = process.env.NODE_ENV ?? 'development';

/** Пустая строка в .env считается отсутствующим значением. */
const optional = (schema) =>
  z.preprocess((value) => (value === '' || value === undefined ? undefined : value), schema);

const boolean = (defaultValue) =>
  z
    .enum(['true', 'false', '1', '0'], {
      errorMap: () => ({ message: 'Ожидается true или false' }),
    })
    .default(defaultValue ? 'true' : 'false')
    .transform((value) => value === 'true' || value === '1');

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'], {
      errorMap: () => ({ message: 'Допустимо: development, production, test' }),
    })
    .default('development'),

  DATABASE_URL: z
    .string({ required_error: 'DATABASE_URL обязательна (см. .env.example)' })
    .min(1, 'DATABASE_URL обязательна (см. .env.example)')
    .refine((value) => /^postgres(ql)?:\/\//.test(value), {
      message: 'DATABASE_URL должна начинаться с postgresql:// (см. .env.example)',
    }),

  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET обязателен' })
    .min(32, 'JWT_SECRET должен быть не короче 32 символов'),

  PORT: optional(
    z.coerce
      .number({ invalid_type_error: 'PORT должен быть числом' })
      .int('PORT должен быть целым числом')
      .min(1, 'PORT должен быть от 1 до 65535')
      .max(65535, 'PORT должен быть от 1 до 65535')
      .default(3000),
  ),

  CLIENT_ORIGIN: optional(
    z
      .string()
      .url('CLIENT_ORIGIN должен быть абсолютным URL, например http://localhost:5173')
      // На Render публичный адрес сервиса известен только после создания,
      // но платформа сама передаёт его в RENDER_EXTERNAL_URL. Используем его
      // как значение по умолчанию, чтобы CORS работал без ручной настройки.
      .default(process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:5173'),
  ),

  COOKIE_SECURE: optional(boolean(rawNodeEnv === 'production')),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'], {
      errorMap: () => ({ message: 'Допустимо: fatal, error, warn, info, debug, trace, silent' }),
    })
    .default(rawNodeEnv === 'test' ? 'silent' : 'info'),

  /**
   * SSL для подключения к PostgreSQL. Нужен у большинства облачных провайдеров
   * (Neon, Supabase, RDS): локальная БД обычно работает без SSL.
   */
  DATABASE_SSL: optional(boolean(false)),

  /**
   * Схема (namespace) проекта внутри базы. Все таблицы, view и функции
   * создаются в ней, а пул соединений выставляет search_path при подключении.
   * Имя должно быть простым SQL-идентификатором.
   */
  DB_SCHEMA: optional(
    z
      .string()
      .regex(/^[a-z_][a-z0-9_]{0,62}$/, 'DB_SCHEMA: строчные буквы, цифры и _, до 63 символов')
      .default('neon_vault'),
  ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => {
    const name = issue.path.length ? issue.path.join('.') : 'окружение';
    return `  • ${name}: ${issue.message}`;
  });
  console.error('Не удалось запустить NEON VAULT API — некорректная конфигурация:');
  console.error(lines.join('\n'));
  console.error('Образец переменных: .env.example (корень проекта) и server/.env.example.');
  process.exit(1);
}

/** Валидированная и замороженная конфигурация. */
export const env = Object.freeze(parsed.data);

export default env;
