import { Router, Response } from 'express';
import { authenticate, requirePlayer } from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';
import { createCashOutOffer, confirmCashOut, getPlayerCashOutOffers } from '../sports/services/cashoutService';

const router = Router();

router.post('/:betId', authenticate, requirePlayer, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const betId = parseInt(req.params.betId as string);
    const offer = await createCashOutOffer(betId, user.id);
    res.json({ success: true, data: offer });
  } catch (error) {
    console.error('Error creating cash out offer:', error);
    res.status(400).json({ success: false, message: String(error) });
  }
});

router.post('/:offerId/confirm', authenticate, requirePlayer, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const offerId = parseInt(req.params.offerId as string);
    const result = await confirmCashOut(offerId, user.id);

    if (result.success) {
      res.json({ success: true, message: `Cashed out for ${result.amount} Coins` });
    } else {
      res.status(400).json({ success: false, message: 'Cash out offer expired or invalid' });
    }
  } catch (error) {
    console.error('Error confirming cash out:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

router.get('/', authenticate, requirePlayer, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const offers = await getPlayerCashOutOffers(user.id);
    res.json({ success: true, data: offers });
  } catch (error) {
    console.error('Error fetching cash out offers:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

export default router;
