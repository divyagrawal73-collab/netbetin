import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { deductBalance, addBalance, getPlayerById } from '../models/Player';
import { insertCasinoHistory, getPlayerGameHistory } from '../models/CasinoHistory';
import { mapHistoryRows } from '../casino/utils/history';
import pool from '../database/db';

const MIN_BET = 10;
const MAX_BET = 100000;
const MIN_MINES = 1;
const MAX_MINES = 24;
const GRID_SIZE = 25; // 5x5 grid

interface ActiveGame {
  betAmount: number;
  mines: number[];
  revealed: number[];
  currentMultiplier: number;
  gemsFound: number;
  startedAt: number;
}

// In-memory store for active games (keyed by player ID)
const activeGames = new Map<number, ActiveGame>();

// Persist game state to database (backup for server restart recovery)
async function persistGameState(playerId: number, game: ActiveGame): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO active_mines_games (player_id, bet_amount, mines, revealed, gems_found, current_multiplier)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (player_id) DO UPDATE SET
         bet_amount = $2, mines = $3, revealed = $4, gems_found = $5, current_multiplier = $6, created_at = CURRENT_TIMESTAMP`,
      [playerId, game.betAmount, game.mines, game.revealed, game.gemsFound, game.currentMultiplier]
    );
  } catch (err) {
    console.error('Failed to persist mines game state:', err);
  }
}

async function clearGameState(playerId: number): Promise<void> {
  try {
    await pool.query('DELETE FROM active_mines_games WHERE player_id = $1', [playerId]);
  } catch (err) {
    console.error('Failed to clear mines game state:', err);
  }
}

async function loadGameState(playerId: number): Promise<ActiveGame | null> {
  try {
    const result = await pool.query('SELECT * FROM active_mines_games WHERE player_id = $1', [playerId]);
    if (result.rows.length === 0) return null;
    const row = result.rows[0];
    return {
      betAmount: row.bet_amount,
      mines: row.mines,
      revealed: row.revealed || [],
      currentMultiplier: Number(row.current_multiplier),
      gemsFound: row.gems_found,
      startedAt: Date.now(),
    };
  } catch (err) {
    console.error('Failed to load mines game state:', err);
    return null;
  }
}

function calculateMultiplier(totalMines: number, gemsFound: number): number {
  if (gemsFound === 0) return 1;
  // House edge: 1%
  const houseEdge = 0.99;
  let multiplier = 1;
  for (let i = 0; i < gemsFound; i++) {
    multiplier *= (GRID_SIZE - totalMines - i) > 0
      ? (GRID_SIZE - i) / (GRID_SIZE - totalMines - i)
      : 1;
  }
  return Math.round(multiplier * houseEdge * 10000) / 10000;
}

function generateMines(count: number): number[] {
  const mines = new Set<number>();
  while (mines.size < count) {
    mines.add(Math.floor(Math.random() * GRID_SIZE));
  }
  return Array.from(mines);
}

// POST /api/casino/mines/start
export const startGame = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { betAmount, mines } = req.body;

    // Validate bet
    if (typeof betAmount !== 'number' || !Number.isInteger(betAmount)) {
      res.status(400).json({ success: false, message: 'Bet amount must be a whole number.' });
      return;
    }
    if (betAmount < MIN_BET || betAmount > MAX_BET) {
      res.status(400).json({ success: false, message: `Bet must be between ${MIN_BET} and ${MAX_BET}.` });
      return;
    }

    // Validate mines count
    const minesCount = typeof mines === 'number' ? mines : parseInt(mines, 10);
    if (isNaN(minesCount) || minesCount < MIN_MINES || minesCount > MAX_MINES) {
      res.status(400).json({ success: false, message: `Mines must be between ${MIN_MINES} and ${MAX_MINES}.` });
      return;
    }

    // Check for existing active game (check both memory and database)
    if (activeGames.has(user.id)) {
      res.status(400).json({ success: false, message: 'You already have an active game. Cash out or let it expire.' });
      return;
    }
    // Also check database for orphaned games from server restart
    const existingGame = await loadGameState(user.id);
    if (existingGame) {
      activeGames.set(user.id, existingGame);
      res.status(400).json({ success: false, message: 'You already have an active game. Cash out or let it expire.' });
      return;
    }

    // Atomic balance deduction (prevents race condition)
    const player = await deductBalance(user.id, betAmount);
    if (!player) {
      res.status(400).json({ success: false, message: 'Insufficient balance.' });
      return;
    }

    // Generate mines
    const minePositions = generateMines(minesCount);

    // Store active game
    const game: ActiveGame = {
      betAmount,
      mines: minePositions,
      revealed: [],
      currentMultiplier: 1,
      gemsFound: 0,
      startedAt: Date.now(),
    };
    activeGames.set(user.id, game);
    await persistGameState(user.id, game);

    res.json({
      success: true,
      data: {
        game: 'mines',
        balance: player.balance,
        minesCount,
        gridSize: GRID_SIZE,
      },
    });
  } catch (error) {
    console.error('Error starting mines game:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// POST /api/casino/mines/reveal
export const revealTile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { tile } = req.body;

    const game = activeGames.get(user.id);
    if (!game) {
      res.status(400).json({ success: false, message: 'No active game. Start a new game first.' });
      return;
    }

    const tileNum = typeof tile === 'number' ? tile : parseInt(tile, 10);
    if (isNaN(tileNum) || tileNum < 0 || tileNum >= GRID_SIZE) {
      res.status(400).json({ success: false, message: `Tile must be between 0 and ${GRID_SIZE - 1}.` });
      return;
    }

    // Check if already revealed
    if (game.revealed.includes(tileNum)) {
      res.status(400).json({ success: false, message: 'This tile is already revealed.' });
      return;
    }

    // Check if mine
    const isMine = game.mines.includes(tileNum);

    if (isMine) {
      // Game over - player hit a mine
      activeGames.delete(user.id);
      await clearGameState(user.id);

      // Save loss history
      await insertCasinoHistory({
        playerId: user.id,
        game: 'mines',
        betAmount: game.betAmount,
        result: 'loss',
        profit: -game.betAmount,
        multiplier: 0,
        finalBalance: 0, // Will be updated by the frontend
        gameData: {
          minesCount: game.mines.length,
          mines: game.mines,
          revealed: [...game.revealed, tileNum],
          gemsFound: game.gemsFound,
          hitMine: tileNum,
        },
      });

      res.json({
        success: true,
        data: {
          game: 'mines',
          result: 'loss',
          hitMine: tileNum,
          mines: game.mines,
          revealed: [...game.revealed, tileNum],
          gemsFound: game.gemsFound,
          profit: -game.betAmount,
          multiplier: 0,
        },
      });
    } else {
      // Safe tile - update state
      game.revealed.push(tileNum);
      game.gemsFound++;
      game.currentMultiplier = calculateMultiplier(game.mines.length, game.gemsFound);
      await persistGameState(user.id, game);

      const potentialWin = Math.floor(game.betAmount * game.currentMultiplier);
      const potentialProfit = potentialWin - game.betAmount;

      res.json({
        success: true,
        data: {
          game: 'mines',
          result: 'continue',
          tile: tileNum,
          isMine: false,
          revealed: game.revealed,
          gemsFound: game.gemsFound,
          currentMultiplier: game.currentMultiplier,
          potentialWin,
          potentialProfit,
        },
      });
    }
  } catch (error) {
    console.error('Error revealing tile:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// POST /api/casino/mines/cashout
export const cashOut = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;

    const game = activeGames.get(user.id);
    if (!game) {
      res.status(400).json({ success: false, message: 'No active game to cash out.' });
      return;
    }

    if (game.gemsFound === 0) {
      res.status(400).json({ success: false, message: 'Reveal at least one gem before cashing out.' });
      return;
    }

    // Calculate winnings
    const multiplier = game.currentMultiplier;
    const winnings = Math.floor(game.betAmount * multiplier);
    const profit = winnings - game.betAmount;

    // Mark game as cashed out immediately (prevents double cashout race)
    activeGames.delete(user.id);
    await clearGameState(user.id);

    // Atomic balance credit
    const updatedPlayer = await addBalance(user.id, winnings);
    const newBalance = updatedPlayer?.balance ?? 0;

    // Save history
    await insertCasinoHistory({
      playerId: user.id,
      game: 'mines',
      betAmount: game.betAmount,
      result: 'win',
      profit,
      multiplier,
      finalBalance: newBalance,
      gameData: {
        minesCount: game.mines.length,
        mines: game.mines,
        revealed: game.revealed,
        gemsFound: game.gemsFound,
      },
    });

    // Clear active game (already deleted above to prevent race condition)

    res.json({
      success: true,
      data: {
        game: 'mines',
        result: 'win',
        profit,
        balance: newBalance,
        multiplier,
        mines: game.mines,
        revealed: game.revealed,
        gemsFound: game.gemsFound,
      },
    });
  } catch (error) {
    console.error('Error cashing out:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/mines/history
export const getMinesHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'mines', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/mines/state - Get current active game state
export const getGameState = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const game = activeGames.get(user.id);

    if (!game) {
      res.json({ success: true, data: null });
      return;
    }

    const player = await getPlayerById(user.id);

    res.json({
      success: true,
      data: {
        betAmount: game.betAmount,
        minesCount: game.mines.length,
        revealed: game.revealed,
        gemsFound: game.gemsFound,
        currentMultiplier: game.currentMultiplier,
        potentialWin: Math.floor(game.betAmount * game.currentMultiplier),
        balance: player?.balance ?? 0,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
