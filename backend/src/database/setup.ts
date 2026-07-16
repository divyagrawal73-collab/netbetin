import pool from './db';
import { createAdmin } from '../models/Admin';

const initializeDatabase = async () => {
  try {
    console.log('Creating tables...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        token_version INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS players (
        id SERIAL PRIMARY KEY,
        player_code VARCHAR(50) UNIQUE,
        username VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        balance INTEGER DEFAULT 0,
        is_active BOOLEAN DEFAULT true,
        token_version INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS casino_history (
        id SERIAL PRIMARY KEY,
        player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
        game VARCHAR(255) NOT NULL,
        bet_amount INTEGER NOT NULL,
        result VARCHAR(50) NOT NULL,
        profit INTEGER NOT NULL,
        multiplier DECIMAL,
        final_balance INTEGER,
        game_data JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS matches (
        id SERIAL PRIMARY KEY,
        api_match_id VARCHAR(255) UNIQUE,
        sport VARCHAR(100) NOT NULL,
        home_team VARCHAR(255) NOT NULL,
        away_team VARCHAR(255) NOT NULL,
        start_time TIMESTAMP,
        status VARCHAR(50) DEFAULT 'upcoming',
        is_betting_suspended BOOLEAN DEFAULT false,
        home_odds DECIMAL,
        draw_odds DECIMAL,
        away_odds DECIMAL,
        current_odds JSONB,
        last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        live_odds_enabled BOOLEAN DEFAULT false,
        last_odds_update TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sports_bets (
        id SERIAL PRIMARY KEY,
        player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
        match_id INTEGER REFERENCES matches(id) ON DELETE CASCADE,
        bet_type VARCHAR(50) NOT NULL,
        selection VARCHAR(50) NOT NULL,
        odds_taken DECIMAL NOT NULL,
        bet_amount INTEGER NOT NULL,
        potential_payout INTEGER NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        profit INTEGER,
        cashed_out BOOLEAN DEFAULT false,
        cashout_amount INTEGER,
        cashout_at TIMESTAMP,
        odds_at_placement DECIMAL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS active_mines_games (
        player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
        bet_amount INTEGER NOT NULL,
        mines INTEGER NOT NULL,
        revealed JSONB DEFAULT '[]',
        gems_found INTEGER DEFAULT 0,
        current_multiplier DECIMAL DEFAULT 1.0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS live_odds (
        id SERIAL PRIMARY KEY,
        fixture_id VARCHAR(255) NOT NULL,
        sport VARCHAR(100) NOT NULL,
        home_team VARCHAR(255),
        away_team VARCHAR(255),
        market_name VARCHAR(100) NOT NULL DEFAULT 'moneyline',
        home_odds DECIMAL,
        draw_odds DECIMAL,
        away_odds DECIMAL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(fixture_id, market_name)
      );

      CREATE TABLE IF NOT EXISTS cashout_offers (
        id SERIAL PRIMARY KEY,
        bet_id INTEGER REFERENCES sports_bets(id) ON DELETE CASCADE,
        player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
        original_amount INTEGER NOT NULL,
        offer_amount INTEGER NOT NULL,
        odds_at_offer DECIMAL NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS match_results (
        id SERIAL PRIMARY KEY,
        match_id INTEGER REFERENCES matches(id) ON DELETE CASCADE,
        home_score INTEGER,
        away_score INTEGER,
        winner VARCHAR(50),
        settled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        source VARCHAR(100) DEFAULT 'api'
      );

      CREATE TABLE IF NOT EXISTS odds_update_log (
        id SERIAL PRIMARY KEY,
        fixture_id VARCHAR(255),
        update_type VARCHAR(50),
        success BOOLEAN,
        error_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER,
        action VARCHAR(100) NOT NULL,
        resource VARCHAR(100),
        resource_id INTEGER,
        details JSONB,
        ip VARCHAR(45),
        user_agent TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Tables created successfully.');

    // Seed admin
    const adminCheck = await pool.query('SELECT * FROM admins WHERE username = $1', ['admin']);
    if (adminCheck.rows.length === 0) {
      console.log('Seeding default admin...');
      await createAdmin('admin', 'admin123');
      console.log('Admin user seeded.');
    } else {
      console.log('Admin user already exists.');
    }

  } catch (error) {
    console.error('Database setup failed:', error);
  } finally {
    pool.end();
  }
};

initializeDatabase();
