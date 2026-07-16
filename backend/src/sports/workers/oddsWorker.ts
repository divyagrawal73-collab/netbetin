import pool from '../../database/db';
import { cacheOdds, logOddsUpdate } from '../services/oddsService';

const ODDS_UPDATE_INTERVAL = 30000;

let oddsInterval: NodeJS.Timeout | null = null;

async function updateMatchOdds(matchId: number, apiMatchId: string, sport: string, homeTeam: string, awayTeam: string): Promise<void> {
  try {
    // Get current odds from matches table
    const matchResult = await pool.query(
      'SELECT home_odds, draw_odds, away_odds FROM matches WHERE id = $1',
      [matchId]
    );

    if (matchResult.rows.length === 0) return;

    const match = matchResult.rows[0];
    const homeOdds = Number(match.home_odds);
    const drawOdds = match.draw_odds ? Number(match.draw_odds) : 0;
    const awayOdds = Number(match.away_odds);

    console.log(`[OddsWorker] Updating odds for match ${matchId} (${apiMatchId}): home=${homeOdds} draw=${drawOdds} away=${awayOdds}`);

    // Cache to live_odds table
    await cacheOdds(apiMatchId, sport, homeTeam, awayTeam, homeOdds, drawOdds, awayOdds);

    // Update last_odds_update on matches table
    await pool.query(
      'UPDATE matches SET last_odds_update = NOW(), live_odds_enabled = true WHERE id = $1',
      [matchId]
    );

    await logOddsUpdate(apiMatchId, 'live', true);
  } catch (error) {
    console.error(`[OddsWorker] Failed to update odds for match ${matchId}:`, error);
    await logOddsUpdate(apiMatchId, 'live', false, String(error));
  }
}

async function oddsUpdateLoop(): Promise<void> {
  try {
    const liveMatches = await pool.query(
      "SELECT id, api_match_id, sport, home_team, away_team FROM matches WHERE status IN ('upcoming', 'live')"
    );

    for (const match of liveMatches.rows) {
      await updateMatchOdds(match.id, match.api_match_id, match.sport, match.home_team, match.away_team);
    }
  } catch (error) {
    console.error('[OddsWorker] Error in odds update loop:', error);
  }
}

export function startOddsWorker(): void {
  console.log('[OddsWorker] Starting odds update worker');
  // Run once immediately to populate live_odds
  oddsUpdateLoop();
  oddsInterval = setInterval(oddsUpdateLoop, ODDS_UPDATE_INTERVAL);
}

export function stopOddsWorker(): void {
  if (oddsInterval) {
    clearInterval(oddsInterval);
    oddsInterval = null;
    console.log('[OddsWorker] Stopped odds update worker');
  }
}
