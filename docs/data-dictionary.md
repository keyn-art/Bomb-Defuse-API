# Data dictionary

Generated from the database by `npm run docs:dictionary` on 2026-12-16, then described by hand.

### `answers`

**Description:** A recorded player response, including the selected choice, correctness, and points awarded.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `answer_id` | integer | no | auto number | PK | Unique identifier for this submitted answer. |
| `player_id` | integer | no |  | FK REFERENCES players(player_id) ON DELETE CASCADE; UNIQUE (uq_answer_player_question) | Player who submitted the answer; paired with `question_id` to allow one answer per question. |
| `question_id` | integer | no |  | FK REFERENCES questions(question_id) ON DELETE CASCADE; UNIQUE (uq_answer_player_question) | Question answered; paired with `player_id` to prevent duplicate answers. |
| `choice_id` | integer | no |  | FK REFERENCES choices(choice_id) ON DELETE CASCADE | Choice selected by the player. |
| `correct` | boolean | no |  |  | Whether the selected choice was correct when the answer was scored. |
| `points` | integer | no | `0` |  | Points awarded for this answer, based on correctness and server-measured time. |

### `choices`

**Description:** The ordered answer options attached to a question.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `choice_id` | integer | no | auto number | PK | Unique identifier for this answer option. |
| `question_id` | integer | no |  | FK REFERENCES questions(question_id) ON DELETE CASCADE | Question to which this choice belongs. |
| `choice_index` | integer | no |  |  | Zero-based display position of this choice; also used to compare against `correct_index`. |
| `choice_text` | text | no |  |  | Text displayed to players for this answer option. |

### `game_sessions`

**Description:** A host-owned run of a question set, with a join code, status, active position, and timing state.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_id` | integer | no | auto number | PK | Unique identifier for a game session. |
| `question_set_id` | integer | no |  | FK REFERENCES question_sets(question_set_id) ON DELETE RESTRICT | Question set played in this session; deletion is restricted once a game references it. |
| `user_id` | integer | no |  | FK REFERENCES users(user_id) ON DELETE CASCADE | Account that hosts and controls this session. |
| `join_code` | character varying(10) | no |  | UNIQUE (game_sessions_join_code_key) | Unique code players enter to find this session. |
| `status` | character varying(20) | no | `'LOBBY'` | CHECK (game_sessions_status_check) | Session state; the database allows only `LOBBY`, `RUNNING`, or `CLOSED`. |
| `started_at` | timestamp with time zone | yes |  |  | Time the host started the game; null if it never started. |
| `ended_at` | timestamp with time zone | yes |  |  | Time the session was closed; null while it is unfinished. |
| `current_position` | integer | no | `0` |  | One-based position of the active question; zero means the game has not started. |
| `question_started_at` | timestamp with time zone | yes |  |  | Server timestamp used to measure the current question's answer time. |

### `players`

**Description:** A user's seat in a game session, including their nickname and accumulated score.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `player_id` | integer | no | auto number | PK | Unique identifier for a player's seat in a session. |
| `session_id` | integer | no |  | FK REFERENCES game_sessions(session_id) ON DELETE CASCADE; UNIQUE (players_session_id_user_id_unique); UNIQUE (uq_player_nickname) | Session the player joined; unique constraints prevent duplicate seats and nicknames within the session. |
| `user_id` | integer | no |  | UNIQUE (players_session_id_user_id_unique); FK REFERENCES users(user_id) ON DELETE CASCADE | Account occupying this seat; a user can occupy only one seat per session. |
| `nickname` | character varying(24) | no |  | UNIQUE (uq_player_nickname) | Name displayed for the player; unique within its session. |
| `score` | integer | no | `0` |  | Cumulative points awarded for answers in this session. |
| `defuse_progress` | integer | no | `0` |  | Stored progress counter associated with this player's game state. |

### `question_sets`

**Description:** A host-owned collection of questions with optional descriptive and cover-image metadata.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_set_id` | integer | no | auto number | PK | Unique identifier for a host-created question set. |
| `title` | character varying(255) | no |  |  | Display title of the question set. |
| `description` | text | yes |  |  | Optional description of the set. |
| `user_id` | integer | no |  | FK REFERENCES users(user_id) ON DELETE CASCADE | Account that owns the set. |
| `cover_file` | character varying(255) | yes |  |  | Optional server-generated cover image filename; the image itself is stored outside the database. |

### `questions`

**Description:** A prompt in a question set and the index identifying its correct choice.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_id` | integer | no | auto number | PK | Unique identifier for a question. |
| `question_set_id` | integer | no |  | FK REFERENCES question_sets(question_set_id) ON DELETE CASCADE | Set that contains this question. |
| `question_text` | text | no |  |  | Prompt displayed to players. |
| `correct_index` | integer | no |  |  | Zero-based index of the correct choice for this question. |

### `users`

**Description:** An account that authenticates to the API and acts as a player, host, or administrator.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `user_id` | integer | no | auto number | PK | Unique identifier for an account. |
| `username` | character varying(24) | no |  | UNIQUE (users_username_key) | Legacy account username; registrations derive it from the school ID. |
| `school_id` | character varying(50) | yes |  | UNIQUE (uq_users_school_id) | School identifier used for login; nullable for legacy accounts, unique when supplied. |
| `full_name` | character varying(100) | yes |  |  | Account holder's display name; nullable for legacy records. |
| `email` | character varying(255) | yes |  | UNIQUE (uq_users_email) | Account email; nullable for legacy records and unique when supplied. |
| `role` | character varying(20) | no |  |  | Authorization role such as `PLAYER`, `HOST`, or `ADMIN`. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time the account was created. |
| `password_hash` | character varying(60) | yes |  |  | bcrypt password hash; nullable for legacy records without login credentials. |

