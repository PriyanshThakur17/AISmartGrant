const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');
const { success, error } = require('../utils/response');
const { logAudit } = require('../services/auditService');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role, email: user.email },
    config.jwtSecret || 'dev-secret-key',
    { expiresIn: config.jwtExpiresIn },
  );
};

/**
 * POST /api/auth/register
 * Only creates applicant users (no self-selected privileged roles).
 */
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Check for existing user
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return error(res, 'DUPLICATE_EMAIL', 'A user with this email already exists.', 409);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Force role to applicant
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'applicant',
    });

    const token = generateToken(user);

    await logAudit(user._id, 'USER_REGISTERED', 'User', user._id, { email: user.email });

    return success(res, { token, user }, 201);
  } catch (err) {
    console.error('Register error:', err);
    return error(res, 'INTERNAL_ERROR', 'Registration failed.', 500);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return error(res, 'INVALID_CREDENTIALS', 'Invalid email or password.', 401);
    }

    if (!user.isActive) {
      return error(res, 'ACCOUNT_DISABLED', 'Account has been disabled.', 403);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return error(res, 'INVALID_CREDENTIALS', 'Invalid email or password.', 401);
    }

    const token = generateToken(user);

    await logAudit(user._id, 'USER_LOGIN', 'User', user._id, { email: user.email });

    return success(res, { token, user });
  } catch (err) {
    console.error('Login error:', err);
    return error(res, 'INTERNAL_ERROR', 'Login failed.', 500);
  }
};

/**
 * GET /api/auth/me
 */
const me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return error(res, 'USER_NOT_FOUND', 'User not found.', 404);
    }
    return success(res, { user });
  } catch (err) {
    console.error('Me error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to fetch user.', 500);
  }
};

module.exports = { register, login, me };
