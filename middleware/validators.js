const { body, validationResult } = require('express-validator');

/** UID: alphanumeric, 3-30 chars, common for game/social profile IDs */
const uidRules = () =>
  body('uid')
    .trim()
    .notEmpty().withMessage('UID is required.')
    .isLength({ min: 3, max: 30 }).withMessage('UID must be between 3 and 30 characters.')
    .matches(/^[a-zA-Z0-9_-]+$/).withMessage('UID can only contain letters, numbers, hyphens and underscores.');

const platformRules = () =>
  body('platform')
    .trim()
    .notEmpty().withMessage('Platform/service type is required.')
    .isLength({ max: 50 });

const registerRules = () => [
  body('fullName').trim().notEmpty().withMessage('Full name is required.').isLength({ max: 150 }),
  body('email').trim().isEmail().withMessage('A valid email address is required.').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.password) {
      throw new Error('Passwords do not match.');
    }
    return true;
  }),
  body('acceptTerms').custom((value) => {
    if (value !== true && value !== 'true' && value !== 'on') {
      throw new Error('You must accept the Terms & Conditions.');
    }
    return true;
  }),
];

const loginRules = () => [
  body('email').trim().isEmail().withMessage('A valid email address is required.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
];

const contactRules = () => [
  body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 150 }),
  body('email').trim().isEmail().withMessage('A valid email address is required.').normalizeEmail(),
  body('message').trim().notEmpty().withMessage('Message is required.').isLength({ max: 3000 }),
];

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });
  }
  next();
}

module.exports = {
  uidRules,
  platformRules,
  registerRules,
  loginRules,
  contactRules,
  handleValidation,
};
