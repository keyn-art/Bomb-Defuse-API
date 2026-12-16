# User guide: Bomb Defuse API

Base URL: `https://bomb-defuse-keyn.onrender.com/api/v1` (local: `http://localhost:3001/api/v1`). Interactive requests and schemas are available in [Swagger UI](https://bomb-defuse-keyn.onrender.com/api/v1/docs/). Errors use `{ "error": { "code": "...", "message": "..." } }`.

## Players

1. **Create an account.** Send `POST /auth/register` with `school_id`, `full_name`, `email`, and `password`. New accounts are always `PLAYER`. Success is `201`. Common errors: `400 VALIDATION_FAILED`, `409 SCHOOL_ID_TAKEN`, `409 EMAIL_TAKEN`.
2. **Log in.** Send `POST /auth/login` with `school_id` and `password`; keep the returned `token` for the session. A wrong password or unknown school ID returns `401 INVALID_CREDENTIALS`; missing/invalid fields return `400 VALIDATION_FAILED`.
3. **Join a game.** Send `POST /sessions/{code}/players` with `nickname` and `Authorization: Bearer <token>`. A new seat returns `201`; the same signed-in user rejoining gets their existing seat with `200`. Errors include `401 AUTH_REQUIRED`, `401 INVALID_TOKEN`, `400 VALIDATION_FAILED`, `404 SESSION_NOT_FOUND`, `409 SESSION_NOT_JOINABLE`, `409 NICKNAME_TAKEN`, and `409 ALREADY_IN_GAME`.
4. **Play each question.** Read `GET /sessions/{code}/question`, choose one of the returned choices, then send `POST /sessions/{code}/answers` with `question_id` and `choice_id`. The server controls the 20-second timer and score; the question response never identifies the correct choice. Errors include `400 VALIDATION_FAILED`, `401 AUTH_REQUIRED`, `401 INVALID_TOKEN`, `403 FORBIDDEN` (no seat), `404 SESSION_NOT_FOUND`, `409 GAME_NOT_RUNNING`, `409 NOT_CURRENT_QUESTION`, `400 CHOICE_NOT_IN_QUESTION`, and `409 ALREADY_ANSWERED`.
5. **See the standings.** Read `GET /sessions/{code}/leaderboard?limit=5`; ties share a rank. The endpoint is public. An invalid limit returns `400 VALIDATION_FAILED`; an unknown code returns `404 SESSION_NOT_FOUND`.

A player is marked `completed` in Hub results only after answering every question in the game’s set. A set with no questions does not count as completed.

## Hosts

New registrations are `PLAYER`; ask an admin to promote your account to `HOST` before creating content. Promotion uses `PATCH /users/{id}/role`. Common errors are `401 AUTH_REQUIRED`, `403 FORBIDDEN`, `404 USER_NOT_FOUND`, `400 VALIDATION_FAILED`, and `409 CANNOT_CHANGE_OWN_ROLE`.

1. **Prepare the content.** Log in, then create a set with `POST /question-sets`. Add questions using `POST /question-sets/{id}/questions`; each question needs 2–4 choices and exactly one correct choice. Optionally upload a cover with `PUT /question-sets/{id}/cover` as multipart field `cover` (PNG/JPEG, at most 1 MB). Errors: `400 VALIDATION_FAILED`, `401 AUTH_REQUIRED`, `403 FORBIDDEN`, `404 QUESTION_SET_NOT_FOUND`, `409 QUESTION_SET_IN_USE`, `400 INVALID_FILE_TYPE`, `400 COVER_REQUIRED`, `400 INVALID_UPLOAD`, and `413 FILE_TOO_LARGE`. Once a set is used, its questions cannot be added, edited, or deleted (`409 QUESTION_SET_IN_USE`).
2. **Start a game and share its code.** Send `POST /sessions` with `question_set_id`. The response contains a six-digit join code and the game starts in `LOBBY`; players join before you start it. Errors: `400 VALIDATION_FAILED`, `401 AUTH_REQUIRED`, `403 FORBIDDEN`, `404 QUESTION_SET_NOT_FOUND`, and `409 JOIN_CODE_TAKEN`.
3. **Run the game.** Move the session to `RUNNING` with `PATCH /sessions/{code}` and `{ "status": "RUNNING" }`; advance with `{ "current_position": 2 }`, then `3`, and so on. Close it with `{ "status": "CLOSED" }`. Only forward transitions and the next question are accepted. Errors: `400 VALIDATION_FAILED`, `401 AUTH_REQUIRED`, `403 FORBIDDEN`, `404 SESSION_NOT_FOUND`, `409 INVALID_STATUS_CHANGE`, `409 GAME_NOT_RUNNING`, `409 NOT_NEXT_QUESTION`, and `409 NO_MORE_QUESTIONS`.

## Admins

The first admin is created at deployment from `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` (minimum 12 characters). The host can administer their own content; an admin can manage other hosts' content and accounts. Use `GET /users` to list accounts and `PATCH /users/{id}/role` with `{ "role": "PLAYER" | "HOST" | "ADMIN" }` to change a role. Errors include `401 AUTH_REQUIRED`, `403 FORBIDDEN`, `404 USER_NOT_FOUND`, `400 VALIDATION_FAILED`, and `409 CANNOT_CHANGE_OWN_ROLE`. An admin cannot change their own role.

## The Library Game Hub

Send `GET /results` with `X-Hub-Key: <HUB_API_KEY>`. Optionally add `?since=<ISO date-time>` to retrieve games ended after that time. The response includes only `CLOSED` games and each player's school ID, nickname, score, and completion status. Missing or incorrect keys return `401 HUB_KEY_REQUIRED`; invalid query values return `400 VALIDATION_FAILED`.

## When something goes wrong

| Response | Meaning and next step |
|---|---|
| `400 VALIDATION_FAILED` | Check required fields, formats, and allowed query values. |
| `401 AUTH_REQUIRED` | Log in and send `Authorization: Bearer <token>`. |
| `401 INVALID_TOKEN` | The token is invalid or expired; log in again. |
| `401 INVALID_CREDENTIALS` | Check the school ID and password; the API intentionally uses the same error for either mismatch. |
| `403 FORBIDDEN` | The account is signed in but lacks the required role, ownership, or game seat. |
| `404 ..._NOT_FOUND` | Check the ID or six-digit session code. |
| `409 ...` | The requested action conflicts with the current game/account state; use the specific code in the response (for example `SESSION_NOT_JOINABLE` or `ALREADY_ANSWERED`). |
| `413 FILE_TOO_LARGE` | Upload a PNG/JPEG cover no larger than 1 MB. |
| `401 HUB_KEY_REQUIRED` | The Hub must send the configured `X-Hub-Key`. |
