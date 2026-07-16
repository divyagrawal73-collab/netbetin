import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getPlayerGameHistory } from '../models/CasinoHistory';
import { processBet } from '../casino/services/casinoService';
import { mapHistoryRows } from '../casino/utils/history';

const MIN_TARGET = 1.01;
const MAX_TARGET = 10000;
const HOUSE_EDGE = 0.99; // 1% house edge (embedded in crash point formula)

function calculateMultiplier(target: number): number {
  // Crash point formula: result = 99 / (100 - random)
  // P(win) = 99 / (100 * target)
  // The 99 in the numerator already embeds the 1% house edge
  // So payout = target (no additional *0.99 needed)
  const multiplier = target;
  return Math.round(multiplier * 10000) / 10000;
}

// POST /api/casino/limbo
export const playLimbo = async (req: AuthRequest, res: Response): Promise<void> => {
  const { target } = req.body;

  // 1. Game Specific Validation
  const targetNum = typeof target === 'number' ? target : parseFloat(target);
  if (isNaN(targetNum) || targetNum < MIN_TARGET || targetNum > MAX_TARGET) {
    res.status(400).json({
      success: false,
      message: `Target multiplier must be between ${MIN_TARGET} and ${MAX_TARGET}.`,
    });
    return;
  }
  const roundedTarget = Math.round(targetNum * 100) / 100;

  // 2. Delegate to Casino Service
  await processBet(req, res, 'limbo', () => {
    // House-edge adjusted crash point: result = 99 / (100 - random)
    // random ranges [0, 99), result ranges [1, ∞)
    // Player wins if result < target
    // Win probability = 99 / target (e.g., target 2 → 49.5%)
    const random = Math.random() * 100;
    const result = Math.round((99 / (100 - random)) * 100) / 100;

    // Determine Win/Loss: win if crash point >= target
    const won = result >= roundedTarget;

    // Calculate Multiplier (what player wins if they bet)
    const multiplier = calculateMultiplier(roundedTarget);

    // Return outcome to the engine
    return {
      result: won ? 'win' : 'loss',
      multiplier,
      gameData: {
        crashPoint: result,
        target: roundedTarget,
      },
    };
  });
};

// GET /api/casino/limbo/history
export const getLimboHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'limbo', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
