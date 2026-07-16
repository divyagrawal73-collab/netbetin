import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { deductBalance, addBalance, getPlayerById } from '../models/Player';
import { insertCasinoHistory, getPlayerGameHistory } from '../models/CasinoHistory';
import { mapHistoryRows } from '../casino/utils/history';

const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

interface HiLoGame {
  deck: string[];
  currentCard: string;
  currentMultiplier: number;
  betAmount: number;
  startedAt: number;
}

const activeGames = new Map<number, HiLoGame>();

function createDeck(): string[] {
  const deck: string[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(`${rank}_${suit}`);
    }
  }
  // Shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function getCardValue(card: string): number {
  const rank = card.split('_')[0];
  const idx = RANKS.indexOf(rank);
  return idx + 2; // 2=2, 3=3, ..., A=14
}

function getCardDisplay(card: string): { rank: string; suit: string; value: number } {
  const [rank, suit] = card.split('_');
  return { rank, suit, value: getCardValue(card) };
}

// POST /api/casino/hilo/start
export const startHiLo = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { betAmount } = req.body;

    if (typeof betAmount !== 'number' || !Number.isInteger(betAmount) || betAmount < 10 || betAmount > 100000) {
      res.status(400).json({ success: false, message: 'Bet must be 10-100,000 coins.' });
      return;
    }

    if (activeGames.has(user.id)) {
      res.status(400).json({ success: false, message: 'You already have an active Hi-Lo game.' });
      return;
    }

    const player = await deductBalance(user.id, betAmount);
    if (!player) {
      res.status(400).json({ success: false, message: 'Insufficient balance.' });
      return;
    }

    const deck = createDeck();
    const currentCard = deck.pop()!;

    const game: HiLoGame = {
      deck,
      currentCard,
      currentMultiplier: 1,
      betAmount,
      startedAt: Date.now(),
    };
    activeGames.set(user.id, game);

    res.json({
      success: true,
      data: {
        card: getCardDisplay(currentCard),
        multiplier: 1,
        balance: player.balance,
      },
    });
  } catch (error) {
    console.error('Hi-Lo start error:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// POST /api/casino/hilo/guess
export const makeGuess = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { direction } = req.body;

    if (direction !== 'higher' && direction !== 'lower') {
      res.status(400).json({ success: false, message: 'Direction must be "higher" or "lower".' });
      return;
    }

    const game = activeGames.get(user.id);
    if (!game) {
      res.status(400).json({ success: false, message: 'No active Hi-Lo game. Start a new one.' });
      return;
    }

    // Prevent impossible guesses
    const currentValue = getCardValue(game.currentCard);
    if (direction === 'higher' && currentValue >= 14) {
      res.status(400).json({ success: false, message: 'Cannot guess higher on an Ace. Guess lower.' });
      return;
    }
    if (direction === 'lower' && currentValue <= 2) {
      res.status(400).json({ success: false, message: 'Cannot guess lower on a 2. Guess higher.' });
      return;
    }

    // Reshuffle if deck is empty
    if (game.deck.length === 0) {
      game.deck = createDeck();
    }

    const nextCard = game.deck.pop()!;
    const nextValue = getCardValue(nextCard);

    let won = false;
    if (direction === 'higher' && nextValue > currentValue) won = true;
    if (direction === 'lower' && nextValue < currentValue) won = true;
    // Equal = push, continue without penalty

    if (nextValue === currentValue) {
      // Push - no change
      game.currentCard = nextCard;
      res.json({
        success: true,
        data: {
          result: 'push',
          card: getCardDisplay(nextCard),
          multiplier: game.currentMultiplier,
          message: 'Equal cards - push! Guess again.',
        },
      });
      return;
    }

    if (!won) {
      // Lost
      activeGames.delete(user.id);

      const lostPlayer = await getPlayerById(user.id);
      await insertCasinoHistory({
        playerId: user.id,
        game: 'hilo',
        betAmount: game.betAmount,
        result: 'loss',
        profit: -game.betAmount,
        multiplier: game.currentMultiplier,
        finalBalance: lostPlayer?.balance ?? 0,
        gameData: { finalCard: getCardDisplay(nextCard), guesses: 0 },
      });

      res.json({
        success: true,
        data: {
          result: 'loss',
          card: getCardDisplay(nextCard),
          profit: -game.betAmount,
          multiplier: 0,
          message: `Wrong! The next card was ${nextCard.split('_')[0]}.`,
        },
      });
      return;
    }

    // Won - increase multiplier
    // Factor based on probability of the guess being correct
    // House edge: 1% (multiplier = 0.99 / probability)
    let probability: number;
    if (direction === 'higher') {
      probability = (14 - currentValue) / 13;
    } else {
      probability = (currentValue - 2) / 13;
    }
    
    // Ensure probability is never 0 (shouldn't happen with valid cards)
    if (probability <= 0) probability = 1 / 13;
    
    const growthFactor = 0.99 / probability;
    game.currentMultiplier = Math.min(50, game.currentMultiplier * growthFactor);
    game.currentMultiplier = Math.round(game.currentMultiplier * 100) / 100;
    game.currentCard = nextCard;

    res.json({
      success: true,
      data: {
        result: 'win',
        card: getCardDisplay(nextCard),
        multiplier: game.currentMultiplier,
        potentialWin: Math.floor(game.betAmount * game.currentMultiplier),
      },
    });
  } catch (error) {
    console.error('Hi-Lo guess error:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// POST /api/casino/hilo/cashout
export const cashOutHiLo = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const game = activeGames.get(user.id);

    if (!game) {
      res.status(400).json({ success: false, message: 'No active Hi-Lo game.' });
      return;
    }

    const winnings = Math.floor(game.betAmount * game.currentMultiplier);
    const profit = winnings - game.betAmount;
    const player = await addBalance(user.id, winnings);
    activeGames.delete(user.id);

    await insertCasinoHistory({
      playerId: user.id,
      game: 'hilo',
      betAmount: game.betAmount,
      result: 'win',
      profit,
      multiplier: game.currentMultiplier,
      finalBalance: player?.balance ?? 0,
      gameData: { cashedOut: true },
    });

    res.json({
      success: true,
      data: {
        result: 'win',
        profit,
        balance: player?.balance ?? 0,
        multiplier: game.currentMultiplier,
      },
    });
  } catch (error) {
    console.error('Hi-Lo cashout error:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/hilo/state
export const getHiLoState = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const game = activeGames.get(user.id);

    if (!game) {
      res.json({ success: true, data: null });
      return;
    }

    res.json({
      success: true,
      data: {
        card: getCardDisplay(game.currentCard),
        multiplier: game.currentMultiplier,
        betAmount: game.betAmount,
        potentialWin: Math.floor(game.betAmount * game.currentMultiplier),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

// GET /api/casino/hilo/history
export const getHiLoHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const rows = await getPlayerGameHistory(user.id, 'hilo', 20);
    const history = mapHistoryRows(rows);
    res.json({ success: true, data: history });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
