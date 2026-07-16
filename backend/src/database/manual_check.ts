import pool from './db';
import { createPlayer } from '../models/Player';
import { createCasinoHistory } from '../models/CasinoHistory';
import { createSportsBet } from '../models/SportsBet';

const checkList = async () => {
  try {
    console.log("--- Manual Testing Checklist ---");

    // 1. All four tables exist
    const tablesRes = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('admins', 'players', 'casino_history', 'sports_bets')
    `);
    const tables = tablesRes.rows.map(r => r.table_name);
    const allTablesExist = tables.includes('admins') && tables.includes('players') && tables.includes('casino_history') && tables.includes('sports_bets');
    console.log(`1. All four tables exist: ${allTablesExist ? 'PASSED' : 'FAILED'}`);

    // 2. Relationships are correct (Check foreign keys)
    const pgFkRes = await pool.query(`
      SELECT conname, conrelid::regclass AS table_name, confrelid::regclass AS foreign_table
      FROM pg_constraint
      WHERE confrelid = 'players'::regclass;
    `);
    const hasCasinoFk = pgFkRes.rows.some(r => r.table_name === 'casino_history');
    const hasSportsFk = pgFkRes.rows.some(r => r.table_name === 'sports_bets');
    console.log(`2. Relationships are correct: ${hasCasinoFk && hasSportsFk ? 'PASSED' : 'FAILED'}`);

    // 3. The admin account exists
    const adminRes = await pool.query("SELECT * FROM admins WHERE username = 'admin'");
    const adminExists = adminRes.rows.length > 0;
    console.log(`3. The admin account exists: ${adminExists ? 'PASSED' : 'FAILED'}`);

    // 4. Passwords are hashed
    if (adminExists) {
      const isHashed = adminRes.rows[0].password.startsWith('$2b$'); // bcrypt prefix
      console.log(`4. Passwords are hashed: ${isHashed ? 'PASSED' : 'FAILED'}`);
    } else {
      console.log(`4. Passwords are hashed: FAILED (No admin)`);
    }

    // 5. A player can be inserted successfully
    const testUsername = `test_player_${Date.now()}`;
    const player = await createPlayer(testUsername, 'mypassword');
    console.log(`5. A player can be inserted successfully: ${player.id ? 'PASSED' : 'FAILED'}`);

    // 6. Player balances can be updated
    const updateRes = await pool.query("UPDATE players SET balance = 1000 WHERE id = $1 RETURNING balance", [player.id]);
    console.log(`6. Player balances can be updated: ${updateRes.rows[0].balance === 1000 ? 'PASSED' : 'FAILED'}`);

    // 7. Casino history can be inserted
    const casinoHist = await createCasinoHistory(player.id, 'Crash', 50, 'loss', -50);
    console.log(`7. Casino history can be inserted: ${casinoHist.id ? 'PASSED' : 'FAILED'}`);

    // 8. Sports bets can be inserted
    const sportsBet = await createSportsBet(player.id, 1, 'home', 'home', 1.5, 100, 150);
    console.log(`8. Sports bets can be inserted: ${sportsBet.id ? 'PASSED' : 'FAILED'}`);

    // 9. Foreign key constraints work correctly
    let fkWorks = false;
    try {
      // Trying to insert a record for a non-existent player
      await createCasinoHistory(999999, 'Crash', 50, 'loss', -50);
    } catch (err: any) {
      if (err.code === '23503') { // foreign_key_violation
        fkWorks = true;
      }
    }
    console.log(`9. Foreign key constraints work correctly: ${fkWorks ? 'PASSED' : 'FAILED'}`);

    // 10. Invalid data is rejected
    let invalidRejected = false;
    try {
      // Trying to insert a null username which violates NOT NULL
      await pool.query('INSERT INTO players (username, password) VALUES ($1, $2)', [null, 'pass']);
    } catch (err: any) {
      if (err.code === '23502') { // not_null_violation
        invalidRejected = true;
      }
    }
    console.log(`10. Invalid data is rejected: ${invalidRejected ? 'PASSED' : 'FAILED'}`);

  } catch (err) {
    console.error("Checklist script error:", err);
  } finally {
    pool.end();
  }
};

checkList();
