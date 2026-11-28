import { Router } from 'express';
import healthRoutes from './health.routes';

const router = Router();

// Mount feature route modules under /api
router.use('/health', healthRoutes);

export default router;
