import { isTrustedClientOrigin } from '../config/clientOrigins.js';
import { ApiError } from '../utils/ApiError.js';

export const trustedClientOrigin = (req, res, next) => {
  if (!isTrustedClientOrigin(req.get('origin'))) {
    return next(new ApiError(403, 'Request origin is not allowed.'));
  }
  return next();
};
