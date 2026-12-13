import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface TokenClaims {
  sub: string;
}

/** HS256 is pinned on both sign and verify so "alg: none"/algorithm-confusion tricks are rejected. */
export function signToken(user: { id: string; role: string }): string {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): TokenClaims {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  if (typeof payload === 'string' || !payload.sub)
    throw new jwt.JsonWebTokenError('Invalid token payload');
  return { sub: payload.sub };
}
