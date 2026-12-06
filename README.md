# Bomb Defuse API

A REST API for the Bomb Defuse game. Hosts build question sets and start games, players join a game with a six-digit code, and the Library Game Hub reads the results of finished games. Accounts log in with a school ID and a password and get a token.

Base URL (local): `http://localhost:3001/api/v1`

## Running it

```
npm install
copy .env.example .env   # then fill in your own values (see below)
npm run db:reset         # wipes the database, runs every migration and every seeder
npm run dev              # wait for: API listening on http://localhost:3001/api/v1
```

`.env` is never committed. Besides the database settings, it needs:

- `HUB_API_KEY`: the key the Library Game Hub sends in `X-Hub-Key`.
- `JWT_SECRET`: a long random text that signs the login tokens. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `JWT_EXPIRES_IN`: how long a token lasts (`1h`).
- `CORS_ORIGINS`: the web pages that may read the API's answers, separated by commas.

## Testing

The Postman collection is in the `postman` folder: **Bomb Defuse API - Week 12**, 71 requests. To run it against a fresh database:

1. `npm run db:reset`, then `npm run dev`.
2. In Postman, import the collection and set its `hubKey` variable to the value of `HUB_API_KEY` in your `.env`. The demo password is already in the `demoPassword` variable, and `baseUrl` points to `http://localhost:3001/api/v1`.
3. Choose **Run**, make sure all 71 requests are ticked, and click **Start run**. The folder **Log in (run this folder first)** saves a token for each demo account, and every other request sends one.

A clean run shows 145 tests passed and 0 failed. The collection registers new accounts, so run `npm run db:reset` again before every run.

The course check can also run on your computer: `node scripts/ci-check.js`.

## Demo accounts

Every demo account has the same password: `keyn123`. It is for demo data only and is never used for a real account.

| School ID | Name | Role |
|---|---|---|
| 2099-0001 | Demo Host One | HOST |
| 2099-0002 | Demo Host Two | HOST |
| 2099-0003 | Demo Admin | ADMIN |
| 2099-1001 | Demo Player One | PLAYER |
| 2099-1002 | Demo Player Two | PLAYER |
| 2099-1003 | Demo Player Three | PLAYER |

The seed data also has a few Week 10 accounts without a school ID. Nobody can log in as them.

Log in with `POST /api/v1/auth/login` and send the token as `Authorization: Bearer <token>`.

## Authentication

Every account logs in with a school ID and a password. The login answers with a token, and the caller sends it in every later request:

```
Authorization: Bearer <token>
```

- **Passwords** are stored only as bcrypt hashes. No answer of the API ever contains a password or its hash.
- **A token** is a signed JWT that lasts as long as `JWT_EXPIRES_IN` (one hour). A missing header means nobody is signed in: endpoints that need a user answer `401 AUTH_REQUIRED`. A token that is changed, expired, or belongs to a removed account answers `401 INVALID_TOKEN`, on every endpoint.
- **The role** is read from the database on every request, so a changed role counts at once.
- **The Week 11 header `X-Demo-User` no longer identifies anyone.** It is ignored, so a request that only sends it is a request from nobody.
- **Wrong role:** an account that is signed in but not allowed to do something gets `403 FORBIDDEN`.

Roles: `PLAYER`, `HOST` and `ADMIN`. A `HOST` builds question sets and starts games. An `ADMIN` can do anything a host can do on someone else's data, and is the only role that lists accounts and changes roles.

The Library Game Hub is not a user. It authenticates with a key in the `X-Hub-Key` header (see `/results`).

## Endpoints

| Method | Path | Who may call it |
|---|---|---|
| GET | `/health` | Anyone |
| GET | `/game-info` | Anyone |
| GET | `/results` | The Library Game Hub only (`X-Hub-Key` header) |
| POST | `/auth/register` | Anyone |
| POST | `/auth/login` | Anyone |
| GET | `/auth/me` | Any signed-in user |
| GET | `/users` | ADMIN only |
| PATCH | `/users/:id/role` | ADMIN only |
| GET | `/question-sets` | HOST or ADMIN |
| POST | `/question-sets` | HOST or ADMIN |
| GET | `/question-sets/:id` | HOST or ADMIN |
| PATCH | `/question-sets/:id` | HOST or ADMIN, and only the owner of the set (or ADMIN) |
| DELETE | `/question-sets/:id` | HOST or ADMIN, and only the owner of the set (or ADMIN) |
| POST | `/sessions` | HOST or ADMIN |
| GET | `/sessions/:code` | Anyone |
| PATCH | `/sessions/:code` | HOST or ADMIN, and only the host who started the game (or ADMIN) |
| POST | `/sessions/:code/players` | Any signed-in user |
| GET | `/sessions/:code/players` | Anyone |

### Accounts and login

- `POST /auth/register` creates an account. The body has `school_id` (four digits, a hyphen, four digits, such as `2099-1001`), `full_name` (2 to 100 characters), `email` and `password` (8 to 72 characters, with a letter and a number). Success: `201` with `{ "user": { ... } }`.
  - A new account is **always a `PLAYER`**. A `role` in the body is ignored, so nobody can register as an admin.
  - A school ID that exists gives `409 SCHOOL_ID_TAKEN`. An email that exists gives `409 EMAIL_TAKEN`. A field that is missing or wrong gives `400 VALIDATION_FAILED`.
- `POST /auth/login` takes `school_id` and `password`. Success: `200` with `{ "token": "...", "token_type": "Bearer", "expires_in": 3600, "user": { ... } }`.
  - A wrong password and a school ID that has no account give **the same** `401 INVALID_CREDENTIALS`, with the same message, so the login cannot be used to find out which school IDs exist.
  - A missing field gives `400 VALIDATION_FAILED`.
- `GET /auth/me` answers `200` with `{ "user": { ... } }` for the account that owns the token.
- An account in an answer shows `id`, `school_id`, `full_name`, `email`, `role` and `created_at`.

### Accounts, for admins

- `GET /users` lists every account. Success: `200`, an array.
- `PATCH /users/:id/role` changes the role of an account. The body is `{ "role": "PLAYER" }`, `"HOST"` or `"ADMIN"`. Success: `200` with `{ "user": { ... } }`.
  - An admin cannot change **their own** role: `409 CANNOT_CHANGE_OWN_ROLE`. This way the last admin can never lock everyone out.
  - An unknown id gives `404 USER_NOT_FOUND`. A role that is not one of the three gives `400 VALIDATION_FAILED`.
- Anyone who is not an admin gets `403 FORBIDDEN`, and nobody gets `401 AUTH_REQUIRED`.

### Question sets

- `POST /question-sets` creates a set owned by the caller. Success: `201`.
- `GET /question-sets` lists the caller's sets. `GET /question-sets/:id` reads one.
- `PATCH /question-sets/:id` updates a set. A body with nothing to change is rejected with `400 VALIDATION_FAILED`. A set that belongs to another host gives `403 FORBIDDEN`.
- `DELETE /question-sets/:id` deletes a set. Success: `204`. A set that a game has used cannot be deleted: `409 QUESTION_SET_IN_USE`.
- An unknown id gives `404 QUESTION_SET_NOT_FOUND`. An id that is not a number gives `400 VALIDATION_FAILED`.

### Game sessions

- `POST /sessions` starts a game from a question set. The body names the `question_set_id`. The set must exist (`404 QUESTION_SET_NOT_FOUND`) and belong to the caller or an admin (`403 FORBIDDEN`). The caller becomes the host, a random six-digit join code is generated, and the game starts in the `LOBBY` status. Success: `201`.
- `GET /sessions/:code` reads a game by its code. The code must be six digits (`400 VALIDATION_FAILED`). An unknown code gives `404 SESSION_NOT_FOUND`.
- `PATCH /sessions/:code` changes the status of a game (see the status rules below).

**Status rules.** Status only moves forward:

| From | May become |
|---|---|
| `LOBBY` | `RUNNING` or `CLOSED` |
| `RUNNING` | `CLOSED` |
| `CLOSED` | nothing |

Any other change gives `409 INVALID_STATUS_CHANGE`. An unknown status value gives `400 VALIDATION_FAILED`. `started_at` is recorded when the game becomes `RUNNING`, and `ended_at` when it becomes `CLOSED`. A game closed straight from the lobby has an `ended_at` but no `started_at`.

### Players

- `POST /sessions/:code/players` joins a game with a `nickname`. A new seat gives `201` and starts at score 0.
- Joining again as the same user returns the same seat with `200` (a rejoin). This also works while the game is running.
- A new player cannot join a game that is no longer in the lobby: `409 SESSION_NOT_JOINABLE`.
- A nickname already used in that game gives `409 NICKNAME_TAKEN`. A nickname that is too short gives `400 VALIDATION_FAILED`.
- A user who is already in another unfinished game gets `409 ALREADY_IN_GAME`. After the game is closed, the user may join a new one.
- `GET /sessions/:code/players` lists the players of a game.

### Results (Library Game Hub)

`GET /results` returns the finished games and how each player did. Send the key in a header:

```
X-Hub-Key: <the value of HUB_API_KEY in .env>
```

A missing or wrong key gives `401 HUB_KEY_REQUIRED`. Results are never public, because XP is exchanged for library services.

Optional query parameter: `since` (an ISO date-time such as `2026-12-01T00:00:00Z`). When given, only games that ended **after** that time are returned.

Response shape:

```json
{
  "game": "bomb-defuse",
  "developer": "keyn-art",
  "generated_at": "2026-12-01T11:22:39.620Z",
  "results": [
    {
      "session_code": "891062",
      "started_at": "2026-12-01T06:56:48.083Z",
      "ended_at": "2026-12-01T06:56:48.980Z",
      "players": [
        { "school_id": "2099-1002", "nickname": "Bea", "score": 0, "completed": false }
      ]
    }
  ]
}
```

#### Rule for "completed"

- A game is **finished** when its status is `CLOSED`. Only finished games appear in `/results`.
- A player **completed** the game when they answered **every question** in the game's question set. A set with no questions never counts as completed.
- `school_id` comes from the user's school ID. If the user has none, their username is used instead.

## Errors

Every error uses the same shape:

```json
{ "error": { "code": "VALIDATION_FAILED", "message": "..." } }
```

| Status | Codes |
|---|---|
| 400 | `VALIDATION_FAILED`, `INVALID_JSON` |
| 401 | `AUTH_REQUIRED`, `INVALID_TOKEN`, `INVALID_CREDENTIALS`, `HUB_KEY_REQUIRED` |
| 403 | `FORBIDDEN` |
| 404 | `QUESTION_SET_NOT_FOUND`, `SESSION_NOT_FOUND`, `USER_NOT_FOUND` |
| 409 | `INVALID_STATUS_CHANGE`, `SESSION_NOT_JOINABLE`, `NICKNAME_TAKEN`, `ALREADY_IN_GAME`, `QUESTION_SET_IN_USE`, `JOIN_CODE_TAKEN`, `SCHOOL_ID_TAKEN`, `EMAIL_TAKEN`, `CANNOT_CHANGE_OWN_ROLE` |
