import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { connectDB } from './database/db';
import { requestId, enforceHttps, securityHeaders, detectSuspiciousInput } from './middleware/security';
import authRoutes from './routes/authRoutes';
import playerRoutes from './routes/playerRoutes';
import adminRoutes from './routes/adminRoutes';
import adminSportsRoutes from './routes/adminSportsRoutes';
import playerDashboardRoutes from './routes/playerDashboardRoutes';
import casinoRoutes from './routes/casinoRoutes';
import sportsRoutes, { processPendingBets } from './routes/sportsRoutes';
import cashoutRoutes from './routes/cashoutRoutes';
import liveOddsRoutes from './routes/liveOddsRoutes';
import { fetchAndCacheOdds } from './sports/services/mockOddsApi';
import { startOddsWorker, stopOddsWorker } from './sports/workers/oddsWorker';
import { startCashoutWorker, stopCashoutWorker } from './sports/workers/cashoutWorker';
import { startSettlementWorker, stopSettlementWorker } from './sports/workers/settlementWorker';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ============================================================
// SECURITY MIDDLEWARE (order matters)
// ============================================================

// 1. HTTPS enforcement (redirects HTTP to HTTPS in production)
app.use(enforceHttps);

// 2. Request ID tracking (every request gets a unique ID)
app.use(requestId);

// 3. Helmet - security headers (XSS, clickjacking, MIME sniffing, etc.)
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP for API (handled by frontend)
  crossOriginEmbedderPolicy: false,
}));

// 4. Additional security headers
app.use(securityHeaders);

// 5. CORS - restrict to frontend origin
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:3000',
  'http://localhost:3000',
];
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin in development only
    if (!origin && process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    if (!origin) {
      return callback(new Error('Not allowed by CORS'));
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

// 6. Body parser with size limit
app.use(express.json({ limit: '10kb' }));

// 7. Suspicious input detection (SQL injection, XSS attempts)
app.use(detectSuspiciousInput);

// 8. Rate limiting
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 login attempts per 15 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later.' },
});

const betLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many bets, please slow down.' },
});

// Apply general rate limit to all routes
app.use(generalLimiter);

// ============================================================
// DATABASE
// ============================================================
connectDB();

// ============================================================
// ROUTES
// ============================================================
app.use('/api', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/players', playerRoutes);
app.use('/api/admin/sports', adminSportsRoutes);
app.use('/api/player', playerDashboardRoutes);
app.use('/api/casino', betLimiter, casinoRoutes);
app.use('/api/sports', betLimiter, sportsRoutes);
app.use('/api/sports/cashout', betLimiter, cashoutRoutes);
app.use('/api/sports/live-odds', betLimiter, liveOddsRoutes);

// Test Route
app.get('/api/test', (req: Request, res: Response) => {
  res.json({ status: 'Backend Running' });
});

// Catch-all unhandled routes
app.use((req: Request, res: Response) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ============================================================
// START SERVER (skip in Vercel serverless)
// ============================================================
if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`[Server] Running on port ${PORT}`);
    console.log(`[Security] Helmet enabled, CORS restricted, rate limiting active`);

    // Start polling odds
    fetchAndCacheOdds();
    setInterval(fetchAndCacheOdds, 2 * 60 * 60 * 1000);

    // Process pending bets every 2 seconds
    setInterval(processPendingBets, 2000);

    // Start workers
    startOddsWorker();
    startCashoutWorker();
    startSettlementWorker();
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('[Server] Shutting down gracefully...');
    stopOddsWorker();
    stopCashoutWorker();
    stopSettlementWorker();
    process.exit(0);
  });
} else {
  // Vercel serverless - background tasks are unreliable here
  // They only live for the duration of a single invocation
  console.log('[Server] Vercel serverless mode - background workers disabled');
}

// Export for Vercel serverless
export default app;
