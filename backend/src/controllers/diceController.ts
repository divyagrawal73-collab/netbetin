import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getPlayerGameHistory } from '../models/CasinoHistory';
import { processBet } from '../casino/services/casinoService';
import { mapHistoryRows } from '../casino/utils/history';

const MIN_TARGET = 2.00;
const MAX_TARGET = 98.00;
const HOUSE_EDGE = 0.99; // 1% house edge

function calculateMultiplier(betType: 'under' | 'over', target: number): number {
  let chanceToWin: number;
  if (betType === 'under') {
    chanceToWin = target;          // e.g. under 50 → 50% chance
  } else {
    chanceToWin = 100 - target;    // e.g. over 75 → 25% chance
  }
  // 99/chanceToWin already embeds the house edge (99 vs 100 = 1% edge)
  const multiplier = 99 / chanceToWin;
  return Math.round(multiplier * 10000) / 10000; // 4 decimal places
}

// POST /api/casino/dice
export const playDice = async (req: AuthRequest, res: Response): Promise<void> => {
  const { betType, target } = req.body;

  // 1. Game Specific Validation
  if (betType !== 'under' && betType !== 'over') {
    res.status(400).json({ success: false, message: 'Bet type must be under or over.' });
    return;
  }

  const targetNum = typeof target === 'number' ? target : parseFloat(target);
  if (isNaN(targetNum) || targetNum < MIN_TARGET || targetNum > MAX_TARGET) {
    res.status(400).json({
      success: false,
      message: `Target must be between ${MIN_TARGET} and ${MAX_TARGET}.`,
    });
    return;
  }
  const roundedTarget = Math.round(targetNum * 100) / 100;

  // 2. Delegate to Casino Service
  await processBet(req, res, 'dice', () => {
    // Generate Roll
    const roll = Math.round((Math.random() * 99.99) * 100) / 100;

    // Determine Win/Loss
    const won =
      (betType === 'under' && roll < roundedTarget) ||
      (betType === 'over' && roll > roundedTarget);

    // Calculate Multiplier
    const multiplier = calculateMultiplier(betType, roundedTarget);

    // Return outcome to the engine
    return {
      result: won ? 'win' : 'loss',
      multiplier,
      gameData: {
        roll,
        target: roundedTarget,
        betType,
      },
    };
  });
};

// GET /api/casino/dice/history
export const getDiceHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'dice', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
