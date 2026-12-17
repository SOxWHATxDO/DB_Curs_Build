# Развёртывание NEON VAULT на вашей БД — по пунктам

Этот файл — чек-лист для **вашей** PostgreSQL и вашего сервера. Все команды
выполняются с подстановкой ваших значений; локальная тестовая база
`neon_vault` здесь не используется.

Замените в командах:

| Переменная | Пример | Смысл |
| --- | --- | --- |
| `DB_HOST` | `db.example.com` | хост PostgreSQL |
| `DB_PORT` | `5432` | порт |
| `DB_NAME` | `neon_vault` | имя базы |
| `DB_USER` | `neon_vault_app` | пользователь приложения |
| `DB_PASS` | `…` | пароль (в URL — URL-encoded) |
| `APP_DIR` | `/opt/neon-vault` | каталог проекта на сервере |
| `DOMAIN` | `games.example.com` | домен сайта |

> Пароль в `DATABASE_URL` кодируется как URL: `@` → `%40`, `:` → `%3A`,
> `/` → `%2F`. Если пароль содержит только буквы и цифры, кодировать не нужно.

---

## 0. Что должно быть на сервере

- PostgreSQL 16+ (в проекте проверено на 18);
- пакет `postgresql-contrib` (расширения `pg_trgm`, `pgcrypto`);
- Node.js 20+ и npm;
- открытый порт API (по умолчанию `3000`) или reverse proxy на него;
- для HTTPS — домен и сертификат (например, Certbot).

Проверка:

```bash
psql --version
node -v
npm -v
```

---

## 1. Создать базу и пользователя на вашем PostgreSQL

### Вариант А — свой сервер PostgreSQL

Подключитесь администратором (`postgres` или ваш суперпользователь):

```bash
psql -h "$DB_HOST" -p "$DB_PORT" -U postgres -d postgres
```

Выполните:

```sql
CREATE ROLE neon_vault_app LOGIN PASSWORD 'ЗАМЕНИТЕ_ПАРОЛЬ';
CREATE DATABASE neon_vault OWNER neon_vault_app;
```

Выйдите (`\q`). Дальше все действия — от `neon_vault_app`, ему достаточно быть
владельцем базы: расширения `pg_trgm` и `pgcrypto` в PostgreSQL 13+ являются
trusted и создаются владельцем БД.

Если ваш провайдер запрещает `CREATE DATABASE` или расширения, создайте базу
в панели провайдера, а расширения включите администратором:

```bash
psql "$DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
psql "$DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;"
```

### Вариант Б — облачная БД (Neon, Supabase, RDS, Azure)

1. Создайте проект/базу в панели провайдера.
2. Скопируйте **direct connection string** (не pooled, если провайдер
   предупреждает о DDL через pooler).
3. Ничего вручную не создавайте: строка уже содержит базу и пользователя.
4. В `.env` укажите `DATABASE_SSL=true` — облачные БД обычно требуют TLS.

Проверка подключения:

```bash
export DATABASE_URL='postgresql://neon_vault_app:ПАРОЛЬ@db.example.com:5432/neon_vault'
psql "$DATABASE_URL" -c "select current_database(), current_user, version();"
```

---

## 2. Применить схему

Из каталога проекта:

```bash
cd "$APP_DIR"

# именно этот файл создаёт схему, таблицы, индексы, функции, триггер и view
psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -v schema=neon_vault -f db/schema.sql
```

Скрипт сам выполняет `CREATE EXTENSION IF NOT EXISTS pg_trgm/pgcrypto`.
Повторно применять его к уже настроенной базе нельзя — таблицы создаются без
`IF NOT EXISTS`. Для чистой переустановки есть `db/reset.sql` (см. п. 10).

### Проверить, что схема применилась

```bash
psql "$DATABASE_URL" -P pager=off -c "
select 'таблиц' as объект, count(*)::text as значение
from pg_tables where schemaname='neon_vault'
union all select 'расширений', count(*)::text from pg_extension
  where extname in ('pg_trgm','pgcrypto')
union all select 'триггеров', count(*)::text
  from pg_trigger t join pg_class c on c.oid=t.tgrelid
  join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='neon_vault' and not t.tgisinternal;"
```

Ожидается: **10 таблиц, 2 расширения, 3 триггера**
(`games_set_updated_at`, `reviews_set_updated_at`, `reviews_recalc_rating`).

Проверьте view и функцию пересчёта рейтинга:

```bash
psql "$DATABASE_URL" -c "select * from neon_vault.v_game_list limit 1;"   # пусто, если нет игр
psql "$DATABASE_URL" -c "select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'neon_vault';"
```

---

## 3. Решить: демо-данные или чистая база

### А. Демо-данные (для показа/курсовой)

```bash
psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -v schema=neon_vault -f db/seed.sql
```

Скрипт начинается с `TRUNCATE` и создаёт 24 игры, 78 отзывов, 6 пользователей.
**Не запускайте его на базе с реальными данными.** Демо-пароли
(`Admin12345` и т. д.) перечислены в [SETUP.md](SETUP.md) — перед публичным
доступом смените их или удалите демо-учётки.

### Б. Чистая база (рекомендуется для реального запуска)

Seed не запускать. Создайте первого администратора. Пароль сразу замените на
свой:

```bash
psql "$DATABASE_URL" -c "
insert into users (login, email, password_hash, role, avatar)
values ('admin', 'admin@example.com',
        crypt('ЗАМЕНИТЕ_НА_СИЛЬНЫЙ_ПАРОЛЬ', gen_salt('bf', 12)),
        'admin', null);"
```

`crypt`/`gen_salt` — из `pgcrypto`, поэтому расширение должно быть создано.
Дальше остальных пользователей можно заводить через интерфейс регистрации.

---

## 4. Настроить `.env` проекта

```bash
cd "$APP_DIR"
cp .env.example .env
chmod 600 .env
```

Минимально заполнить:

```dotenv
# Подключение к вашей БД — единственное место, где меняется строка
DATABASE_URL=postgresql://neon_vault_app:ПАРОЛЬ@db.example.com:5432/neon_vault
DATABASE_SSL=true            # false только для локальной БД без TLS
DB_SCHEMA=neon_vault         # схема проекта внутри базы

# Сессия: минимум 32 символа, сгенерируйте уникальный
JWT_SECRET=ЗАМЕНИТЕ_НА_СЛУЧАЙНЫЙ_СЕКРЕТ_МИНИМУМ_32_СИМВОЛА

NODE_ENV=production
PORT=3000
CLIENT_ORIGIN=https://games.example.com
COOKIE_SECURE=true           # только когда сайт работает по HTTPS
LOG_LEVEL=info
```

Сгенерировать секрет:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Проверьте, что сервер видит конфигурацию и подключается к БД:

```bash
cd "$APP_DIR/server"
node --input-type=module -e "import('./src/config/env.js').then(m => console.log(m.env.DATABASE_URL))"
```

Команда должна вывести вашу строку без ошибок валидации. Пароль в выводе не
печатайте в чат/логи.

> `server/.env` имеет приоритет над корневым `.env`. Не держите два разных
> `DATABASE_URL` — выберите один файл.

---

## 5. Установить зависимости и собрать клиент

```bash
cd "$APP_DIR"
npm ci                 # если lock-файл совпадает; иначе npm install
npm run build          # собирает client/dist
```

Проверка сборки:

```bash
test -f client/dist/index.html && echo "SPA собрана"
```

---

## 6. Запустить в production

Сервер Express сам раздаёт `client/dist` и делает history fallback, поэтому
отдельный веб-сервер для SPA не обязателен.

```bash
cd "$APP_DIR"
NODE_ENV=production node server/src/server.js
```

Проверка на сервере:

```bash
curl -s -o /dev/null -w "SPA: %{http_code}\n" http://127.0.0.1:3000/
curl -s -o /dev/null -w "API: %{http_code}\n" http://127.0.0.1:3000/api/home
curl -s -o /dev/null -w "CSV: %{http_code}\n" "http://127.0.0.1:3000/api/releases?format=csv"
```

Если `SPA: 404` — не собрана `client/dist` или запущен `NODE_ENV=development`.
Если `API: 500` — проверьте `DATABASE_URL`, SSL и права пользователя БД.

---

## 7. Постоянный запуск через systemd

Создайте `/etc/systemd/system/neon-vault.service` (пути и пользователя
замените):

```ini
[Unit]
Description=NEON VAULT API + SPA
After=network.target

[Service]
Type=simple
User=neonvault
WorkingDirectory=/opt/neon-vault
EnvironmentFile=/opt/neon-vault/.env
ExecStart=/usr/bin/node server/src/server.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now neon-vault
sudo systemctl status neon-vault --no-pager
journalctl -u neon-vault -n 50 --no-pager
```

`.env` должен быть доступен только пользователю сервиса (`chmod 600`,
владелец `neonvault`).

---

## 8. Домен, HTTPS и reverse proxy

API слушает `127.0.0.1:3000`; nginx проксирует домен на него.

`/etc/nginx/sites-available/neon-vault`:

```nginx
server {
    listen 80;
    server_name games.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/neon-vault /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d games.example.com
```

После включения HTTPS обязательно:

```dotenv
CLIENT_ORIGIN=https://games.example.com
COOKIE_SECURE=true
```

Перезапустите сервис: `sudo systemctl restart neon-vault`.

Если API вынесен на отдельный домен, при сборке клиента задайте
`client/.env`:

```dotenv
VITE_API_URL=https://api.games.example.com
```

и разрешите этот origin в `CLIENT_ORIGIN`.

---

## 9. Финальная проверка после развёртывания

1. `https://games.example.com/` открывается, обложки и шрифты загружаются.
2. Поиск и фильтры каталога отвечают без ошибок.
3. Вход администратором работает; cookie `nv_session` стоит `HttpOnly`.
4. Создание отзыва обновляет рейтинг игры (проверить на карточке).
5. Скрытие отзыва модератором уменьшает рейтинг, восстановление — возвращает.
6. CSV-экспорт отдаёт файл с BOM и `;`.
7. `curl -sI https://games.example.com/api/home | grep -i cache-control`
   показывает `public, max-age=60`; с авторизованной сессией — `no-store`.
8. В логах нет паролей, токенов и строки подключения.

---

## 10. Обновления, бэкап и откат

**Бэкап перед изменениями:**

```bash
pg_dump -Fc "$DATABASE_URL" -f "neon-vault-$(date +%F).dump"
```

**Полная переустановка схемы (разрушительно!):**

```bash
psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -v schema=neon_vault -f db/reset.sql
psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -v schema=neon_vault -f db/schema.sql
# seed только если нужны демо-данные:
# psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -v schema=neon_vault -f db/seed.sql
```

**Обновление кода:**

```bash
cd "$APP_DIR"
git pull                 # или заменить файлы
npm ci
npm run build
sudo systemctl restart neon-vault
```

**Откат БД:**

```bash
pg_restore --clean --if-exists -d "$DATABASE_URL" neon-vault-2026-12-17.dump
```

Никогда не запускайте `npm run db:reset` на рабочей базе: скрипт удаляет
таблицы.

---

## 11. Частые ошибки

| Симптом | Причина и решение |
| --- | --- |
| `extension "pg_trgm" is not available` | не установлен `postgresql-contrib`; поставьте пакет или включите расширение администратором |
| `permission denied to create extension` | владелец БД не может создать trusted-расширение; выполните `CREATE EXTENSION` суперпользователем |
| `password authentication failed` | неверный пользователь/пароль или URL-encoding пароля |
| `SSL required` / `server does not support SSL` | поставьте `DATABASE_SSL=true` для облачной БД и `false` для локальной |
| `connection refused` | неверный хост/порт, БД не слушает внешние подключения, firewall |
| `SPA: 404` в production | нет `client/dist` или `NODE_ENV` не `production` |
| `401` после входа | `COOKIE_SECURE=true` без HTTPS либо cookie блокируется прокси |
| `403 FORBIDDEN` на мутациях | клиент не отправил `X-Requested-With: XMLHttpRequest` (проверьте, что не переписан прокси) |
| `429 RATE_LIMITED` | сработал лимит; подождите минуту или настройте `rateLimit` под нагрузку |

---

## 12. Что прислать, если нужна помощь с вашей БД

Не присылайте пароль в открытом виде. Достаточно:

- хостинг БД (свой PostgreSQL / Neon / Supabase / RDS);
- версия PostgreSQL;
- есть ли ошибки при `psql "$DATABASE_URL" -v schema=neon_vault -f db/schema.sql`;
- работаете ли вы через pgAdmin (тогда см. [PGADMIN.md](PGADMIN.md));
- вывод проверки из п. 2 (объекты/триггеры);
- как запускаете: локально, VPS, Docker, PaaS.

По этим данным можно точечно поправить шаг, не трогая остальные.
