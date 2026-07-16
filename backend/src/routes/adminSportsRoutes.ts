import { Router, Request, Response } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth';
import { auditLog } from '../middleware/auditMiddleware';
import { resolveMatch } from '../controllers/sportsSettlementController';
import { createMatch, updateMatch, deleteMatch, updateOdds } from '../controllers/adminMatchController';
import pool from '../database/db';

const router = Router();

// PUT /api/admin/sports/matches/:id/suspend
router.put('/matches/:id/suspend', authenticate, requireAdmin, auditLog('suspend', 'match'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { suspend } = req.body;

    await pool.query(
      `UPDATE matches SET is_betting_suspended = $1 WHERE id = $2`,
      [suspend, id]
    );

    res.json({ success: true, message: `Match ${suspend ? 'suspended' : 'unsuspended'} successfully.` });
  } catch (error) {
    console.error('Error updating match suspension:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

// POST /api/admin/sports/matches
router.post('/matches', authenticate, requireAdmin, auditLog('create', 'match'), createMatch);

// PUT /api/admin/sports/matches/:id
router.put('/matches/:id', authenticate, requireAdmin, auditLog('update', 'match'), updateMatch);

// DELETE /api/admin/sports/matches/:id
router.delete('/matches/:id', authenticate, requireAdmin, auditLog('delete', 'match'), deleteMatch);

// PUT /api/admin/sports/matches/:id/odds
router.put('/matches/:id/odds', authenticate, requireAdmin, auditLog('update_odds', 'match'), updateOdds);

// PUT /api/admin/sports/matches/:id/resolve
router.put('/matches/:id/resolve', authenticate, requireAdmin, auditLog('resolve', 'match'), resolveMatch);

export default router;
