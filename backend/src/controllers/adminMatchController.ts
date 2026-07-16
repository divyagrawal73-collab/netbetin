import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../database/db';

export const createMatch = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = req.body;
    // Accept both camelCase and snake_case
    const sport = body.sport;
    const home_team = body.home_team || body.homeTeam;
    const away_team = body.away_team || body.awayTeam;
    const start_time = body.start_time || body.startTime;
    // Accept custom odds or use defaults
    const homeOdds = body.homeOdds || body.home_odds || 2.0;
    const drawOdds = body.drawOdds || body.draw_odds || 3.0;
    const awayOdds = body.awayOdds || body.away_odds || 2.0;

    if (!sport || !home_team || !away_team || !start_time) {
      res.status(400).json({ success: false, message: 'Missing required fields: sport, homeTeam, awayTeam, startTime.' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO matches (api_match_id, sport, home_team, away_team, start_time, status, is_betting_suspended, current_odds, home_odds, draw_odds, away_odds)
       VALUES ($1, $2, $3, $4, $5, 'upcoming', false, $6, $7, $8, $9) RETURNING *`,
      [
        `admin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sport,
        home_team,
        away_team,
        start_time,
        JSON.stringify({ moneyline: { home: homeOdds, draw: drawOdds, away: awayOdds } }),
        homeOdds,
        drawOdds,
        awayOdds,
      ]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error creating match:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const updateMatch = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const body = req.body;
    // Accept both camelCase and snake_case
    const sport = body.sport;
    const home_team = body.home_team || body.homeTeam;
    const away_team = body.away_team || body.awayTeam;
    const start_time = body.start_time || body.startTime;
    const current_odds = body.current_odds || body.currentOdds;

    const result = await pool.query(
      `UPDATE matches SET
        sport = COALESCE($1, sport),
        home_team = COALESCE($2, home_team),
        away_team = COALESCE($3, away_team),
        start_time = COALESCE($4, start_time),
        current_odds = COALESCE($5, current_odds),
        last_updated = CURRENT_TIMESTAMP
       WHERE id = $6 RETURNING *`,
      [sport, home_team, away_team, start_time, current_odds ? JSON.stringify(current_odds) : null, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Match not found.' });
      return;
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error updating match:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const deleteMatch = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const betsCheck = await pool.query(`SELECT COUNT(*) FROM sports_bets WHERE match_id = $1`, [id]);

    if (parseInt(betsCheck.rows[0].count) > 0) {
      res.status(400).json({ success: false, message: 'Cannot delete match with existing bets. Suspend it instead.' });
      return;
    }

    await pool.query(`DELETE FROM matches WHERE id = $1`, [id]);
    res.json({ success: true, message: 'Match deleted successfully.' });
  } catch (error) {
    console.error('Error deleting match:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

export const updateOdds = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const body = req.body;

    // Accept both flat format { homeOdds, drawOdds, awayOdds } and nested { odds: { moneyline: {...} } }
    let homeOdds, drawOdds, awayOdds;
    if (body.homeOdds !== undefined || body.home_odds !== undefined) {
      // Flat format
      homeOdds = body.homeOdds || body.home_odds;
      drawOdds = body.drawOdds || body.draw_odds;
      awayOdds = body.awayOdds || body.away_odds;
    } else if (body.odds && body.odds.moneyline) {
      // Nested format
      homeOdds = body.odds.moneyline.home;
      drawOdds = body.odds.moneyline.draw;
      awayOdds = body.odds.moneyline.away;
    } else {
      res.status(400).json({ success: false, message: 'Odds must include homeOdds/drawOdds/awayOdds or odds.moneyline object.' });
      return;
    }

    if (typeof homeOdds !== 'number' || typeof awayOdds !== 'number' || !isFinite(homeOdds) || !isFinite(awayOdds) || homeOdds <= 1 || awayOdds <= 1) {
      res.status(400).json({ success: false, message: 'Home and away odds must be numbers greater than 1.' });
      return;
    }
    if (drawOdds !== undefined && drawOdds !== null && (typeof drawOdds !== 'number' || !isFinite(drawOdds) || drawOdds <= 1)) {
      res.status(400).json({ success: false, message: 'Draw odds must be a number greater than 1.' });
      return;
    }

    const oddsObj = { moneyline: { home: homeOdds, draw: drawOdds, away: awayOdds } };

    const result = await pool.query(
      `UPDATE matches SET current_odds = $1, home_odds = $2, draw_odds = $3, away_odds = $4, last_updated = CURRENT_TIMESTAMP WHERE id = $5 RETURNING *`,
      [JSON.stringify(oddsObj), homeOdds, drawOdds, awayOdds, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: 'Match not found.' });
      return;
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error updating odds:', error);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};
