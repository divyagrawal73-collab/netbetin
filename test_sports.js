const http = require('http');

const API = 'http://localhost:5000';
let PLAYER_TOKEN = null;
let ADMIN_TOKEN = null;
let startBalance = 0;
let passed = 0;
let failed = 0;

function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, API);
    const opts = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (token) opts.headers['Authorization'] = `Bearer ${token}`;
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (c) => data += c);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function assert(name, condition, detail) {
  if (condition) {
    console.log(`  ✅ ${name}`);
    passed++;
  } else {
    console.log(`  ❌ ${name} ${detail ? '- ' + detail : ''}`);
    failed++;
  }
}

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function testAuth() {
  console.log('\n=== 1. AUTH ===');

  // Player login
  const p = await request('POST', '/api/player/login', { username: 'demo_player', password: 'newpass123' });
  assert('Player login succeeds', p.status === 200 && p.body.token, `got ${p.status}`);
  PLAYER_TOKEN = p.body.token;

  // Admin login
  const a = await request('POST', '/api/admin/login', { username: 'admin', password: 'admin123' });
  assert('Admin login succeeds', a.status === 200 && a.body.token, `got ${p.status}`);
  ADMIN_TOKEN = a.body.token;

  // Get player balance
  const bal = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  assert('Player balance accessible', bal.status === 200 && typeof bal.body.data.balance === 'number', `got ${JSON.stringify(bal.body)}`);
  console.log(`    Balance: ${bal.body.data.balance}`);
}

async function testAdminMatchCRUD() {
  console.log('\n=== 2. ADMIN MATCH CRUD ===');

  // Create match
  const create = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    home_team: 'Team Alpha',
    away_team: 'Team Beta',
    start_time: new Date(Date.now() + 3600000).toISOString(),
  }, ADMIN_TOKEN);
  assert('Create match succeeds', create.status === 200 && create.body.data, `got ${JSON.stringify(create.body)}`);

  const matchId = create.body.data.id;
  assert('Match has odds columns', Number(create.body.data.home_odds) === 2.0 && Number(create.body.data.draw_odds) === 3.0 && Number(create.body.data.away_odds) === 2.0,
    `home=${create.body.data.home_odds}, draw=${create.body.data.draw_odds}, away=${create.body.data.away_odds}`);

  // Update odds
  const updOdds = await request('PUT', `/api/admin/sports/matches/${matchId}/odds`, {
    odds: { moneyline: { home: 1.8, draw: 3.5, away: 2.5 } }
  }, ADMIN_TOKEN);
  assert('Update odds succeeds', updOdds.status === 200, `got ${updOdds.status}`);
  assert('Odds columns updated', Number(updOdds.body.data.home_odds) === 1.8 && Number(updOdds.body.data.draw_odds) === 3.5 && Number(updOdds.body.data.away_odds) === 2.5,
    `home=${updOdds.body.data.home_odds}, draw=${updOdds.body.data.draw_odds}, away=${updOdds.body.data.away_odds}`);

  // Get matches (player view)
  const matches = await request('GET', '/api/sports/matches', null, PLAYER_TOKEN);
  assert('Player can see matches', matches.status === 200 && matches.body.data.length > 0, `got ${matches.body.data?.length} matches`);

  // Delete match (no bets yet)
  const del = await request('DELETE', `/api/admin/sports/matches/${matchId}`, null, ADMIN_TOKEN);
  assert('Delete match succeeds (no bets)', del.status === 200, `got ${del.status}`);

  // Create a fresh match for betting tests
  const create2 = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    home_team: 'Lakers FC',
    away_team: 'United SC',
    start_time: new Date(Date.now() + 7200000).toISOString(),
  }, ADMIN_TOKEN);
  return create2.body.data.id;
}

async function testBetPlacement(matchId) {
  console.log('\n=== 3. BET PLACEMENT ===');

  // Get player balance before
  const balBefore = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  startBalance = balBefore.body.data.balance;
  console.log(`    Starting balance: ${startBalance}`);

  // Place bet on home win
  const bet1 = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 100,
  }, PLAYER_TOKEN);
  assert('Home bet succeeds', bet1.status === 200 && bet1.body.data, `got ${JSON.stringify(bet1.body)}`);
  const b1 = bet1.body.data?.bet;

  // Place bet on draw
  const bet2 = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'draw',
    selection: 'draw',
    oddsTaken: 3.0,
    betAmount: 50,
  }, PLAYER_TOKEN);
  assert('Draw bet succeeds', bet2.status === 200 && bet2.body.data, `got ${JSON.stringify(bet2.body)}`);
  const b2 = bet2.body.data?.bet;

  // Place bet on away
  const bet3 = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'away',
    selection: 'away',
    oddsTaken: 2.0,
    betAmount: 75,
  }, PLAYER_TOKEN);
  assert('Away bet succeeds', bet3.status === 200 && bet3.body.data, `got ${JSON.stringify(bet3.body)}`);
  const b3 = bet3.body.data?.bet;

  // Check potential payouts
  assert('Home bet payout = 200 (100*2.0)', b1?.potential_payout === 200, `got ${b1?.potential_payout}`);
  assert('Draw bet payout = 150 (50*3.0)', b2?.potential_payout === 150, `got ${b2?.potential_payout}`);
  assert('Away bet payout = 150 (75*2.0)', b3?.potential_payout === 150, `got ${b3?.potential_payout}`);

  // Check status is pending
  assert('Bet status is pending', b1?.status === 'pending', `got ${b1?.status}`);

  // Check balance deducted (225 total: 100+50+75)
  const balAfter = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  assert('Balance deducted correctly', balAfter.body.data.balance === startBalance - 225,
    `expected ${startBalance - 225}, got ${balAfter.body.data.balance}`);

  return [bet1.body.data.id, bet2.body.data.id, bet3.body.data.id];
}

async function testBetRejection(matchId) {
  console.log('\n=== 4. BET REJECTION ===');

  // Try bet with insufficient balance
  const hugeBet = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 9999999,
  }, PLAYER_TOKEN);
  assert('Huge bet rejected (insufficient balance)', hugeBet.status === 400, `got ${hugeBet.status}: ${hugeBet.body.message}`);

  // Suspend match
  await request('PUT', `/api/admin/sports/matches/${matchId}/suspend`, { suspend: true }, ADMIN_TOKEN);

  // Try bet on suspended match
  const suspBet = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Bet on suspended match rejected', suspBet.status === 400, `got ${suspBet.status}: ${suspBet.body.message}`);

  // Unsuspend
  await request('PUT', `/api/admin/sports/matches/${matchId}/suspend`, { suspend: false }, ADMIN_TOKEN);

  // Try bet with odds too far off (inflation attack)
  const inflatedBet = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 50.0, // way above server odds of 2.0
    betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Inflated odds rejected', inflatedBet.status === 400, `got ${inflatedBet.status}: ${inflatedBet.body.message}`);

  // Try bet with odds too low (player locked in before drop - this is ALLOWED)
  const deflatedBet = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 1.01, // below server odds - player gets worse odds, which is fine
    betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Deflated odds accepted (player took worse odds)', deflatedBet.status === 200, `got ${deflatedBet.status}: ${deflatedBet.body.message}`);

  // Try bet with odds <= 1
  const badOdds = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 0.5,
    betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Odds <= 1 rejected', badOdds.status === 400, `got ${badOdds.status}: ${badOdds.body.message}`);

  // Try bet with amount < 10
  const smallBet = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 5,
  }, PLAYER_TOKEN);
  assert('Bet < 10 rejected', smallBet.status === 400, `got ${smallBet.status}: ${smallBet.body.message}`);

  // Try bet with invalid betType
  const badType = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'moneyline',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Invalid betType "moneyline" rejected', badType.status === 400, `got ${badType.status}: ${badType.body.message}`);

  // Try bet with invalid match ID
  const badMatch = await request('POST', '/api/sports/bet', {
    matchId: '00000000-0000-0000-0000-000000000000',
    betType: 'home',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Invalid match ID rejected', badMatch.status === 400 || badMatch.status === 404, `got ${badMatch.status}: ${badMatch.body.message}`);
}

async function testPendingWorker() {
  console.log('\n=== 5. PENDING BET WORKER ===');
  console.log('    Waiting 12 seconds for processPendingBets to run...');
  await sleep(12000);

  // Check bet history - should show accepted
  const hist = await request('GET', '/api/sports/bet-history', null, PLAYER_TOKEN);
  assert('Bet history accessible', hist.status === 200, `got ${hist.status}`);
  const bets = hist.body.data || [];
  console.log(`    Total bets in history: ${bets.length}`);

  const acceptedBets = bets.filter(b => b.status === 'accepted');
  const pendingBets = bets.filter(b => b.status === 'pending');
  console.log(`    Accepted: ${acceptedBets.length}, Pending: ${pendingBets.length}`);
  assert('No pending bets remain after worker runs', pendingBets.length === 0, `found ${pendingBets.length} still pending`);
}

async function testResolveMatch(matchId) {
  console.log('\n=== 6. MATCH RESOLUTION ===');

  // Resolve: home wins (2-1)
  const resolve = await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 2, away_score: 1 }
  }, ADMIN_TOKEN);
  assert('Resolve match succeeds', resolve.status === 200, `got ${JSON.stringify(resolve.body)}`);

  // Check match status
  const matchInfo = await request('GET', '/api/sports/matches', null, PLAYER_TOKEN);
  const resolvedMatch = (matchInfo.body.data || []).find(m => m.id === matchId);
  // Match should not appear anymore (it's finished)
  assert('Resolved match no longer in upcoming/live list', !resolvedMatch, `found: ${!!resolvedMatch}`);

  // Check bet history for settlements
  const hist = await request('GET', '/api/sports/bet-history', null, PLAYER_TOKEN);
  const bets = hist.body.data || [];
  const myBets = bets.filter(b => b.match_id === matchId);
  console.log(`    Bets for resolved match: ${myBets.length}`);

  for (const bet of myBets) {
    if (bet.selection === 'home') {
      assert(`Home bet WON (profit=${bet.profit})`, bet.status === 'won' && Number(bet.profit) === Number(bet.bet_amount), `status=${bet.status}, profit=${bet.profit}`);
    } else {
      assert(`${bet.selection} bet LOST (profit=${bet.profit})`, bet.status === 'lost' && Number(bet.profit) === -Number(bet.bet_amount),
        `status=${bet.status}, profit=${bet.profit}, bet_amount=${bet.bet_amount}`);
    }
  }

  // Check final balance
  const balAfter = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  console.log(`    Final balance: ${balAfter.body.data.balance}`);
  // bet1: 100 on home at 2.0 -> won -> payout 200
  // bet2: 50 on draw at 3.0 -> lost -> lost 50
  // bet3: 75 on away at 2.0 -> lost -> lost 75
  // deflated bet: 10 on home at 2.0 -> won -> payout 20
  // Total deducted: 235, payout received: 220, net: -15
  const expectedBalance = startBalance - 15;
  assert('Final balance matches expected', balAfter.body.data.balance === expectedBalance,
    `expected ${expectedBalance}, got ${balAfter.body.data.balance}`);
}

async function testResolveDraw(matchId) {
  console.log('\n=== 7. DRAW RESOLUTION ===');

  // Place bets on a new match
  const bet1 = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 20,
  }, PLAYER_TOKEN);
  assert('Home bet for draw test', bet1.status === 200, `got ${bet1.status}`);

  const bet2 = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'draw',
    selection: 'draw',
    oddsTaken: 3.0,
    betAmount: 30,
  }, PLAYER_TOKEN);
  assert('Draw bet for draw test', bet2.status === 200, `got ${bet2.status}`);

  const bet3 = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'away',
    selection: 'away',
    oddsTaken: 2.0,
    betAmount: 15,
  }, PLAYER_TOKEN);
  assert('Away bet for draw test', bet3.status === 200, `got ${bet3.status}`);

  // Wait for worker
  await sleep(12000);

  // Resolve as draw (1-1)
  const resolve = await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 1, away_score: 1 }
  }, ADMIN_TOKEN);
  assert('Resolve as draw', resolve.status === 200, `got ${resolve.body.message}`);

  const hist = await request('GET', '/api/sports/bet-history', null, PLAYER_TOKEN);
  const drawBets = (hist.body.data || []).filter(b => b.match_id === matchId);

  for (const bet of drawBets) {
    if (bet.selection === 'draw') {
      assert(`Draw bet WON (profit=${bet.profit})`, bet.status === 'won' && Number(bet.profit) === 60,
        `status=${bet.status}, profit=${bet.profit}`);
    } else {
      assert(`${bet.selection} bet LOST (profit=${bet.profit})`, bet.status === 'lost',
        `status=${bet.status}`);
    }
  }
}

async function testResolveAway(matchId) {
  console.log('\n=== 8. AWAY WIN RESOLUTION ===');

  await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 2.0, betAmount: 10,
  }, PLAYER_TOKEN);

  await request('POST', '/api/sports/bet', {
    matchId, betType: 'away', selection: 'away', oddsTaken: 2.0, betAmount: 30,
  }, PLAYER_TOKEN);

  await sleep(12000);

  // Resolve: away wins (0-3)
  const resolve = await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 0, away_score: 3 }
  }, ADMIN_TOKEN);
  assert('Resolve away win', resolve.status === 200, `got ${resolve.body.message}`);

  const hist = await request('GET', '/api/sports/bet-history', null, PLAYER_TOKEN);
  const bets = (hist.body.data || []).filter(b => b.match_id === matchId);

  for (const bet of bets) {
    if (bet.selection === 'away') {
      assert(`Away bet WON (profit=${bet.profit})`, bet.status === 'won' && Number(bet.profit) === 30,
        `status=${bet.status}, profit=${bet.profit}`);
    } else {
      assert(`Home bet LOST`, bet.status === 'lost', `status=${bet.status}`);
    }
  }
}

async function testDoubleResolve() {
  console.log('\n=== 9. DOUBLE RESOLVE PREVENTION ===');

  // Create and resolve a match
  const create = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    home_team: 'Team X',
    away_team: 'Team Y',
    start_time: new Date(Date.now() + 3600000).toISOString(),
  }, ADMIN_TOKEN);
  const matchId = create.body.data.id;

  await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 1, away_score: 0 }
  }, ADMIN_TOKEN);

  // Try to resolve again
  const double = await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 2, away_score: 1 }
  }, ADMIN_TOKEN);
  assert('Double resolve rejected', double.status === 400, `got ${double.status}: ${double.body.message}`);
}

async function testBetOnFinishedMatch() {
  console.log('\n=== 10. BET ON FINISHED MATCH ===');

  // Create, resolve, then try to bet
  const create = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    home_team: 'Done FC',
    away_team: 'Finished United',
    start_time: new Date(Date.now() + 3600000).toISOString(),
  }, ADMIN_TOKEN);
  const matchId = create.body.data.id;

  await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 3, away_score: 0 }
  }, ADMIN_TOKEN);

  const bet = await request('POST', '/api/sports/bet', {
    matchId,
    betType: 'home',
    selection: 'home',
    oddsTaken: 2.0,
    betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Bet on finished match rejected', bet.status === 400, `got ${bet.status}: ${bet.body.message}`);
}

async function testDeleteMatchWithBets() {
  console.log('\n=== 11. DELETE PROTECTION ===');

  // Create match and place a bet
  const create = await request('POST', '/api/admin/sports/matches', {
    sport: 'tennis',
    home_team: 'Nadal',
    away_team: 'Federer',
    start_time: new Date(Date.now() + 3600000).toISOString(),
  }, ADMIN_TOKEN);
  const matchId = create.body.data.id;

  await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 2.0, betAmount: 10,
  }, PLAYER_TOKEN);

  // Try to delete
  const del = await request('DELETE', `/api/admin/sports/matches/${matchId}`, null, ADMIN_TOKEN);
  assert('Delete match with bets rejected', del.status === 400, `got ${del.status}: ${del.body.message}`);

  // Cleanup: resolve so player gets money back
  await sleep(12000);
  await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 1, away_score: 0 }
  }, ADMIN_TOKEN);
}

async function testUnauthorizedAccess() {
  console.log('\n=== 12. AUTHORIZATION ===');

  // No token
  const noAuth = await request('GET', '/api/sports/matches');
  assert('No token rejected for matches', noAuth.status === 401, `got ${noAuth.status}`);

  // Player cannot access admin endpoints
  const playerAdmin = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer', home_team: 'A', away_team: 'B', start_time: new Date().toISOString(),
  }, PLAYER_TOKEN);
  assert('Player cannot create matches', playerAdmin.status === 403 || playerAdmin.status === 401, `got ${playerAdmin.status}`);

  // Player cannot resolve
  const playerResolve = await request('PUT', '/api/admin/sports/matches/00000000-0000-0000-0000-000000000000/resolve', {
    result: { home_score: 1, away_score: 0 }
  }, PLAYER_TOKEN);
  assert('Player cannot resolve matches', playerResolve.status === 403 || playerResolve.status === 401, `got ${playerResolve.status}`);
}

async function testBetHistory() {
  console.log('\n=== 13. BET HISTORY ===');

  const hist = await request('GET', '/api/sports/bet-history', null, PLAYER_TOKEN);
  assert('Bet history returns 200', hist.status === 200, `got ${hist.status}`);
  assert('Bet history has data array', Array.isArray(hist.body.data), `got ${typeof hist.body.data}`);

  const bets = hist.body.data || [];
  console.log(`    Total bets in history: ${bets.length}`);

  // Check each bet has required fields
  for (const bet of bets.slice(0, 5)) {
    assert(`Bet has id: ${bet.id ? bet.id.slice(0, 8) : 'missing'}`, !!bet.id);
    assert(`Bet has status: ${bet.status}`, ['pending', 'accepted', 'won', 'lost', 'rejected', 'refunded'].includes(bet.status));
  }
}

async function testMinimumBet() {
  console.log('\n=== 14. MINIMUM BET EDGE CASE ===');

  const create = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    home_team: 'MinBet FC',
    away_team: 'MinBet United',
    start_time: new Date(Date.now() + 3600000).toISOString(),
  }, ADMIN_TOKEN);
  const matchId = create.body.data.id;

  // Bet exactly 10 (minimum)
  const bet10 = await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 2.0, betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Bet of exactly 10 accepted', bet10.status === 200, `got ${bet10.status}`);

  // Bet 9 (below minimum)
  const bet9 = await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 2.0, betAmount: 9,
  }, PLAYER_TOKEN);
  assert('Bet of 9 rejected', bet9.status === 400, `got ${bet9.status}`);

  // Cleanup
  await sleep(12000);
  await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 1, away_score: 0 }
  }, ADMIN_TOKEN);
}

async function testOddsEdgeCases() {
  console.log('\n=== 15. ODDS EDGE CASES ===');

  const create = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    home_team: 'Odds FC',
    away_team: 'Odds United',
    start_time: new Date(Date.now() + 3600000).toISOString(),
  }, ADMIN_TOKEN);
  const matchId = create.body.data.id;

  // Server odds are 2.0, so within tolerance (0.01) means 1.99-2.01 should work
  // Actually tolerance is: Math.abs(oddsTaken - serverOdds) > 0.01
  // But code only rejects odds HIGHER than server+tolerance (inflation attack)
  // Lower odds are allowed (player took worse odds)
  const betExact = await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 1.99, betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Odds exactly 0.01 off accepted (lower)', betExact.status === 200, `got ${betExact.status}`);

  // 0.02 off below server is still allowed (player takes worse odds)
  const betOff = await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 1.97, betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Odds 0.02 off below server accepted (player worse odds)', betOff.status === 200, `got ${betOff.status}: ${betOff.body.message}`);

  // But odds ABOVE server + tolerance are rejected
  const betInflated = await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 2.03, betAmount: 10,
  }, PLAYER_TOKEN);
  assert('Odds 0.03 above server rejected (inflation)', betInflated.status === 400, `got ${betInflated.status}: ${betInflated.body.message}`);

  // Cleanup
  await sleep(12000);
  await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 1, away_score: 0 }
  }, ADMIN_TOKEN);
}

async function testBalanceConsistency() {
  console.log('\n=== 16. BALANCE CONSISTENCY ===');

  const bal = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  console.log(`    Current balance: ${bal.body.data.balance}`);

  // Place and immediately check
  const create = await request('POST', '/api/admin/sports/matches', {
    sport: 'soccer',
    home_team: 'Balance FC',
    away_team: 'Balance United',
    start_time: new Date(Date.now() + 3600000).toISOString(),
  }, ADMIN_TOKEN);
  const matchId = create.body.data.id;

  const before = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  const b = before.body.data.balance;

  await request('POST', '/api/sports/bet', {
    matchId, betType: 'home', selection: 'home', oddsTaken: 2.0, betAmount: 50,
  }, PLAYER_TOKEN);

  const after = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  assert('Balance decreased by exactly 50', after.body.data.balance === b - 50,
    `before=${b}, after=${after.body.data.balance}`);

  await request('POST', '/api/sports/bet', {
    matchId, betType: 'away', selection: 'away', oddsTaken: 2.0, betAmount: 25,
  }, PLAYER_TOKEN);

  const after2 = await request('GET', '/api/player/me', null, PLAYER_TOKEN);
  assert('Balance decreased by exactly 25 more', after2.body.data.balance === b - 75,
    `expected=${b - 75}, got=${after2.body.data.balance}`);

  // Cleanup
  await sleep(12000);
  await request('PUT', `/api/admin/sports/matches/${matchId}/resolve`, {
    result: { home_score: 1, away_score: 0 }
  }, PLAYER_TOKEN);
}

async function main() {
  console.log('╔══════════════════════════════════════╗');
  console.log('║  SPORTS BETTING SYSTEM - TEST SUITE  ║');
  console.log('╚══════════════════════════════════════╝');

  try {
    await testAuth();
    const matchId1 = await testAdminMatchCRUD();
    await testBetPlacement(matchId1);
    await testBetRejection(matchId1);
    await testPendingWorker();
    await testResolveMatch(matchId1);

    // New match for draw test
    const createDraw = await request('POST', '/api/admin/sports/matches', {
      sport: 'soccer',
      home_team: 'Draw FC',
      away_team: 'Draw United',
      start_time: new Date(Date.now() + 3600000).toISOString(),
    }, ADMIN_TOKEN);
    await testResolveDraw(createDraw.body.data.id);

    // New match for away test
    const createAway = await request('POST', '/api/admin/sports/matches', {
      sport: 'soccer',
      home_team: 'Away FC',
      away_team: 'Away United',
      start_time: new Date(Date.now() + 3600000).toISOString(),
    }, ADMIN_TOKEN);
    await testResolveAway(createAway.body.data.id);

    await testDoubleResolve();
    await testBetOnFinishedMatch();
    await testDeleteMatchWithBets();
    await testUnauthorizedAccess();
    await testBetHistory();
    await testMinimumBet();
    await testOddsEdgeCases();
    await testBalanceConsistency();

  } catch (err) {
    console.error('\n💥 FATAL ERROR:', err);
    failed++;
  }

  console.log('\n' + '═'.repeat(40));
  console.log(`RESULTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
  console.log('═'.repeat(40));

  process.exit(failed > 0 ? 1 : 0);
}

main();
