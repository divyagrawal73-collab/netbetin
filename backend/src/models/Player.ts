import pool from '../database/db';
import bcrypt from 'bcrypt';

export interface Player {
  id: number;
  player_code: string;
  username: string;
  password?: string;
  balance: number;
  is_active: boolean;
  token_version: number;
  created_at: Date;
  updated_at: Date;
}

export const createPlayer = async (username: string, passwordPlain: string): Promise<Player> => {
  const hashedPassword = await bcrypt.hash(passwordPlain, 10);

  // Insert first to get the id
  const result = await pool.query(
    'INSERT INTO players (username, password, balance, is_active, created_at, updated_at) VALUES ($1, $2, 0, true, NOW(), NOW()) RETURNING id, username, balance, is_active, created_at, updated_at',
    [username, hashedPassword]
  );

  const player = result.rows[0];

  // Generate player_code using the numeric id
  const playerCode = `P${1000 + player.id}`;
  const updated = await pool.query(
    'UPDATE players SET player_code = $1 WHERE id = $2 RETURNING id, player_code, username, balance, is_active, created_at, updated_at',
    [playerCode, player.id]
  );

  return updated.rows[0];
};

export const getAllPlayers = async (): Promise<Player[]> => {
  const result = await pool.query(
    'SELECT id, player_code, username, balance, is_active, created_at, updated_at FROM players ORDER BY created_at DESC'
  );
  return result.rows;
};

export const getPlayerById = async (id: number): Promise<Player | null> => {
  const result = await pool.query(
    'SELECT id, player_code, username, balance, is_active, created_at, updated_at FROM players WHERE id = $1',
    [id]
  );
  return result.rows[0] || null;
};

export const getPlayerByUsername = async (username: string): Promise<Player | null> => {
  const result = await pool.query(
    'SELECT id, player_code, username, password, balance, is_active, token_version, created_at, updated_at FROM players WHERE username = $1',
    [username]
  );
  return result.rows[0] || null;
};

export const updatePlayerBalance = async (id: number, balance: number): Promise<Player> => {
  const result = await pool.query(
    'UPDATE players SET balance = $1, updated_at = NOW() WHERE id = $2 RETURNING id, player_code, username, balance, is_active, created_at, updated_at',
    [balance, id]
  );
  if (result.rowCount === 0) {
    throw new Error('Player not found');
  }
  return result.rows[0];
};

/**
 * Atomic balance deduction - fails if insufficient balance.
 * Returns null if balance insufficient or player not found (no rows updated).
 * This prevents race conditions by using a single atomic SQL statement.
 */
export const deductBalance = async (id: number, amount: number): Promise<Player | null> => {
  const result = await pool.query(
    `UPDATE players SET balance = balance - $1, updated_at = NOW()
     WHERE id = $2 AND balance >= $1
     RETURNING id, player_code, username, balance, is_active, created_at, updated_at`,
    [amount, id]
  );
  return result.rows[0] || null;
};

/**
 * Atomic balance addition - always succeeds if player exists.
 * Returns null if player not found.
 */
export const addBalance = async (id: number, amount: number): Promise<Player | null> => {
  const result = await pool.query(
    `UPDATE players SET balance = balance + $1, updated_at = NOW()
     WHERE id = $2
     RETURNING id, player_code, username, balance, is_active, created_at, updated_at`,
    [amount, id]
  );
  return result.rows[0] || null;
};

export const updatePlayerPassword = async (id: number, newPasswordPlain: string): Promise<void> => {
  const hashedPassword = await bcrypt.hash(newPasswordPlain, 10);
  await pool.query(
    'UPDATE players SET password = $1, token_version = token_version + 1, updated_at = NOW() WHERE id = $2',
    [hashedPassword, id]
  );
};

export const getPlayerTokenVersion = async (id: number): Promise<number | null> => {
  const result = await pool.query('SELECT token_version FROM players WHERE id = $1', [id]);
  return result.rows[0] ? result.rows[0].token_version : null;
};

export const deletePlayer = async (id: number): Promise<void> => {
  await pool.query('DELETE FROM players WHERE id = $1', [id]);
};

export const searchPlayersByUsername = async (query: string): Promise<Player[]> => {
  const result = await pool.query(
    'SELECT id, player_code, username, balance, is_active, created_at, updated_at FROM players WHERE username ILIKE $1 ORDER BY created_at DESC',
    [`%${query}%`]
  );
  return result.rows;
};

export const updatePlayerUsername = async (id: number, username: string): Promise<Player> => {
  const result = await pool.query(
    'UPDATE players SET username = $1, updated_at = NOW() WHERE id = $2 RETURNING id, player_code, username, balance, is_active, created_at, updated_at',
    [username, id]
  );
  if (result.rowCount === 0) {
    throw new Error('Player not found');
  }
  return result.rows[0];
};

export const setPlayerStatus = async (id: number, isActive: boolean): Promise<Player> => {
  const result = await pool.query(
    'UPDATE players SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING id, player_code, username, balance, is_active, created_at, updated_at',
    [isActive, id]
  );
  if (result.rowCount === 0) {
    throw new Error('Player not found');
  }
  return result.rows[0];
};

export interface DashboardStats {
  totalPlayers: number;
  activePlayers: number;
  inactivePlayers: number;
  totalCoins: number;
}

export const getDashboardStats = async (): Promise<DashboardStats> => {
  const result = await pool.query(`
    SELECT 
      COUNT(*) AS total_players,
      COUNT(*) FILTER (WHERE is_active = true) AS active_players,
      COUNT(*) FILTER (WHERE is_active = false) AS inactive_players,
      COALESCE(SUM(balance), 0) AS total_coins
    FROM players
  `);
  const row = result.rows[0];
  return {
    totalPlayers: parseInt(row.total_players, 10),
    activePlayers: parseInt(row.active_players, 10),
    inactivePlayers: parseInt(row.inactive_players, 10),
    totalCoins: parseInt(row.total_coins, 10),
  };
};
