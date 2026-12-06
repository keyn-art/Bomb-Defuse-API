# Development journey: Bomb Defuse API

Student: Keyn Rolly M. Litrada · Section: 3-1 · Group: individual

One entry per milestone, written the week you did it. Newest at the bottom.

## M1 · Accounts, passwords and tokens
- Dates worked: Dec 3 to Dec 6, 2026 · Time spent: 9 hours
- Goal: Replace the Week 11 stand-in (the `X-Demo-User` header) with real accounts: passwords stored as hashes, a login that gives a token, and roles that decide who may do what.
- What I built: Two migrations (`add-password-to-users`, `add-unique-school-id-and-email`) and two seeders (`demo-passwords`, `demo-admin`). The auth module: `auth.validator.js`, `auth.service.js`, `auth.controller.js` and `auth.routes.js`, for `POST /auth/register`, `POST /auth/login` and `GET /auth/me`. The admin module: `user.service.js`, `user.controller.js` and `user.routes.js`, for `GET /users` and `PATCH /users/:id/role`. Three new entries in `constraint-map.js` (`SCHOOL_ID_TAKEN`, `EMAIL_TAKEN`), the token and password settings in `env.js`, and a Postman collection with 71 requests that send a Bearer token.
- AI tool used: Claude, for step-by-step guidance and for drafting code and files (the auth validator, service, controller and routes, the admin routes, the migrations and seeders, the Postman collection, and the README). I ran every command myself, read the errors, and tested the results.
- Evidence: https://github.com/keyn-art/Bomb-Defuse-API/pull/4 · 6bb7016 (install the kit) · bfb5776 (password column, demo passwords, demo admin) · 4197869 (admin routes, constraint map, username fix) · bddbeac (Postman collection)
- Problem I hit: `POST /auth/register` answered `500 INTERNAL_ERROR` for every new account, even a valid one. The Postman reply only said "Something went wrong on the server".
- How I solved it: The error handler hides the real reason from the client but prints it in the terminal where `npm run dev` runs. There it said `null value in column "username" violates not-null constraint`, and the INSERT listed no `username` column. My Week 10 users table has a required `username`, but the kit's `User` model did not know about it, so Sequelize never sent it. I added `username` to the model, made the service build it from the school ID, and tested a duplicate and a new registration again.
- Decision I made and why: A wrong password and a school ID with no account answer the same `401 INVALID_CREDENTIALS`, with the same message, so a stranger cannot use the login to find out which school IDs have accounts. The cost is that a student who mistyped the ID is not told which part was wrong. I also decided that an admin cannot change their own role, so the last admin cannot lock everyone out by accident. The cost is that I need a second admin to demote an admin.
- Changes to my design set: The users table gets a `password_hash` column and UNIQUE rules on `school_id` and `email`. The endpoint table gets five endpoints (`/auth/register`, `/auth/login`, `/auth/me`, `/users`, `/users/:id/role`) and the new error codes `INVALID_TOKEN`, `INVALID_CREDENTIALS`, `USER_NOT_FOUND`, `SCHOOL_ID_TAKEN`, `EMAIL_TAKEN` and `CANNOT_CHANGE_OWN_ROLE`.
- What I would explain to a classmate: A password should never be saved as it is. My API saves only a hash of it, so even if someone reads the database, they don't see the passwords. When a student logs in, the API hashes what they typed and compares it with the saved hash. If it matches, the API gives a token, and the student sends the token with every later request, so the password is not sent again.

## M2 · The question bank

## M3 · Gameplay

## M4 · Automated tests and server preparation

## M5 · API documentation and deployment

## M6 · The SE1 portfolio and the release

## M7 · The Test Report