# Bomb Defuse API

![CS 313 check](https://github.com/keyn-art/Bomb-Defuse-API/actions/workflows/check.yml/badge.svg)

A REST API for the Bomb Defuse game. Hosts build question sets and start games, players join a game with a six-digit code, and the Library Game Hub reads the results of finished games. Accounts log in with a school ID and a password and get a token. Hosts can add questions with choices to a set, and a picture to its cover. A game is played question by question: the server shows the question, times each answer, scores it, and keeps a leaderboard.

Base URL (local): `http://localhost:3001/api/v1`

Live API: https://bomb-defuse-keyn.onrender.com/api/v1

API documentation: https://bomb-defuse-keyn.onrender.com/api/v1/docs/

## Portfolio and handoff

- [Technical specification](docs/technical-spec.md)
- [Data dictionary](docs/data-dictionary.md)
- [Generated API reference](docs/api-reference.md)
- [User guide](docs/user-guide.md)
- [SE2 frontend handoff](docs/se2-handoff.md)
- [Design diagrams](docs/diagrams/)

## Running it

```
npm install
copy .env.example .env   # then fill in your own values (see below)
npm run db:reset         # wipes the database, runs every migration and every seeder
npm run dev              # wait for: API listening on http://localhost:3001/api/v1
```

`.env` is never committed. Besides the database settings (on a server, one `DATABASE_URL` replaces them, see Deploying), it needs:

- `HUB_API_KEY`: the key the Library Game Hub sends in `X-Hub-Key`.
- `JWT_SECRET`: a long random text that signs the login tokens. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `JWT_EXPIRES_IN`: how long a token lasts (`1h`).
- `CORS_ORIGINS`: the web pages that may read the API's answers, separated by commas.

## Testing

The Postman collection is in the `postman` folder: **Bomb Defuse API - Week 12**, 129 requests in seven folders (Log in, Accounts, Question sets, Sessions and players, Results, Question bank, Play a whole game). To run it against a fresh database:

1. `npm run db:reset`, then `npm run dev`.
2. In Postman, import the collection and set its `hubKey` variable to the value of `HUB_API_KEY` in your `.env`. The demo password is already in the `demoPassword` variable, and `baseUrl` points to `http://localhost:3001/api/v1`.
3. The upload requests send the files in `postman/fixtures/`. In the Postman app, set **Settings > General > Working directory** to the project folder so it finds them.
4. Choose **Run**, make sure all 129 requests are ticked, and click **Start run**. The folder **Log in (run this folder first)** saves a token for each demo account, and every other request sends one.

For Newman, the collection's `hubKey` defaults to the local example key `dev-hub-key`, matching `.env.example`. If you changed `HUB_API_KEY` in `.env`, pass the same local value with `--env-var "hubKey=your-local-HUB_API_KEY"` when running Newman; do not save a real key in the collection.

A clean run shows 254 tests passed and 0 failed. The folder **Play a whole game** plays a complete game, from two players joining to the Hub reading the finished game in `/results`. The collection registers new accounts and creates sets, so run `npm run db:reset` again before every run.

The course check runs the same collection with newman, on its own fresh database: `node scripts/ci-check.js`.

For the localhost smoke flow in the test report, import `postman/Bomb Defuse API - Local Smoke.postman_collection.json` and run the whole collection, or use:

```
npx newman run "postman/Bomb Defuse API - Local Smoke.postman_collection.json"
```

Start the API first with `npm run dev`. The collection checks health, game info, admin promotion, a two-player game, and Hub results. It creates a smoke account, set, and game on each run; use only with localhost. The `hubKey` default matches `.env.example`; override it in Postman if your local `HUB_API_KEY` is different.

## Running the tests

```
npm test                # 50 tests
npm run test:coverage   # the same, with a coverage summary (86.22% of the lines in src/)
```

The tests run on their **own** database, `<DB_NAME>_test` (for example `bomb_defuse_test`). It is created and rebuilt before every run, so your own data is never touched. In test mode the API ignores `DATABASE_URL`, so a test can never reach a live database.

| Kind | Files | What they prove |
|---|---|---|
| Unit tests | `tests/unit/scoring.test.js`, `tests/unit/play.service.test.js`, `tests/unit/example.results.service.test.js` | The rules alone: scoring, the answer checks, the ranks. `play.service.test.js` replaces the repositories with fakes (`jest.mock`), so no database is used. |
| HTTP tests | `tests/api/accounts.api.test.js`, `tests/api/gameplay.api.test.js`, `tests/api/example.hub.api.test.js` | A real request through the whole app (supertest): accounts and tokens, the question bank, a whole game, the Hub endpoints and CORS. |

## Deploying

The API runs on Render: `render.yaml` describes one web service and one PostgreSQL database. The settings are typed in the Render dashboard, never written in a file.

| Setting | Meaning |
|---|---|
| `DATABASE_URL` | The database address, filled in by Render. It replaces the five `DB_` settings. |
| `DB_SSL` | `true` when the database wants an encrypted connection. |
| `JWT_SECRET` | Signs the tokens. Render makes a random one. |
| `HUB_API_KEY` | The key the Library Game Hub sends in `X-Hub-Key`. |
| `CORS_ORIGINS` | The web pages that may read the answers, separated by commas. |
| `ADMIN_SCHOOL_ID`, `ADMIN_PASSWORD` | The first administrator (the password needs 12 characters or more). |

`npm run start:render` starts the server: it runs the migrations, creates the first administrator if that account does not exist, and starts the API. `/api/v1/health` is the health check.

### Deploying to Render

1. Sign in to render.com with GitHub, choose New, then Blueprint, and pick this repository.
2. Type the four values Render asks for: `HUB_API_KEY` (a long random key), `CORS_ORIGINS`, `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` (12 characters or more). They are never written in a file.
3. Apply. Render builds the web service `bomb-defuse-keyn` and the database `bomb-defuse-keyn-db` from `render.yaml`, then runs `npm run start:render`.
4. Open `/api/v1/health`. It must answer `"database": "up"`.
5. Log in as the admin, register a host and two players, promote the host, and play a short game to check the live API.

Limits of the free plan: the service sleeps after 15 minutes without requests and takes about a minute to wake up, so open `/api/v1/health` first. The free database expires 30 days after it was created (about January 13, 2027). Uploaded cover pictures vanish when the service restarts, because there is no disk.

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
| PUT | `/question-sets/:id/cover` | HOST or ADMIN, and only the owner of the set (or ADMIN) |
| GET | `/question-sets/:id/questions` | HOST or ADMIN, and only the owner of the set (or ADMIN) |
| POST | `/question-sets/:id/questions` | HOST or ADMIN, and only the owner of the set (or ADMIN) |
| PATCH | `/question-sets/:id/questions/:questionId` | HOST or ADMIN, and only the owner of the set (or ADMIN) |
| DELETE | `/question-sets/:id/questions/:questionId` | HOST or ADMIN, and only the owner of the set (or ADMIN) |
| POST | `/sessions` | HOST or ADMIN |
| GET | `/sessions/:code` | Anyone |
| PATCH | `/sessions/:code` | HOST or ADMIN, and only the host who started the game (or ADMIN) |
| POST | `/sessions/:code/players` | Any signed-in user |
| GET | `/sessions/:code/players` | Anyone |
| GET | `/sessions/:code/question` | Any signed-in user |
| POST | `/sessions/:code/answers` | A signed-in user who has a seat in the game |
| GET | `/sessions/:code/leaderboard` | Anyone |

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
- `GET /question-sets` lists the caller's sets (an admin sees every set), one page at a time (see Lists). `GET /question-sets/:id` reads one. With `?include=questions`, the set comes with its questions and their choices, loaded in one query. Any other value of `include` gives `400 VALIDATION_FAILED`.
- `PATCH /question-sets/:id` updates a set. A body with nothing to change is rejected with `400 VALIDATION_FAILED`. A set that belongs to another host gives `403 FORBIDDEN`.
- `DELETE /question-sets/:id` deletes a set. Success: `204`. A set that a game has used cannot be deleted: `409 QUESTION_SET_IN_USE`.
- An unknown id gives `404 QUESTION_SET_NOT_FOUND`. An id that is not a number gives `400 VALIDATION_FAILED`.

### Lists

`GET /question-sets` and `GET /question-sets/:id/questions` answer in one envelope:

```json
{ "data": [ ... ], "meta": { "page": 1, "limit": 10, "total": 23, "pages": 3 } }
```

| Query | Meaning |
|---|---|
| `page` | Which page, from 1 (default 1) |
| `limit` | Rows per page, 1 to 50 (default 10) |
| `sort` | A column on the allowed list: `id` or `title` for sets, `id` or `text` for questions |
| `order` | `asc` (default) or `desc` |
| `q` | A search word (at most 100 characters), matched anywhere in the title or the question text, ignoring case |

A value that is not allowed (`sort=password`, `limit=500`) gives `400 VALIDATION_FAILED`. A search with no match is still `200`, with an empty `data` and `total` 0.

### Questions and choices

A question belongs to a set and has 2 to 4 choices. Only the owner of the set (or an admin) may list, add, edit or delete its questions.

- `POST /question-sets/:id/questions` takes `question_text` (3 to 300 characters) and `choices`, a list of `{ "choice_text": "Red", "is_correct": false }` (text 1 to 120 characters). **Exactly one** choice must have `is_correct: true`, or the answer is `400 VALIDATION_FAILED`. The server sets the positions (`choice_index` 0, 1, 2 ...) and the question's `correct_index`. The question and its choices are saved in one transaction, so both are saved or neither is. Success: `201`.
- `GET /question-sets/:id/questions` lists the questions of the set, with their choices (see Lists).
- `PATCH /question-sets/:id/questions/:questionId` changes `question_text`, `choices`, or both. At least one must be sent. New `choices` replace the old ones.
- `DELETE /question-sets/:id/questions/:questionId` deletes a question and its choices. Success: `204`.
- A set that a game has used is **frozen**: adding, editing or deleting a question gives `409 QUESTION_SET_IN_USE`, so a game that was played can still be explained later.
- A question that is not in this set gives `404 QUESTION_NOT_FOUND`.

### Cover picture

`PUT /question-sets/:id/cover` sets the picture of a set. Send `multipart/form-data` with one file in the field `cover`.

- Only a PNG or JPEG, at most 1 MB.
- The server chooses the file name (`set-<id>-<random>.png`), never the client. The file goes to `uploads/covers`, only its name is stored in `question_sets.cover_file`, and the answer shows `cover_url`, such as `/uploads/covers/set-3-4f2c....png`. That address serves the picture.
- A new cover replaces the old one, and the old file is deleted.
- Errors: `400 INVALID_FILE_TYPE` (not a PNG or JPEG), `400 COVER_REQUIRED` (no file), `400 INVALID_UPLOAD` (more than one file), `413 FILE_TOO_LARGE` (over 1 MB), `403 FORBIDDEN` (another host's set), `404 QUESTION_SET_NOT_FOUND`.

### Game sessions

- `POST /sessions` starts a game from a question set. The body names the `question_set_id`. The set must exist (`404 QUESTION_SET_NOT_FOUND`) and belong to the caller or an admin (`403 FORBIDDEN`). The caller becomes the host, a random six-digit join code is generated, and the game starts in the `LOBBY` status. Success: `201`.
- `GET /sessions/:code` reads a game by its code. The code must be six digits (`400 VALIDATION_FAILED`). An unknown code gives `404 SESSION_NOT_FOUND`.
- `PATCH /sessions/:code` changes the status of a game, or moves it to the next question (see the status rules and Playing a game below). The body holds **exactly one** of `status` and `current_position`, or the answer is `400 VALIDATION_FAILED`.

**Status rules.** Status only moves forward:

| From | May become |
|---|---|
| `LOBBY` | `RUNNING` or `CLOSED` |
| `RUNNING` | `CLOSED` |
| `CLOSED` | nothing |

Any other change gives `409 INVALID_STATUS_CHANGE`. An unknown status value gives `400 VALIDATION_FAILED`. `started_at` is recorded when the game becomes `RUNNING`, and `ended_at` when it becomes `CLOSED`. A game that becomes `RUNNING` is on question 1 (`current_position` 1), and the server starts the clock for it. A game closed straight from the lobby has an `ended_at` but no `started_at`.

### Players

- `POST /sessions/:code/players` joins a game with a `nickname`. A new seat gives `201` and starts at score 0.
- Joining again as the same user returns the same seat with `200` (a rejoin). This also works while the game is running.
- A new player cannot join a game that is no longer in the lobby: `409 SESSION_NOT_JOINABLE`.
- A nickname already used in that game gives `409 NICKNAME_TAKEN`. A nickname that is too short gives `400 VALIDATION_FAILED`.
- A user who is already in another unfinished game gets `409 ALREADY_IN_GAME`. After the game is closed, the user may join a new one.
- `GET /sessions/:code/players` lists the players of a game.

### Playing a game

A game is played one question at a time. The server owns the clock, the points and the order, and a client never chooses them.

- **Next question.** The host sends `PATCH /sessions/:code` with `{ "current_position": 2 }`. Only the **next** question is allowed (`409 NOT_NEXT_QUESTION`), never one past the last (`409 NO_MORE_QUESTIONS`), and only while the game is running (`409 GAME_NOT_RUNNING`). The server restarts the clock for the new question.
- **Read the question.** `GET /sessions/:code/question` answers with `id`, `position`, `total`, `question_text`, the `choices` (`id`, `choice_index`, `choice_text`), `question_started_at` and `time_limit_seconds` (20). It **never** shows which choice is correct. A game that is not running gives `409 GAME_NOT_RUNNING`.
- **Answer.** `POST /sessions/:code/answers` takes only `question_id` and `choice_id`. The checks run in this order, and the first "no" decides: the game is running (`409 GAME_NOT_RUNNING`), the caller has a seat (`403 FORBIDDEN`), it is the current question (`409 NOT_CURRENT_QUESTION`), the choice belongs to that question (`400 CHOICE_NOT_IN_QUESTION`). A missing id gives `400 VALIDATION_FAILED`. Success: `201` with `question_id`, `choice_id`, `correct`, `points` and the player's new `score`.
- **One answer per question.** A second answer to the same question gives `409 ALREADY_ANSWERED`. The database rule (UNIQUE on player and question) decides, so two requests at the same moment cannot both count. The answer and the new score are saved in one transaction.
- **Points.** The server measures the time from `question_started_at`:

```
correct and on time:  points = round(1000 × (1 − elapsed / (2 × limit)))
wrong or late:        points = 0           (limit = 20 seconds)
```

  For example, a correct answer after 10 seconds scores 750, and one after 0 seconds scores 1000. An answer after the limit scores 0.
- **Leaderboard.** `GET /sessions/:code/leaderboard?limit=5` answers `{ "data": [ { "rank": 1, "nickname": "Rina", "score": 1996 } ], "meta": { ... } }`. `limit` is 1 to 50 (default 10). Players with the same score share a rank (1, 2, 2, 4).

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
| 400 | `VALIDATION_FAILED`, `INVALID_JSON`, `INVALID_FILE_TYPE`, `COVER_REQUIRED`, `INVALID_UPLOAD`, `CHOICE_NOT_IN_QUESTION` |
| 401 | `AUTH_REQUIRED`, `INVALID_TOKEN`, `INVALID_CREDENTIALS`, `HUB_KEY_REQUIRED` |
| 403 | `FORBIDDEN` |
| 404 | `QUESTION_SET_NOT_FOUND`, `QUESTION_NOT_FOUND`, `SESSION_NOT_FOUND`, `USER_NOT_FOUND` |
| 409 | `INVALID_STATUS_CHANGE`, `SESSION_NOT_JOINABLE`, `NICKNAME_TAKEN`, `ALREADY_IN_GAME`, `QUESTION_SET_IN_USE`, `JOIN_CODE_TAKEN`, `SCHOOL_ID_TAKEN`, `EMAIL_TAKEN`, `CANNOT_CHANGE_OWN_ROLE`, `GAME_NOT_RUNNING`, `NOT_CURRENT_QUESTION`, `NOT_NEXT_QUESTION`, `NO_MORE_QUESTIONS`, `ALREADY_ANSWERED` |
| 413 | `FILE_TOO_LARGE` |
