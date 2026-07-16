import pool from '../database/db';
import bcrypt from 'bcrypt';

export interface Admin {
  id: number;
  username: string;
  password?: string;
  token_version: number;
  created_at: Date;
  updated_at: Date;
}

export const createAdmin = async (username: string, passwordPlain: string): Promise<Admin> => {
  const hashedPassword = await bcrypt.hash(passwordPlain, 10);
  const result = await pool.query(
    'INSERT INTO admins (username, password, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING id, username, created_at, updated_at',
    [username, hashedPassword]
  );
  return result.rows[0];
};

export const getAllAdmins = async (): Promise<Admin[]> => {
  const result = await pool.query('SELECT id, username, created_at, updated_at FROM admins');
  return result.rows;
};

export const getAdminByUsername = async (username: string): Promise<Admin | null> => {
  const result = await pool.query(
    'SELECT id, username, password, token_version, created_at, updated_at FROM admins WHERE username = $1',
    [username]
  );
  return result.rows[0] || null;
};

export const updateAdminPassword = async (id: number, newPasswordPlain: string): Promise<void> => {
  const hashedPassword = await bcrypt.hash(newPasswordPlain, 10);
  await pool.query(
    'UPDATE admins SET password = $1, token_version = token_version + 1, updated_at = NOW() WHERE id = $2',
    [hashedPassword, id]
  );
};

export const getAdminTokenVersion = async (id: number): Promise<number | null> => {
  const result = await pool.query('SELECT token_version FROM admins WHERE id = $1', [id]);
  return result.rows[0] ? result.rows[0].token_version : null;
};
