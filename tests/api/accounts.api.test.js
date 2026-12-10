// HTTP tests: a real request goes through the whole app to the TEST database.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

const NEW_ACCOUNT = {
  school_id: '2099-8001',
  full_name: 'Test Person',
  email: 'test.person@example.com',
  password: 'Test1234pass',
};

describe('register', () => {
  test('creates a PLAYER, even when the body asks for ADMIN, and shows no password', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ ...NEW_ACCOUNT, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('PLAYER');
    expect(JSON.stringify(res.body)).not.toMatch(/password|\$2[aby]\$/i);
  });

  test('a taken school ID answers 409', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(NEW_ACCOUNT);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SCHOOL_ID_TAKEN');
  });

  test('a taken email answers 409', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send({ ...NEW_ACCOUNT, school_id: '2099-8002' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('a weak password answers 400', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send({ ...NEW_ACCOUNT, school_id: '2099-8003', email: 'weak@example.com', password: 'abc' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('login and tokens', () => {
  test('a wrong password and an unknown school ID get the same 401', async () => {
    const wrong = await request(app).post('/api/v1/auth/login')
      .send({ school_id: '2099-0001', password: 'Wrong-Pass-2026' });
    const unknown = await request(app).post('/api/v1/auth/login')
      .send({ school_id: '2099-7777', password: 'Wrong-Pass-2026' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  test('a token opens /auth/me', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', await bearer('2099-0001'));
    expect(res.status).toBe(200);
    expect(res.body.user.school_id).toBe('2099-0001');
  });

  test('no token and a changed token both answer 401', async () => {
    const none = await request(app).get('/api/v1/auth/me');
    expect(none.status).toBe(401);
    expect(none.body.error.code).toBe('AUTH_REQUIRED');
    const changed = await request(app).get('/api/v1/auth/me')
      .set('Authorization', `${await bearer('2099-0001')}x`);
    expect(changed.status).toBe(401);
    expect(changed.body.error.code).toBe('INVALID_TOKEN');
  });
});

describe('the admin routes', () => {
  test('a player cannot list the accounts', async () => {
    const res = await request(app).get('/api/v1/users').set('Authorization', await bearer('2099-1001'));
    expect(res.status).toBe(403);
  });

  test('the admin lists the accounts, and no hash is shown', async () => {
    const res = await request(app).get('/api/v1/users').set('Authorization', await bearer('2099-0003'));
    expect(res.status).toBe(200);
    expect(res.body.some((account) => account.school_id === '2099-0003')).toBe(true);
    expect(JSON.stringify(res.body)).not.toMatch(/password|\$2[aby]\$/i);
  });

  test('the admin cannot change their own role', async () => {
    const admin = await bearer('2099-0003');
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', admin);
    const res = await request(app).patch(`/api/v1/users/${me.body.user.id}/role`)
      .set('Authorization', admin).send({ role: 'PLAYER' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');
  });

  test('a role change on an unknown account answers 404', async () => {
    const res = await request(app).patch('/api/v1/users/99999/role')
      .set('Authorization', await bearer('2099-0003')).send({ role: 'HOST' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });
});