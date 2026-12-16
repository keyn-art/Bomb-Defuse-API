# Technical specification: Bomb Defuse API

Version **1.0.0** · SE1 final backend · Developer: Keyn Rolly M. Litrada ([keyn-art](https://github.com/keyn-art))

## 1. Purpose and scope

Bomb Defuse is a cooperative timed quiz game. Hosts create question sets and run games; players join with a six-digit code and answer each question before its timer expires. The API scores answers, maintains the leaderboard, and supplies completed-game results to the Library Game Hub.

This SE1 build provides the backend: accounts and roles, question-set authoring, session and player management, timed gameplay, scoring, and the Hub results contract. SE2 can build browser screens on the versioned REST API; it does not need to implement game rules or persist game state itself.

## 2. Architecture

![Architecture](diagrams/architecture.png)

A request passes through Helmet and CORS, request logging (outside test mode), and JSON parsing before `/api/v1` routing. A route composes authentication, validation and authorization middleware, then calls a controller. The controller translates HTTP input/output; the service applies game rules; a repository performs persistence through the shared Sequelize models and PostgreSQL. Errors pass to the final error handler, which maps known database constraints and application errors into the common error envelope.

| Layer | Folder | Responsibility | Must not |
|---|---|---|---|
| Routes | `src/routes` | Map method/path to middleware and controller actions. | Implement game rules or database queries. |
| Validators | `src/validators` | Validate and normalize request parameters, body and query values. | Read or change persistent data. |
| Middleware | `src/middlewares` | Authenticate users or the Hub, enforce access, validate requests, and handle uploads. | Replace service-level ownership and state checks. |
| Controllers | `src/controllers` | Pass validated input to a service and form the HTTP response. | Own business rules or issue SQL. |
| Services | `src/services` | Enforce ownership, game state, timing, scoring and transactions. | Depend on Express request/response objects. |
| Repositories | `src/repositories` | Query and persist through Sequelize. | Make HTTP responses or decide user-facing policy. |
| Models | `src/models` | Define the seven Sequelize models and their associations. | Replace database migration constraints. |

## 3. Data

![Entity relationship diagram](diagrams/erd.png)

The database has seven application tables: `users`, `question_sets`, `questions`, `choices`, `game_sessions`, `players`, and `answers`. The [data dictionary](data-dictionary.md) lists each live column, type and database rule.

The migrations enforce primary keys; foreign keys between owners, sets, questions, choices, sessions, players and answers; unique usernames and school IDs/emails when supplied; unique join codes, player seats per session, nicknames per session, and one answer per player/question; and the `game_sessions_status_check` rule limiting status to `LOBBY`, `RUNNING`, or `CLOSED`. Deleting a user cascades to their authored sets and hosted games; deleting a question set used by a game is restricted. Cascades on question/choice/player relations prevent orphaned dependent rows. These constraint names are translated to API errors in [`constraint-map.js`](../src/errors/constraint-map.js); other database conflicts use the generic `409 CONFLICT`.

Request validation and service rules cover additional conditions that are not database constraints, including the number of choices, exactly one correct choice, role and ownership permissions, legal state transitions, and next-question ordering.

## 4. Security

| Concern | Implementation |
|---|---|
| Passwords | `bcryptjs` hashes passwords with the configured cost factor; only the login lookup selects `password_hash`. Account responses omit it. |
| Login and tokens | Login returns an HS256 JWT signed with `JWT_SECRET` and configured `JWT_EXPIRES_IN` (default one hour). Protected requests use `Authorization: Bearer <token>`; missing and invalid tokens return `401`. |
| Roles | The current account and role are loaded from the database for each authenticated request. New registrations are always `PLAYER`; role management is restricted to admins. |
| Input and errors | Request validators constrain fields and uploads; Helmet sets security headers. Errors use `{ "error": { "code": "...", "message": "..." } }` and unexpected server errors do not expose internal details. |
| Game trust boundary | The server owns the question order, timer, correct answer, answer eligibility, scoring, and leaderboard. The question endpoint never returns the correct choice. |
| Browsers (CORS) | Only configured exact origins in `CORS_ORIGINS` may read browser responses. CORS is not authentication; non-browser clients still require endpoint credentials. |
| The Hub | `GET /results` requires the separately configured `X-Hub-Key`; results are not public. |

Secrets and database credentials are supplied through environment variables, not committed configuration. Uploaded cover files are served from `/uploads`; the server generates their filenames and accepts only PNG/JPEG files up to 1 MB.

## 5. Quality

The verified test suite contains **50 Jest tests** across seven suites: three unit-test files and four HTTP/API test files, including the OpenAPI docs test. The latest `npm run test:coverage` run measured **86.22% line coverage**. Tests use a separate `<DB_NAME>_test` database; test mode ignores `DATABASE_URL`.

The Postman collection, **Bomb Defuse API - Week 12**, contains **129 requests** in seven folders. Its documented clean-run result is **254 assertions passed, 0 failed**. `npm run check` runs the course Hub Contract/setup scorecard against PostgreSQL and a second API process. **It rebuilds the development database from scratch**, including migrations and seeds; back up any data before running it.

## 6. Deployment

The deployed API is [https://bomb-defuse-keyn.onrender.com/api/v1](https://bomb-defuse-keyn.onrender.com/api/v1); Swagger UI is at [`/docs/`](https://bomb-defuse-keyn.onrender.com/api/v1/docs/). [`render.yaml`](../render.yaml) defines the Render web service and PostgreSQL database. The web service installs with `npm ci`, then `npm run start:render` applies migrations, creates the first admin when configured, and starts the server. `/health` is the health endpoint.

The current free-plan deployment may sleep when idle, so the first request can take about a minute. Its free database is time-limited, and uploaded cover images live on ephemeral service storage and can disappear after a restart. Production secrets and `CORS_ORIGINS` are set in the Render dashboard.

## 7. Decisions and their reasons

| Decision | Reason | Cost accepted |
|---|---|---|
| PostgreSQL with Sequelize migrations | Relational constraints protect ownership, uniqueness, and game history even when requests race. | Requires a running PostgreSQL instance and migrations before the API can use a fresh database. |
| Separate route, validation, controller, service, repository and model layers | HTTP concerns, game rules and persistence can be tested and changed independently. | More files and call boundaries than a small single-file API. |
| JWT bearer authentication with database-backed role lookup | Browser and service clients can authenticate without server-side sessions; role changes take effect on the next request. | Clients must store/send the token and reauthenticate after expiry; there is no refresh-token flow. |
| Server-authoritative clocks and scoring | Clients cannot award points, reveal correct choices, or skip the question sequence. | The API must be reachable during play, and timing depends on server request arrival rather than a client clock. |
| Database uniqueness and foreign-key rules for race-sensitive behavior | Simultaneous joins and answers cannot bypass the one-seat/one-answer rules. | Conflicts require explicit database error mapping and may return `409` rather than silently retrying. |
| Cover images stored on the service filesystem | Uploads are simple to serve and the database stores only a generated filename. | Files are not durable across service restarts or instances; durable object storage is a follow-up. |
