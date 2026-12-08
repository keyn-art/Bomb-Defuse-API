const { matchedData } = require('express-validator');
const playService = require('../services/play.service');
const { TIME_LIMIT_MS } = require('../services/scoring');
const { envelope } = require('../utils/paginate');

// What a client sees of the current question. There is no is_correct here, ever.
function questionToJson(session, question, total) {
  return {
    id: question.question_id,
    position: session.current_position,
    total,
    question_text: question.question_text,
    choices: question.choices.map((choice) => ({
      id: choice.choice_id,
      choice_index: choice.choice_index,
      choice_text: choice.choice_text,
    })),
    question_started_at: session.question_started_at,
    time_limit_seconds: TIME_LIMIT_MS / 1000,
  };
}

async function question(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const result = await playService.currentQuestion(code);
  res.status(200).json(questionToJson(result.session, result.question, result.total));
}

async function answer(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const body = matchedData(req, { locations: ['body'] });
  const result = await playService.answer(code, body, req.user);
  res.status(201).json({
    question_id: result.answer.question_id,
    choice_id: result.answer.choice_id,
    correct: result.answer.correct,
    points: result.answer.points,
    score: result.player.score,
  });
}

async function leaderboard(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const { limit } = matchedData(req, { locations: ['query'] });
  const result = await playService.leaderboard(code, limit);
  res.status(200).json(envelope(result.rows, result.total, { page: 1, limit: result.limit }));
}

module.exports = { question, answer, leaderboard };