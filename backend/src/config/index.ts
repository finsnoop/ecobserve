import dotenv from 'dotenv';

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '8035', 10),
  
  // Database
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'ecobserve',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    ssl: process.env.DB_SSL === 'true',
  },
  
  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  
  // JWT
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'your-super-secret-access-key-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-key-change-in-production',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  
  // OAuth
  oauth: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      callbackUrl: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:8035/api/auth/google/callback',
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID || '',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
      callbackUrl: process.env.GITHUB_CALLBACK_URL || 'http://localhost:8035/api/auth/github/callback',
    },
  },
  
  // Frontend URL (for CORS and redirects)
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  
  // Rate limiting - tiered limits for production at scale
  rateLimit: {
    global: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_GLOBAL_MAX || '2000', 10),
    },
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_AUTH_MAX || '10', 10),
    },
    passwordReset: {
      windowMs: 60 * 60 * 1000, // 1 hour
      max: parseInt(process.env.RATE_LIMIT_PWD_MAX || '3', 10),
    },
    authenticated: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_AUTHENTICATED_MAX || '3000', 10),
    },
    calculator: {
      windowMs: 24 * 60 * 60 * 1000, // 24 hours
      max: parseInt(process.env.RATE_LIMIT_CALC_MAX || '5', 10),
    },
  },
  
  // Bcrypt
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12', 10),

  /** Where suspicious-login alerts go. Unset: no alert emails (sign-ins are still recorded and logged). */
  securityAlertEmail: process.env.SECURITY_ALERT_EMAIL || '',

  // Paystack Payment Gateway
  paystack: {
    secretKey: process.env.PAYSTACK_SECRET_KEY || '',
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || '',
    callbackUrl: process.env.PAYSTACK_CALLBACK_URL || 'https://ecobserve.com/api/payments/callback',
    webhookUrl: process.env.PAYSTACK_WEBHOOK_URL || 'https://ecobserve.com/api/payments/webhook',
  },

  // Email Configuration
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '465', 10),
    secure: process.env.EMAIL_USE_SSL === 'true' || process.env.EMAIL_USE_SSL === 'True',
    auth: {
      user: process.env.EMAIL_HOST_USER || '',
      pass: process.env.EMAIL_HOST_PASSWORD || '',
    },
    from: process.env.DEFAULT_FROM_EMAIL || 'no-reply@ecobserve.com',
  },

  // Security
  security: {
    emailVerificationTokenExpiry: 24 * 60 * 60 * 1000, // 24 hours
    passwordResetTokenExpiry: 60 * 60 * 1000, // 1 hour
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
  },
};

/**
 * Refuse to start in production with missing or placeholder secrets.
 * Placeholders like "your-super-secret..." would let anyone forge login tokens,
 * and an empty Paystack key would let anyone forge payment webhooks.
 */
export function validateProductionConfig(cfg = config, log: (msg: string) => void = console.warn): void {
  if (cfg.env !== 'production') return;
  const problems: string[] = [];
  const weak = (v: string) => !v || v.length < 32 || /change-in-production|your-|secret-key|changeme/i.test(v);
  if (weak(cfg.jwt.accessSecret)) problems.push('JWT_ACCESS_SECRET must be a random value of at least 32 characters');
  if (weak(cfg.jwt.refreshSecret)) problems.push('JWT_REFRESH_SECRET must be a random value of at least 32 characters');
  if (cfg.jwt.accessSecret && cfg.jwt.accessSecret === cfg.jwt.refreshSecret) problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ');
  if (!cfg.paystack.secretKey) problems.push('PAYSTACK_SECRET_KEY is required');
  if (!cfg.database.password || cfg.database.password === 'postgres') problems.push('DB_PASSWORD must be set to a strong value (not empty or "postgres")');
  if (!cfg.redis.password) problems.push('REDIS_PASSWORD is required');
  if (process.env.SSO_ENCRYPTION_KEY && Buffer.from(process.env.SSO_ENCRYPTION_KEY, 'base64').length !== 32) {
    problems.push('SSO_ENCRYPTION_KEY must be 32 random bytes, base64-encoded (openssl rand -base64 32)');
  }
  if (problems.length) {
    throw new Error(`Unsafe production configuration:\n - ${problems.join('\n - ')}`);
  }
  if (cfg.paystack.secretKey.startsWith('sk_test_')) log('WARNING: PAYSTACK_SECRET_KEY is a test key; live payments will not be processed.');
}

export default config;

