import { Sentry, sentryEnabled } from './instrument';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config, validateProductionConfig } from './config';
import { testConnection } from './config/database';
import { logger } from './utils/logger';
import routes from './routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { globalRateLimiter } from './middleware/rate-limiter';
import { configurePassport } from './config/passport';
import passport from 'passport';
import { randomUUID } from 'crypto';
import { pool } from './config/database';
import { redis } from './config/redis';
import { purgeExpiredData } from './services/privacy.service';
import { releaseExpiredReservations } from './services/carbon-offset.service';

const app = express();

// Trust proxy - Required for rate limiting behind nginx/CapRover
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS - Allow multiple origins
const allowedOrigins = [
  config.frontendUrl,
  'http://localhost:8065',
  'http://localhost:5173',
  'http://localhost:8080',
  'https://ecobserve.aidocumines.com',
  'https://ecobserve.com',
  'https://www.ecobserve.com',
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn(`CORS blocked origin: ${origin}`);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Organization-Id'],
}));

// Rate limiting - Redis-backed distributed sliding window
app.use('/api/', globalRateLimiter);

// Body parsing
// Keep the raw bytes so webhook signatures can be verified exactly as sent.
app.use(express.json({ limit: '10mb', verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Passport OAuth
configurePassport();
app.use(passport.initialize());

// OAuth routes. A provider without credentials sends the user back to sign-in instead of crashing.
const oauthEnabled = (name: 'google' | 'github') => (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (config.oauth[name].clientId && config.oauth[name].clientSecret) return next();
  res.redirect(`${config.frontendUrl}/login?error=oauth_unavailable`);
};
app.use(['/api/auth/google', '/api/auth/google/callback'], oauthEnabled('google'));
app.use(['/api/auth/github', '/api/auth/github/callback'], oauthEnabled('github'));
app.get('/api/auth/google', passport.authenticate('google', { session: false }));
app.get(
  '/api/auth/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${config.frontendUrl}/login?error=oauth_failed` }),
  (req, res) => {
    const result = req.user as any;
    res.cookie('refreshToken', result.tokens.refreshToken, {
      httpOnly: true,
      secure: config.env === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    // No token in the URL: the callback page exchanges the httpOnly refresh cookie for an access token.
    res.redirect(`${config.frontendUrl}/auth/callback`);
  }
);

app.get('/api/auth/github', passport.authenticate('github', { session: false }));
app.get(
  '/api/auth/github/callback',
  passport.authenticate('github', { session: false, failureRedirect: `${config.frontendUrl}/login?error=oauth_failed` }),
  (req, res) => {
    const result = req.user as any;
    res.cookie('refreshToken', result.tokens.refreshToken, {
      httpOnly: true,
      secure: config.env === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    // No token in the URL: the callback page exchanges the httpOnly refresh cookie for an access token.
    res.redirect(`${config.frontendUrl}/auth/callback`);
  }
);

// Request ID: accept an upstream X-Request-Id (nginx) or create one, echo it back, and log it.
app.use((req, res, next) => {
  const incoming = req.headers['x-request-id'];
  const id = typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
  (req as any).id = id;
  res.setHeader('X-Request-Id', id);
  logger.http(`${req.method} ${req.url}`, { requestId: id });
  next();
});

// API routes
app.use('/api', routes);

// Error handling
app.use(notFoundHandler);
if (sentryEnabled) Sentry.setupExpressErrorHandler(app);
app.use(errorHandler);

// Start server
async function start() {
  validateProductionConfig(config, (msg) => logger.warn(msg));

  // Test database connection
  const dbConnected = await testConnection();
  if (!dbConnected) {
    logger.error('Failed to connect to database. Exiting...');
    process.exit(1);
  }

  server = app.listen(config.port, () => {
    logger.info(`Server running on port ${config.port} in ${config.env} mode`);
    logger.info(`API available at http://localhost:${config.port}/api`);
  });

  // Data retention (production/DATA_RETENTION.md): once shortly after start, then daily.
  // The purge is idempotent, so running it on several instances is harmless.
  setTimeout(() => { purgeExpiredData().catch((e) => logger.error('Retention purge failed', e)); }, 60_000).unref();
  setInterval(() => { purgeExpiredData().catch((e) => logger.error('Retention purge failed', e)); }, 24 * 60 * 60 * 1000).unref();
  // Unpaid carbon credit reservations: release hourly.
  setInterval(() => { releaseExpiredReservations().catch((e) => logger.error('Offset reservation release failed', e)); }, 60 * 60 * 1000).unref();
}

let server: ReturnType<typeof app.listen> | undefined;
let shuttingDown = false;

// Graceful shutdown: stop accepting connections, let in-flight requests finish,
// close the database pool and Redis, and force-exit after 10 seconds.
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received. Shutting down gracefully...`);
  const force = setTimeout(() => {
    logger.error('Forced shutdown after 10s');
    process.exit(1);
  }, 10_000);
  force.unref();
  try {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    await pool.end().catch(() => undefined);
    await redis.quit().catch(() => undefined);
    if (sentryEnabled) await Sentry.close(2000);
  } finally {
    process.exit(0);
  }
}

process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
process.on('SIGINT', () => { void shutdown('SIGINT'); });

if (require.main === module) {
  start();
}

export default app;
