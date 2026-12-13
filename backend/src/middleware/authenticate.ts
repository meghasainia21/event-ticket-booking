import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { userRepository } from '../repositories/userRepository';
import { verifyToken } from '../utils/jwt';
import { asyncHandler } from '../utils/asyncHandler';
import { UnauthenticatedError } from '../utils/errors';

/**
 * Verifies the Bearer token and loads the user. The role is read from the database (not the token)
 * so a demoted or deleted user loses access immediately instead of when the token expires.
 */
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new UnauthenticatedError('Missing or malformed Authorization header');
  }
  let userId: string;
  try {
    userId = verifyToken(header.slice('Bearer '.length).trim()).sub;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError)
      throw new UnauthenticatedError('Token has expired', 'TOKEN_EXPIRED');
    throw new UnauthenticatedError('Invalid token', 'INVALID_TOKEN');
  }
  const user = await userRepository.findById(userId);
  if (!user) throw new UnauthenticatedError('Account no longer exists', 'INVALID_TOKEN');
  req.user = { id: user.id, role: user.role };
  next();
});
