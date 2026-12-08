const { body, query } = require('express-validator');
const { codeParam } = require('./game-session.validator');

const codeRules = [codeParam];

// An answer carries only two ids. The server works out everything else.
const answerRules = [
  codeParam,
  body('question_id')
    .exists().withMessage('question_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('question_id must be a positive whole number')
    .toInt(),
  body('choice_id')
    .exists().withMessage('choice_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('choice_id must be a positive whole number')
    .toInt(),
];

const leaderboardRules = [
  codeParam,
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('limit must be 1 to 50')
    .toInt(),
];

module.exports = { codeRules, answerRules, leaderboardRules };