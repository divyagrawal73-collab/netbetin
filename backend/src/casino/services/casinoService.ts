import { Response } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { deductBalance, addBalance } from '../../models/Player';
import { insertCasinoHistory } from '../../models/CasinoHistory';
import { GameOutcome } from '../types';

const MIN_BET = 10;
const MAX_BET = 100000;

/**
 * Shared Casino Service
 * Handles bet validation, atomic balance updates, standard payouts, and history saving.
 * Uses atomic SQL operations to prevent race conditions.
 *
 * @param req AuthRequest containing the authenticated user and body.betAmount
 * @param res Response object
 * @param gameName The name of the game being played (e.g., 'dice', 'limbo')
 * @param gameLogicCallback A function that executes the unique game mechanics and returns a GameOutcome
 */
export async function processBet(
  req: AuthRequest,
  res: Response,
  gameName: string,
  gameLogicCallback: () => Promise<GameOutcome> | GameOutcome
): Promise<void> {
  try {
    const user = req.user!;
    const betAmount = req.body.betAmount;

    // 1. Validate Bet Amount
    if (typeof betAmount !== 'number' || !Number.isInteger(betAmount)) {
      res.status(400).json({ success: false, message: 'Bet amount must be a whole number.' });
      return;
    }

    if (betAmount < MIN_BET) {
      res.status(400).json({ success: false, message: `Minimum bet is ${MIN_BET} Coins.` });
      return;
    }

    if (betAmount > MAX_BET) {
      res.status(400).json({ success: false, message: `Maximum bet is ${MAX_BET} Coins.` });
      return;
    }

    // 2. Atomic balance deduction (fails if insufficient balance - no race condition)
    const player = await deductBalance(user.id, betAmount);
    if (!player) {
      res.status(400).json({ success: false, message: 'Insufficient balance.' });
      return;
    }

    // 3. Run Game Specific Logic
    const outcome = await gameLogicCallback();

    // 4. Calculate Payout and apply atomically
    let profit: number;

    if (outcome.result === 'win') {
      const winnings = Math.floor(betAmount * outcome.multiplier);
      profit = winnings - betAmount;
      // Atomic credit - add winnings to balance
      const updatedPlayer = await addBalance(user.id, winnings);
      const newBalance = updatedPlayer?.balance ?? (player.balance + winnings);

      // Save History
      await insertCasinoHistory({
        playerId: user.id,
        game: gameName,
        betAmount,
        result: outcome.result,
        profit,
        multiplier: outcome.multiplier,
        finalBalance: newBalance,
        gameData: outcome.gameData,
      });

      // Return Response
      res.json({
        success: true,
        data: {
          game: gameName,
          result: outcome.result,
          profit,
          balance: newBalance,
          multiplier: outcome.multiplier,
          ...outcome.gameData,
        },
      });
    } else {
      profit = -betAmount;

      // Save History
      await insertCasinoHistory({
        playerId: user.id,
        game: gameName,
        betAmount,
        result: outcome.result,
        profit,
        multiplier: outcome.multiplier,
        finalBalance: player.balance,
        gameData: outcome.gameData,
      });

      // Return Response
      res.json({
        success: true,
        data: {
          game: gameName,
          result: outcome.result,
          profit,
          balance: player.balance,
          multiplier: outcome.multiplier,
          ...outcome.gameData,
        },
      });
    }

  } catch (error) {
    console.error(`Error in ${gameName}:`, error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
}
