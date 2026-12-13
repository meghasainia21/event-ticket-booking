import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { userRepository } from '../repositories/userRepository';
import { ConflictError, UnauthenticatedError } from '../utils/errors';
import { signToken } from '../utils/jwt';
import { presentUser } from '../utils/serializers';
import type { LoginInput, RegisterInput } from '../validators/auth.validators';

// Pre-computed hash so login takes the same time whether or not the email exists (blocks timing-based user enumeration).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', env.BCRYPT_ROUNDS);

export const authService = {
  async register(input: RegisterInput) {
    if (await userRepository.findByEmail(input.email)) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
    }
    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    // Role is never taken from user input: self-registration always yields a USER.
    const user = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'USER',
    });
    return { token: signToken(user), user: presentUser(user) };
  },

  async login(input: LoginInput) {
    const user = await userRepository.findByEmail(input.email);
    const matches = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !matches) {
      throw new UnauthenticatedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }
    return { token: signToken(user), user: presentUser(user) };
  },

  async me(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw new UnauthenticatedError('Account no longer exists', 'INVALID_TOKEN');
    return presentUser(user);
  },
};
