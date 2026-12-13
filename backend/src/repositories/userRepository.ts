import type { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { Db } from './types';

export const userRepository = {
  findById: (id: string, db: Db = prisma) => db.user.findUnique({ where: { id } }),
  findByEmail: (email: string, db: Db = prisma) => db.user.findUnique({ where: { email } }),
  create: (
    data: { name: string; email: string; passwordHash: string; role?: Role },
    db: Db = prisma,
  ) => db.user.create({ data }),
};
