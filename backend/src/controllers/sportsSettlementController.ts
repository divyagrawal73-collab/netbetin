import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../database/db';

export const resolveMatch = async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const body = req.body;
    // Accept both camelCase and snake_case
    const result = body.result || body;
    const home_score = result.home_score ?? result.homeScore;
    const away_score = result.away_score ?? result.awayScore;

    if (home_score === undefined || away_score === undefined) {
      res.status(400).json({ success: false, message: 'Result must include home_score and away_score.' });
      return;
    }

    await client.query('BEGIN');

    const matchRes = await client.query(`SELECT * FROM matches WHERE id = $1 FOR UPDATE`, [id]);
    if (matchRes.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ success: false, message: 'Match not found.' });
      return;
    }

    const match = matchRes.rows[0];
    if (match.status === 'finished') {
      await client.query('ROLLBACK');
      res.status(400).json({ success: false, message: 'Match already finished.' });
      return;
    }

    let winningOutcome: 'home' | 'draw' | 'away';
    if (home_score > away_score) {
      winningOutcome = 'home';
    } else if (home_score === away_score) {
      winningOutcome = 'draw';
    } else {
      winningOutcome = 'away';
    }

    await client.query(`UPDATE matches SET status = 'finished', is_betting_suspended = true WHERE id = $1`, [id]);

    const betsRes = await client.query(
      `SELECT * FROM sports_bets WHERE match_id = $1 AND status = 'accepted'`,
      [id]
    );

    let settledCount = 0;
    let refundedCount = 0;

    for (const bet of betsRes.rows) {
      const won = bet.selection === winningOutcome;

      if (won) {
        const winnings = Math.floor(Number(bet.bet_amount) * Number(bet.odds_taken));
        const profit = winnings - Number(bet.bet_amount);
        // Atomic balance credit within transaction
        await client.query(`UPDATE players SET balance = balance + $1 WHERE id = $2`, [winnings, bet.player_id]);
        await client.query(`UPDATE sports_bets SET status = 'won', profit = $1 WHERE id = $2`, [profit, bet.id]);
        settledCount++;
      } else {
        await client.query(`UPDATE sports_bets SET status = 'lost', profit = $1 WHERE id = $2`, [-Number(bet.bet_amount), bet.id]);
        settledCount++;
      }
    }

    const pendingRes = await client.query(
      `SELECT * FROM sports_bets WHERE match_id = $1 AND status = 'pending'`,
      [id]
    );

    for (const bet of pendingRes.rows) {
      // Refund within transaction
      await client.query(`UPDATE players SET balance = balance + $1 WHERE id = $2`, [Number(bet.bet_amount), bet.player_id]);
      await client.query(`UPDATE sports_bets SET status = 'refunded' WHERE id = $1`, [bet.id]);
      refundedCount++;
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      message: `Match resolved. Winner: ${winningOutcome}. Settled ${settledCount} bets, refunded ${refundedCount} pending bets.`,
      data: {
        match_id: id,
        result: { home_score, away_score },
        winning_outcome: winningOutcome,
        settled: settledCount,
        refunded: refundedCount,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error resolving match:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  } finally {
    client.release();
  }
};
