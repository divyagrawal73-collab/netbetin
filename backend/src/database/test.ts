import pool from './db';
import { getAllAdmins } from '../models/Admin';
import { createPlayer, getAllPlayers, updatePlayerBalance, deletePlayer } from '../models/Player';
import { createCasinoHistory, getAllCasinoHistory } from '../models/CasinoHistory';
import { createSportsBet, getPendingBets } from '../models/SportsBet';

const runTests = async () => {
  try {
    console.log('--- Database Verification Tests ---');

    console.log('1. Read all admins');
    const admins = await getAllAdmins();
    console.log('Admins found:', admins.length);

    console.log('\n2. Insert a new player');
    const testUsername = `testuser_${Date.now()}`;
    const newPlayer = await createPlayer(testUsername, 'password123');
    console.log('Player created:', newPlayer.id, newPlayer.username);

    console.log('\n3. Read all players');
    const players = await getAllPlayers();
    console.log('Total players:', players.length);

    console.log('\n4. Update a player\'s balance');
    const updatedPlayer = await updatePlayerBalance(newPlayer.id, 500);
    console.log(`Player balance updated to: ${updatedPlayer.balance}`);

    console.log('\n5. Insert Casino History for player');
    const casinoRecord = await createCasinoHistory(newPlayer.id, 'Dice', 100, 'win', 200);
    console.log('Casino record created:', casinoRecord.id);

    console.log('\n6. Read all casino history');
    const casinoHistory = await getAllCasinoHistory();
    console.log('Total casino records:', casinoHistory.length);

    console.log('\n7. Insert Sports Bet for player');
    const sportsBet = await createSportsBet(newPlayer.id, 1, 'home', 'home', 1.5, 100, 150);
    console.log('Sports bet created:', sportsBet.id);

    console.log('\n8. Read all pending sports bets');
    const pendingBets = await getPendingBets();
    console.log('Pending sports bets:', pendingBets.length);

    console.log('\n9. Delete a player (and cascade their history)');
    await deletePlayer(newPlayer.id);
    console.log(`Player ${newPlayer.id} deleted.`);

    console.log('\nAll tests passed successfully!');

  } catch (error) {
    console.error('Test failed:', error);
  } finally {
    pool.end();
  }
};

runTests();
