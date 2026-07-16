// NOTE: Currently unused. Sports page implements inline cashout.
'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/utils/api';
import CashOutModal from './CashOutModal';

interface CashOutButtonProps {
  betId: number;
  betAmount: number;
  oddsAtPlacement: number;
  isActive: boolean;
  onCashOut?: () => void;
}

export default function CashOutButton({
  betId,
  betAmount,
  oddsAtPlacement,
  isActive,
  onCashOut
}: CashOutButtonProps) {
  const [showModal, setShowModal] = useState(false);
  const [offerAmount, setOfferAmount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(30);

  const handleCashOut = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/sports/cashout/${betId}`, {
        method: 'POST'
      });
      const data = await res.json();

      if (data.success) {
        setOfferAmount(data.data.offer_amount);
        setShowModal(true);
        setCountdown(30);
      }
    } catch (error) {
      console.error('Failed to create cash out offer:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (showModal && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (countdown === 0) {
      setShowModal(false);
      setOfferAmount(null);
    }
  }, [showModal, countdown]);

  if (!isActive) return null;

  return (
    <>
      <button
        onClick={handleCashOut}
        disabled={loading}
        className="bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 px-3 py-1.5 rounded-lg text-xs font-bold border border-yellow-500/20 transition-all duration-200 btn-press disabled:opacity-50"
      >
        {loading ? 'Loading...' : 'Cash Out'}
      </button>

      {showModal && offerAmount && (
        <CashOutModal
          betId={betId}
          offerAmount={offerAmount}
          originalAmount={betAmount}
          countdown={countdown}
          onConfirm={() => {
            setShowModal(false);
            onCashOut?.();
          }}
          onCancel={() => {
            setShowModal(false);
            setOfferAmount(null);
          }}
        />
      )}
    </>
  );
}
