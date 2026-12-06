const { body, param, query } = require('express-validator');
const { pageRules, sortRules } = require('./list.validator');

const idParam = param('id')
  .isInt({ min: 1 }).withMessage('id must be a positive whole number')
  .toInt();

const questionIdParam = param('questionId')
  .isInt({ min: 1 }).withMessage('questionId must be a positive whole number')
  .toInt();

const questionText = () => body('question_text')
  .exists().withMessage('question_text is required')
  .bail()
  .isString().withMessage('question_text must be text')
  .bail()
  .trim()
  .isLength({ min: 3, max: 300 }).withMessage('question_text must be 3 to 300 characters long');

// 2 to 4 choices, and exactly one of them has is_correct: true.
const choices = () => body('choices')
  .exists().withMessage('choices is required')
  .bail()
  .isArray({ min: 2, max: 4 }).withMessage('choices must be a list of 2 to 4 choices')
  .bail()
  .custom((list) => list.filter((choice) => choice && choice.is_correct === true).length === 1)
  .withMessage('choices must have exactly one correct choice');

const choiceText = () => body('choices.*.choice_text')
  .exists().withMessage('each choice needs a choice_text')
  .bail()
  .isString().withMessage('choice_text must be text')
  .bail()
  .trim()
  .isLength({ min: 1, max: 120 }).withMessage('choice_text must be 1 to 120 characters long');

const choiceCorrect = () => body('choices.*.is_correct')
  .exists().withMessage('each choice needs is_correct')
  .bail()
  .isBoolean({ strict: true }).withMessage('is_correct must be true or false');

const createRules = [idParam, questionText(), choices(), choiceText(), choiceCorrect()];

// PATCH changes only what is sent, but at least one thing must be sent.
const updateRules = [
  idParam,
  questionIdParam,
  questionText().optional(),
  choices().optional(),
  choiceText(),
  choiceCorrect(),
  body().custom((value) => {
    const sent = Object.keys(value || {});
    if (!sent.some((key) => ['question_text', 'choices'].includes(key))) {
      throw new Error('send at least one of: question_text, choices');
    }
    return true;
  }),
];

const questionParams = [idParam, questionIdParam];

// sort may only name one of these two columns; q is a search word.
const listRules = [
  idParam,
  ...pageRules,
  ...sortRules(['id', 'text']),
  query('q')
    .optional()
    .isString().withMessage('q must be text')
    .bail()
    .trim()
    .isLength({ max: 100 }).withMessage('q must be at most 100 characters long'),
];

module.exports = { createRules, updateRules, questionParams, listRules };