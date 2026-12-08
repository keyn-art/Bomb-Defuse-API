const { body, param } = require('express-validator');

// The join code in the URL: exactly six digits, no leading 0.
const codeParam = param('code')
  .matches(/^[1-9][0-9]{5}$/).withMessage('the join code must be six digits');

// A host starts a game from one of their question sets.
const createRules = [
  body('question_set_id')
    .exists().withMessage('question_set_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('question_set_id must be a positive whole number')
    .toInt(),
];

// PATCH changes ONE thing: the status (RUNNING or CLOSED) or the question the game is on.
// LOBBY is where a game starts, so a client may not ask for it.
const statusRules = [
  codeParam,
  body('status')
    .optional()
    .isIn(['RUNNING', 'CLOSED']).withMessage('status must be RUNNING or CLOSED'),
  body('current_position')
    .optional()
    .isInt({ min: 1 }).withMessage('current_position must be a positive whole number')
    .toInt(),
  body().custom((value) => {
    const sent = ['status', 'current_position'].filter((key) => value && value[key] !== undefined);
    if (sent.length !== 1) {
      throw new Error('send exactly one of: status, current_position');
    }
    return true;
  }),
];

module.exports = { codeParam, createRules, statusRules };