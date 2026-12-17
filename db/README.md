# База данных NEON VAULT

PostgreSQL-схема каталога. Все объекты создаются в отдельной схеме
(по умолчанию `neon_vault`), а не в `public`. Файлы применяются обычным `psql`;
никаких миграционных библиотек не требуется.

| Файл | Что делает |
| --- | --- |
| `schema.sql` | создаёт расширения, таблицы, индексы, функции, триггеры и view |
| `seed.sql` | заполняет базу демонстрационными данными (идемпотентно) |
| `reset.sql` | удаляет схему проекта целиком (не затрагивая `public`) |
| `pgadmin/schema.sql` | та же схема без psql-команд — для pgAdmin Query Tool |
| `pgadmin/seed.sql` | seed для pgAdmin Query Tool |
| `pgadmin/reset.sql` | reset для pgAdmin Query Tool |

## Применение

```bash
createdb neon_vault
psql -v ON_ERROR_STOP=1 -d neon_vault -v schema=neon_vault -f db/schema.sql
psql -v ON_ERROR_STOP=1 -d neon_vault -v schema=neon_vault -f db/seed.sql
```

`-v schema=...` задаёт имя схемы; без него используется `neon_vault`.
Для удалённой базы вместо `-d` передайте строку подключения:
`psql "$DATABASE_URL" -v schema=neon_vault -f db/schema.sql`.
Через pgAdmin используйте файлы из `db/pgadmin/` — см. [PGADMIN.md](../PGADMIN.md).

Через npm из корня проекта:

```bash
npm run db:create
npm run db:schema
npm run db:seed
```

`PGDATABASE` переопределяет имя базы, `DB_SCHEMA` — имя схемы:
`PGDATABASE=my_db DB_SCHEMA=my_project npm run db:schema`.
Полный сброс: `npm run db:reset` — удаление схемы, затем схема и seed.

### Требования

- PostgreSQL 16+ (проверено на 18);
- расширения `pg_trgm` (поиск по подстроке) и `pgcrypto`
  (`gen_salt`/`crypt` в seed);
- права на создание схемы и таблиц в целевой базе (`CREATE` на базу).

`schema.sql` сам выполняет `CREATE EXTENSION IF NOT EXISTS`, поэтому
`postgresql-contrib` должен быть установлен.

## Таблицы

| Таблица | Назначение |
| --- | --- |
| `users` | аккаунты: логин, e-mail, bcrypt-хеш, роль, аватар |
| `developers` | студии-разработчики |
| `publishers` | издатели |
| `genres` | жанры |
| `platforms` | платформы |
| `games` | игры: название, slug, дата, описание, обложка, трейлер |
| `requirements` | системные требования, одна строка на `minimum`/`recommended` |
| `game_genres` | связь игры ↔ жанры (N:M) |
| `game_platforms` | связь игры ↔ платформы (N:M) |
| `reviews` | отзывы: оценка 1–5, текст, статус, причина модерации |

Ограничения, которые важны для API:

- `users.login` и `users.email` уникальны без учёта регистра
  (`UNIQUE (lower(...))`);
- `games.slug` уникален; `games.title` — не пустой;
- `reviews.rating` — целое от 1 до 5;
- `reviews.text` — от 12 до 1000 символов;
- один отзыв на пару `(game_id, user_id)` — `UNIQUE (game_id, user_id)`;
- `reviews.status` — `published` или `hidden`; причина скрытия
  (`moderation_reason`) — 3–300 символов, обязательна для скрытого отзыва.

## Рейтинг игры

Рейтинг **не хранится в отзывах и не считается вручную**. `games.rating`
пересчитывает триггер `reviews_recalc_rating` после `INSERT/UPDATE/DELETE`
в `reviews`; он вызывает функцию `recalc_game_rating(game_id)`, которая берёт
среднее оценок только опубликованных отзывов:

```
rating = round(avg(reviews.rating where status = 'published'), 1)
```

Если опубликованных отзывов нет, `rating = 0`, а `reviews_count = 0` — клиент
показывает «Пока нет оценок». Скрытие отзыва модератором автоматически
уменьшает рейтинг, восстановление — возвращает.

Поэтому в API нет эндпоинта «поставить рейтинг»: единственный источник
рейтинга — отзывы игроков.

## `v_game_list`

View `v_game_list` — денормализованная карточка для каталога, главной, топа и
хронологии: игра + названия разработчика/издателя + год + рейтинг +
`reviews_count`. Используется вместо повторяющихся JOIN в каждом запросе.
Он не заменяет таблицы и не участвует в записи.

## Индексы

- `pg_trgm`-индексы по `games.title`, `developers.name`, `publishers.name` —
  поиск по подстроке без `LIKE '%...%'`-сканирования;
- уникальные индексы по `lower(login)`, `lower(email)`, `slug`;
- обычные индексы по внешним ключам и датам релиза.

## Связь с сервером

Сервер подключается к базе **только** в `server/src/db/pool.js` через
`DATABASE_URL`. Там же из `DB_SCHEMA` выставляется `search_path`, поэтому
запросы приложения используют простые имена таблиц. Схема и seed к этому файлу
не относятся: их можно применять любым клиентом PostgreSQL, а сервер увидит
данные сразу после запуска.

## Демо-данные

`seed.sql` создаёт 6 пользователей, 12 разработчиков, 8 издателей, 10 жанров,
6 платформ, 24 игры, 48 наборов требований и 78 отзывов (75 опубликованных,
3 скрытых). Даты релизов — до 2026 года включительно, рейтинги — от 3,0 до
4,8. Скрипт начинается с `TRUNCATE`, поэтому его можно запускать повторно.

Пароли демо-учёток перечислены в [SETUP.md](../SETUP.md). В базе лежат только
bcrypt-хеши, созданные `crypt(password, gen_salt('bf', 12))`.
