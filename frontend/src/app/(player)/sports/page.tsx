'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { apiFetch } from '@/utils/api';
import { Clock, Zap, ChevronDown, ChevronUp, History } from 'lucide-react';

interface Match {
  id: string;
  api_match_id: string;
  sport: string;
  home_team: string;
  away_team: string;
  start_time: string;
  status: 'upcoming' | 'live' | 'finished';
  is_betting_suspended: boolean;
  current_odds: {
    moneyline?: { home: number; draw?: number; away: number };
  };
  home_odds: number | null;
  draw_odds: number | null;
  away_odds: number | null;
}

const SPORT_CONFIG: Record<string, { label: string; icon: string; accent: string; pill: string }> = {
  cricket: { label: 'Cricket', icon: '🏏', accent: 'text-emerald-400', pill: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  tennis: { label: 'Tennis', icon: '🎾', accent: 'text-yellow-400', pill: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' },
  soccer: { label: 'Soccer', icon: '⚽', accent: 'text-green-400', pill: 'bg-green-500/10 text-green-400 border-green-500/20' },
  basketball: { label: 'Basketball', icon: '🏀', accent: 'text-orange-400', pill: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
  baseball: { label: 'Baseball', icon: '⚾', accent: 'text-red-400', pill: 'bg-red-500/10 text-red-400 border-red-500/20' },
  mma: { label: 'MMA', icon: '🥊', accent: 'text-purple-400', pill: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
  football: { label: 'Football', icon: '🏈', accent: 'text-indigo-400', pill: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
};

const DEFAULT_SPORT = { label: 'Other', icon: '🏆', accent: 'text-slate-400', pill: 'bg-slate-500/10 text-slate-400 border-slate-500/20' };

function getSportConfig(sport: string) {
  return SPORT_CONFIG[sport.toLowerCase()] || { ...DEFAULT_SPORT, label: sport };
}

function getTimeUntil(startTime: string): string {
  const diff = new Date(startTime).getTime() - Date.now();
  if (diff < 0) return 'Started';
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hours > 24) return `${Math.floor(hours / 24)}d`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export default function SportsPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('all');

  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [selection, setSelection] = useState<'home' | 'draw' | 'away' | null>(null);
  const [betAmount, setBetAmount] = useState('100');
  const [placingBet, setPlacingBet] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' | 'pending' } | null>(null);

  const [betHistory, setBetHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [cashingOut, setCashingOut] = useState<number | null>(null);
  const [pendingCashOut, setPendingCashOut] = useState<{ betId: number; offerId: number; amount: number } | null>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  const fetchMatches = async () => {
    try {
      const res = await apiFetch('/api/sports/matches');
      const data = await res.json();
      if (data.success) {
        setMatches(data.data);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches();
    const interval = setInterval(fetchMatches, 15000);
    return () => clearInterval(interval);
  }, []);

  const fetchBetHistory = async () => {
    try {
      const res = await apiFetch('/api/sports/bet-history');
      const data = await res.json();
      if (data.success) {
        setBetHistory(data.data);
      }
    } catch {
    }
  };

  const handleCashOut = async (betId: number) => {
    setCashingOut(betId);
    try {
      const offerRes = await apiFetch(`/api/sports/cashout/${betId}`, { method: 'POST' });
      const offerData = await offerRes.json();

      if (!offerData.success) {
        setMessage({ text: offerData.message || 'Cash out not available.', type: 'error' });
        setCashingOut(null);
        return;
      }

      setPendingCashOut({ betId, offerId: offerData.data.id, amount: offerData.data.offer_amount });
    } catch {
      setMessage({ text: 'Network error.', type: 'error' });
    } finally {
      setCashingOut(null);
    }
  };

  const confirmCashOut = async () => {
    if (!pendingCashOut) return;
    setCashingOut(pendingCashOut.betId);
    try {
      const confirmRes = await apiFetch(`/api/sports/cashout/${pendingCashOut.offerId}/confirm`, { method: 'POST' });
      const confirmData = await confirmRes.json();

      if (confirmData.success) {
        setMessage({ text: `Cashed out for ${pendingCashOut.amount} Coins!`, type: 'success' });
        fetchBetHistory();
      } else {
        setMessage({ text: confirmData.message || 'Cash out failed.', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error.', type: 'error' });
    } finally {
      setCashingOut(null);
      setPendingCashOut(null);
    }
  };

  useEffect(() => {
    fetchBetHistory();
  }, []);

  const sports = useMemo(() => {
    const set = new Set(matches.map(m => m.sport.toLowerCase()));
    return Array.from(set).sort();
  }, [matches]);

  const groupedMatches = useMemo(() => {
    const groups: Record<string, Match[]> = {};
    for (const match of matches) {
      const key = match.sport.toLowerCase();
      if (!groups[key]) groups[key] = [];
      groups[key].push(match);
    }
    return groups;
  }, [matches]);

  const filteredMatches = useMemo(() => {
    if (activeTab === 'all') return matches;
    return matches.filter(m => m.sport.toLowerCase() === activeTab);
  }, [matches, activeTab]);

  const liveMatches = useMemo(() => matches.filter(m => m.status === 'live'), [matches]);

  const getSelectedOdds = () => {
    if (!selectedMatch || !selection) return 0;
    if (selection === 'home') return selectedMatch.home_odds || 0;
    if (selection === 'away') return selectedMatch.away_odds || 0;
    if (selection === 'draw') return selectedMatch.draw_odds || 0;
    return 0;
  };

  const handlePlaceBet = async () => {
    if (!selectedMatch || !selection || placingBet) return;

    const amt = parseInt(betAmount, 10);
    if (isNaN(amt) || amt < 10) {
      setMessage({ text: 'Minimum bet is 10 Coins.', type: 'error' });
      return;
    }

    setPlacingBet(true);
    setMessage({ text: 'Validating bet...', type: 'pending' });

    try {
      const res = await apiFetch('/api/sports/bet', {
        method: 'POST',
        body: JSON.stringify({
          matchId: selectedMatch.id,
          betType: selection,
          selection,
          oddsTaken: getSelectedOdds(),
          betAmount: amt,
        }),
      });
      const data = await res.json();

      if (data.success && data.data?.bet?.id) {
        const betId = data.data.bet.id;
        setMessage({ text: 'Bet placed! Waiting for acceptance...', type: 'pending' });
        
        let attempts = 0;
        const maxAttempts = 15;
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = setInterval(async () => {
          attempts++;
          try {
            const historyRes = await apiFetch('/api/sports/bet-history');
            const historyData = await historyRes.json();
            if (historyData.success) {
              const bet = historyData.data.find((b: any) => b.id === betId);
              if (bet) {
                if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
                if (bet.status === 'accepted') {
                  setMessage({ text: 'Bet ACCEPTED successfully!', type: 'success' });
                  setSelectedMatch(null);
                  setSelection(null);
                  fetchBetHistory();
                } else if (bet.status === 'rejected') {
                  setMessage({ text: 'Bet was rejected. Your balance has been refunded.', type: 'error' });
                  fetchBetHistory();
                }
              }
            }
          } catch {
          }
          
          if (attempts >= maxAttempts) {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
            setMessage({ text: 'Bet placed. Check bet history for status.', type: 'pending' });
            fetchBetHistory();
          }
        }, 2000);
      } else {
        setMessage({ text: data.message || 'Error placing bet.', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error.', type: 'error' });
    } finally {
      setPlacingBet(false);
    }
  };

  const renderMatchCard = (match: Match, i: number) => {
    const config = getSportConfig(match.sport);
    const isLive = match.status === 'live';
    return (
      <div
        key={match.id}
        className={`bg-[#111827] border rounded-xl overflow-hidden transition-all duration-300 animate-fade-in-up ${
          isLive ? 'border-red-500/30 animate-border-glow' : 'border-white/5 hover:border-white/10'
        }`}
        style={{ animationDelay: `${i * 40}ms` }}
      >
        <div className="px-4 py-2.5 flex justify-between items-center border-b border-white/5">
          <div className="flex items-center gap-2">
            {isLive && (
              <span className="flex items-center gap-1 bg-red-500/15 text-red-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-red-500/20">
                <Zap size={10} className="animate-live-pulse" />
                LIVE
              </span>
            )}
            <span className={`text-xs font-bold ${config.accent}`}>
              {config.icon} {config.label}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock size={11} />
            {isLive ? 'In Play' : getTimeUntil(match.start_time)}
          </div>
        </div>

        <div className="p-4">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-slate-300 shrink-0">
                {match.home_team.charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-white text-sm truncate">{match.home_team}</p>
                <p className="text-xs text-slate-500">vs</p>
                <p className="font-bold text-white text-sm truncate">{match.away_team}</p>
              </div>
              <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-slate-300 shrink-0">
                {match.away_team.charAt(0)}
              </div>
            </div>
            {match.is_betting_suspended && (
              <span className="bg-red-500/10 text-red-400 text-[10px] font-bold px-2 py-1 rounded-full border border-red-500/20 shrink-0">
                SUSPENDED
              </span>
            )}
          </div>

          {(!match.is_betting_suspended && match.home_odds != null) ? (
            <div className={`grid ${match.draw_odds ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5`}>
              <button
                onClick={() => { setSelectedMatch(match); setSelection('home'); setMessage(null); }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-all duration-200 btn-press border ${
                  selectedMatch?.id === match.id && selection === 'home'
                    ? 'bg-green-500 text-black border-green-500 shadow-lg shadow-green-500/20'
                    : 'bg-white/[0.03] text-slate-300 border-white/5 hover:bg-white/[0.06] hover:border-white/10'
                }`}
              >
                <span className="block text-[10px] text-slate-500 mb-0.5">1</span>
                {Number(match.home_odds).toFixed(2)}
              </button>

              {match.draw_odds ? (
                <button
                  onClick={() => { setSelectedMatch(match); setSelection('draw'); setMessage(null); }}
                  className={`py-2 px-2 rounded-lg text-xs font-bold transition-all duration-200 btn-press border ${
                    selectedMatch?.id === match.id && selection === 'draw'
                      ? 'bg-green-500 text-black border-green-500 shadow-lg shadow-green-500/20'
                      : 'bg-white/[0.03] text-slate-300 border-white/5 hover:bg-white/[0.06] hover:border-white/10'
                  }`}
                >
                  <span className="block text-[10px] text-slate-500 mb-0.5">X</span>
                  {Number(match.draw_odds).toFixed(2)}
                </button>
              ) : <div></div>}

              <button
                onClick={() => { setSelectedMatch(match); setSelection('away'); setMessage(null); }}
                className={`py-2 px-2 rounded-lg text-xs font-bold transition-all duration-200 btn-press border ${
                  selectedMatch?.id === match.id && selection === 'away'
                    ? 'bg-green-500 text-black border-green-500 shadow-lg shadow-green-500/20'
                    : 'bg-white/[0.03] text-slate-300 border-white/5 hover:bg-white/[0.06] hover:border-white/10'
                }`}
              >
                <span className="block text-[10px] text-slate-500 mb-0.5">2</span>
                {match.away_odds != null ? Number(match.away_odds).toFixed(2) : '—'}
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-600 italic text-center py-2">Odds unavailable</p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-5 animate-fade-in">

      {/* Left side: Matches List */}
      <div className="flex-1 space-y-4 min-w-0">
        <div className="flex items-center justify-between">
          <h1 className="text-xl lg:text-2xl font-extrabold text-white">Sports Betting</h1>
          {liveMatches.length > 0 && (
            <span className="flex items-center gap-1.5 bg-red-500/10 text-red-400 text-xs font-bold px-3 py-1.5 rounded-full border border-red-500/20">
              <Zap size={12} className="animate-live-pulse" />
              {liveMatches.length} Live
            </span>
          )}
        </div>

        {/* Sport Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 border ${
              activeTab === 'all'
                ? 'bg-white/10 text-white border-white/10'
                : 'bg-transparent text-slate-500 border-white/5 hover:bg-white/5 hover:text-slate-300'
            }`}
          >
            All <span className="ml-1 opacity-60">{matches.length}</span>
          </button>
          {sports.map(sport => {
            const config = getSportConfig(sport);
            const count = groupedMatches[sport]?.length || 0;
            return (
              <button
                key={sport}
                onClick={() => setActiveTab(sport)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 border ${
                  activeTab === sport
                    ? `bg-white/10 text-white border-white/10`
                    : 'bg-transparent text-slate-500 border-white/5 hover:bg-white/5 hover:text-slate-300'
                }`}
              >
                {config.icon} {config.label} <span className="ml-1 opacity-60">{count}</span>
              </button>
            );
          })}
        </div>

        {loading && (
          <div className="flex items-center gap-3 py-12 justify-center">
            <div className="w-5 h-5 border-2 border-green-400 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-slate-500 text-sm font-medium">Loading matches...</p>
          </div>
        )}

        {!loading && filteredMatches.length === 0 && (
          <div className="text-center py-12 bg-[#111827] rounded-xl border border-white/5">
            <div className="text-4xl mb-3">🏟️</div>
            <p className="text-slate-400 text-sm font-medium">
              {activeTab === 'all' ? 'No matches available right now.' : `No ${getSportConfig(activeTab).label} matches available.`}
            </p>
            <p className="text-slate-600 text-xs mt-1">Check back later for new fixtures</p>
          </div>
        )}

        {activeTab === 'all' ? (
          sports.map(sport => {
            const config = getSportConfig(sport);
            const sportMatches = groupedMatches[sport] || [];
            if (sportMatches.length === 0) return null;
            return (
              <div key={sport} className="mb-5">
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="text-base">{config.icon}</span>
                  <h2 className={`text-sm font-extrabold ${config.accent}`}>{config.label}</h2>
                  <span className={`text-[10px] font-bold ${config.accent} px-2 py-0.5 rounded-full border ${config.pill}`}>
                    {sportMatches.length}
                  </span>
                  <div className="flex-1 h-px bg-white/5 ml-2"></div>
                </div>
                <div className="space-y-2">
                  {sportMatches.map((match, i) => renderMatchCard(match, i))}
                </div>
              </div>
            );
          })
        ) : (
          <div className="space-y-2">
            {filteredMatches.map((match, i) => renderMatchCard(match, i))}
          </div>
        )}

        {/* Bet History Toggle */}
        <div className="mt-6">
          <button
            onClick={() => {
              setShowHistory(!showHistory);
              if (!showHistory) fetchBetHistory();
            }}
            className="flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-white transition-colors"
          >
            <History size={14} />
            {showHistory ? 'Hide Bet History' : 'Show Bet History'}
            {showHistory ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showHistory && (
            <div className="mt-3 bg-[#0f2d21] border border-white/5 rounded-xl overflow-hidden animate-fade-in">
              {betHistory.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">No bets placed yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/5">
                        <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Match</th>
                        <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pick</th>
                        <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Odds</th>
                        <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Bet</th>
                        <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
                        <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Profit</th>
                        <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {betHistory.map((bet) => (
                        <tr key={bet.id} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                          <td className="p-3">
                            <span className="font-bold text-slate-300 text-xs">{bet.home_team} vs {bet.away_team}</span>
                          </td>
                          <td className="p-3 capitalize font-medium text-xs text-slate-400">{bet.selection}</td>
                          <td className="p-3 font-bold text-xs text-slate-300">{parseFloat(bet.odds_taken).toFixed(2)}</td>
                          <td className="p-3 font-medium text-xs text-slate-400">{bet.bet_amount}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              bet.status === 'won' ? 'bg-green-500/10 text-green-400' :
                              bet.status === 'lost' ? 'bg-red-500/10 text-red-400' :
                              bet.status === 'refunded' ? 'bg-yellow-500/10 text-yellow-400' :
                              bet.status === 'cashed_out' ? 'bg-blue-500/10 text-blue-400' :
                              bet.status === 'accepted' ? 'bg-emerald-500/10 text-emerald-400' :
                              'bg-slate-500/10 text-slate-400'
                            }`}>
                              {bet.status.toUpperCase()}
                            </span>
                          </td>
                          <td className={`p-3 font-bold text-xs ${bet.profit > 0 ? 'text-green-400' : bet.profit < 0 ? 'text-red-400' : 'text-slate-500'}`}>
                            {bet.profit > 0 ? '+' : ''}{bet.profit}
                          </td>
                          <td className="p-3">
                            {bet.status === 'accepted' && !bet.cashed_out && (
                              <button
                                onClick={() => handleCashOut(bet.id)}
                                disabled={cashingOut === bet.id}
                                className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-[10px] font-bold rounded-lg border border-yellow-500/30 hover:bg-yellow-500/30 disabled:opacity-50 transition-all"
                              >
                                {cashingOut === bet.id ? '...' : 'Cash Out'}
                              </button>
                            )}
                            {bet.status === 'cashed_out' && (
                              <span className="text-[10px] text-blue-400 font-bold">Cashed: {bet.cashout_amount}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right side: Bet Slip */}
      <div className="w-full lg:w-80 shrink-0">
        <div className="bg-[#0f2d21] rounded-xl border border-white/5 sticky top-20 overflow-hidden">
          <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-black p-3 font-bold text-center">
            <span className="text-sm">Bet Slip</span>
          </div>

          <div className="p-4">
            {!selectedMatch ? (
              <p className="text-sm text-slate-600 text-center py-8">Click odds to add to slip</p>
            ) : (
              <div className="space-y-3 animate-fade-in">
                <div className="bg-white/[0.03] p-3 rounded-lg border border-white/5 text-sm">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs">{getSportConfig(selectedMatch.sport).icon}</span>
                    <span className={`text-[10px] font-bold ${getSportConfig(selectedMatch.sport).accent}`}>{getSportConfig(selectedMatch.sport).label}</span>
                  </div>
                  <p className="font-bold text-white text-sm">{selection === 'home' ? selectedMatch.home_team : selection === 'away' ? selectedMatch.away_team : 'Draw'}</p>
                  <p className="text-slate-500 text-[11px]">{selectedMatch.home_team} vs {selectedMatch.away_team}</p>
                  <div className="flex justify-between items-center mt-2 pt-2 border-t border-white/5">
                    <span className="text-xs text-slate-500">Odds</span>
                    <span className="font-bold text-green-400 text-lg">{Number(getSelectedOdds()).toFixed(2)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-wider">Bet Amount</label>
                  <input
                    type="number"
                    min="10"
                    value={betAmount}
                    onChange={(e) => setBetAmount(e.target.value)}
                    className="w-full bg-white/[0.03] border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-yellow-500/30 focus:border-yellow-500/30 transition-all placeholder:text-slate-600"
                  />
                </div>

                <div className="flex justify-between items-center pt-1">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Potential Return</span>
                  <span className="text-lg font-black text-green-400">
                    {(!isNaN(parseInt(betAmount, 10)) ? Math.floor(parseInt(betAmount, 10) * getSelectedOdds()) : 0).toLocaleString()}
                  </span>
                </div>

                {message && (
                  <div className={`text-xs p-2.5 rounded-lg font-medium animate-fade-in ${
                    message.type === 'error' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                    message.type === 'success' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                    'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 animate-pulse'
                  }`}>
                    {message.text}
                  </div>
                )}

                <button
                  onClick={handlePlaceBet}
                  disabled={placingBet || !!message?.text?.includes('Waiting')}
                  className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-400 hover:to-emerald-400 disabled:opacity-50 text-black font-bold py-2.5 rounded-lg text-sm transition-all duration-200 btn-press"
                >
                  {placingBet ? 'Processing...' : 'Place Bet'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {pendingCashOut && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={() => setPendingCashOut(null)}>
          <div className="bg-[#111] border border-white/10 rounded-2xl p-6 max-w-sm w-full" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-white mb-2">Confirm Cash Out</h3>
            <p className="text-slate-400 text-sm mb-4">You will receive <span className="text-yellow-400 font-bold">{pendingCashOut.amount.toLocaleString()} Coins</span> for this bet.</p>
            <div className="flex gap-3">
              <button onClick={() => setPendingCashOut(null)} className="flex-1 bg-white/5 hover:bg-white/10 text-white py-2.5 rounded-lg text-sm font-bold transition-all">
                Cancel
              </button>
              <button onClick={confirmCashOut} disabled={cashingOut !== null} className="flex-1 bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 disabled:opacity-50 text-black py-2.5 rounded-lg text-sm font-bold transition-all">
                {cashingOut ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
