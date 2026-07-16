import pool from '../../database/db';

export interface SettlementResult {
  matchId: number;
  winner: string;
  homeScore: number;
  awayScore: number;
  settledBets: number;
  refundedBets: number;
}

const SPORTSCORE_BASE = 'https://sportscore.com/api/widget/matches/';
const SPORTS_MAP: Record<string, string> = {
  football: 'football',
  soccer: 'football',
  cricket: 'cricket',
  basketball: 'basketball'
};

interface SportScoreMatch {
  home: string;
  away: string;
  home_score: string | number | null;
  away_score: string | number | null;
  status: string;
  time: string;
  url: string;
}

async function fetchFinishedMatches(sport: string): Promise<SportScoreMatch[]> {
  const sportKey = SPORTS_MAP[sport] || 'football';
  try {
    const resp = await fetch(`${SPORTSCORE_BASE}?sport=${sportKey}&limit=50`);
    if (!resp.ok) return [];
    const data = await resp.json() as { matches?: SportScoreMatch[] };
    return (data.matches || []).filter(m => m.status === 'finished' && m.home_score != null && m.home_score !== '-' && m.home_score !== '---');
  } catch (error) {
    console.error(`[Settlement] Error fetching ${sport} from SportScore:`, error);
    return [];
  }
}

function parseScore(score: string | number | null): number {
  if (score === null || score === '-' || score === '---') return 0;
  if (typeof score === 'number') return score;
  const str = String(score).trim();
  const match = str.match(/^(\d+)/);
  return match ? parseInt(match[1], 10) : 0;
}

function normalizeTeamName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
}

function teamsMatch(dbHome: string, dbAway: string, apiHome: string, apiAway: string): boolean {
  const dbH = normalizeTeamName(dbHome);
  const dbA = normalizeTeamName(dbAway);
  const apiH = normalizeTeamName(apiHome);
  const apiA = normalizeTeamName(apiAway);
  return (dbH === apiH && dbA === apiA) || (dbH === apiA && dbA === apiH);
}

export async function autoSettleMatch(matchId: number, homeScore: number, awayScore: number): Promise<SettlementResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const matchResult = await client.query(
      'SELECT * FROM matches WHERE id = $1 FOR UPDATE',
      [matchId]
    );

    if (matchResult.rows.length === 0) {
      await client.query('ROLLBACK');
      throw new Error('Match not found');
    }

    const match = matchResult.rows[0];

    if (match.status === 'finished') {
      await client.query('ROLLBACK');
      throw new Error('Match already settled');
    }

    let winner: string;
    if (homeScore > awayScore) winner = 'home';
    else if (homeScore < awayScore) winner = 'away';
    else winner = 'draw';

    await client.query(
      'UPDATE matches SET status = $1, is_betting_suspended = true WHERE id = $2',
      ['finished', matchId]
    );

    await client.query(
      'INSERT INTO match_results (match_id, home_score, away_score, winner, source) VALUES ($1, $2, $3, $4, $5)',
      [matchId, homeScore, awayScore, winner, 'api']
    );

    const betsResult = await client.query(
      'SELECT * FROM sports_bets WHERE match_id = $1 AND status = $2 FOR UPDATE',
      [matchId, 'accepted']
    );

    let settledBets = 0;
    for (const bet of betsResult.rows) {
      const won = bet.selection === winner;

      if (won) {
        const winnings = Math.floor(Number(bet.bet_amount) * Number(bet.odds_taken));
        const profit = winnings - Number(bet.bet_amount);

        await client.query(
          'UPDATE players SET balance = balance + $1 WHERE id = $2',
          [winnings, bet.player_id]
        );

        await client.query(
          'UPDATE sports_bets SET status = $1, profit = $2 WHERE id = $3',
          ['won', profit, bet.id]
        );
      } else {
        await client.query(
          'UPDATE sports_bets SET status = $1, profit = $2 WHERE id = $3',
          ['lost', -Number(bet.bet_amount), bet.id]
        );
      }
      settledBets++;
    }

    const pendingResult = await client.query(
      'SELECT * FROM sports_bets WHERE match_id = $1 AND status = $2 FOR UPDATE',
      [matchId, 'pending']
    );

    let refundedBets = 0;
    for (const bet of pendingResult.rows) {
      if (bet.status !== 'pending') continue;
      await client.query(
        'UPDATE players SET balance = balance + $1 WHERE id = $2',
        [Number(bet.bet_amount), bet.player_id]
      );

      await client.query(
        'UPDATE sports_bets SET status = $1 WHERE id = $2',
        ['refunded', bet.id]
      );
      refundedBets++;
    }

    await client.query(
      `UPDATE cashout_offers SET status = 'cancelled' 
       WHERE bet_id IN (SELECT id FROM sports_bets WHERE match_id = $1) AND status = 'pending'`,
      [matchId]
    );

    await client.query('COMMIT');

    return {
      matchId,
      winner,
      homeScore,
      awayScore,
      settledBets,
      refundedBets
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function manualSettleMatch(
  matchId: number,
  homeScore: number,
  awayScore: number
): Promise<SettlementResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const matchResult = await client.query(
      'SELECT * FROM matches WHERE id = $1 FOR UPDATE',
      [matchId]
    );

    if (matchResult.rows.length === 0) {
      await client.query('ROLLBACK');
      throw new Error('Match not found');
    }

    const match = matchResult.rows[0];

    if (match.status === 'finished') {
      await client.query('ROLLBACK');
      throw new Error('Match already settled');
    }

    let winner: string;
    if (homeScore > awayScore) winner = 'home';
    else if (homeScore < awayScore) winner = 'away';
    else winner = 'draw';

    await client.query(
      'UPDATE matches SET status = $1, is_betting_suspended = true WHERE id = $2',
      ['finished', matchId]
    );

    await client.query(
      'INSERT INTO match_results (match_id, home_score, away_score, winner, source) VALUES ($1, $2, $3, $4, $5)',
      [matchId, homeScore, awayScore, winner, 'manual']
    );

    const betsResult = await client.query(
      'SELECT * FROM sports_bets WHERE match_id = $1 AND status = $2 FOR UPDATE',
      [matchId, 'accepted']
    );

    let settledBets = 0;
    for (const bet of betsResult.rows) {
      const won = bet.selection === winner;

      if (won) {
        const winnings = Math.floor(Number(bet.bet_amount) * Number(bet.odds_taken));
        const profit = winnings - Number(bet.bet_amount);

        await client.query(
          'UPDATE players SET balance = balance + $1 WHERE id = $2',
          [winnings, bet.player_id]
        );

        await client.query(
          'UPDATE sports_bets SET status = $1, profit = $2 WHERE id = $3',
          ['won', profit, bet.id]
        );
      } else {
        await client.query(
          'UPDATE sports_bets SET status = $1, profit = $2 WHERE id = $3',
          ['lost', -Number(bet.bet_amount), bet.id]
        );
      }
      settledBets++;
    }

    const pendingResult = await client.query(
      'SELECT * FROM sports_bets WHERE match_id = $1 AND status = $2 FOR UPDATE',
      [matchId, 'pending']
    );

    let refundedBets = 0;
    for (const bet of pendingResult.rows) {
      if (bet.status !== 'pending') continue;
      await client.query(
        'UPDATE players SET balance = balance + $1 WHERE id = $2',
        [Number(bet.bet_amount), bet.player_id]
      );

      await client.query(
        'UPDATE sports_bets SET status = $1 WHERE id = $2',
        ['refunded', bet.id]
      );
      refundedBets++;
    }

    await client.query(
      `UPDATE cashout_offers SET status = 'cancelled' 
       WHERE bet_id IN (SELECT id FROM sports_bets WHERE match_id = $1) AND status = 'pending'`,
      [matchId]
    );

    await client.query('COMMIT');

    return {
      matchId,
      winner,
      homeScore,
      awayScore,
      settledBets,
      refundedBets
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function checkAndSettleMatches(): Promise<void> {
  try {
    const matchesResult = await pool.query(
      "SELECT id, sport, home_team, away_team FROM matches WHERE status IN ('upcoming', 'live')"
    );

    if (matchesResult.rows.length === 0) return;

    const sports = [...new Set(matchesResult.rows.map((m: any) => m.sport))];
    const finishedMatches: SportScoreMatch[] = [];

    for (const sport of sports) {
      const matches = await fetchFinishedMatches(sport);
      finishedMatches.push(...matches);
    }

    if (finishedMatches.length === 0) return;

    let settledCount = 0;
    for (const match of matchesResult.rows) {
      const apiMatch = finishedMatches.find(fm =>
        fm.status === 'finished' &&
        teamsMatch(match.home_team, match.away_team, fm.home, fm.away)
      );

      if (apiMatch) {
        const homeScore = parseScore(apiMatch.home_score);
        const awayScore = parseScore(apiMatch.away_score);
        console.log(`[Settlement] Settling: ${match.home_team} vs ${match.away_team} → ${homeScore}-${awayScore}`);
        await autoSettleMatch(match.id, homeScore, awayScore);
        settledCount++;
      }
    }

    if (settledCount > 0) {
      console.log(`[Settlement] Settled ${settledCount} match(es)`);
    }
  } catch (error) {
    console.error('[SettlementWorker] Error checking matches:', error);
  }
}
