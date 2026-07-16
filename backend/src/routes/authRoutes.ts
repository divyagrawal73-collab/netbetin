import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { adminLogin, playerLogin, getMe, changePassword } from '../controllers/authController';
import { authenticate } from '../middleware/auth';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 50, // 50 login attempts per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later.' },
});

router.post('/admin/login', loginLimiter, adminLogin);
router.post('/player/login', loginLimiter, playerLogin);
router.get('/me', authenticate, getMe);
router.post('/change-password', authenticate, changePassword);

export default router;
