# NEON VAULT — контракт REST API

Базовый путь: `/api`. Формат — JSON UTF-8, поля `camelCase`. Даты — ISO 8601
(`2026-03-12`, `2026-03-12T14:30:00.000Z`). Все мутации требуют заголовка
`X-Requested-With: XMLHttpRequest`, иначе `403 FORBIDDEN`.

## Аутентификация

- `POST /api/auth/register` `{login,email,password,passwordConfirm}` → `201 {user}`,
  cookie `nv_session`; `409 LOGIN_TAKEN` / `EMAIL_TAKEN`; `422` с полями.
- `POST /api/auth/login` `{login,password}` — логин или e-mail без учёта регистра →
  `200 {user}`; `401 INVALID_CREDENTIALS` «Неверный логин или пароль».
- `POST /api/auth/logout` → `204`, cookie очищена.
- `GET /api/auth/me` → `200 {user}` или `401 AUTH_REQUIRED`.

Cookie: `httpOnly`, `SameSite=Lax`, `path=/`, 7 дней, `Secure` при
`COOKIE_SECURE=true` (по умолчанию в production).

## DTO

`User`:

```json
{"id":1,"login":"matvei","email":"matvei@example.com","role":"user","avatar":"/assets/avatars/avatar-1.png","registeredAt":"2025-01-10T00:00:00.000Z"}
```

`GameCard`:

```json
{"id":12,"slug":"hollow-requiem","title":"Hollow Requiem","year":2026,"coverUrl":"/assets/games/hollow-requiem.png","rating":4.7,"reviewsCount":1240,"genres":[{"id":1,"name":"Экшен-RPG"}]}
```

`Review`:

```json
{"id":501,"rating":5,"text":"Шедевр на все времена.","publishedAt":"2026-02-12T14:30:00.000Z","status":"published","author":{"id":1,"login":"matvei","avatar":null},"game":{"id":12,"slug":"hollow-requiem","title":"Hollow Requiem"},"isOwn":false,"canModerate":false,"moderationReason":null}
```

`Review` в списке модерации дополнительно содержит `moderatedBy` и
`moderatedAt`. `games.rating` пересчитывается триггером БД, в API не
редактируется.

## Публичные эндпоинты

Все перечисленные `GET` кэшируются `Cache-Control: public, max-age=60`; при
наличии сессии ответ — `private, no-store`.

### `GET /api/home`

`{featured, top, new, discussed, genres}`.

- `featured` — вышедшая игра (`release_date <= CURRENT_DATE`) с лучшей сортировкой
  `rating desc, reviewsCount desc, release_date desc`; если вышедших нет — самая
  поздняя по дате; если игр нет — `null`.
- `top` — 10 вышедших по той же сортировке.
- `new` — 4 последних вышедших (`release_date desc`).
- `discussed` — 4 игры с наибольшим числом опубликованных отзывов.
- `genres` — до 8 жанров `{id,name,gamesCount}` по всем играм.

### `GET /api/games`

Параметры: `q`, `genre`, `platform`, `yearFrom`, `yearTo`, `ratingMin`,
`developer`, `publisher`, `sort`, `page`, `perPage`.

| Параметр | Правило |
| --- | --- |
| `q` | 2–80 символов после trim; токены по AND; `ё→е`; поиск по title, разработчику, издателю, жанру, платформе; ILIKE |
| `genre`,`platform`,`developer`,`publisher` | числовой ID; некорректный игнорируется |
| `yearFrom`,`yearTo` | 1950–2100; некорректный игнорируется; при from>to меняются местами |
| `ratingMin` | 0–5 |
| `sort` | `rating` (по умолчанию), `newest`, `title`, `reviews`; неизвестное → `rating` |
| `page` | ≥ 1, по умолчанию 1 |
| `perPage` | 1–60, по умолчанию 24 |

Ответ: `{items:[GameCard],page,perPage,total,totalPages}`.

### `GET /api/games/:key`

`:key` — slug или числовой id. Ответ — `GameDetail` (все поля `GameCard` плюс
`releaseDate`, `description`, `trailerUrl`, `developer`, `publisher`, `platforms`,
`requirements`, `ratingDistribution`) и `myReview`, `canReview`. `requirements`
бывает `null`, если наборы не заданы; `ratingDistribution` — `{"1":0,...,"5":0}`.
`404 NOT_FOUND`, если игры нет.

### `GET /api/games/:key/reviews`

`sort=newest|oldest|highest|lowest` (по умолчанию `newest`), `page`,
`perPage` (по умолчанию 10). Публично видны только `published`; автор получает
свой скрытый отзыв в `myReview`, но не в общем списке.

Ответ: `{items,page,perPage,total,totalPages,myReview}`.

### `GET /api/games/:key/similar`

До 4 `GameCard` по числу общих жанров, затем по рейтингу; текущая исключена.
Если общих жанров нет — топ по рейтингу.

### `GET /api/top?genre=`

До 10 вышедших игр; сортировка `rating desc, reviewsCount desc, releaseDate desc,
title asc`. Неизвестный жанр → пустой список.

### `GET /api/releases?yearFrom&yearTo&genre&format=json|csv`

```json
{"groups":[{"year":2026,"items":[{"id":12,"slug":"hollow-requiem","title":"Hollow Requiem","releaseDate":"2026-03-12","rating":4.7,"developer":"Iron Lantern","publisher":"NeonVault Labs"}]}],"summary":{"games":8,"yearFrom":2026,"yearTo":2026},"total":8}
```

Группы по годам по убыванию. `format=csv` — `text/csv; charset=utf-8`, UTF-8 BOM,
разделитель `;`, колонки `Дата;Игра;Разработчик;Издатель;Рейтинг`, имя файла
`neon-vault-releases-YYYY-MM-DD.csv` в `Content-Disposition`.

### `GET /api/developers/:id` и `/api/publishers/:id`

```json
{"company":{"id":3,"name":"Iron Lantern","country":"Польша","website":"https://example.com","gamesCount":12,"avgRating":4.3},"games":[GameCard]}
```

Игры — по `releaseDate desc`. `404`, если компании нет.

### `GET /api/meta/filters`

```json
{"genres":[{"id":1,"name":"Экшен-RPG","gamesCount":42}],"platforms":[...],"years":{"min":2019,"max":2026},"developers":[{"id":3,"name":"Iron Lantern"}],"publishers":[{"id":5,"name":"NeonVault Labs"}]}
```

### `GET /api/search/suggest?q=`

До 5 `{id,slug,title,year,coverUrl,rating}` + `total`. Меньше 2 символов —
`{items:[],total:0}`. Ранжирование: точное название, начало названия, вхождение,
затем рейтинг.

## Профиль и отзывы

- `PATCH /api/users/me` `{email?,avatar?}` → `200 {user}`; `409 EMAIL_TAKEN`.
  Аватар — `http(s)://` или `/...`.
- `PATCH /api/users/me/password` `{currentPassword,newPassword,newPasswordConfirm}`
  → `204`; неверный текущий — `422` с полем `currentPassword`.
- `GET /api/users/me/reviews` → `{items}`; у каждого отзыва `game`
  (`id,slug,title,coverUrl,year`), `status`, `moderationReason`.
- `POST /api/games/:id/reviews` `{rating,text}` → `201 {review,game}`;
  `review` — свежий отзыв, `game` — `{id,rating,reviewsCount}` после пересчёта
  триггером; `409 REVIEW_EXISTS`; `422` поля.
- `PATCH /api/reviews/:id` `{rating?,text?}` — только автор (`403`), `404` если нет
  → `200 {review}`.
- `DELETE /api/reviews/:id` — только автор → `204`.

## Модерация

Доступ: `moderator` или `admin` (админ наследует права модератора).

- `GET /api/moderation/reviews?status=published|hidden|all&q&page&perPage`
  (по умолчанию `perPage=20`) → `{items,page,perPage,total,totalPages}`; `q`
  ищет по названию игры и логину автора.
- `POST /api/moderation/reviews/:id/hide` `{reason}` (3–300) → `200 {review}`;
  `409 CONFLICT`, если уже скрыт.
- `POST /api/moderation/reviews/:id/restore` → `200 {review}`, очищает
  `moderationReason`, `moderatedBy`, `moderatedAt`.

Скрытие и восстановление пересчитывают рейтинг игры триггером в той же
транзакции; скрытый отзыв исчезает из публичного списка, но виден автору в
профиле.

## Админка

Доступ: только `admin`. Списки — `page/perPage` (по умолчанию 20), `q`, `sort`.

- `GET /api/admin/summary` → `{games,genres,platforms,developers,publishers,users,reviews,hiddenReviews}`.
- `GET/POST /api/admin/games`; `GET/PATCH/DELETE /api/admin/games/:id`.
  Список игры: `id,title,slug,releaseDate,developer{id,name},publisher{id,name},rating,reviewsCount,coverUrl`.
  Форма (`GET :id`): `title,slug,releaseDate,description,trailerUrl,coverUrl,developerId,publisherId,genreIds[],platformIds[],requirements{minimum,recommended}`
  (+ `rating`, `reviewsCount` только для чтения).
  `POST/PATCH` принимают те же поля; slug 3–140 `^[a-z0-9-]+$` (уникальный,
  `409` при конфликте), дата 1950–2100, `genreIds/platformIds` — существующие id
  иначе `422`. `DELETE` → `204`, каскад требований, связей и отзывов.
- `GET/POST /api/admin/genres`; `GET/PATCH/DELETE /api/admin/genres/:id` —
  `{id,name,description,gamesCount}`.
- `GET/POST /api/admin/platforms`; `.../:id` —
  `{id,name,manufacturer,gamesCount}`.
- `GET/POST /api/admin/developers`; `.../:id` и `publishers` —
  `{id,name,country,website,gamesCount}`.
- `GET /api/admin/users` — `{id,login,email,role,avatar,registeredAt,reviewsCount}`.
- `PATCH /api/admin/users/:id/role` `{role}` → `200 {user}`;
  нельзя менять свою роль (`409`), нельзя понизить последнего админа (`409`).
- `DELETE /api/admin/users/:id` → `204`; нельзя удалить себя/последнего админа
  (`409`); отзывы удаляются каскадом, рейтинги пересчитываются триггером.

Нельзя удалить разработчика/издателя, у которых есть игры, и жанр/платформу со
связями — `409` с русским сообщением. Ошибки FK (`23503`) и UNIQUE (`23505`)
маппятся в `409`, SQL наружу не отдаётся.

## Ошибки

```json
{"error":{"code":"VALIDATION_ERROR","message":"Проверьте поля формы","fields":{"rating":"Поставьте оценку от 1 до 5"}}}
```

| Код | HTTP | Когда |
| --- | --- | --- |
| `AUTH_REQUIRED` | 401 | нет сессии / истекла |
| `INVALID_CREDENTIALS` | 401 | неверная пара логин-пароль |
| `FORBIDDEN` | 403 | роль, чужой отзыв, отсутствует CSRF-заголовок |
| `NOT_FOUND` | 404 | игры/отзыва/страницы нет |
| `VALIDATION_ERROR` | 422 | Zod-поля |
| `LOGIN_TAKEN`, `EMAIL_TAKEN`, `REVIEW_EXISTS` | 409 | конфликты |
| `CONFLICT` | 409 | FK/UNIQUE, повторное скрытие, защита аккаунтов |
| `RATE_LIMITED` | 429 | 10/мин login+register с IP, 5/мин отзывов с пользователя |
| `BAD_REQUEST` | 400 | некорректный JSON в теле |
| `PAYLOAD_TOO_LARGE` | 413 | тело больше 100 kb |
| `INTERNAL` | 500 | непредвиденная ошибка (детали только в логе) |

404 для несуществующего `/api/*` — JSON `NOT_FOUND`. В production не-/api
маршруты отдают `client/dist/index.html` (history fallback), если сборка есть.
