// HTTP tests: a whole game, from a new set to the Hub reading the result.
// The tests run in order, and each one uses what the one before it made.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize, GameSession } = require('../../src/models');

let host;
let player;
let setId;
let code;
let question;

beforeAll(async () => {
  host = await bearer('2099-0001');
  player = await bearer('2099-1001');
});

// The finished game would be listed first by /results, so it is removed again.
afterAll(async () => {
  if (code) await GameSession.destroy({ where: { join_code: code } });
  await sequelize.close();
});

describe('the question bank', () => {
  test('a host creates a set and adds a question with exactly one correct choice', async () => {
    const set = await request(app).post('/api/v1/question-sets').set('Authorization', host)
      .send({ title: 'HTTP test set' });
    expect(set.status).toBe(201);
    setId = set.body.id;

    const added = await request(app).post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', host)
      .send({
        question_text: 'Which wire do you cut?',
        choices: [{ choice_text: 'Red', is_correct: true }, { choice_text: 'Blue', is_correct: false }],
      });
    expect(added.status).toBe(201);
    expect(added.body.choices.filter((choice) => choice.is_correct)).toHaveLength(1);
  });

  test('two correct choices answer 400', async () => {
    const res = await request(app).post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', host)
      .send({
        question_text: 'Two answers are marked',
        choices: [{ choice_text: 'Red', is_correct: true }, { choice_text: 'Blue', is_correct: true }],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('a player cannot add a question', async () => {
    const res = await request(app).post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', player)
      .send({
        question_text: 'A player tries',
        choices: [{ choice_text: 'Red', is_correct: true }, { choice_text: 'Blue', is_correct: false }],
      });
    expect(res.status).toBe(403);
  });

  test('lists answer in a data and meta envelope, and only allow sorting by listed columns', async () => {
    const sets = await request(app).get('/api/v1/question-sets?limit=1&sort=title').set('Authorization', host);
    expect(sets.status).toBe(200);
    expect(sets.body.data).toHaveLength(1);
    expect(sets.body.meta.limit).toBe(1);

    const questions = await request(app).get(`/api/v1/question-sets/${setId}/questions`).set('Authorization', host);
    expect(questions.body.meta.total).toBe(1);

    const bad = await request(app).get('/api/v1/question-sets?sort=password').set('Authorization', host);
    expect(bad.status).toBe(400);
  });

  test('a set can be read with its questions', async () => {
    const res = await request(app).get(`/api/v1/question-sets/${setId}?include=questions`).set('Authorization', host);
    expect(res.status).toBe(200);
    expect(res.body.questions).toHaveLength(1);
    expect(res.body.questions[0].choices).toHaveLength(2);
  });

  test('a PNG cover is accepted and a text file is refused', async () => {
    const good = await request(app).put(`/api/v1/question-sets/${setId}/cover`)
      .set('Authorization', host).attach('cover', 'postman/fixtures/cover.png');
    expect(good.status).toBe(200);
    expect(good.body.cover_url).toMatch(/^\/uploads\/covers\/set-\d+-[0-9a-f-]+\.png$/);

    const bad = await request(app).put(`/api/v1/question-sets/${setId}/cover`)
      .set('Authorization', host).attach('cover', 'postman/fixtures/not-a-picture.txt');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_FILE_TYPE');
  });
});

describe('a whole game', () => {
  test('the host starts a game, a player joins, and the host runs it', async () => {
    const created = await request(app).post('/api/v1/sessions').set('Authorization', host)
      .send({ question_set_id: setId });
    expect(created.status).toBe(201);
    code = created.body.code;

    const joined = await request(app).post(`/api/v1/sessions/${code}/players`)
      .set('Authorization', player).send({ nickname: 'HttpRina' });
    expect(joined.status).toBe(201);

    const started = await request(app).patch(`/api/v1/sessions/${code}`)
      .set('Authorization', host).send({ status: 'RUNNING' });
    expect(started.status).toBe(200);
    expect(started.body.current_position).toBe(1);
  });

  test('the current question never shows which choice is correct', async () => {
    const res = await request(app).get(`/api/v1/sessions/${code}/question`).set('Authorization', player);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('is_correct');
    question = res.body;
  });

  test('a right answer scores points, and a second answer is refused', async () => {
    const first = await request(app).post(`/api/v1/sessions/${code}/answers`).set('Authorization', player)
      .send({ question_id: question.id, choice_id: question.choices[0].id });
    expect(first.status).toBe(201);
    expect(first.body.correct).toBe(true);
    expect(first.body.points).toBeGreaterThan(900);

    const again = await request(app).post(`/api/v1/sessions/${code}/answers`).set('Authorization', player)
      .send({ question_id: question.id, choice_id: question.choices[0].id });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_ANSWERED');
  });

  test('the host has no seat, so the host cannot answer', async () => {
    const res = await request(app).post(`/api/v1/sessions/${code}/answers`).set('Authorization', host)
      .send({ question_id: question.id, choice_id: question.choices[0].id });
    expect(res.status).toBe(403);
  });

  test('the game cannot move past its last question', async () => {
    const res = await request(app).patch(`/api/v1/sessions/${code}`)
      .set('Authorization', host).send({ current_position: 2 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NO_MORE_QUESTIONS');
  });

  test('the leaderboard ranks the player first', async () => {
    const res = await request(app).get(`/api/v1/sessions/${code}/leaderboard`);
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ rank: 1, nickname: 'HttpRina' });
  });

  test('after the host closes the game, the Hub sees it with a player who completed it', async () => {
    const closed = await request(app).patch(`/api/v1/sessions/${code}`)
      .set('Authorization', host).send({ status: 'CLOSED' });
    expect(closed.status).toBe(200);

    const res = await request(app).get('/api/v1/results').set('X-Hub-Key', process.env.HUB_API_KEY);
    const game = res.body.results.find((item) => item.session_code === code);
    expect(game).toBeDefined();
    expect(game.players.find((p) => p.school_id === '2099-1001').completed).toBe(true);
  });
});