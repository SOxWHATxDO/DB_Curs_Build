# NEON VAULT — установка и запуск

Каталог видеоигр: React 19 + TypeScript + Vite (клиент), Express 5 (API),
PostgreSQL (единственный источник данных). Подробное описание продукта —
[README.md](README.md), контракт API — [docs/api.md](docs/api.md).

## Что понадобится

- Node.js 20+ и npm;
- PostgreSQL 16+ (проверено на 18) с расширениями `pg_trgm` и `pgcrypto`
  (в Debian/Ubuntu — пакет `postgresql-contrib`);
- свободные порты `3000` (API) и `5173` (Vite).

## 1. Установка зависимостей

```bash
npm install
```

Корень — npm workspaces, поэтому одной командой ставятся пакеты `client/` и
`server/`.

## 2. Настройка окружения

Скопируйте пример и подставьте свои значения:

```bash
cp .env.example .env
```

| Переменная | Зачем |
| --- | --- |
| `DATABASE_URL` | строка подключения к PostgreSQL |
| `DATABASE_SSL` | `true` для облачных БД (Neon, Supabase, RDS), `false` локально |
| `DB_SCHEMA` | схема проекта внутри базы, по умолчанию `neon_vault` |
| `JWT_SECRET` | секрет подписи сессии, **не короче 32 символов** |
| `PORT` | порт API, по умолчанию `3000` |
| `CLIENT_ORIGIN` | origin Vite в dev, по умолчанию `http://localhost:5173` |
| `COOKIE_SECURE` | `true` только с HTTPS |

Пример локальной строки (peer-аутентификация, без пароля):

```
DATABASE_URL=postgresql:///neon_vault
```

Сгенерировать секрет:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`server/.env` имеет приоритет над корневым `.env`; уже заданные переменные
окружения не перетираются. Файлы `.env` в git не попадают.

## 3. База данных

Все объекты проекта живут в отдельной схеме (namespace), а не в `public`:
по умолчанию это `neon_vault`. Её имя задаётся переменной `DB_SCHEMA` и
передаётся серверу при подключении. База может быть общей — схема изолирует
таблицы проекта от чужих объектов.

### Вариант А — npm-скрипты

```bash
npm run db:create   # createdb neon_vault
npm run db:schema   # схема neon_vault: таблицы, индексы, триггеры, view
npm run db:seed     # демо-данные (24 игры, 78 отзывов)
```

Если база или схема называются иначе, задайте `PGDATABASE` и `DB_SCHEMA`:

```bash
PGDATABASE=my_db DB_SCHEMA=my_project npm run db:create
PGDATABASE=my_db DB_SCHEMA=my_project npm run db:schema
PGDATABASE=my_db DB_SCHEMA=my_project npm run db:seed
```

Не забудьте тот же `DB_SCHEMA=my_project` в `.env`, иначе API будет искать
таблицы в `neon_vault`.

### Вариант Б — psql вручную

```bash
createdb neon_vault
psql -v ON_ERROR_STOP=1 -d neon_vault -v schema=neon_vault -f db/schema.sql
psql -v ON_ERROR_STOP=1 -d neon_vault -v schema=neon_vault -f db/seed.sql
```

Для удалённой БД используйте строку подключения:

```bash
psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -v schema=neon_vault -f db/schema.sql
```

`schema.sql` сам создаёт схему и делает `SET LOCAL search_path`, поэтому
объекты не попадают в `public`. `reset.sql` удаляет только схему проекта
(по умолчанию `neon_vault`), не затрагивая `public`.

### Вариант В — pgAdmin

Если вы работаете через pgAdmin, берите файлы из `db/pgadmin/`: в них нет
psql-команд, которые Query Tool не понимает. Пошаговая инструкция —
[PGADMIN.md](PGADMIN.md).

Полный сброс (удалить схему проекта, создать заново, загрузить демо-данные):

```bash
npm run db:reset
```

Подробности о схеме, связях и пересчёте рейтинга — [db/README.md](db/README.md).

### Демо-учётки

| Логин | Пароль | Роль |
| --- | --- | --- |
| `admin` | `Admin12345` | администратор |
| `moderator` | `Moder12345` | модератор |
| `player` | `Player12345` | пользователь |
| `reader` | `Reader12345` | пользователь |
| `nova` | `Nova12345` | пользователь |
| `kirill` | `Kirill12345` | пользователь |

Пароли в seed-файле хранятся как bcrypt-хеши (cost 12), поэтому после смены
пароля в интерфейсе демо-значение перестанет работать.

## 4. Запуск в разработке

```bash
npm run dev
```

- API: http://localhost:3000/api (перезапускается `node --watch`);
- клиент: http://localhost:5173 (Vite проксирует `/api` на API).

Отдельно:

```bash
npm run dev:server
npm run dev:client
```

## 5. Production-сборка

```bash
npm run build   # собирает client/dist
npm start       # NODE_ENV=production node server/src/server.js
```

В production Express раздаёт `client/dist` и делает history fallback на
`index.html` для всех не-`/api` маршрутов. Не забудьте `NODE_ENV=production`,
`COOKIE_SECURE=true` (нужен HTTPS) и `CLIENT_ORIGIN` с реальным доменом.

## Где подключается база

**Единственная точка подключения — `server/src/db/pool.js`.** Там создаётся
`pg.Pool`, читаются `DATABASE_URL`, `DATABASE_SSL` и `DB_SCHEMA`; пул выставляет
`search_path` при каждом подключении. Остальной серверный код работает через
`query()` и `withTransaction()` из этого модуля.

```
server/src/db/pool.js      ← DATABASE_URL, DB_SCHEMA, pg.Pool
server/src/config/env.js   ← разбор .env и валидация переменных
server/src/db/transaction.js
```

В коде эти места отмечены комментариями «МЕСТО ПОДКЛЮЧЕНИЯ К БАЗЕ ДАННЫХ».

Клиент **не обращается к PostgreSQL напрямую**. Его единственная точка
подключения к API — `client/src/api/client.ts` (`API_BASE`). По умолчанию это
относительный `/api`; для отдельного домена задайте `VITE_API_URL` в
`client/.env` (см. `client/.env.example`).

## Проверка

```bash
curl http://localhost:3000/api/home
curl http://localhost:3000/api/games?sort=rating
```

Ожидаемый ответ — JSON с `Cache-Control: public, max-age=60`; ошибки приходят
в виде `{ "error": { "code": "...", "message": "..." } }`.

## Структура

```
client/   React SPA, дизайн-система, страницы и формы
server/   Express API: routes → controllers → services → repositories
db/       schema.sql, seed.sql, reset.sql, pgadmin/
docs/     api.md — контракт API
PGADMIN.md — настройка БД через pgAdmin
DEPLOY.md  — развёртывание на своём сервере
design/   исходные материалы дизайна
```
