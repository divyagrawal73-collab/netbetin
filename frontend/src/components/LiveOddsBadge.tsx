// NOTE: Currently unused. Sports page polls odds directly.
'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/utils/api';

interface LiveOdds {
  home_odds: number;
  draw_odds: number | null;
  away_odds: number;
  updated_at: string;
}

interface LiveOddsBadgeProps {
  fixtureId: string;
  betType: 'home' | 'draw' | 'away';
  size?: 'sm' | 'md' | 'lg';
}

export default function LiveOddsBadge({ fixtureId, betType, size = 'md' }: LiveOddsBadgeProps) {
  const [odds, setOdds] = useState<LiveOdds | null>(null);
  const [loading, setLoading] = useState(true);
  const [movement, setMovement] = useState<'up' | 'down' | 'same'>('same');

  useEffect(() => {
    const fetchOdds = async () => {
      try {
        const res = await apiFetch(`/api/sports/live-odds/${fixtureId}`);
        const data = await res.json();
        if (data.success) {
          const newOdds = data.data;

          if (odds) {
            const oldVal = betType === 'home' ? odds.home_odds :
                          betType === 'away' ? odds.away_odds : odds.draw_odds ?? 0;
            const newVal = betType === 'home' ? newOdds.home_odds :
                          betType === 'away' ? newOdds.away_odds : newOdds.draw_odds ?? 0;

            if (newVal > oldVal) setMovement('up');
            else if (newVal < oldVal) setMovement('down');
            else setMovement('same');
          }

          setOdds(newOdds);
        }
      } catch (error) {
        console.error('Failed to fetch live odds:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchOdds();
    const interval = setInterval(fetchOdds, 30000);

    return () => clearInterval(interval);
  }, [fixtureId, betType]);

  if (loading || !odds) {
    return <div className="animate-pulse bg-white/10 rounded px-2 py-1">--</div>;
  }

  const currentOdds = betType === 'home' ? odds.home_odds :
                     betType === 'away' ? odds.away_odds : odds.draw_odds;

  const sizeClasses = size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm';
  const movementColor = movement === 'up' ? 'text-green-400' :
                       movement === 'down' ? 'text-red-400' : 'text-slate-300';

  return (
    <div className={`font-bold ${sizeClasses} ${movementColor} transition-colors`}>
      {currentOdds?.toFixed(2)}
      {movement === 'up' && <span className="text-green-400 ml-1">&#9650;</span>}
      {movement === 'down' && <span className="text-red-400 ml-1">&#9660;</span>}
    </div>
  );
}
