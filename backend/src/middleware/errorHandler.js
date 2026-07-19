const { AppError } = require('../utils/errors');

// Central error handler: converts thrown errors (AppError, Prisma errors, or
// anything unexpected) into a consistent JSON error shape.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: { message: err.message, code: err.code } });
  }

  // Prisma known errors (e.g. unique constraint) leaking through unexpectedly.
  if (err.code && err.code.startsWith('P')) {
    return res.status(409).json({ error: { message: 'Database constraint violation', code: err.code } });
  }

  console.error(err);
  return res.status(500).json({ error: { message: 'Internal server error', code: 'INTERNAL_ERROR' } });
}

function notFound(req, res) {
  res.status(404).json({ error: { message: `Route ${req.method} ${req.originalUrl} not found`, code: 'ROUTE_NOT_FOUND' } });
}

module.exports = { errorHandler, notFound };
