# Bomb Defuse API

A REST API for the Bomb Defuse game. Hosts build question sets and start games, players join a game with a six-digit code, and the Library Game Hub reads the results of finished games.

Base URL (local): `http://localhost:3001/api/v1`

## Running it

```
npm install
npm run db:reset     # wipes the database, runs every migration and the three seeders
npm run dev          # wait for: API listening on http://localhost:3001/api/v1
```

## Testing

The Postman collection is in the `postman` folder. To run it against a fresh database:

1. `npm run db:reset`, then `npm run dev`.
2. In Postman, open **Bomb Defuse API - Week 11**, choose **Run**, make sure all 43 requests are ticked, and click **Start run**.

A clean run shows 85 tests passed and 0 failed.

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

Log in with `POST /api/v1/auth/login` and send the token as `Authorization: Bearer <token>`.

## Authentication

**Temporary (Week 11).** Login is built in Week 12. Until then, the caller says who they are with a header holding their school ID:

```
X-Demo-User: 2099-0001
```

The API looks that school ID up in the users table and uses the account's role. A missing or unknown ID means nobody is signed in, so endpoints that need a user answer `401 AUTH_REQUIRED`. Anyone can type any ID, so this is **not security**. It only lets the endpoints be built and tested before login exists. Week 12 replaces it with a real token check, and the rest of the code stays the same. The API refuses to start in production while this stand-in is in place.

Endpoints that need a user reject anonymous callers with `401 AUTH_REQUIRED`, and callers with the wrong role with `403 FORBIDDEN`.

Roles: `HOST`, `ADMIN` (and signed-in players). An `ADMIN` can do anything a host can do on someone else's data.

The Library Game Hub is not a user. It authenticates with a key in the `X-Hub-Key` header (see `/results`).

## Endpoints

| Method | Path | Who may call it |
|---|---|---|
| GET | `/health` | Anyone |
| GET | `/game-info` | Anyone |
| GET | `/results` | The Library Game Hub only (`X-Hub-Key` header) |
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
| 401 | `AUTH_REQUIRED`, `HUB_KEY_REQUIRED` |
| 403 | `FORBIDDEN` |
| 404 | `QUESTION_SET_NOT_FOUND`, `SESSION_NOT_FOUND` |
| 409 | `INVALID_STATUS_CHANGE`, `SESSION_NOT_JOINABLE`, `NICKNAME_TAKEN`, `ALREADY_IN_GAME`, `QUESTION_SET_IN_USE`, `JOIN_CODE_TAKEN` |
