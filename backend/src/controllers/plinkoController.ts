import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { deductBalance, addBalance } from '../models/Player';
import { insertCasinoHistory, getPlayerGameHistory } from '../models/CasinoHistory';
import { mapHistoryRows } from '../casino/utils/history';

const MIN_BET = 10;
const MAX_BET = 100000;
const HOUSE_EDGE = 0.99; // 1% house edge
const ROWS = 8; // Number of peg rows

// Multiplier tables for each risk level (center is higher value, edges are lower)
const MULTIPLIER_TABLES: Record<string, number[]> = {
  low: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
  medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
  high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
};

function simulatePlinkoPath(): number {
  // Simulate ball bouncing through pegs
  // Ball starts at center position (0)
  // At each row, it goes left (-1) or right (+1) with 50% chance
  let position = 0;

  for (let row = 0; row < ROWS; row++) {
    // Random bounce: 0 = left, 1 = right
    const bounce = Math.random() < 0.5 ? -1 : 1;
    position += bounce;
  }

  // Normalize position to slot index (0 to 8)
  // position ranges from -ROWS to +ROWS
  // Map to 0-8: (position + ROWS) / 2 gives 0 to ROWS
  const slotIndex = Math.round((position + ROWS) / 2);

  // Clamp to valid range
  return Math.max(0, Math.min(8, slotIndex));
}

// POST /api/casino/plinko/drop
export const dropBall = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { betAmount, risk } = req.body;

    // Validate bet
    if (typeof betAmount !== 'number' || !Number.isInteger(betAmount)) {
      res.status(400).json({ success: false, message: 'Bet amount must be a whole number.' });
      return;
    }
    if (betAmount < MIN_BET || betAmount > MAX_BET) {
      res.status(400).json({ success: false, message: `Bet must be between ${MIN_BET} and ${MAX_BET}.` });
      return;
    }

    // Validate risk level
    if (!risk || !['low', 'medium', 'high'].includes(risk)) {
      res.status(400).json({ success: false, message: 'Risk must be low, medium, or high.' });
      return;
    }
    const riskLevel = risk;

    // Atomic balance deduction (prevents race condition)
    const player = await deductBalance(user.id, betAmount);
    if (!player) {
      res.status(400).json({ success: false, message: 'Insufficient balance.' });
      return;
    }

    // Simulate ball path
    const slotIndex = simulatePlinkoPath();
    const multiplier = MULTIPLIER_TABLES[riskLevel][slotIndex];

    // Multiplier tables already have house edge built in
    const finalMultiplier = multiplier;

    // Calculate result
    const winnings = Math.floor(betAmount * finalMultiplier);
    const profit = winnings - betAmount;

    // Atomic balance credit (single update for winnings)
    let newBalance: number;
    if (winnings > 0) {
      const updatedPlayer = await addBalance(user.id, winnings);
      newBalance = updatedPlayer?.balance ?? (player.balance + winnings);
    } else {
      newBalance = player.balance;
    }

    // Save history
    await insertCasinoHistory({
      playerId: user.id,
      game: 'plinko',
      betAmount,
      result: profit >= 0 ? 'win' : 'loss',
      profit,
      multiplier: finalMultiplier,
      finalBalance: newBalance,
      gameData: {
        risk: riskLevel,
        slotIndex,
        multiplier,
      },
    });

    // Build path for frontend animation (optional - shows the route the ball took)
    const path: number[] = [];
    let pos = 0;
    for (let row = 0; row < ROWS; row++) {
      const bounce = row < Math.floor((slotIndex + ROWS) / 2) ? 1 : -1;
      pos += bounce;
      path.push(pos);
    }

    res.json({
      success: true,
      data: {
        game: 'plinko',
        result: profit >= 0 ? 'win' : 'loss',
        slotIndex,
        multiplier: finalMultiplier,
        profit,
        balance: newBalance,
        risk: riskLevel,
      },
    });
  } catch (error) {
    console.error('Error dropping plinko ball:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/plinko/multipliers
export const getMultipliers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    res.json({
      success: true,
      data: MULTIPLIER_TABLES,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/plinko/history
export const getPlinkoHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'plinko', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
