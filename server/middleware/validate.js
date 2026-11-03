// server/middleware/validate.js
const AppError = require('../utils/AppError');

// Usage: validate(schema)            -> checks req.body
//        validate(schema, 'query')   -> checks req.query, result in req.validatedQuery
module.exports = (schema, source = 'body') => {
  if (!schema || typeof schema.validate !== 'function') {
    throw new Error('validate() received an invalid schema. Check the import/export names in your validation file.');
  }

  return (req, res, next) => {
    const { value, error } = schema.validate(req[source] ?? {}, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return next(new AppError('Validation failed', 400, error.details.map((d) => d.message)));
    }

    if (source === 'query') req.validatedQuery = value;
    else req[source] = value;
    next();
  };
};