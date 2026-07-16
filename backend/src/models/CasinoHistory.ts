import pool from '../database/db';

export interface CasinoHistory {
  id: number;
  player_id: number;
  game: string;
  bet_amount: number;
  result: string;
  profit: number;
  multiplier: number | null;
  final_balance: number | null;
  game_data: Record<string, unknown> | null;
  created_at: Date;
}

// Legacy simple insert (kept for backwards compatibility)
export const createCasinoHistory = async (
  player_id: number,
  game: string,
  bet_amount: number,
  result: string,
  profit: number
): Promise<CasinoHistory> => {
  const queryResult = await pool.query(
    'INSERT INTO casino_history (player_id, game, bet_amount, result, profit, created_at) VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *',
    [player_id, game, bet_amount, result, profit]
  );
  return queryResult.rows[0];
};

// Extended insert with game_data, multiplier, final_balance
export const insertCasinoHistory = async (params: {
  playerId: number;
  game: string;
  betAmount: number;
  result: 'win' | 'loss';
  profit: number;
  multiplier: number;
  finalBalance: number;
  gameData: Record<string, unknown>;
}): Promise<CasinoHistory> => {
  const res = await pool.query(
    `INSERT INTO casino_history
       (player_id, game, bet_amount, result, profit, multiplier, final_balance, game_data, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
     RETURNING *`,
    [
      params.playerId,
      params.game,
      params.betAmount,
      params.result,
      params.profit,
      params.multiplier,
      params.finalBalance,
      JSON.stringify(params.gameData),
    ]
  );
  return res.rows[0];
};

export const getPlayerGameHistory = async (
  playerId: number,
  game: string,
  limit = 20
): Promise<CasinoHistory[]> => {
  const res = await pool.query(
    `SELECT * FROM casino_history
     WHERE player_id = $1 AND game = $2
     ORDER BY created_at DESC
     LIMIT $3`,
    [playerId, game, limit]
  );
  return res.rows;
};

export const getAllCasinoHistory = async (): Promise<CasinoHistory[]> => {
  const result = await pool.query('SELECT * FROM casino_history');
  return result.rows;
};
