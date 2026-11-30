/**
 * Smart Grant Platform – Express API entry point.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');

const config = require('./config');

// ── Route imports ───────────────────────────────────────────────────
const authRoutes = require('./routes/authRoutes');
const proposalRoutes = require('./routes/proposalRoutes');
const documentRoutes = require('./routes/documentRoutes');
const adminRoutes = require('./routes/adminRoutes');
const upload = require('./middleware/upload');
const { authenticate } = require('./middleware/auth');

// ── Validate required env vars ──────────────────────────────────────
const REQUIRED_ENV = ['JWT_SECRET'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length && config.nodeEnv === 'production') {
  console.error(`❌  Missing required env vars: ${missing.join(', ')}`);
  process.exit(1);
}
if (missing.length && config.nodeEnv !== 'production') {
  console.warn(`⚠️  Missing env vars (non-prod, continuing): ${missing.join(', ')}`);
}

// ── Ensure local directories exist ──────────────────────────────────
[config.uploadDir, config.reportsDir].forEach((dir) => {
  const absDir = path.resolve(dir);
  if (!fs.existsSync(absDir)) {
    fs.mkdirSync(absDir, { recursive: true });
    console.log(`📁  Created directory: ${absDir}`);
  }
});

// ── Express app ─────────────────────────────────────────────────────
const app = express();

// Security headers
app.use(helmet());

// CORS
const allowedOrigins = config.frontendOrigin
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin ${origin} not allowed`));
    },
    credentials: true,
  }),
);

// Request logging
if (config.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiting
const limiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later.',
    },
  },
});
app.use(limiter);

// Body parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Health check & Root ─────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({
    service: 'smart-grant-backend',
    status: 'online',
    message: 'Smart Grant Platform API Gateway is running.',
    healthCheck: '/api/health',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    data: {
      status: 'ok',
      service: 'smart-grant-backend',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  });
});

// ── API Routes ──────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/proposals', proposalRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/admin', adminRoutes);

// ── 404 handler ─────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
    },
  });
});

// ── Global error handler ────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message:
        config.nodeEnv === 'production'
          ? 'An unexpected error occurred.'
          : err.message,
    },
  });
});

// ── MongoDB connection & server start ───────────────────────────────
const startServer = async () => {
  try {
    await mongoose.connect(config.mongoUri);
    console.log('✅  MongoDB connected');
  } catch (err) {
    console.error('❌  MongoDB connection failed:', err.message);
    if (config.nodeEnv === 'production') {
      process.exit(1);
    }
    console.warn('⚠️  Continuing without MongoDB (non-production)');
  }

  const server = app.listen(config.port, () => {
    console.log(
      `🚀  Server running on http://localhost:${config.port}  [${config.nodeEnv}]`,
    );
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    console.log(`\n🛑  ${signal} received – shutting down…`);
    server.close(async () => {
      await mongoose.connection.close();
      console.log('👋  Server closed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

// Only start listening when run directly (not during tests)
if (require.main === module) {
  startServer();
}

module.exports = app;
