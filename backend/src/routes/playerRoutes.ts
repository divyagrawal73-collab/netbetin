import { Router } from 'express';
import {
  listPlayers,
  getPlayer,
  createPlayer,
  editPlayer,
  togglePlayerStatus,
  deletePlayer,
  updateBalance,
} from '../controllers/playerController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { auditLog } from '../middleware/auditMiddleware';

const router = Router();

// All routes here are protected and require admin role
router.use(authenticate, requireAdmin);

router.get('/', listPlayers);
router.post('/', auditLog('create', 'player'), createPlayer);
router.get('/:id', getPlayer);
router.put('/:id', auditLog('update', 'player'), editPlayer);
router.patch('/:id/status', auditLog('toggle_status', 'player'), togglePlayerStatus);
router.patch('/:id/balance', auditLog('update_balance', 'player'), updateBalance);
router.delete('/:id', auditLog('delete', 'player'), deletePlayer);

export default router;
