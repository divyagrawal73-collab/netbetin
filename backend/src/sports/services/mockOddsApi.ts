import pool from '../../database/db';

const API_KEY = process.env.THE_ODDS_API_KEY;
const BASE_URL = 'https://api.the-odds-api.com/v4';
const HOUSE_MARGIN = 0.05; // 5% margin applied to all odds

// Map API sport keys to our sport categories
const SPORT_MAP: Record<string, { sport: string; label: string }> = {
  basketball_nba: { sport: 'basketball', label: 'NBA' },
  basketball_wnba: { sport: 'basketball', label: 'WNBA' },
  americanfootball_nfl: { sport: 'football', label: 'NFL' },
  americanfootball_ncaaf: { sport: 'football', label: 'NCAAF' },
  icehockey_nhl: { sport: 'hockey', label: 'NHL' },
  baseball_mlb: { sport: 'baseball', label: 'MLB' },
  baseball_npb: { sport: 'baseball', label: 'NPB' },
  baseball_kbo: { sport: 'baseball', label: 'KBO' },
  soccer_epl: { sport: 'soccer', label: 'EPL' },
  soccer_uefa_champs_league: { sport: 'soccer', label: 'Champions League' },
  soccer_spain_la_liga: { sport: 'soccer', label: 'La Liga' },
  soccer_germany_bundesliga: { sport: 'soccer', label: 'Bundesliga' },
  soccer_italy_serie_a: { sport: 'soccer', label: 'Serie A' },
  soccer_france_ligue_one: { sport: 'soccer', label: 'Ligue 1' },
  soccer_usa_mls: { sport: 'soccer', label: 'MLS' },
  soccer_korea_kleague1: { sport: 'soccer', label: 'K League 1' },
  soccer_china_superleague: { sport: 'soccer', label: 'Chinese Super League' },
  soccer_sweden_allsvenskan: { sport: 'soccer', label: 'Allsvenskan' },
  soccer_australia_aleague: { sport: 'soccer', label: 'A-League' },
  soccer_brazil_campeonato: { sport: 'soccer', label: 'Brasileirão' },
  mma_mixed_martial_arts: { sport: 'mma', label: 'MMA' },
  cricket_international_t20: { sport: 'cricket', label: 'T20 International' },
  cricket_odi: { sport: 'cricket', label: 'ODI' },
  cricket_t20_blast: { sport: 'cricket', label: 'T20 Blast' },
  cricket_t20_world_cup_womens: { sport: 'cricket', label: "T20 Women's World Cup" },
  cricket_test_match: { sport: 'cricket', label: 'Test Match' },
  tennis_atp_wimbledon: { sport: 'tennis', label: 'ATP Wimbledon' },
  tennis_wta_wimbledon: { sport: 'tennis', label: 'WTA Wimbledon' },
};

interface OddsOutcome {
  name: string;
  price: number;
}

interface OddsMarket {
  key: string;
  outcomes: OddsOutcome[];
}

interface OddsBookmaker {
  key: string;
  title: string;
  markets: OddsMarket[];
}

interface OddsEvent {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers: OddsBookmaker[];
}

interface BookmakerOdds {
  bookmaker: string;
  home: number;
  away: number;
  draw: number | null;
  overround: number;
}

/**
 * Pick the best odds from a SINGLE bookmaker for all outcomes in a match.
 *
 * WHY NOT pick best per-team across different bookmakers?
 * Because Bookmaker A might have Team A=7.8 and Bookmaker B might have Team B=1.39,
 * creating an arbitrage (1/7.8 + 1/1.39 = 0.85 < 1).
 *
 * SOLUTION: For each bookmaker, calculate the overround (sum of implied probabilities).
 * Pick the bookmaker with the LOWEST overround (best for players), then apply our margin.
 */
function getBestSingleBookmakerOdds(event: OddsEvent): BookmakerOdds | null {
  const candidates: BookmakerOdds[] = [];

  for (const book of event.bookmakers) {
    let homeOdds = 0;
    let awayOdds = 0;
    let drawOdds: number | null = null;

    for (const market of book.markets) {
      if (market.key === 'h2h') {
        for (const outcome of market.outcomes) {
          if (outcome.name === event.home_team && outcome.price > 1) {
            homeOdds = outcome.price;
          } else if (outcome.name === event.away_team && outcome.price > 1) {
            awayOdds = outcome.price;
          } else if (outcome.name === 'Draw' && outcome.price > 1) {
            drawOdds = outcome.price;
          }
        }
      }
    }

    if (homeOdds <= 1 || awayOdds <= 1) continue;

    // Calculate overround: sum of implied probabilities
    let overround = (1 / homeOdds) + (1 / awayOdds);
    if (drawOdds) overround += (1 / drawOdds);

    candidates.push({
      bookmaker: book.key,
      home: homeOdds,
      away: awayOdds,
      draw: drawOdds,
      overround,
    });
  }

  if (candidates.length === 0) return null;

  // Pick the bookmaker with the lowest overround (most favorable to players)
  // Then we apply our margin on top
  candidates.sort((a, b) => a.overround - b.overround);
  return candidates[0];
}

/**
 * Apply house margin to odds to ensure profitability.
 * Reduces odds so the implied probability sum > 100%.
 */
function applyMargin(odds: number): number {
  return Math.round((odds / (1 + HOUSE_MARGIN)) * 100) / 100;
}

/**
 * Check if odds create an arbitrage opportunity.
 * If the sum of implied probabilities < 1, it's an arbitrage.
 */
function hasArbitrage(homeOdds: number, awayOdds: number, drawOdds: number | null): boolean {
  const homeProb = 1 / homeOdds;
  const awayProb = 1 / awayOdds;
  const totalProb = drawOdds ? homeProb + awayProb + (1 / drawOdds) : homeProb + awayProb;
  return totalProb < 1;
}

function getMatchStatus(commenceTime: string): 'upcoming' | 'live' {
  const start = new Date(commenceTime).getTime();
  const now = Date.now();
  const threeHours = 3 * 60 * 60 * 1000;
  return (now >= start && now <= start + threeHours) ? 'live' : 'upcoming';
}

export async function fetchAndCacheOdds() {
  if (!API_KEY) {
    console.warn('[Sports] THE_ODDS_API_KEY not set. Skipping odds fetch.');
    return;
  }

  try {
    console.log('[Sports] Fetching odds from The Odds API...');

    const fetchUrls = [
      `${BASE_URL}/sports/upcoming/odds/?apiKey=${API_KEY}&regions=eu,uk&markets=h2h&oddsFormat=decimal`,
      `${BASE_URL}/sports/cricket_international_t20/odds/?apiKey=${API_KEY}&regions=eu,uk&markets=h2h&oddsFormat=decimal`,
      `${BASE_URL}/sports/cricket_odi/odds/?apiKey=${API_KEY}&regions=eu,uk&markets=h2h&oddsFormat=decimal`,
      `${BASE_URL}/sports/cricket_t20_blast/odds/?apiKey=${API_KEY}&regions=eu,uk&markets=h2h&oddsFormat=decimal`,
      `${BASE_URL}/sports/cricket_test_match/odds/?apiKey=${API_KEY}&regions=eu,uk&markets=h2h&oddsFormat=decimal`,
      `${BASE_URL}/sports/cricket_t20_world_cup_womens/odds/?apiKey=${API_KEY}&regions=eu,uk&markets=h2h&oddsFormat=decimal`,
    ];

    let allEvents: OddsEvent[] = [];

    for (const url of fetchUrls) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
        if (!response.ok) continue;
        const events: OddsEvent[] = await response.json();
        allEvents.push(...events);
      } catch {
        // Skip failed fetches silently
      }
    }

    // Deduplicate events by ID
    const seen = new Set<string>();
    allEvents = allEvents.filter(e => {
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    });

    console.log(`[Sports] Received ${allEvents.length} unique events from API.`);

    let totalMatches = 0;

    for (const event of allEvents) {
      const sportInfo = SPORT_MAP[event.sport_key];
      if (!sportInfo) continue;

      // Get best odds from a SINGLE bookmaker (prevents cross-bookmaker arbitrage)
      const bestBook = getBestSingleBookmakerOdds(event);
      if (!bestBook) continue;

      let homeOdds = bestBook.home;
      let awayOdds = bestBook.away;
      let drawOdds = bestBook.draw;

      // Apply house margin to all odds, iterating until no arbitrage remains
      let finalHome = applyMargin(homeOdds);
      let finalAway = applyMargin(awayOdds);
      let finalDraw = drawOdds ? applyMargin(drawOdds) : null;

      // Keep applying margin until arbitrage is eliminated
      let attempts = 0;
      while (hasArbitrage(finalHome, finalAway, finalDraw) && attempts < 5) {
        finalHome = applyMargin(finalHome);
        finalAway = applyMargin(finalAway);
        if (finalDraw) finalDraw = applyMargin(finalDraw);
        attempts++;
      }

      homeOdds = finalHome;
      awayOdds = finalAway;
      drawOdds = finalDraw;

      const status = getMatchStatus(event.commence_time);

      await pool.query(
        `INSERT INTO matches (
          api_match_id, sport, home_team, away_team, start_time, status,
          is_betting_suspended, current_odds, home_odds, draw_odds, away_odds, last_updated
        ) VALUES ($1, $2, $3, $4, $5, $6, false, $7, $8, $9, $10, CURRENT_TIMESTAMP)
        ON CONFLICT (api_match_id) DO UPDATE SET
          status = EXCLUDED.status,
          current_odds = EXCLUDED.current_odds,
          home_odds = EXCLUDED.home_odds,
          draw_odds = EXCLUDED.draw_odds,
          away_odds = EXCLUDED.away_odds,
          last_updated = CURRENT_TIMESTAMP;`,
        [
          event.id,
          sportInfo.sport,
          event.home_team,
          event.away_team,
          event.commence_time,
          status,
          JSON.stringify({
            moneyline: {
              home: homeOdds,
              ...(drawOdds ? { draw: drawOdds } : {}),
              away: awayOdds,
            },
          }),
          homeOdds,
          drawOdds,
          awayOdds,
        ]
      );

      totalMatches++;
    }

    // Mark matches as finished if they're no longer in the API response
    // Exclude admin-created matches (they have api_match_id starting with 'admin_')
    const activeIds = allEvents.map(e => e.id);
    if (activeIds.length > 0) {
      await pool.query(
        `UPDATE matches SET status = 'finished', is_betting_suspended = true
         WHERE status IN ('upcoming', 'live') AND api_match_id != ALL($1) AND api_match_id NOT LIKE 'admin_%'`,
        [activeIds]
      );
    }

    console.log(`[Sports] Cached ${totalMatches} matches.`);
  } catch (error) {
    console.error('[Sports] Error fetching odds:', error);
  }
}
