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
- Dates worked: Dec 6 to Dec 7, 2026 · Time spent: about 6 hours
- Goal: Let a host fill a question set with questions and choices, page through lists with sorting and search, and give a set a cover picture.
- What I built: The models `question.js` and `choice.js`. For the questions: `question.repository.js`, `question.service.js`, `question.validator.js`, `question.controller.js` and `question.routes.js`, for `GET`, `POST`, `PATCH` and `DELETE` under `/question-sets/:id/questions`. For lists: `{ data, meta }` with `page`, `limit`, `sort`, `order` and `q` on the question sets and on the questions, and `?include=questions` on "read one". For the cover: a migration (`add-cover-to-question-sets`), `PUT /question-sets/:id/cover` with the kit's upload middleware, and `/uploads` served as plain files. A Postman folder "Question bank" with 28 requests, so the collection has 99 requests.
- AI tool used: Claude, for step-by-step guidance and for drafting code and files (the question bank files, the paging, the upload and the Postman folder). I ran every command myself, read the errors, and tested the results.
- Evidence: https://github.com/keyn-art/Bomb-Defuse-API/pull/5 · 12e95a2 (question and choice models) · c150a05 (paging, sorting, search and include)
- Problem I hit: After I saved a file, the next request in PowerShell sometimes failed with "The underlying connection was closed: An unexpected error occurred on a receive", and the same command worked when I ran it again.
- How I solved it: The error said nothing about my code, so I read the terminal where `npm run dev` runs. It said `Change detected in ...node_modules\iconv-lite\encodings\dbcs-data.js` and then `Restarting 'src/server.js'`. `npm run dev` uses `node --watch`, and it restarted the API while it was answering the request. Running the command again after "API listening" worked, so I did not change any code.
- Decision I made and why: A set that a game has used is frozen: its questions cannot be added, edited or deleted (409). That way a game that was played can still be explained later, because the questions did not change under it. The cost is that a host who finds a typo in a used set has to copy the set. I also decided that the client only marks `is_correct` and the server works out the positions and `correct_index`, so a client cannot send positions that disagree with the answer.
- Changes to my design set: `question_sets` gets a nullable `cover_file` column. The endpoint table gets the question endpoints and the cover endpoint, the lists answer `{ data, meta }`, and the new error codes are `QUESTION_NOT_FOUND`, `INVALID_FILE_TYPE`, `COVER_REQUIRED`, `INVALID_UPLOAD` and `FILE_TOO_LARGE`.
- What I would explain to a classmate: When a host adds a question, my API saves the question and its choices together. If saving the choices fails, a question with no answers would stay in the database, and nobody could play it. So I put both saves in one transaction: either both are saved, or the database goes back to how it was before. I also learned that the client only tells me which choice is correct, and my server works out the positions, so the client cannot send answers that disagree with each other.

## M3 · Gameplay

## M4 · Automated tests and server preparation

## M5 · API documentation and deployment

## M6 · The SE1 portfolio and the release

## M7 · The Test Report