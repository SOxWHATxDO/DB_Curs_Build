# NEON VAULT API (`server/`)

REST API каталога видеоигр: Express 5, PostgreSQL, Zod, JWT в httpOnly cookie.
Клиент (React SPA) живёт отдельно; контракт описан в `docs/api.md` и в корневом
`README.md` §8.

## Требования

- Node.js ≥ 20 (проверено на Node 26).
- PostgreSQL ≥ 16 (проверено на 18).
- Схема БД: `psql -d neon_vault -v schema=neon_vault -f db/schema.sql` (файл лежит в корне проекта).

## Запуск

```bash
# 1. Зависимости уже установлены в корне (npm workspaces).
# 2. Скопируйте окружение и задайте JWT_SECRET (≥ 32 символа):
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Примените схему (если БД ещё нет):
createdb neon_vault
psql -v ON_ERROR_STOP=1 -d neon_vault -v schema=neon_vault -f db/schema.sql

# 4. Запуск:
npm run dev:server     # node --watch src/server.js
# или
npm start              # из корня: npm run start -w @neon-vault/server
```

Сервер слушает `PORT` (по умолчанию 3000) и логирует адрес. По `SIGINT`/`SIGTERM`
перестаёт принимать запросы и закрывает `pg.Pool`.

Проверка на отдельной БД:

```bash
createdb neon_vault_test
psql -v ON_ERROR_STOP=1 -d neon_vault_test -v schema=neon_vault -f ../db/schema.sql
DATABASE_URL=postgresql:///neon_vault_test DB_SCHEMA=neon_vault PORT=3100 \
  JWT_SECRET=0123456789abcdef0123456789abcdef NODE_ENV=test \
  node src/server.js
```

## Переменные окружения

| Переменная | Обязательна | По умолчанию | Назначение |
| --- | --- | --- | --- |
| `DATABASE_URL` | да | — | Строка подключения к PostgreSQL |
| `DATABASE_SSL` | нет | `false` | TLS к БД (нужен облачным провайдерам) |
| `DB_SCHEMA` | нет | `neon_vault` | Схема проекта; пул выставляет `search_path` |
| `JWT_SECRET` | да | — | Секрет HS256, минимум 32 символа |
| `PORT` | нет | `3000` | Порт HTTP-сервера |
| `NODE_ENV` | нет | `development` | `development` / `production` / `test` |
| `COOKIE_SECURE` | нет | `true` в production | Флаг `Secure` у cookie сессии |
| `CLIENT_ORIGIN` | нет | `http://localhost:5173` | Разрешённый CORS-origin |
| `LOG_LEVEL` | нет | `info` (в test — `silent`) | Уровень pino |

`.env` читается без внешних зависимостей: сначала `server/.env`, затем
`<root>/.env`. Уже заданные переменные не перетираются. Пути считаются от файла,
а не от текущего каталога.

## Где менять подключение к БД

**`src/db/pool.js` — единственное место создания `pg.Pool`.** Там же
комментарий про SSL в production. Чтобы подключить другую БД, достаточно
изменить `DATABASE_URL`, `DB_SCHEMA` (и при необходимости `DATABASE_SSL`) —
репозитории и сервисы трогать не нужно: пул выставляет
`search_path = <DB_SCHEMA>, public` при подключении.

`src/config/env.js` валидирует окружение через Zod до старта: при отсутствии
`DATABASE_URL` или коротком `JWT_SECRET` процесс печатает понятную ошибку и
завершается с кодом 1.

## Структура

```text
src/
├── config/env.js            конфигурация + .env-парсер + Zod
├── db/pool.js               пул, query(), withTransaction()
├── db/transaction.js        BEGIN/COMMIT/ROLLBACK
├── middleware/              auth, roles, validate, notFound, error, rateLimit,
│                            csrf, cache, cors
├── routes/                  index + auth/games/reviews/moderation/admin/meta/users
├── controllers/             чтение req → ответ res
├── services/                бизнес-правила и транзакции
├── repositories/            только SQL с $1, $2, ...
├── validators/              Zod-схемы
├── utils/                   AppError, slugify, pagination, csv, jwt, filters
├── app.js                   сборка Express без listen
└── server.js                listen + graceful shutdown
```

Зависимости идут в одну сторону: `routes → controllers → services →
repositories → db`. SQL есть только в репозиториях, сортировка — белый список.

## Эндпоинты

Публичные `GET`:

| Метод | Путь |
| --- | --- |
| GET | `/api/home` |
| GET | `/api/games?q&genre&platform&yearFrom&yearTo&ratingMin&developer&publisher&sort&page&perPage` |
| GET | `/api/games/:key` (slug или id) |
| GET | `/api/games/:key/reviews` |
| GET | `/api/games/:key/similar` |
| GET | `/api/top?genre=` |
| GET | `/api/releases?yearFrom&yearTo&genre&format=json\|csv` |
| GET | `/api/developers/:id`, `/api/publishers/:id` |
| GET | `/api/meta/filters` |
| GET | `/api/search/suggest?q=` |

Аккаунт и отзывы:

| Метод | Путь | Доступ |
| --- | --- | --- |
| POST | `/api/auth/register` | гость |
| POST | `/api/auth/login` | гость |
| POST | `/api/auth/logout` | все |
| GET | `/api/auth/me` | вход |
| PATCH | `/api/users/me` | вход |
| PATCH | `/api/users/me/password` | вход |
| GET | `/api/users/me/reviews` | вход |
| POST | `/api/games/:id/reviews` | вход |
| PATCH / DELETE | `/api/reviews/:id` | автор |

Модерация (`moderator` или `admin`): `GET /api/moderation/reviews`,
`POST /api/moderation/reviews/:id/hide`, `POST .../restore`.

Админка (`admin`): `/api/admin/summary`; CRUD `/api/admin/{games,genres,platforms,developers,publishers}`;
`GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, `DELETE /api/admin/users/:id`.

## Безопасность и кэш

- JWT HS256, 7 дней, cookie `nv_session` (`httpOnly`, `SameSite=Lax`, `path=/`,
  `Secure` при `COOKIE_SECURE`/production). Роль всегда читается из БД.
- Пароли — bcrypt cost 12; из API и логов не уходят.
- CSRF: все `POST/PATCH/DELETE` требуют `X-Requested-With: XMLHttpRequest`, иначе
  403 `FORBIDDEN`. Исключений нет.
- Rate limit: login/register — 10/мин с IP, создание отзыва — 5/мин с
  пользователя; ответ 429 `RATE_LIMITED`.
- Публичные `GET` — `Cache-Control: public, max-age=60`; ответы с сессией и
  мутации — `no-store`.
- Helmet, `express.json({ limit: '100kb' })`, CORS только для `CLIENT_ORIGIN`.
- Наружу ошибки отдаются как `{ error: { code, message, fields? } }` без стеков
  и SQL.

## Формат ошибок

```json
{"error":{"code":"VALIDATION_ERROR","message":"Проверьте поля формы","fields":{"text":"Отзыв от 12 до 1000 символов"}}}
```

Коды: `AUTH_REQUIRED` 401, `INVALID_CREDENTIALS` 401, `FORBIDDEN` 403,
`NOT_FOUND` 404, `VALIDATION_ERROR` 422, `LOGIN_TAKEN`/`EMAIL_TAKEN`/
`REVIEW_EXISTS`/`CONFLICT` 409, `RATE_LIMITED` 429, `INTERNAL` 500.
Транспортные ответы: `BAD_REQUEST` 400 (битый JSON) и `PAYLOAD_TOO_LARGE` 413
(тело больше 100 kb).

## Быстрая проверка через curl

```bash
H='-H Content-Type:application/json -H X-Requested-With:XMLHttpRequest'
curl -s -c /tmp/nv.jar -X POST localhost:3000/api/auth/register $H \
  -d '{"login":"tester","email":"tester@example.com","password":"TestPass123","passwordConfirm":"TestPass123"}'
curl -s -b /tmp/nv.jar localhost:3000/api/auth/me
curl -s localhost:3000/api/games?q=Hollow
curl -s -D - -o /dev/null localhost:3000/api/home   # Cache-Control: public, max-age=60
curl -s -o /tmp/releases.csv 'localhost:3000/api/releases?format=csv'
```

## Известные ограничения

- Тестовый набор `tests/` в пакете не реализован: проверка выполнялась скриптом
  через curl на отдельной БД.
- Защита «последнего администратора» реализована, но сценарий снимается только
  для другого администратора: собственную роль и собственный аккаунт трогать
  нельзя (409 раньше проверки количества).
- Счётчики в `/api/admin/summary` считаются отдельными подзапросами; на больших
  объёмах имеет смысл материализованное представление.
- SPA в production раздаётся только если собран `client/dist`; при его
  отсутствии API продолжает работать, а не-/api маршруты отвечают JSON 404.
