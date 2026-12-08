const playerRepository = require('../repositories/player.repository');
const questionRepository = require('../repositories/question.repository');
const answerRepository = require('../repositories/answer.repository');
const gameSessionService = require('./game-session.service');
const { pointsFor } = require('./scoring');
const { badRequest, forbidden, conflict, notFound } = require('../errors/app-error');

// The service holds the rules. It says no by THROWING. It never touches req or res.

function ensureRunning(session) {
  if (session.status !== 'RUNNING') {
    throw conflict('GAME_NOT_RUNNING', 'The game is not running.');
  }
}

// The question the game is on now. A client never sees which choice is correct.
async function currentQuestion(code) {
  const session = await gameSessionService.findOrFail(code);
  ensureRunning(session);
  const question = await questionRepository.findAtPosition(
    session.question_set_id,
    session.current_position
  );
  if (!question) {
    throw notFound('QUESTION_NOT_FOUND', 'The game has no question at this position.');
  }
  const total = await questionRepository.countBySet(session.question_set_id);
  return { session, question, total };
}

// The checks run in this order, and the first "no" decides the answer:
//   1. the game is RUNNING (409)   2. the caller has a seat (403)
//   3. it is the current question (409)   4. the choice belongs to it (400)
// The client sends only two ids. The server measures the time and scores the answer.
async function answer(code, { question_id: questionId, choice_id: choiceId }, user) {
  const session = await gameSessionService.findOrFail(code);
  ensureRunning(session);

  const seat = await playerRepository.findSeat(session.session_id, user.user_id);
  if (!seat) {
    throw forbidden('You do not have a seat in this game.');
  }

  const question = await questionRepository.findAtPosition(
    session.question_set_id,
    session.current_position
  );
  if (!question || question.question_id !== questionId) {
    throw conflict('NOT_CURRENT_QUESTION', 'That is not the question the game is on.');
  }

  const choice = question.choices.find((item) => item.choice_id === choiceId);
  if (!choice) {
    throw badRequest('CHOICE_NOT_IN_QUESTION', 'That choice does not belong to this question.');
  }

  const elapsedMs = Date.now() - new Date(session.question_started_at).getTime();
  const correct = choice.choice_index === question.correct_index;
  const points = pointsFor(question, correct, elapsedMs);

  return answerRepository.createAndScore({
    playerId: seat.player_id,
    questionId: question.question_id,
    choiceId: choice.choice_id,
    correct,
    points,
  });
}

// Ties share a rank: 1, 2, 2, 4.
async function leaderboard(code, limit = 10) {
  const session = await gameSessionService.findOrFail(code);
  const players = await playerRepository.findAllBySession(session.session_id); // highest score first
  let rank = 0;
  let previousScore = null;
  const ranked = players.map((player, index) => {
    if (player.score !== previousScore) {
      rank = index + 1;
      previousScore = player.score;
    }
    return { rank, nickname: player.nickname, score: player.score };
  });
  return { rows: ranked.slice(0, limit), total: ranked.length, limit };
}

module.exports = { currentQuestion, answer, leaderboard };