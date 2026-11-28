import { Router, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

/**
 * GET /api/health
 * Simple health-check endpoint to confirm the API server is running.
 */
router.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'UP',
    app: 'Student Management System',
  });
});

/**
 * GET /api/health/db
 * Verifies MySQL connectivity by counting records in the User table.
 */
router.get(
  '/db',
  asyncHandler(async (_req: Request, res: Response) => {
    const users = await prisma.user.count();
    res.status(200).json({
      status: 'UP',
      users,
    });
  })
);

export default router;
