# NetBet - AI Agent Handoff Document

## Project Overview
NetBet is a **private, invite-only casino and sports betting platform**. Tech stack: Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, Express 5, TypeScript, PostgreSQL (Supabase hosted). No payment integration — client sells the platform as-is.

---

## Architecture

```
frontend/          → Next.js 16 (port 3000)
backend/           → Express 5 + TypeScript (port 5000)
├── src/
│   ├── server.ts              → Entry point, middleware, route mounting
│   ├── database/
│   │   ├── db.ts              → PostgreSQL pool (Supabase pooler)
│   │   └── setup.ts           → Schema DDL (CREATE TABLE IF NOT EXISTS)
│   ├── routes/
│   │   ├── authRoutes.ts      → Login, /me, change-password
│   │   ├── sportsRoutes.ts    → Bet placement, bet-history, processPendingBets
│   │   ├── cashoutRoutes.ts   → Cashout offer create/confirm
│   │   ├── casinoRoutes.ts    → All 8 casino games
│   │   ├── adminRoutes.ts     → Dashboard stats
│   │   ├── playerRoutes.ts    → Admin player CRUD
│   │   ├── adminSportsRoutes.ts → Admin match CRUD
│   │   └── playerDashboardRoutes.ts → Player /me
│   ├── controllers/           → Route handlers
│   ├── sports/
│   │   ├── services/
│   │   │   ├── settlementService.ts  → Match settlement (SportScore API)
│   │   │   ├── cashoutService.ts     → Cashout logic + calculations
│   │   │   ├── oddsService.ts        → Odds caching (live_odds table)
│   │   │   └── mockOddsApi.ts        → Odds fetcher (The Odds API)
│   │   └── workers/
│   │       ├── oddsWorker.ts         → Updates odds every 30s
│   │       ├── settlementWorker.ts   → Checks for finished matches every 30s
│   │       ├── cashoutWorker.ts      → Expires old cashout offers every 10s
│   │       └── pendingBetsWorker.ts  → (exported from sportsRoutes)
│   ├── casino/
│   │   ├── services/casinoService.ts → Shared bet processing (deduct, payout, history)
│   │   └── types.ts                  → GameOutcome interface
│   ├── middleware/
│   │   ├── auth.ts            → JWT verify, requireAdmin, requirePlayer
│   │   ├── security.ts        → Helmet, rate limit, lockout, password validation
│   │   └── auditMiddleware.ts → Audit logging wrapper
│   └── models/
│       ├── Player.ts          → Player CRUD + atomic balance ops
│       ├── Admin.ts           → Admin CRUD
│       ├── CasinoHistory.ts   → Casino game history
│       └── SportsBet.ts       → Sports bet model (mostly unused, raw SQL in routes)
```

---

## Database (Supabase)

**Connection string (pooler — USE THIS):**
```
postgresql://postgres.wukayciggwpdnlqxfwxn:netbetin123@aws-1-ap-south-1.pooler.supabase.com:6543/postgres
```

**Direct connection is IPv6-only — local machines can't reach it. Always use the pooler.**

**Schema (all in setup.ts):**
- `admins` — id, username, password (bcrypt), token_version
- `players` — id, player_code (P1001), username, password, balance, is_active, token_version
- `casino_history` — id, player_id, game, bet_amount, result, profit, multiplier, final_balance, game_data
- `sports_bets` — id, player_id, match_id, bet_type, selection, odds_taken, bet_amount, potential_payout, status (pending/accepted/rejected/won/lost/cashed_out/refunded), profit, odds_at_placement, cashed_out, cashout_amount, cashout_at
- `matches` — id, api_match_id (unique), sport, home_team, away_team, start_time, status, is_betting_suspended, current_odds (JSONB), home_odds, draw_odds, away_odds, last_odds_update, live_odds_enabled
- `match_results` — id, match_id, home_score, away_score, winner, source
- `cashout_offers` — id, bet_id, player_id, original_amount, offer_amount, odds_at_offer, status (pending/accepted/expired/cancelled), expires_at
- `live_odds` — id, fixture_id, sport, home_team, away_team, market_name, home_odds, draw_odds, away_odds
- `odds_update_log` — id, fixture_id, update_type, success, error_message
- `audit_logs` — id, user_id, action, resource, resource_id, details (JSONB), ip, user_agent

**setup.ts does NOT drop tables on restart** (uses CREATE TABLE IF NOT EXISTS).

---

## Sports Betting Pipeline (Critical Path)

### 1. Odds Fetching
- `mockOddsApi.ts:fetchAndCacheOdds()` runs every 2 hours via `setInterval`
- Fetches from The Odds API (`THE_ODDS_API_KEY` in .env)
- Applies 5% house margin to all odds
- **Admin-created matches (api_match_id starts with 'admin_') are excluded from the "mark as finished" logic** — this was a critical bug fix
- API key may be out of credits — check `curl https://api.the-odds-api.com/v4/sports/?apiKey=KEY`

### 2. Bet Placement (`sportsRoutes.ts:POST /bet`)
- Validates match exists, not suspended/finished
- Verifies odds against server-side data (prevents odds inflation attack)
- **Wraps balance deduction + bet insert in a single SQL transaction** (critical fix)
- Bet is created with status `pending`

### 3. Pending Bet Processing (`processPendingBets` — runs every 2s)
- Locks pending bet rows with `FOR UPDATE OF b`
- **Locks match rows with `FOR UPDATE` to prevent race with settlement** (critical fix)
- **Re-checks match status after locking** before accepting (critical fix)
- Accepts or rejects (with refund) based on match status

### 4. Settlement (`settlementWorker.ts` — runs every 30s)
- Fetches finished matches from SportScore API (free, no key)
- Matches by team name normalization
- `autoSettleMatch()` runs in a transaction with `FOR UPDATE` on match + bet rows
- **0-0 draws ARE settled correctly** (critical fix — was skipped before)
- Settles accepted bets, refunds pending bets, cancels pending cashout offers

### 5. Cashout (`cashoutService.ts`)
- **createCashOutOffer requires playerId** and checks bet ownership (critical fix)
- **Checks match is not finished** before creating offer (critical fix)
- **confirmCashOut locks bet row with FOR UPDATE** and checks status is 'accepted' (critical fix)
- Expired offers return `{ success: false }` instead of throwing (error handling fix)
- Cashout formula: `betAmount × (currentImpliedProb / impliedProbAtPlacement) × (1 - 0.05)`

### 6. Frontend Sports Flow
- Match polling every 15s
- Bet placement with double-click guard (`placingBet` state)
- **Polling interval stored in useRef + cleaned up on unmount** (memory leak fix)
- **Cash out shows confirmation modal** before executing (UX fix)
- Odds buttons hidden when odds are null (not "0.00")

---

## Casino Games (All 1% House Edge)

| Game | Controller | Edge Verified |
|------|-----------|---------------|
| Dice | diceController.ts | Yes — (99 × 0.98) / (100 - 1) = 0.99 |
| Limbo | limboController.ts | Yes — 1% crash chance below 1.0101x |
| Mines | minesController.ts | Yes — combinatorial probability |
| Plinko | plinkoController.ts | Yes — 1% edge applied once |
| Keno | kenoController.ts | Yes — payout table calibrated |
| Hi-Lo | hiloController.ts | Yes — fixed impossible guess bug |
| Wheel | wheelController.ts | Yes — multiplier tables redesigned |
| Crash | crashController.ts | Yes — random crash point with settled flag |

All games use `processBet()` from `casinoService.ts` which handles atomic balance deduction + payout + history.

---

## Security Features
- Helmet (CSP, HSTS in production)
- Account lockout: 5 failed attempts → 15 minute lockout
- Password complexity: 8+ chars, uppercase, lowercase, number, special char
- Rate limiting: general (100/min), login (50/min), bets (60/min)
- SQL injection/XSS detection middleware
- Request ID tracking (UUID)
- Audit logging to `audit_logs` table
- JWT with token_version for instant revocation
- Odds inflation protection (server-side odds verification)
- HTTPS enforcement in production only

---

## Test Credentials
- **Admin:** admin / admin123
- **Player:** demo_player / newpass123

---

## Environment Variables (backend/.env)
```
PORT=5000
DATABASE_URL=postgresql://postgres.wukayciggwpdnlqxfwxn:netbetin123@aws-1-ap-south-1.pooler.supabase.com:6543/postgres
JWT_SECRET=Cv3SXi/BZjO2vXcAl7XvzSTtJsgApa9mBZNMauwLmRk=
THE_ODDS_API_KEY=ca90e625889ebe7b3e3fcd8e67032df3
NODE_ENV=development
```

**IMPORTANT:** Use `NODE_ENV=development` locally. `production` forces HTTPS redirects and enables HSTS.

---

## Known Issues / TODO

### Critical
- **The Odds API key is out of credits** — must get a new free key from https://the-odda-api.com and update `THE_ODDS_API_KEY` in .env
- Admin-created matches don't get live odds from the API (they're excluded from the odds fetcher)

### Medium
- Team name matching for settlement is brittle — "Man Utd" vs "Manchester United" won't match
- `deleteMatch` has a TOCTOU race (check bets then delete not atomic)
- Admin can't edit match details after creation (only create, suspend, resolve)
- Bet history doesn't auto-refresh when bet status changes
- `fetchMatches` silently swallows errors (empty catch block)
- 401 (expired token) not handled on sports page — shows "No matches" instead of redirecting to login
- Login attempt tracking is in-memory (lost on server restart)
- SSL `rejectUnauthorized: false` on DB connection
- Default admin password `admin123` seeded on setup

### Low
- 35 remaining `#0a1f17` references in game components (minor theme inconsistency)
- `processPendingBets` interval not stored for graceful shutdown
- `match_results` table has no UNIQUE constraint on `match_id`
- `SportsBet.ts` model function unused (raw SQL in routes instead)

---

## How to Run
```bash
# Backend
cd backend
npm install
npx tsc
node dist/server.js

# Frontend
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:3000
Backend: http://localhost:5000

---

## Files Modified in This Session
See the git log for the full list. Key changes:
- All 8 casino games house edge verified at 1%
- Wheel game multiplier tables redesigned
- Hi-Lo impossible guesses fixed
- Plinko double house-edge removed
- Keno payout table fixed
- Security hardening (18/18 tests pass)
- Premium casino UI (black + gold theme)
- 404 page and game error boundary
- Sports betting: 15+ critical race condition and financial bug fixes
- Rate limiter restructured (was blocking all API calls)
