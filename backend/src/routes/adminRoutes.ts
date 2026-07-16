import { Router } from 'express';
import { getDashboard } from '../controllers/adminController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// All routes here are protected and require admin role
router.use(authenticate, requireAdmin);

router.get('/dashboard', getDashboard);

export default router;
