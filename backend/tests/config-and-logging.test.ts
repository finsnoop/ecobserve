import { describe, it, expect } from 'vitest';
import { validateProductionConfig, config } from '../src/config';
import { redact } from '../src/middleware/errorHandler';

const strong = 'x'.repeat(40);
const prod = (over: any = {}) => ({
  ...config,
  env: 'production',
  jwt: { ...config.jwt, accessSecret: strong + 'a', refreshSecret: strong + 'b' },
  paystack: { ...config.paystack, secretKey: 'sk_live_abc' },
  database: { ...config.database, password: 'a-strong-db-password' },
  redis: { ...config.redis, password: 'a-strong-redis-password' },
  ...over,
});

describe('production config validation', () => {
  it('accepts a complete configuration', () => {
    expect(() => validateProductionConfig(prod() as any, () => {})).not.toThrow();
  });
  it('rejects placeholder JWT secrets', () => {
    expect(() => validateProductionConfig(prod({ jwt: { ...config.jwt, accessSecret: 'your-super-secret-access-key-change-in-production', refreshSecret: strong } }) as any, () => {})).toThrow(/JWT_ACCESS_SECRET/);
  });
  it('rejects the default database password', () => {
    expect(() => validateProductionConfig(prod({ database: { ...config.database, password: 'postgres' } }) as any, () => {})).toThrow(/DB_PASSWORD/);
  });
  it('rejects a missing Redis password', () => {
    expect(() => validateProductionConfig(prod({ redis: { ...config.redis, password: undefined } }) as any, () => {})).toThrow(/REDIS_PASSWORD/);
  });
  it('does nothing outside production', () => {
    expect(() => validateProductionConfig({ ...config, env: 'development' } as any, () => {})).not.toThrow();
  });
});

describe('log redaction', () => {
  it('removes secrets at any depth', () => {
    const out: any = redact({ email: 'a@b.c', password: 'p', nested: { refreshToken: 't', otpCode: '1', ok: 1 } });
    expect(out.email).toBe('a@b.c');
    expect(out.password).toBe('[redacted]');
    expect(out.nested.refreshToken).toBe('[redacted]');
    expect(out.nested.otpCode).toBe('[redacted]');
    expect(out.nested.ok).toBe(1);
  });
});
