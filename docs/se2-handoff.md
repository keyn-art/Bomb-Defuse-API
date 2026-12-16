# SE2 handoff: Bomb Defuse frontend

## Connection

| Item | Value |
|---|---|
| Base URL (production) | `https://bomb-defuse-keyn.onrender.com/api/v1` |
| Base URL (local) | `http://localhost:3001/api/v1` |
| API documentation | [Swagger UI](https://bomb-defuse-keyn.onrender.com/api/v1/docs/) · [OpenAPI JSON](https://bomb-defuse-keyn.onrender.com/api/v1/openapi.json) |
| Contract | Hub Contract v1.3; OpenAPI source is `src/docs/openapi.yaml`. |
| CORS | Add the exact frontend origin (scheme, host and optional port; no path) to `CORS_ORIGINS` in the API environment, then restart/redeploy. Use separate comma-separated origins for local and deployed frontends. |
| Login | `POST /auth/login`; send its token as `Authorization: Bearer <token>` on protected requests. Keep it in memory where practical, never put it in a URL, and clear it and return to login on `401 INVALID_TOKEN`. |
| First request | Render's free web service can sleep while idle; show a loading state and allow roughly a minute for the first health/API request to wake it. `GET /health` checks readiness. |

## Screens and the endpoints they use

| Screen / flow | Endpoints |
|---|---|
| Register and sign in | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Host dashboard and question sets | `GET /question-sets`, `POST /question-sets`, `GET /question-sets/{id}`, `PATCH /question-sets/{id}`, `DELETE /question-sets/{id}`, `PUT /question-sets/{id}/cover` |
| Question editor | `GET /question-sets/{id}/questions`, `POST /question-sets/{id}/questions`, `PATCH /question-sets/{id}/questions/{questionId}`, `DELETE /question-sets/{id}/questions/{questionId}` |
| Host lobby and game controls | `POST /sessions`, `GET /sessions/{code}`, `GET /sessions/{code}/players`, `PATCH /sessions/{code}` |
| Player join and play | `POST /sessions/{code}/players`, `GET /sessions/{code}/question`, `POST /sessions/{code}/answers` |
| Results / standings | `GET /sessions/{code}/leaderboard`; Hub-only integration: `GET /results` with `X-Hub-Key` |
| Admin account management | `GET /users`, `PATCH /users/{id}/role` |

## Known limits

- The API supports the backend contract; the browser frontend is the SE2 deliverable.
- Free Render instances may cold-start. The free PostgreSQL database is time-limited; confirm its current expiry in Render before relying on it for a demo.
- Cover images are stored on ephemeral service storage and may disappear after restart or redeployment.
- Access tokens expire (one hour by default); there is no refresh-token or password-reset endpoint.
- Game timing and score are server-authoritative. The API returns choices without the correct answer.

## SE2 backlog (priority order)

1. **P1 — Deliver the role-based browser flows:** registration/login; host set/question authoring and lobby controls; player join, question, answer and leaderboard screens. Handle the documented API errors inline.
2. **P2 — Persist cover uploads:** move covers to durable object storage and retain stable URLs across instances and redeploys.
3. **P3 — Prepare for real deployment:** replace expiring free-tier hosting/database with durable managed services; configure production frontend origins and verify health, migrations, secrets and Hub access.
4. **P4 — Improve account lifecycle:** add a safe password reset and token renewal strategy before supporting long-lived production sessions.
