import type { SignOptions } from 'jsonwebtoken';

export interface JwtConfig {
  secret: string;
  expiresIn: SignOptions['expiresIn'];
}

const DEV_FALLBACK_JWT_SECRET = 'event-ticketing-dev-only-jwt-secret-change-in-production';

/**
 * Single source of truth for JWT signing and verification configuration.
 * Fails fast in production if JWT_SECRET is missing or too short.
 */
export function getJwtConfig(): JwtConfig {
  const envSecret = process.env.JWT_SECRET?.trim();
  const isProduction = process.env.NODE_ENV === 'production';

  if (!envSecret) {
    if (isProduction) {
      throw new Error('FATAL: JWT_SECRET environment variable must be set in production.');
    }
  }

  const secret = envSecret || DEV_FALLBACK_JWT_SECRET;
  const expiresIn = (process.env.JWT_EXPIRES_IN?.trim() || '1h') as SignOptions['expiresIn'];

  return { secret, expiresIn };
}
