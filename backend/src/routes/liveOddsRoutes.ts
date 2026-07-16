import { Router, Response } from 'express';
import { authenticate, requirePlayer } from '../middleware/auth';
import { getCurrentOdds } from '../sports/services/oddsService';

const router = Router();

router.get('/:fixtureId', authenticate, requirePlayer, async (req, res: Response): Promise<void> => {
  try {
    const fixtureId = req.params.fixtureId as string;
    const odds = await getCurrentOdds(fixtureId);

    if (odds) {
      res.json({ success: true, data: odds });
    } else {
      res.status(404).json({ success: false, message: 'No odds available' });
    }
  } catch (error) {
    console.error('Error fetching live odds:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

export default router;
