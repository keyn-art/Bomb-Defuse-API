const { body, param } = require('express-validator');

// School IDs in this project look like 2099-1001: four digits, a hyphen, four digits.
const schoolId = () => body('school_id')
  .exists().withMessage('school_id is required')
  .bail()
  .isString().withMessage('school_id must be text')
  .bail()
  .trim()
  .matches(/^\d{4}-\d{4}$/).withMessage('school_id must look like 2099-1001');

const fullName = () => body('full_name')
  .exists().withMessage('full_name is required')
  .bail()
  .isString().withMessage('full_name must be text')
  .bail()
  .trim()
  .isLength({ min: 2, max: 100 })
  .withMessage('full_name must be 2 to 100 characters long');

const email = () => body('email')
  .exists().withMessage('email is required')
  .bail()
  .isString().withMessage('email must be text')
  .bail()
  .trim()
  .isLength({ max: 255 }).withMessage('email must be at most 255 characters long')
  .bail()
  .isEmail().withMessage('email must be a valid email address');

// bcrypt reads only 72 bytes, so 72 is the longest password we accept.
const newPassword = () => body('password')
  .exists().withMessage('password is required')
  .bail()
  .isString().withMessage('password must be text')
  .bail()
  .isLength({ min: 8, max: 72 })
  .withMessage('password must be 8 to 72 characters long')
  .bail()
  .matches(/[A-Za-z]/).withMessage('password must contain a letter')
  .bail()
  .matches(/\d/).withMessage('password must contain a number');

// There is deliberately NO rule for "role" in register. With matchedData, a
// "role" in the body never reaches the service, so nobody can ask for ADMIN.
const registerRules = [schoolId(), fullName(), email(), newPassword()];

// Login only checks that both fields exist and are text. A wrong format is a
// wrong login (401), not a 400, so the reply tells a stranger nothing.
const loginRules = [
  body('school_id')
    .exists().withMessage('school_id is required')
    .bail()
    .isString().withMessage('school_id must be text'),
  body('password')
    .exists().withMessage('password is required')
    .bail()
    .isString().withMessage('password must be text'),
];

const roleRules = [
  param('id')
    .isInt({ min: 1 }).withMessage('id must be a positive whole number')
    .bail()
    .toInt(),
  body('role')
    .exists().withMessage('role is required')
    .bail()
    .isString().withMessage('role must be text')
    .bail()
    .isIn(['PLAYER', 'HOST', 'ADMIN'])
    .withMessage('role must be PLAYER, HOST or ADMIN'),
];

module.exports = { registerRules, loginRules, roleRules };