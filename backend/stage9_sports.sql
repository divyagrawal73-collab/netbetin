CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    api_match_id VARCHAR(100) UNIQUE NOT NULL,
    sport VARCHAR(50) NOT NULL,
    home_team VARCHAR(100) NOT NULL,
    away_team VARCHAR(100) NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'upcoming',
    is_betting_suspended BOOLEAN NOT NULL DEFAULT false,
    current_odds JSONB,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sports_bets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    bet_type VARCHAR(50) NOT NULL,
    selection VARCHAR(100) NOT NULL,
    odds_taken NUMERIC(10, 4) NOT NULL,
    bet_amount INTEGER NOT NULL CHECK (bet_amount >= 0),
    potential_payout INTEGER NOT NULL CHECK (potential_payout >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
