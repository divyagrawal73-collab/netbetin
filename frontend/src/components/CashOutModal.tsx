// NOTE: Currently unused. Sports page implements inline cashout.
'use client';

import { useState } from 'react';
import { apiFetch } from '@/utils/api';

interface CashOutModalProps {
  betId: number;
  offerAmount: number;
  originalAmount: number;
  countdown: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function CashOutModal({
  betId,
  offerAmount,
  originalAmount,
  countdown,
  onConfirm,
  onCancel
}: CashOutModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setLoading(true);
    setError('');

    try {
      const res = await apiFetch(`/api/sports/cashout/${betId}/confirm`, {
        method: 'POST'
      });
      const data = await res.json();

      if (data.success) {
        onConfirm();
      } else {
        setError(data.message || 'Cash out failed');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  const profit = offerAmount - originalAmount;
  const profitPercentage = ((offerAmount / originalAmount) - 1) * 100;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#0f2d21] rounded-2xl p-6 max-w-sm w-full border border-white/10 animate-scale-in">
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-yellow-500/10 flex items-center justify-center">
            <span className="text-3xl">&#x1F4B0;</span>
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Cash Out Offer</h3>
          <p className="text-slate-400 text-sm">Expires in {countdown} seconds</p>
        </div>

        <div className="bg-white/5 rounded-xl p-4 mb-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-slate-400 text-sm">Original Bet</span>
            <span className="text-white font-bold">{originalAmount} coins</span>
          </div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-slate-400 text-sm">Cash Out Value</span>
            <span className="text-green-400 font-bold text-lg">{offerAmount} coins</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400 text-sm">Profit</span>
            <span className={`font-bold ${profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {profit >= 0 ? '+' : ''}{profit} ({profitPercentage.toFixed(1)}%)
            </span>
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 bg-white/5 hover:bg-white/10 text-white py-3 rounded-lg font-bold transition-all duration-200"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-400 hover:to-emerald-400 text-black py-3 rounded-lg font-bold transition-all duration-200 btn-press disabled:opacity-50"
          >
            {loading ? 'Processing...' : 'Confirm Cash Out'}
          </button>
        </div>
      </div>
    </div>
  );
}
