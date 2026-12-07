const { body, param, query } = require('express-validator');
const { pageRules, sortRules } = require('./list.validator');

// A value in the URL: /question-sets/:id
const idParam = param('id')
  .isInt({ min: 1 }).withMessage('id must be a positive whole number')
  .toInt();

// title: text, required (NOT NULL in the table)
const title = () => body('title')
  .exists().withMessage('title is required')
  .bail()
  .isString().withMessage('title must be text')
  .bail()
  .trim()
  .isLength({ min: 3, max: 150 }).withMessage('title must be 3 to 150 characters long');

// description: text, may be empty (allowNull in the table)
const description = () => body('description')
  .optional({ values: 'null' })
  .isString().withMessage('description must be text')
  .bail()
  .trim()
  .isLength({ max: 500 }).withMessage('description must be at most 500 characters long');

const createRules = [title(), description()];

// PATCH changes only what is sent: every field is optional, but not all of them at once.
const updateRules = [
  idParam,
  title().optional(),
  description(),
  body().custom((value) => {
    const sent = Object.keys(value || {});
    if (!sent.some((key) => ['title', 'description'].includes(key))) {
      throw new Error('send at least one of: title, description');
    }
    return true;
  }),
];

// GET /question-sets?page=2&limit=5&sort=title&order=desc&q=wire
const listRules = [
  ...pageRules,
  ...sortRules(['id', 'title']),
  query('q')
    .optional()
    .isString().withMessage('q must be text')
    .bail()
    .trim()
    .isLength({ max: 100 }).withMessage('q must be at most 100 characters long'),
];

// GET /question-sets/:id?include=questions
const getRules = [
  idParam,
  query('include').optional().isIn(['questions']).withMessage('include must be questions'),
];

module.exports = { idParam, createRules, updateRules, listRules, getRules };