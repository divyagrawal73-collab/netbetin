import pool from '../../database/db';

interface OddsResponse {
  id: string;
  sport_key: string;
  sport_title: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: Array<{
    key: string;
    title: string;
    markets: Array<{
      key: string;
      last_update: string;
      outcomes: Array<{
        name: string;
        price: number;
        point?: number;
      }>;
    }>;
  }>;
}

interface CachedOdds {
  id: string;
  fixture_id: string;
  sport: string;
  home_team: string;
  away_team: string;
  market_name: string;
  home_odds: number;
  draw_odds: number;
  away_odds: number;
  updated_at: Date;
}

const ODDS_API_BASE = 'https://api.the-odds-api.com/v4';
const ODDS_API_KEY = process.env.THE_ODDS_API_KEY || '';

export async function fetchOddsFromAPI(sport: string): Promise<OddsResponse[]> {
  if (!ODDS_API_KEY) {
    throw new Error('ODDS_API_KEY environment variable is not set');
  }

  const url = `${ODDS_API_BASE}/sports/${sport}/odds?apiKey=${ODDS_API_KEY}&regions=eu&markets=h2h&oddsFormat=decimal`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Odds API error: ${response.status} ${response.statusText}`);
  }

  const data: OddsResponse[] = await response.json();
  return data;
}

export async function cacheOdds(
  fixtureId: string,
  sport: string,
  homeTeam: string,
  awayTeam: string,
  homeOdds: number,
  drawOdds: number,
  awayOdds: number
): Promise<void> {
  const client = await pool.connect();

  try {
    const query = `
      INSERT INTO live_odds (fixture_id, sport, home_team, away_team, market_name, home_odds, draw_odds, away_odds, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      ON CONFLICT (fixture_id, market_name)
      DO UPDATE SET
        home_odds = EXCLUDED.home_odds,
        draw_odds = EXCLUDED.draw_odds,
        away_odds = EXCLUDED.away_odds,
        updated_at = NOW()
    `;

    await client.query(query, [
      fixtureId,
      sport,
      homeTeam,
      awayTeam,
      'h2h',
      homeOdds,
      drawOdds,
      awayOdds
    ]);
  } finally {
    client.release();
  }
}

export async function getCurrentOdds(fixtureId: string): Promise<CachedOdds | null> {
  const client = await pool.connect();

  try {
    const query = `
      SELECT id, fixture_id, sport, home_team, away_team, market_name, home_odds, draw_odds, away_odds, updated_at
      FROM live_odds
      WHERE fixture_id = $1
      ORDER BY updated_at DESC
      LIMIT 1
    `;

    const result = await client.query(query, [fixtureId]);

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0] as CachedOdds;
  } finally {
    client.release();
  }
}

export async function logOddsUpdate(
  fixtureId: string,
  updateType: string,
  success: boolean,
  errorMessage?: string
): Promise<void> {
  const client = await pool.connect();

  try {
    const query = `
      INSERT INTO odds_update_log (fixture_id, update_type, success, error_message, created_at)
      VALUES ($1, $2, $3, $4, NOW())
    `;

    await client.query(query, [
      fixtureId,
      updateType,
      success,
      errorMessage || null
    ]);
  } finally {
    client.release();
  }
}
