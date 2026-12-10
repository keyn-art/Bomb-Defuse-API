// UNIT tests of the answer rules in play.service.js. The repositories are replaced
// by fakes (jest.mock), so no database is used: only the rules are tested.
jest.mock('../../src/repositories/player.repository', () => ({
  findSeat: jest.fn(),
  findAllBySession: jest.fn(),
}));
jest.mock('../../src/repositories/question.repository', () => ({
  findAtPosition: jest.fn(),
  countBySet: jest.fn(),
}));
jest.mock('../../src/repositories/answer.repository', () => ({
  createAndScore: jest.fn(),
}));
jest.mock('../../src/services/game-session.service', () => ({
  findOrFail: jest.fn(),
}));

const playerRepository = require('../../src/repositories/player.repository');
const questionRepository = require('../../src/repositories/question.repository');
const answerRepository = require('../../src/repositories/answer.repository');
const gameSessionService = require('../../src/services/game-session.service');
const playService = require('../../src/services/play.service');

const user = { user_id: 7 };
const question = {
  question_id: 10,
  correct_index: 0,
  choices: [
    { choice_id: 100, choice_index: 0 },
    { choice_id: 101, choice_index: 1 },
  ],
};

function runningGame(overrides = {}) {
  return {
    session_id: 1,
    status: 'RUNNING',
    question_set_id: 3,
    current_position: 1,
    question_started_at: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  jest.resetAllMocks();
  gameSessionService.findOrFail.mockResolvedValue(runningGame());
  playerRepository.findSeat.mockResolvedValue({ player_id: 5 });
  questionRepository.findAtPosition.mockResolvedValue(question);
  questionRepository.countBySet.mockResolvedValue(2);
  answerRepository.createAndScore.mockResolvedValue({ answer: {}, player: {} });
});

describe('answer', () => {
  test('is refused when the game is not running', async () => {
    gameSessionService.findOrFail.mockResolvedValue(runningGame({ status: 'LOBBY' }));
    await expect(playService.answer('123456', { question_id: 10, choice_id: 100 }, user))
      .rejects.toMatchObject({ status: 409, code: 'GAME_NOT_RUNNING' });
    expect(answerRepository.createAndScore).not.toHaveBeenCalled();
  });

  test('is refused for a player who has no seat', async () => {
    playerRepository.findSeat.mockResolvedValue(null);
    await expect(playService.answer('123456', { question_id: 10, choice_id: 100 }, user))
      .rejects.toMatchObject({ status: 403 });
    expect(answerRepository.createAndScore).not.toHaveBeenCalled();
  });

  test('is refused when it is not the current question', async () => {
    await expect(playService.answer('123456', { question_id: 11, choice_id: 100 }, user))
      .rejects.toMatchObject({ status: 409, code: 'NOT_CURRENT_QUESTION' });
  });

  test('is refused when the choice belongs to another question', async () => {
    await expect(playService.answer('123456', { question_id: 10, choice_id: 999 }, user))
      .rejects.toMatchObject({ status: 400, code: 'CHOICE_NOT_IN_QUESTION' });
  });

  test('a right and fast answer is saved with almost the base points', async () => {
    await playService.answer('123456', { question_id: 10, choice_id: 100 }, user);
    const saved = answerRepository.createAndScore.mock.calls[0][0];
    expect(saved).toMatchObject({ playerId: 5, questionId: 10, choiceId: 100, correct: true });
    expect(saved.points).toBeGreaterThan(990);
  });

  test('a wrong answer is saved with 0 points', async () => {
    await playService.answer('123456', { question_id: 10, choice_id: 101 }, user);
    const saved = answerRepository.createAndScore.mock.calls[0][0];
    expect(saved).toMatchObject({ correct: false, points: 0 });
  });

  test('a late answer is saved with 0 points', async () => {
    gameSessionService.findOrFail.mockResolvedValue(
      runningGame({ question_started_at: new Date(Date.now() - 25 * 1000) })
    );
    await playService.answer('123456', { question_id: 10, choice_id: 100 }, user);
    const saved = answerRepository.createAndScore.mock.calls[0][0];
    expect(saved).toMatchObject({ correct: true, points: 0 });
  });
});

describe('currentQuestion', () => {
  test('is refused while the game is in the lobby', async () => {
    gameSessionService.findOrFail.mockResolvedValue(runningGame({ status: 'LOBBY' }));
    await expect(playService.currentQuestion('123456'))
      .rejects.toMatchObject({ status: 409, code: 'GAME_NOT_RUNNING' });
  });
});

describe('leaderboard', () => {
  test('players with the same score share a rank, and the next rank skips', async () => {
    playerRepository.findAllBySession.mockResolvedValue([
      { nickname: 'Rina', score: 900 },
      { nickname: 'Bea', score: 500 },
      { nickname: 'Lia', score: 500 },
      { nickname: 'Pao', score: 100 },
    ]);
    const result = await playService.leaderboard('123456', 10);
    expect(result.rows.map((row) => [row.nickname, row.rank])).toEqual([
      ['Rina', 1], ['Bea', 2], ['Lia', 2], ['Pao', 4],
    ]);
    expect(result.total).toBe(4);
  });

  test('the limit cuts the list but not the ranks', async () => {
    playerRepository.findAllBySession.mockResolvedValue([
      { nickname: 'Rina', score: 900 },
      { nickname: 'Bea', score: 500 },
    ]);
    const result = await playService.leaderboard('123456', 1);
    expect(result.rows).toEqual([{ rank: 1, nickname: 'Rina', score: 900 }]);
    expect(result.total).toBe(2);
  });
});