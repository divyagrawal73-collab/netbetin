import { checkAndSettleMatches } from '../services/settlementService';

const SETTLEMENT_INTERVAL = 30000;
let settlementInterval: NodeJS.Timeout | null = null;

async function settlementLoop(): Promise<void> {
  try {
    await checkAndSettleMatches();
  } catch (error) {
    console.error('[SettlementWorker] Error in settlement loop:', error);
  }
}

export function startSettlementWorker(): void {
  console.log('[SettlementWorker] Starting settlement worker');
  settlementInterval = setInterval(settlementLoop, SETTLEMENT_INTERVAL);
}

export function stopSettlementWorker(): void {
  if (settlementInterval) {
    clearInterval(settlementInterval);
    settlementInterval = null;
    console.log('[SettlementWorker] Stopped settlement worker');
  }
}
