import pool from '../../database/db';

interface CashOutOffer {
  id: number;
  bet_id: number;
  player_id: number;
  original_amount: number;
  offer_amount: number;
  odds_at_offer: number;
  status: string;
  expires_at: Date;
  created_at: Date;
}

interface SportsBet {
  id: number;
  player_id: number;
  match_id: number;
  bet_type: string;
  selection: string;
  odds_taken: number;
  bet_amount: number;
  potential_payout: number;
  status: string;
  profit: number | null;
  cashed_out: boolean;
  cashout_amount: number | null;
  cashout_at: Date | null;
  odds_at_placement: number | null;
  created_at: Date;
}

/**
 * Calculate cash out value based on current odds
 */
export function calculateCashOutValue(
  betAmount: number,
  oddsAtPlacement: number,
  currentOdds: number,
  margin: number = 0.05
): number {
  if (oddsAtPlacement <= 1 || currentOdds <= 1) {
    throw new Error('Odds must be greater than 1');
  }

  const impliedProbAtPlacement = 1 / oddsAtPlacement;
  const currentImpliedProb = 1 / currentOdds;
  const cashOutValue = betAmount * (currentImpliedProb / impliedProbAtPlacement) * (1 - margin);

  return Math.max(0, Math.floor(cashOutValue));
}

/**
 * Create a cash out offer for a pending bet
 */
export async function createCashOutOffer(betId: number, playerId: number): Promise<CashOutOffer> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const betResult = await client.query(
      'SELECT * FROM sports_bets WHERE id = $1 FOR UPDATE',
      [betId]
    );

    if (betResult.rows.length === 0) {
      throw new Error('Bet not found');
    }

    const bet: SportsBet = betResult.rows[0];

    if (bet.player_id !== playerId) {
      throw new Error('Unauthorized: This bet does not belong to you');
    }

    if (bet.status !== 'pending' && bet.status !== 'accepted') {
      throw new Error('Bet is not in a valid state for cash out');
    }

    if (bet.cashed_out) {
      throw new Error('Bet has already been cashed out');
    }

    const oddsAtPlacement = bet.odds_at_placement || bet.odds_taken;

    // Get current odds and status from match
    const matchResult = await client.query(
      'SELECT home_odds, draw_odds, away_odds, status FROM matches WHERE id = $1',
      [bet.match_id]
    );
    const match = matchResult.rows[0];

    if (match.status === 'finished') {
      throw new Error('Cannot cash out on a finished match');
    }

    let currentOdds: number;
    if (bet.bet_type === 'home') {
      currentOdds = Number(match.home_odds);
    } else if (bet.bet_type === 'away') {
      currentOdds = Number(match.away_odds);
    } else {
      currentOdds = Number(match.draw_odds);
    }

    if (!currentOdds || currentOdds <= 1) {
      throw new Error('Current odds not available');
    }

    const offerAmount = calculateCashOutValue(
      bet.bet_amount,
      oddsAtPlacement,
      currentOdds
    );

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const offerResult = await client.query(
      `INSERT INTO cashout_offers (bet_id, player_id, original_amount, offer_amount, odds_at_offer, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6)
       RETURNING *`,
      [betId, bet.player_id, bet.bet_amount, offerAmount, currentOdds, expiresAt]
    );

    await client.query('COMMIT');

    return offerResult.rows[0] as CashOutOffer;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Process cash out confirmation
 */
export async function confirmCashOut(
  offerId: number,
  playerId: number
): Promise<{ success: boolean; amount: number }> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const offerResult = await client.query(
      'SELECT * FROM cashout_offers WHERE id = $1 FOR UPDATE',
      [offerId]
    );

    if (offerResult.rows.length === 0) {
      throw new Error('Cash out offer not found');
    }

    const offer: CashOutOffer = offerResult.rows[0];

    if (offer.player_id !== playerId) {
      throw new Error('Unauthorized: This offer does not belong to this player');
    }

    if (offer.status !== 'pending') {
      throw new Error('Offer is no longer pending');
    }

    if (new Date(offer.expires_at) < new Date()) {
      await client.query(
        "UPDATE cashout_offers SET status = 'expired' WHERE id = $1",
        [offerId]
      );
      await client.query('COMMIT');
      return { success: false, amount: 0 };
    }

    const betResult = await client.query(
      'SELECT status FROM sports_bets WHERE id = $1 FOR UPDATE',
      [offer.bet_id]
    );
    const bet = betResult.rows[0];
    if (!bet || bet.status !== 'accepted') {
      await client.query('ROLLBACK');
      throw new Error('Bet is no longer eligible for cash out');
    }

    await client.query(
      "UPDATE cashout_offers SET status = 'accepted' WHERE id = $1",
      [offerId]
    );

    await client.query(
      `UPDATE sports_bets
       SET status = 'cashed_out',
           cashed_out = true,
           cashout_amount = $1,
           cashout_at = NOW()
       WHERE id = $2`,
      [offer.offer_amount, offer.bet_id]
    );

    await client.query(
      'UPDATE players SET balance = balance + $1 WHERE id = $2',
      [offer.offer_amount, playerId]
    );

    await client.query('COMMIT');

    return { success: true, amount: offer.offer_amount };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Cancel expired cash out offers
 */
export async function cancelExpiredOffers(): Promise<number> {
  const client = await pool.connect();

  try {
    const result = await client.query(
      "UPDATE cashout_offers SET status = 'expired' WHERE status = 'pending' AND expires_at < NOW()"
    );

    return result.rowCount || 0;
  } finally {
    client.release();
  }
}

/**
 * Get active cash out offers for a player
 */
export async function getPlayerCashOutOffers(playerId: number): Promise<CashOutOffer[]> {
  const client = await pool.connect();

  try {
    const result = await client.query(
      `SELECT * FROM cashout_offers
       WHERE player_id = $1 AND status = 'pending' AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [playerId]
    );

    return result.rows as CashOutOffer[];
  } finally {
    client.release();
  }
}
