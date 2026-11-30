const jwt = require('jsonwebtoken');
const config = require('../config');
const { error } = require('../utils/response');

/**
 * JWT verification middleware.
 * Attaches req.user = { id, role, email }.
 */
const authenticate = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return error(res, 'AUTH_REQUIRED', 'Authentication required.', 401);
  }

  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, config.jwtSecret || 'dev-secret-key');
    req.user = { id: decoded.id, role: decoded.role, email: decoded.email };
    next();
  } catch (err) {
    return error(res, 'INVALID_TOKEN', 'Invalid or expired token.', 401);
  }
};

module.exports = { authenticate };
