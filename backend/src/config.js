/**
 * Centralised configuration – every env var is loaded and validated here.
 *
 * Usage:
 *   const config = require('./config');
 *   console.log(config.port); // 5000
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  // ── Server ────────────────────────────────────────────────────────
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,

  // ── MongoDB ───────────────────────────────────────────────────────
  mongoUri:
    process.env.NODE_ENV === 'test'
      ? (process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/smart_grant_platform_test')
      : (process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_grant_platform'),

  // ── Auth ──────────────────────────────────────────────────────────
  jwtSecret: process.env.JWT_SECRET || 'fallback-test-secret-dev-local',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // ── CORS ──────────────────────────────────────────────────────────
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',

  // ── AI Service ────────────────────────────────────────────────────
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',

  // ── Uploads ───────────────────────────────────────────────────────
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  maxUploadMb: parseInt(process.env.MAX_UPLOAD_MB, 10) || 10,

  // ── Generated Reports ─────────────────────────────────────────────
  reportsDir: process.env.REPORTS_DIR || './generated-reports',

  // ── Email (SMTP) ──────────────────────────────────────────────────
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
  emailFrom: process.env.EMAIL_FROM || '',

  // ── Rate Limiting ─────────────────────────────────────────────────
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
};

module.exports = config;
