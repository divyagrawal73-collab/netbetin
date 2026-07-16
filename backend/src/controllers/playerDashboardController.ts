import { Response } from 'express';
import { getPlayerById } from '../models/Player';
import { AuthRequest } from '../middleware/auth';

// GET /api/player/me
export const getPlayerMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const player = await getPlayerById(user.id);

    if (!player) {
      res.status(404).json({ success: false, message: 'Player not found.' });
      return;
    }

    res.json({
      success: true,
      data: {
        id: player.id,
        username: player.username,
        balance: player.balance,
        status: player.is_active ? 'active' : 'disabled',
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
