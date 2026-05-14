// src/middleware/validate.js
const { error } = require('../utils/response');

/**
 * validate(schema) — validates req.body using Zod schema
 */
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return error(res, 'UNPROCESSABLE', 'Validation failed', result.error.flatten().fieldErrors);
    }
    req.body = result.data;
    next();
  };
}

module.exports = { validate };