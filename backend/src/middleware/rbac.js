const { error } = require('../utils/response');

/**
 * Role-based access control middleware factory.
 * Usage: authorize('admin', 'reviewer')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, 'AUTH_REQUIRED', 'Authentication required.', 401);
    }
    if (!roles.includes(req.user.role)) {
      return error(res, 'FORBIDDEN', 'You do not have permission to perform this action.', 403);
    }
    next();
  };
};

module.exports = { authorize };
