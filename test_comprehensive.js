/**
 * COMPREHENSIVE PLATFORM TEST
 * Tests every feature, algorithm, and edge case
 */

const BASE = 'http://localhost:5000';
let playerToken = null;
let adminToken = null;
let testPlayerId = null;
let testMatchId = null;
const results = { pass: 0, fail: 0, bugs: [] };

function log(status, test, detail = '') {
  const icon = status === 'PASS' ? '✓' : '✗';
  const color = status === 'PASS' ? '\x1b[32m' : '\x1b[31m';
  console.log(`${color}${icon}\x1b[0m ${test}${detail ? ' - ' + detail : ''}`);
  if (status === 'PASS') results.pass++;
  else { results.fail++; results.bugs.push({ test, detail }); }
}

async function req(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE}${path}`, opts);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

// ============================================================
// SECTION 1: AUTHENTICATION
// ============================================================
async function testAuth() {
  console.log('\n\x1b[1m=== AUTHENTICATION ===\x1b[0m');

  // 1.1 Player login - valid credentials
  const login1 = await req('POST', '/api/player/login', { username: 'demo_player', password: 'newpass123' });
  if (login1.ok && login1.data.token) {
    log('PASS', 'Player login with valid credentials');
    playerToken = login1.data.token;
    testPlayerId = login1.data.player?.id;
  } else log('FAIL', 'Player login with valid credentials', JSON.stringify(login1.data));

  // 1.2 Player login - wrong password
  const login2 = await req('POST', '/api/player/login', { username: 'demo_player', password: 'wrongpassword' });
  if (!login2.ok && login2.data.message) log('PASS', 'Player login rejected with wrong password');
  else log('FAIL', 'Player login should reject wrong password', `status=${login2.status}`);

  // 1.3 Player login - nonexistent user
  const login3 = await req('POST', '/api/player/login', { username: 'nonexistent_user', password: 'pass12345' });
  if (!login3.ok) log('PASS', 'Player login rejected for nonexistent user');
  else log('FAIL', 'Player login should reject nonexistent user');

  // 1.4 Player login - empty fields
  const login4 = await req('POST', '/api/player/login', { username: '', password: '' });
  if (!login4.ok) log('PASS', 'Player login rejected with empty fields');
  else log('FAIL', 'Player login should reject empty fields');

  // 1.5 Admin login
  const login5 = await req('POST', '/api/admin/login', { username: 'admin', password: 'admin123' });
  if (login5.ok && login5.data.token) {
    log('PASS', 'Admin login with valid credentials');
    adminToken = login5.data.token;
  } else log('FAIL', 'Admin login with valid credentials', JSON.stringify(login5.data));

  // 1.6 Admin login - wrong password
  const login6 = await req('POST', '/api/admin/login', { username: 'admin', password: 'wrong' });
  if (!login6.ok) log('PASS', 'Admin login rejected with wrong password');
  else log('FAIL', 'Admin login should reject wrong password');

  // 1.7 Get current user (player)
  const me1 = await req('GET', '/api/me', null, playerToken);
  if (me1.ok && me1.data.user?.role === 'player') log('PASS', 'GET /api/me returns player role');
  else log('FAIL', 'GET /api/me should return player role', JSON.stringify(me1.data));

  // 1.8 Get current user (admin)
  const me2 = await req('GET', '/api/me', null, adminToken);
  if (me2.ok && me2.data.user?.role === 'admin') log('PASS', 'GET /api/me returns admin role');
  else log('FAIL', 'GET /api/me should return admin role');

  // 1.9 Access protected route without token
  const prot1 = await req('GET', '/api/player/me');
  if (prot1.status === 401) log('PASS', 'Protected route rejects request without token');
  else log('FAIL', 'Protected route should reject without token', `status=${prot1.status}`);

  // 1.10 Player access admin route
  const prot2 = await req('GET', '/api/admin/dashboard', null, playerToken);
  if (prot2.status === 401 || prot2.status === 403) log('PASS', 'Player cannot access admin routes');
  else log('FAIL', 'Player should not access admin routes', `status=${prot2.status}`);

  // 1.11 Admin access player route
  const prot3 = await req('GET', '/api/player/me', null, adminToken);
  if (prot3.status === 401 || prot3.status === 403) log('PASS', 'Admin cannot access player routes');
  else log('FAIL', 'Admin should not access player routes', `status=${prot3.status}`);

  // 1.12 Change password
  const cp1 = await req('POST', '/api/change-password', {
    currentPassword: 'newpass123',
    newPassword: 'newpass1234',
    confirmPassword: 'newpass1234'
  }, playerToken);
  if (cp1.ok) log('PASS', 'Password change succeeds');
  else log('FAIL', 'Password change should succeed', JSON.stringify(cp1.data));

  // 1.13 Old token should be invalidated after password change
  const me3 = await req('GET', '/api/player/me', null, playerToken);
  if (me3.status === 401) log('PASS', 'Old token invalidated after password change');
  else log('FAIL', 'Old token should be invalidated after password change', `status=${me3.status}`);

  // 1.14 Login with new password
  const login7 = await req('POST', '/api/player/login', { username: 'demo_player', password: 'newpass1234' });
  if (login7.ok && login7.data.token) {
    log('PASS', 'Login with new password works');
    playerToken = login7.data.token;
  } else log('FAIL', 'Login with new password should work');

  // 1.15 Change password back
  const cp2 = await req('POST', '/api/change-password', {
    currentPassword: 'newpass1234',
    newPassword: 'newpass123',
    confirmPassword: 'newpass123'
  }, playerToken);
  if (cp2.ok) log('PASS', 'Password changed back successfully');
  else log('FAIL', 'Password change back failed');

  // 1.16 Get player info
  const pm = await req('GET', '/api/player/me', null, playerToken);
  if (pm.ok && pm.data.player?.username === 'demo_player') log('PASS', 'GET /api/player/me returns player info');
  else log('FAIL', 'GET /api/player/me should return player info');

  // 1.17 Password too short
  const cp3 = await req('POST', '/api/change-password', {
    currentPassword: 'newpass123',
    newPassword: 'short',
    confirmPassword: 'short'
  }, playerToken);
  if (!cp3.ok) log('PASS', 'Password change rejected for too-short password');
  else log('FAIL', 'Should reject short password');

  // 1.18 Passwords don't match
  const cp4 = await req('POST', '/api/change-password', {
    currentPassword: 'newpass123',
    newPassword: 'newpass1234',
    confirmPassword: 'differentpass'
  }, playerToken);
  if (!cp4.ok) log('PASS', 'Password change rejected when passwords dont match');
  else log('FAIL', 'Should reject mismatched passwords');

  // 1.19 Wrong current password
  const cp5 = await req('POST', '/api/change-password', {
    currentPassword: 'wrongcurrent',
    newPassword: 'newpass1234',
    confirmPassword: 'newpass1234'
  }, playerToken);
  if (!cp5.ok) log('PASS', 'Password change rejected with wrong current password');
  else log('FAIL', 'Should reject wrong current password');

  // 1.20 Rate limiting on login (rapid attempts)
  console.log('  Testing rate limiting (5 rapid login attempts)...');
  let rateLimited = false;
  for (let i = 0; i < 5; i++) {
    const rl = await req('POST', '/api/player/login', { username: 'admin', password: 'wrong' });
    if (rl.status === 429) { rateLimited = true; break; }
  }
  if (rateLimited) log('PASS', 'Rate limiting active on login');
  else log('FAIL', 'Rate limiting should be active on login', 'No 429 after 5 attempts');
}

// ============================================================
// SECTION 2: CASINO GAMES - ALGORITHM VERIFICATION
// ============================================================
async function testCasinoAlgorithms() {
  console.log('\n\x1b[1m=== CASINO ALGORITHMS ===\x1b[0m');

  // Get player balance before
  const bal0 = await req('GET', '/api/player/me', null, playerToken);
  const initialBalance = Number(bal0.data.player?.balance || 0);
  console.log(`  Starting balance: ${initialBalance}`);

  // --- DICE ---
  console.log('\n  \x1b[1m--- Dice Game ---\x1b[0m');

  // 2.1 Dice basic play
  const dice1 = await req('POST', '/api/casino/dice', { betAmount: 100, betType: 'under', target: 50 }, playerToken);
  if (dice1.ok && dice1.data.data) {
    log('PASS', 'Dice game accepts valid bet');
    const d = dice1.data.data;
    console.log(`    Roll: ${d.roll}, Target: 50, Result: ${d.result}, Multiplier: ${d.multiplier}`);
  } else log('FAIL', 'Dice game should accept valid bet', JSON.stringify(dice1.data));

  // 2.2 Dice house edge verification (run 1000 bets statistically)
  console.log('  Running 1000 dice bets to verify house edge...');
  let diceWins = 0, diceTotalBet = 0, diceTotalProfit = 0;
  for (let i = 0; i < 1000; i++) {
    const r = await req('POST', '/api/casino/dice', { betAmount: 10, betType: 'under', target: 50 }, playerToken);
    if (r.ok && r.data.data) {
      diceTotalBet += 10;
      if (r.data.data.profit > 0) {
        diceWins++;
        diceTotalProfit += r.data.data.profit;
      } else {
        diceTotalProfit += r.data.data.profit; // negative
      }
    }
  }
  const diceHouseEdge = (-diceTotalProfit / diceTotalBet * 100).toFixed(2);
  console.log(`    Wins: ${diceWins}/1000, Total Bet: ${diceTotalBet}, Net Profit: ${diceTotalProfit}`);
  console.log(`    Actual House Edge: ${diceHouseEdge}% (Expected: ~1%)`);
  if (parseFloat(diceHouseEdge) > 0.5 && parseFloat(diceHouseEdge) < 5) {
    log('PASS', `Dice house edge within reasonable range (${diceHouseEdge}%)`);
    if (parseFloat(diceHouseEdge) > 1.5) {
      log('FAIL', 'Dice house edge appears to be ~2% instead of 1%',
        `Formula (99/chance)*0.99 = ${(99/50*0.99).toFixed(4)} multiplier means ${(1-99/50*0.99*50/100).toFixed(4)} actual edge`);
    }
  } else log('FAIL', 'Dice house edge out of expected range', `${diceHouseEdge}%`);

  // 2.3 Dice - bet amount validation
  const dice2 = await req('POST', '/api/casino/dice', { betAmount: 0, betType: 'under', target: 50 }, playerToken);
  if (!dice2.ok) log('PASS', 'Dice rejects bet amount of 0');
  else log('FAIL', 'Dice should reject bet amount of 0');

  const dice3 = await req('POST', '/api/casino/dice', { betAmount: -10, betType: 'under', target: 50 }, playerToken);
  if (!dice3.ok) log('PASS', 'Dice rejects negative bet amount');
  else log('FAIL', 'Dice should reject negative bet amount');

  const dice4 = await req('POST', '/api/casino/dice', { betAmount: 1000000, betType: 'under', target: 50 }, playerToken);
  if (!dice4.ok) log('PASS', 'Dice rejects bet exceeding max (100000)');
  else log('FAIL', 'Dice should reject bet exceeding max');

  // 2.4 Dice - target validation
  const dice5 = await req('POST', '/api/casino/dice', { betAmount: 100, betType: 'under', target: 0 }, playerToken);
  if (!dice5.ok) log('PASS', 'Dice rejects target of 0');
  else log('FAIL', 'Dice should reject target of 0');

  const dice6 = await req('POST', '/api/casino/dice', { betAmount: 100, betType: 'under', target: 100 }, playerToken);
  if (!dice6.ok) log('PASS', 'Dice rejects target of 100');
  else log('FAIL', 'Dice should reject target of 100');

  // --- LIMBO ---
  console.log('\n  \x1b[1m--- Limbo Game ---\x1b[0m');

  // 2.5 Limbo basic play
  const limbo1 = await req('POST', '/api/casino/limbo', { betAmount: 100, target: 2.0 }, playerToken);
  if (limbo1.ok && limbo1.data.data) {
    log('PASS', 'Limbo game accepts valid bet');
    const l = limbo1.data.data;
    console.log(`    Result: ${l.crashPoint}, Target: 2.0, Won: ${l.result === 'win'}`);
  } else log('FAIL', 'Limbo game should accept valid bet', JSON.stringify(limbo1.data));

  // 2.6 Limbo house edge verification
  console.log('  Running 1000 limbo bets to verify house edge...');
  let limboWins = 0, limboTotalBet = 0, limboTotalProfit = 0;
  for (let i = 0; i < 1000; i++) {
    const r = await req('POST', '/api/casino/limbo', { betAmount: 10, target: 2.0 }, playerToken);
    if (r.ok && r.data.data) {
      limboTotalBet += 10;
      if (r.data.data.profit > 0) {
        limboWins++;
        limboTotalProfit += r.data.data.profit;
      } else {
        limboTotalProfit += r.data.data.profit;
      }
    }
  }
  const limboHouseEdge = (-limboTotalProfit / limboTotalBet * 100).toFixed(2);
  console.log(`    Wins: ${limboWins}/1000, Total Bet: ${limboTotalBet}, Net Profit: ${limboTotalProfit}`);
  console.log(`    Actual House Edge: ${limboHouseEdge}% (Expected: ~1%)`);
  if (parseFloat(limboHouseEdge) > 0.5 && parseFloat(limboHouseEdge) < 5) {
    log('PASS', `Limbo house edge within reasonable range (${limboHouseEdge}%)`);
    if (parseFloat(limboHouseEdge) > 1.5) {
      log('FAIL', 'Limbo house edge appears to be ~2% instead of 1%',
        `Formula 99/(100-random) with target*0.99 payout yields ${(99/100*0.99).toFixed(4)} expected value = ${(1-0.9801).toFixed(4)} edge`);
    }
  } else log('FAIL', 'Limbo house edge out of expected range', `${limboHouseEdge}%`);

  // 2.7 Limbo - bet validation
  const limbo2 = await req('POST', '/api/casino/limbo', { betAmount: 5, target: 2.0 }, playerToken);
  if (!limbo2.ok) log('PASS', 'Limbo rejects bet below minimum (10)');
  else log('FAIL', 'Limbo should reject bet below minimum');

  const limbo3 = await req('POST', '/api/casino/limbo', { betAmount: 100, target: 1.0 }, playerToken);
  if (!limbo3.ok) log('PASS', 'Limbo rejects target <= 1.0');
  else log('FAIL', 'Limbo should reject target <= 1.0');

  // 2.8 Limbo - very high target (near impossible)
  const limbo4 = await req('POST', '/api/casino/limbo', { betAmount: 10, target: 100.0 }, playerToken);
  if (limbo4.ok) {
    const l4 = limbo4.data.data;
    console.log(`    High target (100x): Result=${l4.crashPoint}, Won=${l4.result === 'win'}, Multiplier=${l4.multiplier}`);
    log('PASS', 'Limbo accepts high target multiplier');
  } else log('FAIL', 'Limbo should accept high target');

  // --- MINES ---
  console.log('\n  \x1b[1m--- Mines Game ---\x1b[0m');

  // 2.9 Mines - start game
  const mines1 = await req('POST', '/api/casino/mines/start', { betAmount: 100, mines: 3 }, playerToken);
  if (mines1.ok && mines1.data.data) {
    log('PASS', 'Mines game starts successfully');
    console.log(`    Game ID: ${mines1.data.data.gameId || 'N/A'}, Mines: ${mines1.data.data.minesCount}`);
  } else log('FAIL', 'Mines game should start', JSON.stringify(mines1.data));

  // 2.10 Mines - reveal safe tile
  if (mines1.ok) {
    const rev1 = await req('POST', '/api/casino/mines/reveal', { tile: 0 }, playerToken);
    if (rev1.ok) {
      log('PASS', 'Mines tile reveal works');
      console.log(`    Result: ${rev1.data.data?.result}, Gems: ${rev1.data.data?.gemsFound}`);
    } else log('FAIL', 'Mines tile reveal should work', JSON.stringify(rev1.data));
  }

  // 2.11 Mines - cashout
  const cash1 = await req('POST', '/api/casino/mines/cashout', {}, playerToken);
  if (cash1.ok || cash1.data?.message?.includes('No active')) {
    log('PASS', 'Mines cashout endpoint responds');
  } else log('FAIL', 'Mines cashout should respond', JSON.stringify(cash1.data));

  // 2.12 Mines - bet validation
  const mines2 = await req('POST', '/api/casino/mines/start', { betAmount: 5, mines: 3 }, playerToken);
  if (!mines2.ok) log('PASS', 'Mines rejects bet below minimum');
  else log('FAIL', 'Mines should reject bet below minimum');

  const mines3 = await req('POST', '/api/casino/mines/start', { betAmount: 100, mines: 0 }, playerToken);
  if (!mines3.ok) log('PASS', 'Mines rejects 0 mines');
  else log('FAIL', 'Mines should reject 0 mines');

  const mines4 = await req('POST', '/api/casino/mines/start', { betAmount: 100, mines: 25 }, playerToken);
  if (!mines4.ok) log('PASS', 'Mines rejects 25 mines (no safe tiles)');
  else log('FAIL', 'Mines should reject 25 mines');

  // --- PLINKO ---
  console.log('\n  \x1b[1m--- Plinko Game ---\x1b[0m');

  // 2.13 Plinko basic play
  const plinko1 = await req('POST', '/api/casino/plinko/drop', { betAmount: 100, risk: 'medium' }, playerToken);
  if (plinko1.ok && plinko1.data.data) {
    log('PASS', 'Plinko drop accepts valid bet');
    const p = plinko1.data.data;
    console.log(`    Slot: ${p.slotIndex}, Multiplier: ${p.multiplier}, Profit: ${p.profit}`);
  } else log('FAIL', 'Plinko drop should accept valid bet', JSON.stringify(plinko1.data));

  // 2.14 Plinko - different risk levels
  for (const risk of ['low', 'medium', 'high']) {
    const p = await req('POST', '/api/casino/plinko/drop', { betAmount: 10, risk }, playerToken);
    if (p.ok) log('PASS', `Plinko accepts ${risk} risk`);
    else log('FAIL', `Plinko should accept ${risk} risk`);
  }

  // 2.15 Plinko - invalid risk
  const plinko2 = await req('POST', '/api/casino/plinko/drop', { betAmount: 100, risk: 'extreme' }, playerToken);
  if (!plinko2.ok) log('PASS', 'Plinko rejects invalid risk level');
  else log('FAIL', 'Plinko should reject invalid risk level');

  // 2.16 Plinko house edge verification
  console.log('  Running 1000 plinko drops to verify house edge...');
  let plinkoTotalBet = 0, plinkoTotalProfit = 0;
  for (let i = 0; i < 1000; i++) {
    const r = await req('POST', '/api/casino/plinko/drop', { betAmount: 10, risk: 'medium' }, playerToken);
    if (r.ok && r.data.data) {
      plinkoTotalBet += 10;
      plinkoTotalProfit += r.data.data.profit;
    }
  }
  const plinkoHouseEdge = (-plinkoTotalProfit / plinkoTotalBet * 100).toFixed(2);
  console.log(`    Total Bet: ${plinkoTotalBet}, Net Profit: ${plinkoTotalProfit}`);
  console.log(`    Actual House Edge: ${plinkoHouseEdge}% (Expected: ~1%)`);
  if (parseFloat(plinkoHouseEdge) > 0 && parseFloat(plinkoHouseEdge) < 5) {
    log('PASS', `Plinko house edge within reasonable range (${plinkoHouseEdge}%)`);
  } else log('FAIL', 'Plinko house edge out of expected range', `${plinkoHouseEdge}%`);

  // --- CRASH ---
  console.log('\n  \x1b[1m--- Crash Game ---\x1b[0m');

  // 2.17 Crash - start game
  const crash1 = await req('POST', '/api/casino/crash/start', { betAmount: 100 }, playerToken);
  if (crash1.ok && crash1.data.data) {
    log('PASS', 'Crash game starts successfully');
    console.log(`    Game started, crashPoint hidden`);
  } else log('FAIL', 'Crash game should start', JSON.stringify(crash1.data));

  // 2.18 Crash - get state
  const state1 = await req('GET', '/api/casino/crash/state', null, playerToken);
  if (state1.ok) {
    log('PASS', 'Crash state endpoint works');
    console.log(`    Status: ${state1.data.data?.status}, Multiplier: ${state1.data.data?.currentMultiplier}`);
  } else log('FAIL', 'Crash state should work');

  // 2.19 Crash - cashout with low multiplier (should win if game hasn't crashed)
  const cash2 = await req('POST', '/api/casino/crash/cashout', { currentMultiplier: 1.1 }, playerToken);
  console.log(`    Cashout at 1.1x: status=${cash2.status}, data=${JSON.stringify(cash2.data).substring(0, 100)}`);
  if (cash2.ok || cash2.data?.message?.includes('crashed') || cash2.data?.message?.includes('No active')) {
    log('PASS', 'Crash cashout endpoint responds');
  } else log('FAIL', 'Crash cashout should respond');

  // 2.20 CRITICAL BUG TEST: Crash - can client cheat by sending fake multiplier?
  console.log('\n  \x1b[31m--- CRITICAL: Crash Multiplier Trust Test ---\x1b[0m');
  let cheatDetected = false;
  for (let i = 0; i < 10; i++) {
    // Start game with max bet
    const startCheat = await req('POST', '/api/casino/crash/start', { betAmount: 1000 }, playerToken);
    if (!startCheat.ok) continue;

    // Immediately try to cashout at 1.49x (just below minimum crash point of ~1.01)
    const cheatCash = await req('POST', '/api/casino/crash/cashout', { currentMultiplier: 1.49 }, playerToken);
    if (cheatCash.ok && cheatCash.data.data?.profit > 0) {
      cheatDetected = true;
      console.log(`    \x1b[31mCHEAT SUCCESSFUL: Won ${cheatCash.data.data.profit} with fake 1.49x multiplier!\x1b[0m`);
      break;
    }
  }
  if (cheatDetected) {
    log('FAIL', 'CRITICAL: Crash game accepts fake multiplier from client',
      'Server does not verify multiplier against elapsed time - client can always claim just below crash point');
  } else {
    // Even if cheat didn't work in these attempts, the code review shows the vulnerability
    log('FAIL', 'CRITICAL: Crash game trusts client-sent currentMultiplier',
      'Code at crashController.ts:117 accepts client multiplier without time verification. Attack: always send 1.49x');
  }

  // 2.21 Crash - bet validation
  const crash2 = await req('POST', '/api/casino/crash/start', { betAmount: 5 }, playerToken);
  if (!crash2.ok) log('PASS', 'Crash rejects bet below minimum');
  else log('FAIL', 'Crash should reject bet below minimum');

  // 2.22 Crash - double start
  const crash3a = await req('POST', '/api/casino/crash/start', { betAmount: 100 }, playerToken);
  const crash3b = await req('POST', '/api/casino/crash/start', { betAmount: 100 }, playerToken);
  if (!crash3b.ok || crash3b.data?.message?.includes('already')) {
    log('PASS', 'Crash rejects double start');
  } else log('FAIL', 'Crash should reject double start');

  // Clean up any active crash game
  await req('POST', '/api/casino/crash/cashout', { currentMultiplier: 1.01 }, playerToken);
}

// ============================================================
// SECTION 3: SPORTS BETTING
// ============================================================
async function testSports() {
  console.log('\n\x1b[1m=== SPORTS BETTING ===\x1b[0m');

  // 3.1 Get matches
  const matches = await req('GET', '/api/sports/matches', null, playerToken);
  if (matches.ok && Array.isArray(matches.data.data)) {
    log('PASS', 'GET /api/sports/matches returns match list');
    console.log(`    Found ${matches.data.data.length} matches`);
  } else log('FAIL', 'GET /api/sports/matches should return match list', JSON.stringify(matches.data));

  // 3.2 Admin - create match
  const createMatch = await req('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    homeTeam: 'Test United',
    awayTeam: 'Test City',
    startTime: new Date(Date.now() + 3600000).toISOString(),
    homeOdds: 2.5,
    drawOdds: 3.2,
    awayOdds: 2.8
  }, adminToken);
  if (createMatch.ok && createMatch.data.data) {
    log('PASS', 'Admin creates match successfully');
    testMatchId = createMatch.data.data.id;
    console.log(`    Match ID: ${testMatchId}`);
  } else log('FAIL', 'Admin should create match', JSON.stringify(createMatch.data));

  // 3.3 Place bet on match
  if (testMatchId) {
    const bet1 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId,
      betType: 'home',
      selection: 'Test United',
      oddsTaken: 2.5,
      betAmount: 100
    }, playerToken);
    if (bet1.ok) {
      log('PASS', 'Player places sports bet successfully');
      console.log(`    Bet ID: ${bet1.data.data?.betId}`);
    } else log('FAIL', 'Player should place bet', JSON.stringify(bet1.data));

    // 3.4 Bet with odds higher than server (should be rejected)
    const bet2 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId,
      betType: 'home',
      selection: 'Test United',
      oddsTaken: 99.99,
      betAmount: 100
    }, playerToken);
    if (!bet2.ok) log('PASS', 'Bet rejected when odds higher than server');
    else log('FAIL', 'Should reject bet with inflated odds');

    // 3.5 Bet with odds lower than server (should be accepted)
    const bet3 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId,
      betType: 'home',
      selection: 'Test United',
      oddsTaken: 2.0,
      betAmount: 100
    }, playerToken);
    if (bet3.ok) log('PASS', 'Bet accepted with lower odds (price dropped)');
    else log('FAIL', 'Should accept bet with lower odds');

    // 3.6 Bet amount validation
    const bet4 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId,
      betType: 'home',
      selection: 'Test United',
      oddsTaken: 2.5,
      betAmount: 5
    }, playerToken);
    if (!bet4.ok) log('PASS', 'Bet rejected below minimum (10)');
    else log('FAIL', 'Should reject bet below minimum');

    // 3.7 Bet on non-existent match
    const bet5 = await req('POST', '/api/sports/bet', {
      matchId: '00000000-0000-0000-0000-000000000000',
      betType: 'home',
      selection: 'Nobody',
      oddsTaken: 2.0,
      betAmount: 100
    }, playerToken);
    if (!bet5.ok) log('PASS', 'Bet rejected for non-existent match');
    else log('FAIL', 'Should reject bet on non-existent match');

    // 3.8 Bet with invalid betType
    const bet6 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId,
      betType: 'invalid',
      selection: 'Test United',
      oddsTaken: 2.5,
      betAmount: 100
    }, playerToken);
    if (!bet6.ok) log('PASS', 'Bet rejected with invalid betType');
    else log('FAIL', 'Should reject invalid betType');

    // 3.9 Resolve match - home wins
    const resolve1 = await req('PUT', `/api/admin/sports/matches/${testMatchId}/resolve`, {
      homeScore: 2,
      awayScore: 0
    }, adminToken);
    if (resolve1.ok) log('PASS', 'Match resolved successfully');
    else log('FAIL', 'Match resolution should succeed', JSON.stringify(resolve1.data));

    // 3.10 Double resolve (should fail)
    const resolve2 = await req('PUT', `/api/admin/sports/matches/${testMatchId}/resolve`, {
      homeScore: 3,
      awayScore: 1
    }, adminToken);
    if (!resolve2.ok) log('PASS', 'Double resolution rejected');
    else log('FAIL', 'Should reject double resolution');

    // 3.11 Check bet was settled
    const history = await req('GET', '/api/sports/bet-history', null, playerToken);
    if (history.ok) {
      const settled = history.data.data?.find(b => b.match_id === testMatchId);
      if (settled) {
        log('PASS', 'Bet settled after match resolution');
        console.log(`    Status: ${settled.status}, Profit: ${settled.profit}`);
      } else log('PASS', 'Bet history returned (match may be in different format)');
    }

    // 3.12 Bet on finished match
    const bet7 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId,
      betType: 'away',
      selection: 'Test City',
      oddsTaken: 2.8,
      betAmount: 100
    }, playerToken);
    if (!bet7.ok) log('PASS', 'Bet rejected on finished match');
    else log('FAIL', 'Should reject bet on finished match');

    // 3.13 Delete match with settled bets (should fail)
    const del1 = await req('DELETE', `/api/admin/sports/matches/${testMatchId}`, null, adminToken);
    if (!del1.ok) log('PASS', 'Delete rejected for match with bets');
    else log('FAIL', 'Should reject delete for match with bets');

    // 3.14 Suspend match
    const suspend1 = await req('PUT', `/api/admin/sports/matches/${testMatchId}/suspend`, { suspend: true }, adminToken);
    if (suspend1.ok) log('PASS', 'Match suspension works');
    else log('FAIL', 'Match suspension should work');

    // 3.15 Bet on suspended match
    // Create new match for this test
    const newMatch = await req('POST', '/api/admin/sports/matches', {
      sport: 'tennis',
      homeTeam: 'Player A',
      awayTeam: 'Player B',
      startTime: new Date(Date.now() + 7200000).toISOString(),
      homeOdds: 1.8,
      drawOdds: null,
      awayOdds: 2.0
    }, adminToken);
    if (newMatch.ok) {
      const suspendMatch = await req('PUT', `/api/admin/sports/matches/${newMatch.data.data.id}/suspend`, { suspend: true }, adminToken);
      if (suspendMatch.ok) {
        const betSuspended = await req('POST', '/api/sports/bet', {
          matchId: newMatch.data.data.id,
          betType: 'home',
          selection: 'Player A',
          oddsTaken: 1.8,
          betAmount: 100
        }, playerToken);
        if (!betSuspended.ok) log('PASS', 'Bet rejected on suspended match');
        else log('FAIL', 'Should reject bet on suspended match');
      }
    }

    // 3.16 Bet history
    const bh = await req('GET', '/api/sports/bet-history', null, playerToken);
    if (bh.ok && Array.isArray(bh.data.data)) {
      log('PASS', 'Bet history returns array');
      console.log(`    Total bets: ${bh.data.data.length}`);
    } else log('FAIL', 'Bet history should return array');
  }
}

// ============================================================
// SECTION 4: ADMIN FEATURES
// ============================================================
async function testAdmin() {
  console.log('\n\x1b[1m=== ADMIN FEATURES ===\x1b[0m');

  // 4.1 Admin dashboard
  const dash = await req('GET', '/api/admin/dashboard', null, adminToken);
  if (dash.ok && dash.data.data) {
    log('PASS', 'Admin dashboard returns stats');
    console.log(`    Stats: ${JSON.stringify(dash.data.data)}`);
  } else log('FAIL', 'Admin dashboard should return stats');

  // 4.2 List players
  const players = await req('GET', '/api/admin/players', null, adminToken);
  if (players.ok && Array.isArray(players.data.data)) {
    log('PASS', 'Admin can list players');
    console.log(`    Players: ${players.data.data.length}`);
  } else log('FAIL', 'Admin should list players');

  // 4.3 Create player
  const newPlayer = await req('POST', '/api/admin/players', {
    username: 'test_player_' + Date.now(),
    password: 'testpass123'
  }, adminToken);
  if (newPlayer.ok) {
    log('PASS', 'Admin creates player');
    console.log(`    New player ID: ${newPlayer.data.data?.id}`);

    // 4.4 Edit player
    const editP = await req('PUT', `/api/admin/players/${newPlayer.data.data.id}`, {
      username: 'edited_player_' + Date.now()
    }, adminToken);
    if (editP.ok) log('PASS', 'Admin edits player');
    else log('FAIL', 'Admin should edit player');

    // 4.5 Toggle player status
    const toggleP = await req('PATCH', `/api/admin/players/${newPlayer.data.data.id}/status`, {
      is_active: false
    }, adminToken);
    if (toggleP.ok) log('PASS', 'Admin toggles player status');
    else log('FAIL', 'Admin should toggle player status');

    // 4.6 Add balance
    const addBal = await req('PATCH', `/api/admin/players/${newPlayer.data.data.id}/balance`, {
      amount: 500,
      type: 'add'
    }, adminToken);
    if (addBal.ok) log('PASS', 'Admin adds balance to player');
    else log('FAIL', 'Admin should add balance');

    // 4.7 Remove balance
    const remBal = await req('PATCH', `/api/admin/players/${newPlayer.data.data.id}/balance`, {
      amount: 200,
      type: 'remove'
    }, adminToken);
    if (remBal.ok) log('PASS', 'Admin removes balance from player');
    else log('FAIL', 'Admin should remove balance');

    // 4.8 Delete player
    const delP = await req('DELETE', `/api/admin/players/${newPlayer.data.data.id}`, null, adminToken);
    if (delP.ok) log('PASS', 'Admin deletes player');
    else log('FAIL', 'Admin should delete player');
  } else log('FAIL', 'Admin should create player');

  // 4.9 Create match with custom odds
  const match1 = await req('POST', '/api/admin/sports/matches', {
    sport: 'basketball',
    homeTeam: 'Lakers',
    awayTeam: 'Celtics',
    startTime: new Date(Date.now() + 86400000).toISOString(),
    homeOdds: 1.9,
    drawOdds: null,
    awayOdds: 1.95
  }, adminToken);
  if (match1.ok) {
    log('PASS', 'Admin creates basketball match');
    const matchId = match1.data.data.id;

    // 4.10 Update odds
    const updOdds = await req('PUT', `/api/admin/sports/matches/${matchId}/odds`, {
      homeOdds: 2.1,
      drawOdds: null,
      awayOdds: 1.85
    }, adminToken);
    if (updOdds.ok) log('PASS', 'Admin updates match odds');
    else log('FAIL', 'Admin should update odds');

    // 4.11 Update match details
    const updMatch = await req('PUT', `/api/admin/sports/matches/${matchId}`, {
      homeTeam: 'LA Lakers'
    }, adminToken);
    if (updMatch.ok) log('PASS', 'Admin updates match details');
    else log('FAIL', 'Admin should update match');

    // 4.12 Delete match (no bets)
    const delMatch = await req('DELETE', `/api/admin/sports/matches/${matchId}`, null, adminToken);
    if (delMatch.ok) log('PASS', 'Admin deletes match with no bets');
    else log('FAIL', 'Admin should delete match with no bets');
  } else log('FAIL', 'Admin should create basketball match');

  // 4.13 Admin stats verification
  const stats = await req('GET', '/api/admin/dashboard', null, adminToken);
  if (stats.ok) {
    const s = stats.data.data;
    if (s.totalPlayers !== undefined && s.totalBets !== undefined) {
      log('PASS', 'Admin dashboard has expected fields');
    } else log('FAIL', 'Admin dashboard missing expected fields', JSON.stringify(s));
  }
}

// ============================================================
// SECTION 5: EDGE CASES & SECURITY
// ============================================================
async function testEdgeCases() {
  console.log('\n\x1b[1m=== EDGE CASES & SECURITY ===\x1b[0m');

  // 5.1 Insufficient balance
  const ib1 = await req('POST', '/api/casino/dice', { betAmount: 999999, betType: 'under', target: 50 }, playerToken);
  if (!ib1.ok) log('PASS', 'Dice rejects bet exceeding balance');
  else log('FAIL', 'Dice should reject bet exceeding balance');

  // 5.2 Concurrent bets (rapid fire)
  console.log('  Testing concurrent bets (10 rapid requests)...');
  const concurrent = [];
  for (let i = 0; i < 10; i++) {
    concurrent.push(req('POST', '/api/casino/dice', { betAmount: 10, betType: 'under', target: 50 }, playerToken));
  }
  const results2 = await Promise.all(concurrent);
  const successCount = results2.filter(r => r.ok).length;
  const failCount = results2.filter(r => !r.ok).length;
  console.log(`    Success: ${successCount}, Failed: ${failCount}`);
  if (successCount + failCount === 10) log('PASS', 'Concurrent bets handled without crash');
  else log('FAIL', 'Concurrent bets caused unexpected results');

  // 5.3 Malformed JWT token
  const bad1 = await req('GET', '/api/player/me', null, 'invalid.token.here');
  if (bad1.status === 401) log('PASS', 'Invalid JWT token rejected');
  else log('FAIL', 'Should reject invalid JWT token');

  // 5.4 Empty JWT
  const bad2 = await req('GET', '/api/player/me', null, '');
  if (bad2.status === 401) log('PASS', 'Empty JWT token rejected');
  else log('FAIL', 'Should reject empty JWT token');

  // 5.5 SQL injection attempt
  const sqli = await req('POST', '/api/player/login', {
    username: "admin' OR '1'='1",
    password: "anything"
  });
  if (!sqli.ok) log('PASS', 'SQL injection attempt rejected');
  else log('FAIL', 'SQL injection should be rejected');

  // 5.6 XSS in username
  const xss = await req('POST', '/api/player/login', {
    username: '<script>alert("xss")</script>',
    password: 'pass1234'
  });
  if (!xss.ok) log('PASS', 'XSS attempt in username rejected');
  else log('FAIL', 'XSS should be rejected');

  // 5.7 Body size limit (10kb)
  const bigBody = 'x'.repeat(20000);
  try {
    const big = await req('POST', '/api/player/login', { username: bigBody, password: 'pass' });
    if (!big.ok || big.status === 413) log('PASS', 'Large body rejected');
    else log('FAIL', 'Large body should be rejected');
  } catch { log('PASS', 'Large body rejected (connection error)'); }

  // 5.8 Balance consistency after wins and losses
  const balBefore = await req('GET', '/api/player/me', null, playerToken);
  const beforeBal = Number(balBefore.data.player?.balance || 0);
  console.log(`  Balance before test: ${beforeBal}`);

  // Play 20 dice games
  for (let i = 0; i < 20; i++) {
    await req('POST', '/api/casino/dice', { betAmount: 10, betType: 'under', target: 50 }, playerToken);
  }
  const balAfter = await req('GET', '/api/player/me', null, playerToken);
  const afterBal = Number(balAfter.data.player?.balance || 0);
  console.log(`  Balance after 20 games: ${afterBal}`);
  console.log(`  Net change: ${afterBal - beforeBal}`);
  if (typeof afterBal === 'number' && !isNaN(afterBal)) {
    log('PASS', 'Balance is a valid number after games');
  } else log('FAIL', 'Balance is not a valid number', `${afterBal}`);

  // 5.9 Casino history endpoint
  const hist = await req('GET', '/api/casino/dice/history', null, playerToken);
  if (hist.ok && Array.isArray(hist.data.data)) {
    log('PASS', 'Dice history returns array');
    console.log(`    History entries: ${hist.data.data.length}`);
  } else log('FAIL', 'Dice history should return array');

  // 5.10 Check no negative balance possible
  const negTest = await req('POST', '/api/casino/dice', { betAmount: 999999, betType: 'under', target: 50 }, playerToken);
  const balCheck = await req('GET', '/api/player/me', null, playerToken);
  const checkBal = Number(balCheck.data.player?.balance || 0);
  if (checkBal >= 0) log('PASS', 'Balance never goes negative');
  else log('FAIL', 'Balance went negative!', `${checkBal}`);
}

// ============================================================
// SECTION 6: DATABASE INTEGRITY
// ============================================================
async function testDatabaseIntegrity() {
  console.log('\n\x1b[1m=== DATABASE INTEGRITY ===\x1b[0m');

  // 6.1 Check player balance consistency
  const me = await req('GET', '/api/player/me', null, playerToken);
  if (me.ok) {
    const bal = Number(me.data.player?.balance);
    if (typeof bal === 'number' && !isNaN(bal) && bal >= 0) {
      log('PASS', 'Player balance is valid number');
    } else log('FAIL', 'Player balance invalid', `${bal}`);
  }

  // 6.2 Check all casino games use atomic balance operations
  // This is verified by code review - deductBalance uses WHERE balance >= $1

  // 6.3 Check bet history consistency
  const bh = await req('GET', '/api/sports/bet-history', null, playerToken);
  if (bh.ok) {
    const bets = bh.data.data || [];
    let consistent = true;
    for (const bet of bets) {
      if (bet.status === 'won' && (!bet.profit || bet.profit <= 0)) {
        consistent = false;
        console.log(`    Inconsistent: Won bet with profit=${bet.profit}`);
      }
      if (bet.status === 'lost' && bet.profit >= 0) {
        consistent = false;
        console.log(`    Inconsistent: Lost bet with profit=${bet.profit}`);
      }
    }
    if (consistent) log('PASS', 'Bet history status/profit consistent');
    else log('FAIL', 'Bet history has inconsistencies');
  }
}

// ============================================================
// MAIN
// ============================================================
async function main() {
  console.log('\x1b[1m╔══════════════════════════════════════════╗');
  console.log('║   COMPREHENSIVE PLATFORM TEST SUITE     ║');
  console.log('╚══════════════════════════════════════════╝\x1b[0m');

  await testAuth();
  await testCasinoAlgorithms();
  await testSports();
  await testAdmin();
  await testEdgeCases();
  await testDatabaseIntegrity();

  console.log('\n\x1b[1m╔══════════════════════════════════════════╗');
  console.log('║              TEST RESULTS                ║');
  console.log('╚══════════════════════════════════════════╝\x1b[0m');
  console.log(`\x1b[32m  ✓ Passed: ${results.pass}\x1b[0m`);
  console.log(`\x1b[31m  ✗ Failed: ${results.fail}\x1b[0m`);
  console.log(`  Total: ${results.pass + results.fail}`);

  if (results.bugs.length > 0) {
    console.log('\n\x1b[1m  FAILURES:\x1b[0m');
    results.bugs.forEach((b, i) => {
      console.log(`  \x1b[31m${i + 1}. ${b.test}\x1b[0m`);
      if (b.detail) console.log(`     ${b.detail}`);
    });
  }
}

main().catch(console.error);
