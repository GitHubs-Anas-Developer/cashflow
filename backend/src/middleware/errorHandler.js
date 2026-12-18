function errorHandler(err, _req, res, _next) {
  console.error('Unhandled error:', err);

  if (err.code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A record with this unique value already exists',
    });
    return;
  }

  const status = err.statusCode ?? 500;
  res.status(status).json({
    success: false,
    message: status === 500 ? 'Internal server error' : err.message,
  });
}

module.exports = { errorHandler };
