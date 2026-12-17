# Настройка БД в pgAdmin — по пунктам

Инструкция для **выделенной вам базы**: создаём отдельную схему (namespace),
применяем DDL, проверяем объекты и подключаем проект. Все имена ниже можно
заменить; по умолчанию схема называется `neon_vault`.

## 0. Подготовьте данные подключения

| Параметр | Где взять |
| --- | --- |
| Host | у администратора БД / в панели провайдера |
| Port | обычно `5432` |
| Database | имя **вашей** выделенной базы |
| Username | ваш пользователь БД |
| Password | пароль пользователя |
| SSL | `Require` для облака, `Prefer`/`Disable` для локальной БД |

Не используйте базу `postgres` для таблиц проекта — подключайтесь именно к
выделенной базе.

## 1. Зарегистрировать сервер в pgAdmin

1. В дереве слева: **Object → Register → Server…** (или правой кнопкой по
   `Servers` → `Register` → `Server…`).
2. Вкладка **General**: имя, например `NEON VAULT DB`.
3. Вкладка **Connection**:
   - **Host name/address** — хост;
   - **Port** — порт;
   - **Maintenance database** — ваша выделенная база (не `postgres`, если
     доступа к ней нет);
   - **Username** — ваш пользователь;
   - **Password** — пароль, включите **Save password**.
4. Вкладка **SSL**:
   - локально — `Prefer` или `Disable`;
   - облако — `Require` (при наличии CA — `Verify-Full`).
5. **Save**. Раскройте `Databases → <ваша база>`.

Если соединения нет: проверьте allowlist IP у провайдера, `pg_hba.conf`,
фаервол и SSL-режим.

## 2. Открыть Query Tool именно на своей базе

Правой кнопкой по **своей базе** → **Query Tool**. Проверьте, куда попали:

```sql
select current_database(), current_user, version();
```

Проверьте право создавать схемы:

```sql
select has_database_privilege(current_database(), 'CREATE') as can_create_schema;
```

Если `false`, попросите администратора БД:

```sql
grant create on database имя_вашей_базы to ваш_пользователь;
```

Посмотрите, какие схемы уже заняты:

```sql
select nspname
from pg_namespace
where nspname not like 'pg_%' and nspname <> 'information_schema'
order by 1;
```

## 3. Создать отдельную схему

В Query Tool выполните:

```sql
create schema if not exists neon_vault authorization current_user;
```

Если нужна другая схема, замените `neon_vault` на своё имя (например, логин).
Оно должно быть простым идентификатором: буквы, цифры, `_`.

Проверка:

```sql
select nspname, pg_get_userbyid(nspowner) as owner
from pg_namespace
where nspname = 'neon_vault';
```

Если схема с таким именем уже принадлежит другому пользователю, возьмите
другое имя — чужие объекты трогать нельзя.

## 4. Применить схему через pgAdmin

**Важно:** обычный `db/schema.sql` содержит psql-команды (`\if`, `\set`,
`:"schema"`), которые Query Tool не понимает. Для pgAdmin используйте готовый
файл:

```
db/pgadmin/schema.sql
```

Порядок:

1. Query Tool → иконка **Open File** (папка) → `db/pgadmin/schema.sql`.
2. Убедитесь, что в редакторе **ничего не выделено** (иначе выполнится только
   выделенный фрагмент).
3. **Execute / F5**.
4. Откройте вкладку **Messages**: должны пройти `CREATE SCHEMA`, десять
   `CREATE TABLE`, `CREATE FUNCTION`, `CREATE TRIGGER`, `CREATE VIEW`,
   `COMMIT`.

Файл создаёт объекты в схеме `neon_vault`. Если вы выбрали другое имя,
замените `neon_vault` в двух местах файла (`CREATE SCHEMA` и
`SET LOCAL search_path`) до запуска.

### Если расширения не создаются

`CREATE EXTENSION` — операция уровня базы, не схемы. При ошибке
`permission denied to create extension` попросите администратора выполнить в
этой же базе:

```sql
create extension if not exists pg_trgm;
create extension if not exists pgcrypto;
```

Затем повторите `db/pgadmin/schema.sql`. При ошибке
`extension "pg_trgm" is not available` нужно установить
`postgresql-contrib` на сервере БД.

### Если файл упал посередине

Транзакция откатится, но схема может остаться. Для **пустой тестовой** базы
можно удалить её и начать заново:

```sql
drop schema if exists neon_vault cascade;
```

Затем снова выполните `db/pgadmin/schema.sql`. На рабочей базе так делать
нельзя.

## 5. Проверить объекты

В Query Tool:

```sql
-- 10 таблиц
select count(*) as tables
from pg_tables
where schemaname = 'neon_vault';

-- 3 триггера
select t.tgname
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'neon_vault' and not t.tgisinternal
order by 1;

-- функции и view
select proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'neon_vault'
order by 1;

select count(*) as games_in_view from neon_vault.v_game_list;
```

Ожидается:

- таблиц — **10**;
- триггеры — `games_set_updated_at`, `reviews_set_updated_at`,
  `reviews_recalc_rating`;
- функции — `recalc_game_rating`, `reviews_after_change`, `set_updated_at`;
- view `v_game_list` существует (строк может быть 0).

В дереве pgAdmin: `Schemas → neon_vault → Tables / Views / Functions` —
обновите узел правой кнопкой → **Refresh**.

## 6. Загрузить демо-данные (необязательно)

Только для пустой/тестовой базы:

1. Query Tool → Open File → `db/pgadmin/seed.sql`.
2. F5.
3. Проверьте:

```sql
select
  (select count(*) from neon_vault.games)   as games,
  (select count(*) from neon_vault.reviews) as reviews,
  (select count(*) from neon_vault.users)   as users;
```

Ожидается `24 / 78 / 6`.

⚠️ Seed начинается с `TRUNCATE` и удалит данные из этих таблиц. На рабочей
базе его не запускайте. Демо-пароли — в [SETUP.md](SETUP.md), перед публичным
доступом их нужно сменить.

### Чистая база без демо-данных

Seed пропустите. Создайте администратора вручную:

```sql
insert into neon_vault.users (login, email, password_hash, role, avatar)
values (
  'admin',
  'admin@example.com',
  public.crypt('ЗАМЕНИТЕ_НА_СИЛЬНЫЙ_ПАРОЛЬ', public.gen_salt('bf', 12)),
  'admin',
  null
);
```

`public.crypt`/`public.gen_salt` — функции расширения `pgcrypto`.

## 7. Выдать права пользователю приложения (если он другой)

Если сервер подключается тем же пользователем, что и pgAdmin, шаг можно
пропустить. Если у приложения отдельная роль:

```sql
grant usage on schema neon_vault to app_user;
grant select, insert, update, delete on all tables in schema neon_vault to app_user;
grant usage, select on all sequences in schema neon_vault to app_user;
grant execute on all functions in schema neon_vault to app_user;

alter default privileges in schema neon_vault
  grant select, insert, update, delete on tables to app_user;
alter default privileges in schema neon_vault
  grant usage, select on sequences to app_user;
```

`app_user` замените на роль из `DATABASE_URL`. Права `CREATE` приложению не
нужны.

## 8. Подключить проект

В корневом `.env` (или `server/.env`):

```dotenv
DATABASE_URL=postgresql://app_user:ПАРОЛЬ@HOST:5432/ВАША_БАЗА
DATABASE_SSL=true
DB_SCHEMA=neon_vault
```

- `DB_SCHEMA` — имя схемы из шага 3. Сервер выставляет
  `search_path = neon_vault, public` при каждом подключении, поэтому SQL
  приложения не нужно переписывать.
- Для локальной БД без TLS: `DATABASE_SSL=false`.
- Не указывайте одновременно `sslmode=require` в URL и
  `DATABASE_SSL=false` — значения конфликтуют.
- Пароль в URL кодируйте: `@` → `%40`, `:` → `%3A`.

Проверка подключения из проекта:

```bash
psql "$DATABASE_URL" -c "select count(*) from neon_vault.games;"
```

Запуск:

```bash
npm install
npm run build
NODE_ENV=production node server/src/server.js
```

Проверьте `http://localhost:3000/` и `http://localhost:3000/api/home`.
Если API отвечает `500`, смотрите `journalctl`/консоль: чаще всего это
неверный `DATABASE_URL`, SSL или `DB_SCHEMA`.

## 9. Что делать в pgAdmin дальше

- **Посмотреть данные:** правой кнопкой по таблице → `View/Edit Data` →
  `First 100 Rows`.
- **Изменить схему:** только через SQL-файлы, а не вручную в GUI, иначе
  приложение и БД разойдутся.
- **Бэкап:** правой кнопкой по базе → `Backup…` → формат `Custom` → файл.
- **Восстановление:** `Restore…` → выбрать файл.
- **Не удаляйте** схему `public` и чужие схемы: в общей базе там могут быть
  объекты других студентов.

## 10. Частые ошибки в pgAdmin

| Сообщение | Причина / решение |
| --- | --- |
| `syntax error at or near "\"` | запущен `db/schema.sql` вместо `db/pgadmin/schema.sql`; Query Tool не понимает psql-команды |
| `permission denied for database` | нет права `CREATE`; попросите `GRANT CREATE ON DATABASE …` |
| `permission denied to create extension` | расширения ставит администратор БД |
| `extension "pg_trgm" is not available` | не установлен `postgresql-contrib` |
| `relation "users" already exists` | схема уже частично создана; для тестовой базы `DROP SCHEMA … CASCADE` и повторить |
| `schema "neon_vault" already exists` | схема уже есть; если она ваша — это нормально, переходите к проверке |
| `password authentication failed` | неверный пароль/роль; проверьте `pg_hba.conf` |
| `SSL required` | включите `Require` в pgAdmin и `DATABASE_SSL=true` в `.env` |
| таблицы есть в pgAdmin, но API их «не видит» | в `.env` неверный `DB_SCHEMA` или сервер запущен со старым `.env`; перезапустите |
| `Query Tool` показывает не ту базу | в заголовке вкладки проверьте имя БД; откройте Query Tool по своей базе |

## 11. Мини-чек-лист

- [ ] pgAdmin подключается к выделенной базе.
- [ ] `has_database_privilege(..., 'CREATE')` = true.
- [ ] Схема `neon_vault` создана и принадлежит вам.
- [ ] `db/pgadmin/schema.sql` выполнен без ошибок.
- [ ] 10 таблиц, 3 триггера, view `v_game_list` на месте.
- [ ] Seed загружен (если нужен) или создан администратор.
- [ ] В `.env` заданы `DATABASE_URL`, `DATABASE_SSL`, `DB_SCHEMA`.
- [ ] `npm run build` и production-сервер отдают `/` и `/api/home`.
- [ ] Сделан бэкап перед реальными данными.
