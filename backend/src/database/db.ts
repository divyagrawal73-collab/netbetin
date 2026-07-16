import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// Support both individual vars and DATABASE_URL (for Supabase/Vercel)
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
  : new Pool({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });

export const connectDB = async () => {
  try {
    await pool.connect();
    console.log('[DB] Connected to Supabase');
  } catch (error) {
    console.error('[DB] Connection error:', error);
    process.exit(1);
  }
};

export default pool;
