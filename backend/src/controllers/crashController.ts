import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { deductBalance, addBalance } from '../models/Player';
import { insertCasinoHistory, getPlayerGameHistory } from '../models/CasinoHistory';
import { mapHistoryRows } from '../casino/utils/history';
import pool from '../database/db';

const MIN_BET = 10;
const MAX_BET = 100000;
const HOUSE_EDGE = 0.99; // 1% house edge
const CRASH_GAME_TIMEOUT_MS = 60000; // 60 second timeout for crash games

interface ActiveCrashGame {
  betAmount: number;
  crashPoint: number;
  startedAt: number;
  cashedOut: boolean;
  cashedOutAt?: number;
  settled: boolean;
  timeoutId: ReturnType<typeof setTimeout>;
}

// In-memory store for active games (keyed by player ID)
const activeGames = new Map<number, ActiveCrashGame>();

function generateCrashPoint(): number {
  // House edge adjusted crash point generation
  // Using the formula: crash = 99 / (100 - random(0, 100))
  // random range [0, 100) ensures 1% house edge
  const random = Math.random() * 100; // 0 to 100 (exclusive)
  const crashPoint = Math.max(1, 99 / (100 - random));
  return Math.round(crashPoint * 100) / 100; // 2 decimal places
}

function computeMultiplier(startedAt: number): number {
  const elapsed = (Date.now() - startedAt) / 1000;
  return 1 + Math.pow(elapsed, 1.5) / 10;
}

async function settleLoss(user: { id: number }, game: ActiveCrashGame): Promise<void> {
  const { rows } = await pool.query(
    'SELECT balance FROM players WHERE id = $1',
    [user.id]
  );
  const finalBalance = rows[0]?.balance ?? 0;

  await insertCasinoHistory({
    playerId: user.id,
    game: 'crash',
    betAmount: game.betAmount,
    result: 'loss',
    profit: -game.betAmount,
    multiplier: 0,
    finalBalance,
    gameData: {
      crashPoint: game.crashPoint,
      timedOut: true,
    },
  });
}

// POST /api/casino/crash/start
export const startGame = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { betAmount } = req.body;

    // Validate bet
    if (typeof betAmount !== 'number' || !Number.isInteger(betAmount)) {
      res.status(400).json({ success: false, message: 'Bet amount must be a whole number.' });
      return;
    }
    if (betAmount < MIN_BET || betAmount > MAX_BET) {
      res.status(400).json({ success: false, message: `Bet must be between ${MIN_BET} and ${MAX_BET}.` });
      return;
    }

    // Check for existing active game
    if (activeGames.has(user.id)) {
      res.status(400).json({ success: false, message: 'You already have an active game.' });
      return;
    }

    // Atomic balance deduction (prevents race condition)
    const player = await deductBalance(user.id, betAmount);
    if (!player) {
      res.status(400).json({ success: false, message: 'Insufficient balance.' });
      return;
    }

    // Generate crash point (NEVER sent to client)
    const crashPoint = generateCrashPoint();

    // Server-side timeout - auto-settle loss if player doesn't cash out
    const timeoutId = setTimeout(() => {
      const game = activeGames.get(user.id);
      if (game && !game.cashedOut && !game.settled) {
        game.settled = true;
        clearTimeout(game.timeoutId);
        settleLoss({ id: user.id }, game).then(() => {
          activeGames.delete(user.id);
        });
      }
    }, CRASH_GAME_TIMEOUT_MS);

    // Store active game
    activeGames.set(user.id, {
      betAmount,
      crashPoint,
      startedAt: Date.now(),
      cashedOut: false,
      settled: false,
      timeoutId,
    });

    res.json({
      success: true,
      data: {
        game: 'crash',
        balance: player.balance,
        betAmount,
        // Crash point is NEVER sent to the client
      },
    });
  } catch (error) {
    console.error('Error starting crash game:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// POST /api/casino/crash/cashout
export const cashOut = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;

    const game = activeGames.get(user.id);
    if (!game) {
      res.status(400).json({ success: false, message: 'No active game to cash out.' });
      return;
    }

    if (game.cashedOut) {
      res.status(400).json({ success: false, message: 'Already cashed out.' });
      return;
    }

    if (game.settled) {
      res.status(400).json({ success: false, message: 'Game already settled.' });
      return;
    }

    // Server computes the multiplier from elapsed time — NEVER trust client-sent multiplier
    const multiplier = computeMultiplier(game.startedAt);

    // Mark as cashed out immediately (prevents double cashout race condition)
    game.cashedOut = true;
    game.settled = true;
    game.cashedOutAt = multiplier;

    // Clear the timeout since player cashed out
    clearTimeout(game.timeoutId);

    // Check if player cashed out before crash
    if (multiplier >= game.crashPoint) {
      // Player tried to cash out at or after crash - they lose
      activeGames.delete(user.id);

      const { rows: balanceRows } = await pool.query(
        'SELECT balance FROM players WHERE id = $1',
        [user.id]
      );
      const finalBalance = balanceRows[0]?.balance ?? 0;

      await insertCasinoHistory({
        playerId: user.id,
        game: 'crash',
        betAmount: game.betAmount,
        result: 'loss',
        profit: -game.betAmount,
        multiplier: 0,
        finalBalance,
        gameData: {
          crashPoint: game.crashPoint,
          cashedOutAt: multiplier,
          timedOut: false,
        },
      });

      res.json({
        success: true,
        data: {
          game: 'crash',
          result: 'loss',
          crashPoint: game.crashPoint,
          profit: -game.betAmount,
          message: `Crashed at ${game.crashPoint}×! You tried to cash out at ${multiplier}×.`,
        },
      });
    } else {
      // Successful cash out
      const winnings = Math.floor(game.betAmount * multiplier);
      const profit = winnings - game.betAmount;

      // Atomic balance credit
      const updatedPlayer = await addBalance(user.id, winnings);
      const newBalance = updatedPlayer?.balance ?? 0;

      // Save history
      await insertCasinoHistory({
        playerId: user.id,
        game: 'crash',
        betAmount: game.betAmount,
        result: 'win',
        profit,
        multiplier,
        finalBalance: newBalance,
        gameData: {
          crashPoint: game.crashPoint,
          cashedOutAt: multiplier,
        },
      });

      activeGames.delete(user.id);

      res.json({
        success: true,
        data: {
          game: 'crash',
          result: 'win',
          profit,
          balance: newBalance,
          multiplier,
          cashedOutAt: multiplier,
        },
      });
    }
  } catch (error) {
    console.error('Error cashing out:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/crash/state - Get current active game state (NEVER reveals crashPoint)
export const getGameState = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const game = activeGames.get(user.id);

    if (!game) {
      res.json({ success: true, data: null });
      return;
    }

    // Calculate current multiplier based on elapsed time
    const currentMultiplier = computeMultiplier(game.startedAt);

    // Check if the game should have crashed by now (server-side crash detection)
    if (currentMultiplier >= game.crashPoint && !game.cashedOut && !game.settled) {
      game.settled = true;
      clearTimeout(game.timeoutId);
      await settleLoss({ id: user.id }, game);
      activeGames.delete(user.id);

      res.json({
        success: true,
        data: {
          crashed: true,
          crashPoint: game.crashPoint,
          betAmount: game.betAmount,
        },
      });
      return;
    }

    res.json({
      success: true,
      data: {
        betAmount: game.betAmount,
        currentMultiplier: Math.round(currentMultiplier * 100) / 100,
        // crashPoint is NEVER sent to the client during active game
        balance: 0, // Client should track this separately
        startedAt: game.startedAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/crash/history
export const getCrashHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'crash', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
