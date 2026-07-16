import { Router } from 'express';
import { getPlayerMe } from '../controllers/playerDashboardController';
import { authenticate, requirePlayer } from '../middleware/auth';

const router = Router();

router.use(authenticate, requirePlayer);

router.get('/me', getPlayerMe);

export default router;
