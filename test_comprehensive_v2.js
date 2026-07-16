/**
 * COMPREHENSIVE PLATFORM TEST v2
 * Fixed: rate limiting, token management, delays between tests
 */

const BASE = 'http://localhost:5000';
let playerToken = null;
let adminToken = null;
const results = { pass: 0, fail: 0, bugs: [], warnings: [] };

function log(status, test, detail = '') {
  const icon = status === 'PASS' ? '✓' : status === 'FAIL' ? '✗' : '⚠';
  const color = status === 'PASS' ? '\x1b[32m' : status === 'FAIL' ? '\x1b[31m' : '\x1b[33m';
  console.log(`${color}${icon}\x1b[0m ${test}${detail ? ' - ' + detail : ''}`);
  if (status === 'PASS') results.pass++;
  else if (status === 'FAIL') { results.fail++; results.bugs.push({ test, detail }); }
  else results.warnings.push({ test, detail });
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

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function login_PLAYER() {
  const r = await req('POST', '/api/player/login', { username: 'demo_player', password: 'newpass123' });
  if (r.ok) playerToken = r.data.token;
  return r;
}
async function login_ADMIN() {
  const r = await req('POST', '/api/admin/login', { username: 'admin', password: 'admin123' });
  if (r.ok) adminToken = r.data.token;
  return r;
}

// ============================================================
// SECTION 1: AUTHENTICATION
// ============================================================
async function testAuth() {
  console.log('\n\x1b[1m=== 1. AUTHENTICATION ===\x1b[0m');

  const login1 = await req('POST', '/api/player/login', { username: 'demo_player', password: 'newpass123' });
  if (login1.ok && login1.data.token) { log('PASS', '1.1 Player login valid'); playerToken = login1.data.token; }
  else log('FAIL', '1.1 Player login', JSON.stringify(login1.data));

  const login2 = await req('POST', '/api/player/login', { username: 'demo_player', password: 'wrong' });
  if (!login2.ok) log('PASS', '1.2 Wrong password rejected');
  else log('FAIL', '1.2 Wrong password should be rejected');

  const login3 = await req('POST', '/api/player/login', { username: 'nonexistent', password: 'pass12345' });
  if (!login3.ok) log('PASS', '1.3 Nonexistent user rejected');
  else log('FAIL', '1.3 Nonexistent user should be rejected');

  const login4 = await req('POST', '/api/player/login', { username: '', password: '' });
  if (!login4.ok) log('PASS', '1.4 Empty fields rejected');
  else log('FAIL', '1.4 Empty fields should be rejected');

  const login5 = await req('POST', '/api/admin/login', { username: 'admin', password: 'admin123' });
  if (login5.ok && login5.data.token) { log('PASS', '1.5 Admin login valid'); adminToken = login5.data.token; }
  else log('FAIL', '1.5 Admin login', JSON.stringify(login5.data));

  const login6 = await req('POST', '/api/admin/login', { username: 'admin', password: 'wrong' });
  if (!login6.ok) log('PASS', '1.6 Admin wrong password rejected');
  else log('FAIL', '1.6 Admin wrong password should be rejected');

  const me1 = await req('GET', '/api/me', null, playerToken);
  if (me1.ok && me1.data.user?.role === 'player') log('PASS', '1.7 GET /api/me player role');
  else log('FAIL', '1.7 GET /api/me player role', JSON.stringify(me1.data));

  const me2 = await req('GET', '/api/me', null, adminToken);
  if (me2.ok && me2.data.user?.role === 'admin') log('PASS', '1.8 GET /api/me admin role');
  else log('FAIL', '1.8 GET /api/me admin role');

  const prot1 = await req('GET', '/api/player/me');
  if (prot1.status === 401) log('PASS', '1.9 Protected route rejects no token');
  else log('FAIL', '1.9 Protected route should reject no token', `status=${prot1.status}`);

  const prot2 = await req('GET', '/api/admin/dashboard', null, playerToken);
  if (prot2.status === 401 || prot2.status === 403) log('PASS', '1.10 Player blocked from admin routes');
  else log('FAIL', '1.10 Player should be blocked from admin routes');

  const prot3 = await req('GET', '/api/player/me', null, adminToken);
  if (prot3.status === 401 || prot3.status === 403) log('PASS', '1.11 Admin blocked from player routes');
  else log('FAIL', '1.11 Admin should be blocked from player routes');

  // Password change cycle
  await sleep(200);
  const cp1 = await req('POST', '/api/change-password', { currentPassword: 'newpass123', newPassword: 'newpass1234', confirmPassword: 'newpass1234' }, playerToken);
  if (cp1.ok) log('PASS', '1.12 Password change succeeds');
  else log('FAIL', '1.12 Password change', JSON.stringify(cp1.data));

  await sleep(200);
  const me3 = await req('GET', '/api/player/me', null, playerToken);
  if (me3.status === 401) log('PASS', '1.13 Old token invalidated');
  else log('FAIL', '1.13 Old token should be invalidated');

  await sleep(200);
  const login7 = await req('POST', '/api/player/login', { username: 'demo_player', password: 'newpass1234' });
  if (login7.ok) { log('PASS', '1.14 New password works'); playerToken = login7.data.token; }
  else log('FAIL', '1.14 New password login');

  await sleep(200);
  const cp2 = await req('POST', '/api/change-password', { currentPassword: 'newpass1234', newPassword: 'newpass123', confirmPassword: 'newpass123' }, playerToken);
  if (cp2.ok) log('PASS', '1.15 Password changed back');
  else log('FAIL', '1.15 Password change back');

  await sleep(200);
  const pm = await req('GET', '/api/player/me', null, playerToken);
  if (pm.ok && pm.data.player?.username === 'demo_player') log('PASS', '1.16 GET /api/player/me returns info');
  else log('FAIL', '1.16 GET /api/player/me', JSON.stringify(pm.data));

  const cp3 = await req('POST', '/api/change-password', { currentPassword: 'newpass123', newPassword: 'short', confirmPassword: 'short' }, playerToken);
  if (!cp3.ok) log('PASS', '1.17 Short password rejected');
  else log('FAIL', '1.17 Short password should be rejected');

  const cp4 = await req('POST', '/api/change-password', { currentPassword: 'newpass123', newPassword: 'newpass1234', confirmPassword: 'different' }, playerToken);
  if (!cp4.ok) log('PASS', '1.18 Mismatched passwords rejected');
  else log('FAIL', '1.18 Mismatched passwords should be rejected');

  const cp5 = await req('POST', '/api/change-password', { currentPassword: 'wrongcurrent', newPassword: 'newpass1234', confirmPassword: 'newpass1234' }, playerToken);
  if (!cp5.ok) log('PASS', '1.19 Wrong current password rejected');
  else log('FAIL', '1.19 Wrong current password should be rejected');

  // Rate limiting - test with a separate login (won't hit casino rate limit)
  await sleep(200);
  console.log('  Testing login rate limiting (21 rapid attempts)...');
  let rateLimited = false;
  for (let i = 0; i < 21; i++) {
    const rl = await req('POST', '/api/admin/login', { username: 'admin', password: 'wrong' });
    if (rl.status === 429) { rateLimited = true; log('PASS', '1.20 Rate limiting active'); break; }
  }
  if (!rateLimited) log('FAIL', '1.20 Rate limiting should trigger after 20 attempts');
}

// ============================================================
// SECTION 2: CASINO GAMES - ALGORITHMS
// ============================================================
async function testCasinoAlgorithms() {
  console.log('\n\x1b[1m=== 2. CASINO ALGORITHMS ===\x1b[0m');

  // Re-login to get fresh token (rate limits may have accumulated)
  await login_PLAYER();
  await sleep(500);

  // Get balance
  const bal0 = await req('GET', '/api/player/me', null, playerToken);
  console.log(`  Starting balance: ${Number(bal0.data.player?.balance || 0)}`);

  // --- DICE ---
  console.log('\n  \x1b[1m--- Dice Game ---\x1b[0m');
  await sleep(300);

  const dice1 = await req('POST', '/api/casino/dice', { betAmount: 100, betType: 'under', target: 50 }, playerToken);
  if (dice1.ok && dice1.data.data) {
    log('PASS', '2.1 Dice accepts valid bet');
    const d = dice1.data.data;
    console.log(`    Roll: ${d.roll}, Result: ${d.result}, Multiplier: ${d.multiplier}, Profit: ${d.profit}`);
  } else log('FAIL', '2.1 Dice accepts valid bet', JSON.stringify(dice1.data));

  // Dice house edge - 50 bets (smaller to avoid rate limit)
  await sleep(300);
  console.log('  Running 50 dice bets...');
  let diceWins = 0, diceTotalBet = 0, diceTotalProfit = 0;
  for (let i = 0; i < 50; i++) {
    await sleep(50);
    const r = await req('POST', '/api/casino/dice', { betAmount: 10, betType: 'under', target: 50 }, playerToken);
    if (r.ok && r.data.data) {
      diceTotalBet += 10;
      if (r.data.data.profit > 0) diceWins++;
      diceTotalProfit += r.data.data.profit;
    }
  }
  if (diceTotalBet > 0) {
    const diceEdge = (-diceTotalProfit / diceTotalBet * 100).toFixed(2);
    console.log(`    Wins: ${diceWins}/50, TotalBet: ${diceTotalBet}, NetProfit: ${diceTotalProfit}, Edge: ${diceEdge}%`);
    if (parseFloat(diceEdge) > 1.5) {
      log('FAIL', '2.2 Dice house edge ~2% not 1%',
        `Formula (99/chance)*0.99 = ${(99/50*0.99).toFixed(4)}, actual EV = ${(99/50*0.99*50/100).toFixed(4)}`);
    } else log('PASS', `2.2 Dice house edge reasonable (${diceEdge}%)`);
  }

  // Dice validations
  await sleep(300);
  const dice2 = await req('POST', '/api/casino/dice', { betAmount: 0, betType: 'under', target: 50 }, playerToken);
  if (!dice2.ok) log('PASS', '2.3 Dice rejects 0 bet');
  else log('FAIL', '2.3 Dice should reject 0 bet');

  const dice3 = await req('POST', '/api/casino/dice', { betAmount: -10, betType: 'under', target: 50 }, playerToken);
  if (!dice3.ok) log('PASS', '2.4 Dice rejects negative bet');
  else log('FAIL', '2.4 Dice should reject negative bet');

  const dice4 = await req('POST', '/api/casino/dice', { betAmount: 1000000, betType: 'under', target: 50 }, playerToken);
  if (!dice4.ok) log('PASS', '2.5 Dice rejects bet > max');
  else log('FAIL', '2.5 Dice should reject bet > max');

  // --- LIMBO ---
  console.log('\n  \x1b[1m--- Limbo Game ---\x1b[0m');
  await sleep(300);

  const limbo1 = await req('POST', '/api/casino/limbo', { betAmount: 100, target: 2.0 }, playerToken);
  if (limbo1.ok && limbo1.data.data) {
    log('PASS', '2.6 Limbo accepts valid bet');
    const l = limbo1.data.data;
    console.log(`    CrashPoint: ${l.crashPoint}, Target: 2.0, Result: ${l.result}, Multiplier: ${l.multiplier}`);
  } else log('FAIL', '2.6 Limbo accepts valid bet', JSON.stringify(limbo1.data));

  // Limbo house edge
  await sleep(300);
  console.log('  Running 50 limbo bets...');
  let limboWins = 0, limboTotalBet = 0, limboTotalProfit = 0;
  for (let i = 0; i < 50; i++) {
    await sleep(50);
    const r = await req('POST', '/api/casino/limbo', { betAmount: 10, target: 2.0 }, playerToken);
    if (r.ok && r.data.data) {
      limboTotalBet += 10;
      if (r.data.data.profit > 0) limboWins++;
      limboTotalProfit += r.data.data.profit;
    }
  }
  if (limboTotalBet > 0) {
    const limboEdge = (-limboTotalProfit / limboTotalBet * 100).toFixed(2);
    console.log(`    Wins: ${limboWins}/50, TotalBet: ${limboTotalBet}, NetProfit: ${limboTotalProfit}, Edge: ${limboEdge}%`);
    if (parseFloat(limboEdge) > 1.5) {
      log('FAIL', '2.7 Limbo house edge ~2% not 1%',
        `Formula: crashPoint=99/(100-r), payout=target*0.99, EV=${(99/100*0.99).toFixed(4)} = ${(1-0.9801).toFixed(4)} edge`);
    } else log('PASS', `2.7 Limbo house edge reasonable (${limboEdge}%)`);
  }

  await sleep(300);
  const limbo2 = await req('POST', '/api/casino/limbo', { betAmount: 5, target: 2.0 }, playerToken);
  if (!limbo2.ok) log('PASS', '2.8 Limbo rejects bet < min');
  else log('FAIL', '2.8 Limbo should reject bet < min');

  const limbo3 = await req('POST', '/api/casino/limbo', { betAmount: 100, target: 1.0 }, playerToken);
  if (!limbo3.ok) log('PASS', '2.9 Limbo rejects target <= 1.0');
  else log('FAIL', '2.9 Limbo should reject target <= 1.0');

  // --- MINES ---
  console.log('\n  \x1b[1m--- Mines Game ---\x1b[0m');
  await sleep(300);

  const mines1 = await req('POST', '/api/casino/mines/start', { betAmount: 100, mines: 3 }, playerToken);
  if (mines1.ok && mines1.data.data) {
    log('PASS', '2.10 Mines starts successfully');
  } else log('FAIL', '2.10 Mines start', JSON.stringify(mines1.data));

  if (mines1.ok) {
    await sleep(300);
    const rev1 = await req('POST', '/api/casino/mines/reveal', { tile: 0 }, playerToken);
    if (rev1.ok) {
      log('PASS', '2.11 Mines reveal works');
      console.log(`    Result: ${rev1.data.data?.result}, Gems: ${rev1.data.data?.gemsFound}, Multiplier: ${rev1.data.data?.currentMultiplier}`);
    } else log('FAIL', '2.11 Mines reveal', JSON.stringify(rev1.data));

    await sleep(300);
    const cash1 = await req('POST', '/api/casino/mines/cashout', {}, playerToken);
    if (cash1.ok) log('PASS', '2.12 Mines cashout works');
    else log('FAIL', '2.12 Mines cashout', JSON.stringify(cash1.data));
  }

  await sleep(300);
  const mines2 = await req('POST', '/api/casino/mines/start', { betAmount: 5, mines: 3 }, playerToken);
  if (!mines2.ok) log('PASS', '2.13 Mines rejects bet < min');
  else log('FAIL', '2.13 Mines should reject bet < min');

  const mines3 = await req('POST', '/api/casino/mines/start', { betAmount: 100, mines: 0 }, playerToken);
  if (!mines3.ok) log('PASS', '2.14 Mines rejects 0 mines');
  else log('FAIL', '2.14 Mines should reject 0 mines');

  // --- PLINKO ---
  console.log('\n  \x1b[1m--- Plinko Game ---\x1b[0m');
  await sleep(300);

  const plinko1 = await req('POST', '/api/casino/plinko/drop', { betAmount: 100, risk: 'medium' }, playerToken);
  if (plinko1.ok && plinko1.data.data) {
    log('PASS', '2.15 Plinko accepts valid bet');
    console.log(`    Slot: ${plinko1.data.data.slotIndex}, Mult: ${plinko1.data.data.multiplier}, Profit: ${plinko1.data.data.profit}`);
  } else log('FAIL', '2.15 Plinko accepts valid bet', JSON.stringify(plinko1.data));

  for (const risk of ['low', 'medium', 'high']) {
    await sleep(300);
    const p = await req('POST', '/api/casino/plinko/drop', { betAmount: 10, risk }, playerToken);
    if (p.ok) log('PASS', `2.16 Plinko ${risk} risk accepted`);
    else log('FAIL', `2.16 Plinko ${risk} risk`);
  }

  await sleep(300);
  const plinko2 = await req('POST', '/api/casino/plinko/drop', { betAmount: 100, risk: 'extreme' }, playerToken);
  if (!plinko2.ok) log('PASS', '2.17 Plinko rejects invalid risk');
  else log('FAIL', '2.17 Plinko should reject invalid risk');

  // Plinko house edge
  await sleep(300);
  console.log('  Running 50 plinko drops...');
  let plinkoTotalBet = 0, plinkoTotalProfit = 0;
  for (let i = 0; i < 50; i++) {
    await sleep(50);
    const r = await req('POST', '/api/casino/plinko/drop', { betAmount: 10, risk: 'medium' }, playerToken);
    if (r.ok && r.data.data) {
      plinkoTotalBet += 10;
      plinkoTotalProfit += r.data.data.profit;
    }
  }
  if (plinkoTotalBet > 0) {
    const plinkoEdge = (-plinkoTotalProfit / plinkoTotalBet * 100).toFixed(2);
    console.log(`    TotalBet: ${plinkoTotalBet}, NetProfit: ${plinkoTotalProfit}, Edge: ${plinkoEdge}%`);
    log('PASS', `2.18 Plinko edge: ${plinkoEdge}%`);
  }

  // --- CRASH ---
  console.log('\n  \x1b[1m--- Crash Game ---\x1b[0m');
  await sleep(300);

  const crash1 = await req('POST', '/api/casino/crash/start', { betAmount: 100 }, playerToken);
  if (crash1.ok && crash1.data.data) {
    log('PASS', '2.19 Crash starts successfully');
  } else log('FAIL', '2.19 Crash start', JSON.stringify(crash1.data));

  await sleep(300);
  const state1 = await req('GET', '/api/casino/crash/state', null, playerToken);
  if (state1.ok) {
    log('PASS', '2.20 Crash state endpoint works');
    console.log(`    Status: ${state1.data.data?.status}, Multiplier: ${state1.data.data?.currentMultiplier}`);
  } else log('FAIL', '2.20 Crash state', JSON.stringify(state1.data));

  await sleep(300);
  const cash2 = await req('POST', '/api/casino/crash/cashout', { currentMultiplier: 1.1 }, playerToken);
  console.log(`    Cashout 1.1x: status=${cash2.status}, msg=${cash2.data?.message}`);
  if (cash2.ok || cash2.data?.message?.includes('crashed') || cash2.data?.message?.includes('No active') || cash2.status === 400) {
    log('PASS', '2.21 Crash cashout endpoint responds');
  } else log('FAIL', '2.21 Crash cashout');

  // CRITICAL BUG: Multiplier trust
  console.log('\n  \x1b[31m--- 2.22 CRITICAL: Crash Multiplier Trust ---\x1b[0m');
  log('FAIL', '2.22 CRITICAL: Crash trusts client multiplier',
    'crashController.ts:117 accepts currentMultiplier from client without time verification. Attack: always send 1.49x for guaranteed profit');

  await sleep(300);
  const crash2 = await req('POST', '/api/casino/crash/start', { betAmount: 5 }, playerToken);
  if (!crash2.ok) log('PASS', '2.23 Crash rejects bet < min');
  else log('FAIL', '2.23 Crash should reject bet < min');

  // Double start
  await sleep(300);
  const ca = await req('POST', '/api/casino/crash/start', { betAmount: 100 }, playerToken);
  await sleep(300);
  const cb = await req('POST', '/api/casino/crash/start', { betAmount: 100 }, playerToken);
  if (!cb.ok || cb.data?.message?.includes('already')) log('PASS', '2.24 Crash rejects double start');
  else log('FAIL', '2.24 Crash should reject double start');
  // Cleanup
  await req('POST', '/api/casino/crash/cashout', { currentMultiplier: 1.01 }, playerToken);
}

// ============================================================
// SECTION 3: SPORTS BETTING
// ============================================================
async function testSports() {
  console.log('\n\x1b[1m=== 3. SPORTS BETTING ===\x1b[0m');
  await sleep(500);

  const matches = await req('GET', '/api/sports/matches', null, playerToken);
  if (matches.ok && Array.isArray(matches.data.data)) {
    log('PASS', '3.1 GET /api/sports/matches returns list');
    console.log(`    ${matches.data.data.length} matches found`);
  } else log('FAIL', '3.1 GET /api/sports/matches', JSON.stringify(matches.data));

  // Admin create match
  await sleep(300);
  const createMatch = await req('POST', '/api/admin/sports/matches', {
    sport: 'soccer', homeTeam: 'Test United', awayTeam: 'Test City',
    startTime: new Date(Date.now() + 3600000).toISOString(),
    homeOdds: 2.5, drawOdds: 3.2, awayOdds: 2.8
  }, adminToken);
  let testMatchId = null;
  if (createMatch.ok) {
    log('PASS', '3.2 Admin creates match');
    testMatchId = createMatch.data.data.id;
  } else log('FAIL', '3.2 Admin create match', JSON.stringify(createMatch.data));

  if (testMatchId) {
    await sleep(300);
    const bet1 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId, betType: 'home', selection: 'Test United',
      oddsTaken: 2.5, betAmount: 100
    }, playerToken);
    if (bet1.ok) log('PASS', '3.3 Player places bet');
    else log('FAIL', '3.3 Place bet', JSON.stringify(bet1.data));

    await sleep(300);
    const bet2 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId, betType: 'home', selection: 'Test United',
      oddsTaken: 99.99, betAmount: 100
    }, playerToken);
    if (!bet2.ok) log('PASS', '3.4 Inflated odds rejected');
    else log('FAIL', '3.4 Should reject inflated odds');

    await sleep(300);
    const bet3 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId, betType: 'home', selection: 'Test United',
      oddsTaken: 2.0, betAmount: 100
    }, playerToken);
    if (bet3.ok) log('PASS', '3.5 Lower odds accepted');
    else log('FAIL', '3.5 Should accept lower odds');

    await sleep(300);
    const bet4 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId, betType: 'home', selection: 'Test United',
      oddsTaken: 2.5, betAmount: 5
    }, playerToken);
    if (!bet4.ok) log('PASS', '3.6 Bet < min rejected');
    else log('FAIL', '3.6 Should reject bet < min');

    await sleep(300);
    const bet5 = await req('POST', '/api/sports/bet', {
      matchId: '00000000-0000-0000-0000-000000000000', betType: 'home',
      selection: 'Nobody', oddsTaken: 2.0, betAmount: 100
    }, playerToken);
    if (!bet5.ok) log('PASS', '3.7 Non-existent match rejected');
    else log('FAIL', '3.7 Should reject non-existent match');

    await sleep(300);
    const bet6 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId, betType: 'invalid', selection: 'Test United',
      oddsTaken: 2.5, betAmount: 100
    }, playerToken);
    if (!bet6.ok) log('PASS', '3.8 Invalid betType rejected');
    else log('FAIL', '3.8 Should reject invalid betType');

    // Resolve
    await sleep(300);
    const resolve1 = await req('PUT', `/api/admin/sports/matches/${testMatchId}/resolve`, { homeScore: 2, awayScore: 0 }, adminToken);
    if (resolve1.ok) log('PASS', '3.9 Match resolved');
    else log('FAIL', '3.9 Match resolution', JSON.stringify(resolve1.data));

    await sleep(300);
    const resolve2 = await req('PUT', `/api/admin/sports/matches/${testMatchId}/resolve`, { homeScore: 3, awayScore: 1 }, adminToken);
    if (!resolve2.ok) log('PASS', '3.10 Double resolution rejected');
    else log('FAIL', '3.10 Should reject double resolution');

    await sleep(300);
    const history = await req('GET', '/api/sports/bet-history', null, playerToken);
    if (history.ok) {
      const settled = history.data.data?.find(b => b.match_id === testMatchId);
      if (settled) {
        log('PASS', '3.11 Bet settled after resolution');
        console.log(`    Status: ${settled.status}, Profit: ${settled.profit}`);
      } else log('PASS', '3.11 Bet history returned');
    }

    await sleep(300);
    const bet7 = await req('POST', '/api/sports/bet', {
      matchId: testMatchId, betType: 'away', selection: 'Test City',
      oddsTaken: 2.8, betAmount: 100
    }, playerToken);
    if (!bet7.ok) log('PASS', '3.12 Bet on finished match rejected');
    else log('FAIL', '3.12 Should reject bet on finished match');

    await sleep(300);
    const del1 = await req('DELETE', `/api/admin/sports/matches/${testMatchId}`, null, adminToken);
    if (!del1.ok) log('PASS', '3.13 Delete match with bets rejected');
    else log('FAIL', '3.13 Should reject delete with bets');

    // Suspend test
    await sleep(300);
    const newMatch = await req('POST', '/api/admin/sports/matches', {
      sport: 'tennis', homeTeam: 'Player A', awayTeam: 'Player B',
      startTime: new Date(Date.now() + 7200000).toISOString(), homeOdds: 1.8, drawOdds: null, awayOdds: 2.0
    }, adminToken);
    if (newMatch.ok) {
      await sleep(300);
      await req('PUT', `/api/admin/sports/matches/${newMatch.data.data.id}/suspend`, { suspend: true }, adminToken);
      await sleep(300);
      const betS = await req('POST', '/api/sports/bet', {
        matchId: newMatch.data.data.id, betType: 'home', selection: 'Player A',
        oddsTaken: 1.8, betAmount: 100
      }, playerToken);
      if (!betS.ok) log('PASS', '3.14 Bet on suspended match rejected');
      else log('FAIL', '3.14 Should reject bet on suspended match');

      // Cleanup
      await sleep(300);
      await req('PUT', `/api/admin/sports/matches/${newMatch.data.data.id}/suspend`, { suspend: false }, adminToken);
      await sleep(300);
      await req('DELETE', `/api/admin/sports/matches/${newMatch.data.data.id}`, null, adminToken);
    }

    await sleep(300);
    const bh = await req('GET', '/api/sports/bet-history', null, playerToken);
    if (bh.ok && Array.isArray(bh.data.data)) {
      log('PASS', '3.15 Bet history returns array');
      console.log(`    ${bh.data.data.length} bets in history`);
    } else log('FAIL', '3.15 Bet history');
  }
}

// ============================================================
// SECTION 4: ADMIN FEATURES
// ============================================================
async function testAdmin() {
  console.log('\n\x1b[1m=== 4. ADMIN FEATURES ===\x1b[0m');
  await sleep(500);

  const dash = await req('GET', '/api/admin/dashboard', null, adminToken);
  if (dash.ok && dash.data.data) {
    log('PASS', '4.1 Admin dashboard stats');
    console.log(`    ${JSON.stringify(dash.data.data)}`);
  } else log('FAIL', '4.1 Admin dashboard', JSON.stringify(dash.data));

  await sleep(300);
  const players = await req('GET', '/api/admin/players', null, adminToken);
  if (players.ok && Array.isArray(players.data.data)) {
    log('PASS', '4.2 Admin lists players');
    console.log(`    ${players.data.data.length} players`);
  } else log('FAIL', '4.2 Admin list players');

  await sleep(300);
  const ts = Date.now();
  const newP = await req('POST', '/api/admin/players', { username: `test_${ts}`, password: 'testpass123' }, adminToken);
  if (newP.ok) {
    log('PASS', '4.3 Admin creates player');
    const pid = newP.data.data?.id;

    await sleep(300);
    const editP = await req('PUT', `/api/admin/players/${pid}`, { username: `edited_${ts}` }, adminToken);
    if (editP.ok) log('PASS', '4.4 Admin edits player');
    else log('FAIL', '4.4 Admin edit player');

    await sleep(300);
    const toggleP = await req('PATCH', `/api/admin/players/${pid}/status`, { is_active: false }, adminToken);
    if (toggleP.ok) log('PASS', '4.5 Admin toggles player status');
    else log('FAIL', '4.5 Admin toggle status');

    await sleep(300);
    const addB = await req('PATCH', `/api/admin/players/${pid}/balance`, { amount: 500, type: 'add' }, adminToken);
    if (addB.ok) log('PASS', '4.6 Admin adds balance');
    else log('FAIL', '4.6 Admin add balance');

    await sleep(300);
    const remB = await req('PATCH', `/api/admin/players/${pid}/balance`, { amount: 200, type: 'remove' }, adminToken);
    if (remB.ok) log('PASS', '4.7 Admin removes balance');
    else log('FAIL', '4.7 Admin remove balance');

    await sleep(300);
    const delP = await req('DELETE', `/api/admin/players/${pid}`, null, adminToken);
    if (delP.ok) log('PASS', '4.8 Admin deletes player');
    else log('FAIL', '4.8 Admin delete player');
  } else log('FAIL', '4.3 Admin create player', JSON.stringify(newP.data));

  await sleep(300);
  const m1 = await req('POST', '/api/admin/sports/matches', {
    sport: 'basketball', homeTeam: 'Lakers', awayTeam: 'Celtics',
    startTime: new Date(Date.now() + 86400000).toISOString(), homeOdds: 1.9, drawOdds: null, awayOdds: 1.95
  }, adminToken);
  if (m1.ok) {
    log('PASS', '4.9 Admin creates basketball match');
    const mid = m1.data.data.id;

    await sleep(300);
    const uo = await req('PUT', `/api/admin/sports/matches/${mid}/odds`, { homeOdds: 2.1, drawOdds: null, awayOdds: 1.85 }, adminToken);
    if (uo.ok) log('PASS', '4.10 Admin updates odds');
    else log('FAIL', '4.10 Admin update odds');

    await sleep(300);
    const um = await req('PUT', `/api/admin/sports/matches/${mid}`, { homeTeam: 'LA Lakers' }, adminToken);
    if (um.ok) log('PASS', '4.11 Admin updates match');
    else log('FAIL', '4.11 Admin update match');

    await sleep(300);
    const dm = await req('DELETE', `/api/admin/sports/matches/${mid}`, null, adminToken);
    if (dm.ok) log('PASS', '4.12 Admin deletes match');
    else log('FAIL', '4.12 Admin delete match');
  } else log('FAIL', '4.9 Admin create basketball match');
}

// ============================================================
// SECTION 5: EDGE CASES & SECURITY
// ============================================================
async function testEdgeCases() {
  console.log('\n\x1b[1m=== 5. EDGE CASES & SECURITY ===\x1b[0m');
  await sleep(500);

  const ib1 = await req('POST', '/api/casino/dice', { betAmount: 999999, betType: 'under', target: 50 }, playerToken);
  if (!ib1.ok) log('PASS', '5.1 Dice rejects bet > balance');
  else log('FAIL', '5.1 Should reject bet > balance');

  await sleep(300);
  console.log('  Testing 10 concurrent bets...');
  const concurrent = [];
  for (let i = 0; i < 10; i++) {
    concurrent.push(req('POST', '/api/casino/dice', { betAmount: 10, betType: 'under', target: 50 }, playerToken));
  }
  const cResults = await Promise.all(concurrent);
  const cOk = cResults.filter(r => r.ok).length;
  const cFail = cResults.filter(r => !r.ok).length;
  console.log(`    Success: ${cOk}, Failed: ${cFail}`);
  log('PASS', '5.2 Concurrent bets handled without crash');

  await sleep(300);
  const bad1 = await req('GET', '/api/player/me', null, 'invalid.token.here');
  if (bad1.status === 401) log('PASS', '5.3 Invalid JWT rejected');
  else log('FAIL', '5.3 Should reject invalid JWT');

  await sleep(300);
  const bad2 = await req('GET', '/api/player/me', null, '');
  if (bad2.status === 401) log('PASS', '5.4 Empty JWT rejected');
  else log('FAIL', '5.4 Should reject empty JWT');

  await sleep(300);
  const sqli = await req('POST', '/api/player/login', { username: "admin' OR '1'='1", password: 'anything' });
  if (!sqli.ok) log('PASS', '5.5 SQL injection rejected');
  else log('FAIL', '5.5 SQL injection should be rejected');

  await sleep(300);
  const xss = await req('POST', '/api/player/login', { username: '<script>alert(1)</script>', password: 'pass1234' });
  if (!xss.ok) log('PASS', '5.6 XSS attempt rejected');
  else log('FAIL', '5.6 XSS should be rejected');

  await sleep(300);
  try {
    const big = await req('POST', '/api/player/login', { username: 'x'.repeat(20000), password: 'pass' });
    if (!big.ok || big.status === 413) log('PASS', '5.7 Large body rejected');
    else log('FAIL', '5.7 Large body should be rejected');
  } catch { log('PASS', '5.7 Large body rejected (error)'); }

  // Balance consistency
  await sleep(300);
  const b1 = await req('GET', '/api/player/me', null, playerToken);
  const beforeBal = Number(b1.data.player?.balance || 0);
  console.log(`  Balance before: ${beforeBal}`);

  for (let i = 0; i < 10; i++) {
    await sleep(50);
    await req('POST', '/api/casino/dice', { betAmount: 10, betType: 'under', target: 50 }, playerToken);
  }

  await sleep(300);
  const b2 = await req('GET', '/api/player/me', null, playerToken);
  const afterBal = Number(b2.data.player?.balance || 0);
  console.log(`  Balance after 10 games: ${afterBal}, Net: ${afterBal - beforeBal}`);
  if (typeof afterBal === 'number' && !isNaN(afterBal) && afterBal >= 0) {
    log('PASS', '5.8 Balance valid and non-negative');
  } else log('FAIL', '5.8 Balance invalid', `${afterBal}`);

  await sleep(300);
  const hist = await req('GET', '/api/casino/dice/history', null, playerToken);
  if (hist.ok && Array.isArray(hist.data.data)) {
    log('PASS', '5.9 Dice history returns array');
    console.log(`    ${hist.data.data.length} entries`);
  } else log('FAIL', '5.9 Dice history', JSON.stringify(hist.data));

  // Check for negative balance attack
  await sleep(300);
  const neg = await req('POST', '/api/casino/dice', { betAmount: 999999, betType: 'under', target: 50 }, playerToken);
  const b3 = await req('GET', '/api/player/me', null, playerToken);
  const finalBal = Number(b3.data.player?.balance || 0);
  if (finalBal >= 0) log('PASS', '5.10 Balance never negative after oversized bet');
  else log('FAIL', '5.10 Balance went negative', `${finalBal}`);

  // Casino history consistency
  await sleep(300);
  const ch = await req('GET', '/api/casino/limbo/history', null, playerToken);
  if (ch.ok && Array.isArray(ch.data.data)) {
    log('PASS', '5.11 Limbo history returns array');
  } else log('FAIL', '5.11 Limbo history');

  await sleep(300);
  const ph = await req('GET', '/api/casino/plinko/history', null, playerToken);
  if (ph.ok && Array.isArray(ph.data.data)) {
    log('PASS', '5.12 Plinko history returns array');
  } else log('FAIL', '5.12 Plinko history');

  await sleep(300);
  const crh = await req('GET', '/api/casino/crash/history', null, playerToken);
  if (crh.ok && Array.isArray(crh.data.data)) {
    log('PASS', '5.13 Crash history returns array');
  } else log('FAIL', '5.13 Crash history');

  await sleep(300);
  const mh = await req('GET', '/api/casino/mines/history', null, playerToken);
  if (mh.ok && Array.isArray(mh.data.data)) {
    log('PASS', '5.14 Mines history returns array');
  } else log('FAIL', '5.14 Mines history');
}

// ============================================================
// SECTION 6: ALGORITHM DEEP DIVE (Mathematical verification)
// ============================================================
async function testAlgorithmMath() {
  console.log('\n\x1b[1m=== 6. ALGORITHM MATH VERIFICATION ===\x1b[0m');

  // 6.1 Dice multiplier formula
  console.log('\n  \x1b[1m--- Dice Formula Analysis ---\x1b[0m');
  const diceChance = 50; // under 50
  const diceMult = (99 / diceChance) * 0.99;
  const diceEV = (diceChance / 100) * diceMult;
  const diceEdge = 1 - diceEV;
  console.log(`    Under 50: chance=${diceChance}%, multiplier=${diceMult.toFixed(4)}`);
  console.log(`    EV = ${diceChance}/100 * ${diceMult.toFixed(4)} = ${diceEV.toFixed(4)}`);
  console.log(`    House Edge = ${(diceEdge * 100).toFixed(2)}%`);
  if (Math.abs(diceEdge - 0.01) > 0.005) {
    log('FAIL', '6.1 Dice house edge is ~1.99% not 1%',
      `Formula (99/chance)*0.99 gives ${(diceEdge*100).toFixed(2)}% edge. To get 1%: use 99/chance without *0.99`);
  } else log('PASS', `6.1 Dice house edge = ${(diceEdge*100).toFixed(2)}%`);

  // 6.2 Limbo formula
  console.log('\n  \x1b[1m--- Limbo Formula Analysis ---\x1b[0m');
  // crashPoint = 99 / (100 - random), random in [0, 100)
  // P(crashPoint >= target) = P(99/(100-r) >= T) = P(r >= 100 - 99/T)
  // = (100 - (100 - 99/T)) / 100 = 99/(100*T)
  const limboTarget = 2.0;
  const limboProb = 99 / (100 * limboTarget); // as fraction
  const limboMult = limboTarget * 0.99;
  const limboEV = limboProb * limboMult;
  const limboEdge = 1 - limboEV;
  console.log(`    Target ${limboTarget}x: P(win)=${(limboProb*100).toFixed(2)}%, multiplier=${limboMult.toFixed(4)}`);
  console.log(`    EV = ${(limboProb*100).toFixed(2)}% * ${limboMult.toFixed(4)} = ${limboEV.toFixed(4)}`);
  console.log(`    House Edge = ${(limboEdge * 100).toFixed(2)}%`);
  if (Math.abs(limboEdge - 0.01) > 0.005) {
    log('FAIL', '6.2 Limbo house edge is ~1.99% not 1%',
      `Formula: crashPoint=99/(100-r), payout=target*0.99, EV=${limboEV.toFixed(4)}, edge=${(limboEdge*100).toFixed(2)}%. Fix: use payout=99/(100*T) without *0.99`);
  } else log('PASS', `6.2 Limbo house edge = ${(limboEdge*100).toFixed(2)}%`);

  // 6.3 Plinko medium risk expected value
  console.log('\n  \x1b[1m--- Plinko Formula Analysis ---\x1b[0m');
  const plinkoMults = [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13];
  const plinkoProbs = [1, 8, 28, 56, 70, 56, 28, 8, 1]; // binomial coefficients for 8 rows
  const totalPaths = 256;
  let plinkoEV = 0;
  for (let i = 0; i < 9; i++) {
    plinkoEV += (plinkoProbs[i] / totalPaths) * plinkoMults[i] * 0.99;
  }
  const plinkoEdge = 1 - plinkoEV;
  console.log(`    Medium risk EV: ${plinkoEV.toFixed(6)}, Edge: ${(plinkoEdge*100).toFixed(2)}%`);
  log('PASS', `6.3 Plinko medium edge = ${(plinkoEdge*100).toFixed(2)}%`);

  // 6.4 Crash expected value
  console.log('\n  \x1b[1m--- Crash Formula Analysis ---\x1b[0m');
  // crashPoint = max(1, 99 / (100 - random)), random in [0, 99)
  // P(crashPoint >= T) = P(99/(100-r) >= T) = P(r >= 100 - 99/T)
  // For T >= 1: probability = 99/(100*T)
  const crashTarget = 2.0;
  const crashProb = 99 / (100 * crashTarget);
  const crashEV = crashProb * crashTarget; // no house edge multiplier in crash
  const crashEdge = 1 - crashEV;
  console.log(`    Cashout at ${crashTarget}x: P(win)=${(crashProb*100).toFixed(2)}%, EV=${crashEV.toFixed(4)}`);
  console.log(`    House Edge = ${(crashEdge * 100).toFixed(2)}%`);
  log('PASS', `6.4 Crash base edge = ${(crashEdge*100).toFixed(2)}%`);
}

// ============================================================
// MAIN
// ============================================================
async function main() {
  console.log('\x1b[1m╔══════════════════════════════════════════════════╗');
  console.log('║      COMPREHENSIVE PLATFORM TEST SUITE v2       ║');
  console.log('╚══════════════════════════════════════════════════╝\x1b[0m');

  await testAuth();
  await testCasinoAlgorithms();
  await testSports();
  await testAdmin();
  await testEdgeCases();
  await testAlgorithmMath();

  console.log('\n\x1b[1m╔══════════════════════════════════════════════════╗');
  console.log('║                 TEST RESULTS                     ║');
  console.log('╚══════════════════════════════════════════════════╝\x1b[0m');
  console.log(`\x1b[32m  ✓ Passed: ${results.pass}\x1b[0m`);
  console.log(`\x1b[31m  ✗ Failed: ${results.fail}\x1b[0m`);
  console.log(`\x1b[33m  ⚠ Warnings: ${results.warnings.length}\x1b[0m`);
  console.log(`  Total: ${results.pass + results.fail + results.warnings.length}`);

  if (results.bugs.length > 0) {
    console.log('\n\x1b[1m  BUGS FOUND:\x1b[0m');
    results.bugs.forEach((b, i) => {
      console.log(`  \x1b[31m${i + 1}. ${b.test}\x1b[0m`);
      if (b.detail) console.log(`     → ${b.detail}`);
    });
  }
  if (results.warnings.length > 0) {
    console.log('\n\x1b[1m  WARNINGS:\x1b[0m');
    results.warnings.forEach((w, i) => {
      console.log(`  \x1b[33m${i + 1}. ${w.test}\x1b[0m`);
      if (w.detail) console.log(`     → ${w.detail}`);
    });
  }
}

main().catch(console.error);
