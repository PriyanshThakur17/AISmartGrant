const { validationResult } = require('express-validator');
const { error } = require('../utils/response');

/**
 * Middleware to check express-validator results.
 * Place after validator chains.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return error(
      res,
      'VALIDATION_ERROR',
      'Input validation failed.',
      422,
      errors.array().map((e) => ({ field: e.path, message: e.msg })),
    );
  }
  next();
};

module.exports = { validate };
