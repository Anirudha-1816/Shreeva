
export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message =
    statusCode >= 500
      ? 'Internal Server Error'
      : err.message || 'Request failed';

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  }

  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid value provided';
  }

  if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate field value entered';
  }

  if (statusCode >= 500) {
    console.error('Server Error:', err);
  }

  const response = {
    success: false,
    message,
  };

  if (Array.isArray(err.errors) && err.errors.length > 0) {
    response.errors = err.errors;
  } else if (err.name === 'ValidationError') {
    response.errors = Object.entries(err.errors).map(([path, error]) => ({
      path,
      message: error.message,
    }));
  }

  if (process.env.NODE_ENV === 'development') {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};
