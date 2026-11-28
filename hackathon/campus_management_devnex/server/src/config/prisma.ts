import { PrismaClient } from '@prisma/client';
import { env } from './env';

// Store the PrismaClient instance on globalThis during development so
// hot-reloads with tsx/ts-node do not exhaust MySQL connection pools.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
