import { cancelExpiredOffers } from '../services/cashoutService';

const CLEANUP_INTERVAL = 10000;
let cleanupInterval: NodeJS.Timeout | null = null;

async function cleanupLoop(): Promise<void> {
  try {
    const cancelled = await cancelExpiredOffers();
    if (cancelled > 0) {
      console.log(`[CashoutWorker] Cancelled ${cancelled} expired cash out offers`);
    }
  } catch (error) {
    console.error('[CashoutWorker] Error in cleanup loop:', error);
  }
}

export function startCashoutWorker(): void {
  console.log('[CashoutWorker] Starting cash out cleanup worker');
  cleanupInterval = setInterval(cleanupLoop, CLEANUP_INTERVAL);
}

export function stopCashoutWorker(): void {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
    console.log('[CashoutWorker] Stopped cash out cleanup worker');
  }
}
