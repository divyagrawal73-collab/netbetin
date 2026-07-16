import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { processBet } from '../casino/services/casinoService';

const TOTAL_NUMBERS = 40;
const NUMBERS_DRAWN = 10;

const PAYOUT_TABLE: Record<number, Record<number, number>> = {
  1:  { 1: 3.7 },
  2:  { 2: 2.5 },
  3:  { 3: 2.2, 4: 5 },
  4:  { 4: 2, 5: 4, 6: 12 },
  5:  { 3: 1.5, 4: 5, 5: 50 },
  6:  { 4: 2, 5: 4, 6: 25 },
  7:  { 5: 2, 6: 4, 7: 20 },
  8:  { 6: 2, 7: 4, 8: 15 },
  9:  { 7: 2, 8: 3, 9: 10 },
  10: { 8: 2, 9: 3, 10: 8 },
};

function drawNumbers(count: number, max: number): number[] {
  const pool = Array.from({ length: max }, (_, i) => i + 1);
  const drawn: number[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    drawn.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return drawn.sort((a, b) => a - b);
}

export const playKeno = async (req: AuthRequest, res: Response): Promise<void> => {
  const { picks } = req.body;

  if (!Array.isArray(picks) || picks.length < 1 || picks.length > 10) {
    res.status(400).json({ success: false, message: 'Pick 1-10 numbers.' });
    return;
  }

  const uniquePicks = [...new Set(picks)];
  if (uniquePicks.length !== picks.length || picks.some((p: number) => p < 1 || p > 40)) {
    res.status(400).json({ success: false, message: 'Picks must be unique numbers between 1 and 40.' });
    return;
  }

  await processBet(req, res, 'keno', () => {
    const drawn = drawNumbers(NUMBERS_DRAWN, TOTAL_NUMBERS);
    const matches = picks.filter((p: number) => drawn.includes(p)).length;

    const payoutTable = PAYOUT_TABLE[picks.length] || {};
    const multiplier = payoutTable[matches] || 0;

    return {
      result: multiplier > 0 ? 'win' : 'loss',
      multiplier: multiplier || 1,
      gameData: {
        picks,
        drawn,
        matches,
        multiplier: multiplier || 0,
      },
    };
  });
};

export const getKenoHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { getPlayerGameHistory } = require('../models/CasinoHistory');
    const { mapHistoryRows } = require('../casino/utils/history');
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'keno', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
