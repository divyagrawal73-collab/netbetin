import pool from '../database/db';

export interface SportsBet {
  id: number;
  player_id: number;
  match_id: number;
  bet_type: string;
  selection: string;
  odds_taken: number;
  bet_amount: number;
  potential_payout: number;
  status: string;
  profit: number | null;
  created_at: Date;
}

export const createSportsBet = async (
  player_id: number,
  match_id: number,
  bet_type: string,
  selection: string,
  odds_taken: number,
  bet_amount: number,
  potential_payout: number,
  status: string = 'pending'
): Promise<SportsBet> => {
  const queryResult = await pool.query(
    'INSERT INTO sports_bets (player_id, match_id, bet_type, selection, odds_taken, bet_amount, potential_payout, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
    [player_id, match_id, bet_type, selection, odds_taken, bet_amount, potential_payout, status]
  );
  return queryResult.rows[0];
};

export const getSportsBetById = async (id: number): Promise<SportsBet | null> => {
  const result = await pool.query('SELECT * FROM sports_bets WHERE id = $1', [id]);
  return result.rows[0] || null;
};

export const getPendingBets = async (): Promise<SportsBet[]> => {
  const result = await pool.query(
    `SELECT b.*, m.is_betting_suspended, m.status as match_status
     FROM sports_bets b
     JOIN matches m ON b.match_id = m.id
     WHERE b.status = 'pending'
     AND b.created_at < NOW() - INTERVAL '10 seconds'`
  );
  return result.rows;
};
