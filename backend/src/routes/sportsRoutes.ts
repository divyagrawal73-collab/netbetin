import { Router, Request, Response } from 'express';
import { authenticate, requirePlayer } from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';
import pool from '../database/db';

const router = Router();

// GET /api/sports/matches
router.get('/matches', authenticate, requirePlayer, async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT id, api_match_id, sport, home_team, away_team, start_time, status, is_betting_suspended, current_odds, home_odds, draw_odds, away_odds FROM matches WHERE status IN ('upcoming', 'live') ORDER BY start_time ASC`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error fetching matches:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

// POST /api/sports/bet
router.post('/bet', authenticate, requirePlayer, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { matchId, betType, selection, oddsTaken, betAmount } = req.body;

    if (!matchId || !betType || !selection || !oddsTaken || !betAmount) {
      res.status(400).json({ success: false, message: 'Missing required bet parameters.' });
      return;
    }

    const numericOdds = Number(oddsTaken);
    const numericAmount = Number(betAmount);

    if (isNaN(numericOdds) || numericOdds <= 1) {
      res.status(400).json({ success: false, message: 'Invalid odds.' });
      return;
    }

    if (!Number.isInteger(numericAmount) || numericAmount < 10) {
      res.status(400).json({ success: false, message: 'Minimum bet is 10 Coins.' });
      return;
    }

    if (numericAmount > 100000) {
      res.status(400).json({ success: false, message: 'Maximum bet is 100,000 Coins.' });
      return;
    }

    // 1. Load Match and Check Suspension
    const matchRes = await pool.query(`SELECT * FROM matches WHERE id = $1`, [matchId]);
    if (matchRes.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Match not found.' });
      return;
    }

    const match = matchRes.rows[0];
    if (match.is_betting_suspended || match.status === 'finished') {
      res.status(400).json({ success: false, message: 'Betting is currently suspended for this match.' });
      return;
    }

    // 2. Verify odds against server-side match data (prevents odds inflation attack)
    let serverOdds: number;
    if (betType === 'home') {
      serverOdds = Number(match.home_odds);
    } else if (betType === 'away') {
      serverOdds = Number(match.away_odds);
    } else if (betType === 'draw') {
      serverOdds = Number(match.draw_odds);
    } else {
      res.status(400).json({ success: false, message: 'Invalid bet type.' });
      return;
    }

    if (!serverOdds || serverOdds <= 1) {
      res.status(400).json({ success: false, message: 'Odds not available for this selection.' });
      return;
    }

    // Allow odds to be equal to or slightly lower than server odds (player took odds before a drop)
    // But reject if player-submitted odds are HIGHER than server odds (inflation attack)
    const ODDS_TOLERANCE = 0.01;
    if (numericOdds > serverOdds + ODDS_TOLERANCE) {
      res.status(400).json({ success: false, message: 'Odds have changed. Please try again.' });
      return;
    }

    // 3. Atomic balance deduction + bet insert in a single transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const deductResult = await client.query(
        `UPDATE players SET balance = balance - $1, updated_at = NOW()
         WHERE id = $2 AND balance >= $1
         RETURNING id, player_code, username, balance, is_active, created_at, updated_at`,
        [numericAmount, user.id]
      );

      if (deductResult.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(400).json({ success: false, message: 'Insufficient balance.' });
        return;
      }

      const player = deductResult.rows[0];

      // Use server odds for payout calculation (not client-submitted odds)
      const potentialPayout = Math.floor(numericAmount * serverOdds);

      const betRes = await client.query(
        `INSERT INTO sports_bets (
          player_id, match_id, bet_type, selection, odds_taken, bet_amount, potential_payout, status, odds_at_placement
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8) RETURNING *`,
        [user.id, matchId, betType, selection, serverOdds, numericAmount, potentialPayout, serverOdds]
      );

      await client.query('COMMIT');

      res.json({
        success: true,
        message: 'Bet placed and is pending acceptance.',
        data: {
          bet: betRes.rows[0],
          newBalance: player.balance
        }
      });
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error placing bet:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

// GET /api/sports/bet-history
router.get('/bet-history', authenticate, requirePlayer, async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user!;
    const result = await pool.query(
      `SELECT
        b.*,
        m.home_team,
        m.away_team,
        m.sport,
        m.status as match_status
      FROM sports_bets b
      JOIN matches m ON b.match_id = m.id
      WHERE b.player_id = $1
      ORDER BY b.created_at DESC
      LIMIT 50`,
      [user.id]
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error fetching bet history:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
});

// POST /api/sports/settle - Manual settlement endpoint (admin only)
router.post('/settle', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    if (user.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Admin access required.' });
      return;
    }
    const { checkAndSettleMatches } = await import('../sports/services/settlementService');
    await checkAndSettleMatches();
    res.json({ success: true, message: 'Settlement check completed.' });
  } catch (error) {
    console.error('Error during settlement:', error);
    res.status(500).json({ success: false, message: 'Settlement failed.' });
  }
});

// POST /api/sports/admin/settle - Manual settle a specific match
router.post('/admin/settle', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    if (user.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Admin access required.' });
      return;
    }
    const { matchId, homeScore, awayScore } = req.body;
    if (!matchId || homeScore === undefined || awayScore === undefined) {
      res.status(400).json({ success: false, message: 'Missing matchId, homeScore, or awayScore.' });
      return;
    }
    const { autoSettleMatch } = await import('../sports/services/settlementService');
    const result = await autoSettleMatch(Number(matchId), Number(homeScore), Number(awayScore));
    res.json({ success: true, data: result });
  } catch (error: any) {
    console.error('Error settling match:', error);
    res.status(400).json({ success: false, message: error.message || 'Settlement failed.' });
  }
});

// Worker to evaluate PENDING bets after 10 seconds
export async function processPendingBets() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Find all pending bets older than 10 seconds with row-level locking
    const pendingRes = await client.query(`
      SELECT b.*, m.is_betting_suspended, m.status as match_status
      FROM sports_bets b
      JOIN matches m ON b.match_id = m.id
      WHERE b.status = 'pending'
      AND b.created_at < NOW() - INTERVAL '10 seconds'
      FOR UPDATE OF b
    `);

    // Lock match rows to prevent concurrent settlement from reading stale status
    const matchIds = [...new Set(pendingRes.rows.map((b: any) => b.match_id))];
    if (matchIds.length > 0) {
      await client.query(
        `SELECT id FROM matches WHERE id = ANY($1) FOR UPDATE`,
        [matchIds]
      );
    }

    for (const bet of pendingRes.rows) {
      // Re-check match status after locking (prevents race with settlement)
      const matchCheck = await client.query(
        'SELECT status, is_betting_suspended FROM matches WHERE id = $1',
        [bet.match_id]
      );
      const matchStatus = matchCheck.rows[0]?.status;
      const matchSuspended = matchCheck.rows[0]?.is_betting_suspended;

      if (matchSuspended || matchStatus === 'finished') {
        // Reject and refund within transaction (atomic)
        console.log(`[Sports] Rejecting bet ${bet.id} due to suspended/finished match.`);
        await client.query(`UPDATE sports_bets SET status = 'rejected' WHERE id = $1`, [bet.id]);
        await client.query(`UPDATE players SET balance = balance + $1 WHERE id = $2`, [Number(bet.bet_amount), bet.player_id]);
      } else {
        // Accept
        console.log(`[Sports] Accepting bet ${bet.id}.`);
        await client.query(`UPDATE sports_bets SET status = 'accepted' WHERE id = $1`, [bet.id]);
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[Sports] Error processing pending bets:', error);
  } finally {
    client.release();
  }
}

export default router;
