'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiFetch } from '@/utils/api';

interface KenoResult {
  picks: number[];
  drawn: number[];
  matches: number;
  multiplier: number;
  result: 'win' | 'loss';
  profit: number;
  balance: number;
}

interface HistoryRow {
  id: number;
  betAmount: number;
  result: string;
  profit: number;
  multiplier: number;
  picks: number[];
  drawn: number[];
  matches: number;
  createdAt: string;
}

const PAYOUT_TABLE: Record<number, Record<number, number>> = {
  1:  { 1: 3.8 },
  2:  { 2: 2.5, 3: 6 },
  3:  { 3: 2.2, 4: 5, 5: 25 },
  4:  { 4: 2, 5: 4, 6: 12, 7: 60 },
  5:  { 5: 2, 6: 4, 7: 10, 8: 30, 9: 150 },
  6:  { 6: 2, 7: 3.5, 8: 8, 9: 25, 10: 100 },
  7:  { 7: 2, 8: 3, 9: 7, 10: 20 },
  8:  { 8: 2, 9: 3, 10: 6 },
  9:  { 9: 2, 10: 3 },
  10: { 10: 2 },
};

export default function KenoGame() {
  const [balance, setBalance] = useState<number | null>(null);
  const [betAmount, setBetAmount] = useState('100');
  const [selectedPicks, setSelectedPicks] = useState<number[]>([]);
  const [drawnNumbers, setDrawnNumbers] = useState<number[]>([]);
  const [lastResult, setLastResult] = useState<KenoResult | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [resultAnimation, setResultAnimation] = useState('');
  const [animatingDraw, setAnimatingDraw] = useState<number[]>([]);

  const fetchBalance = async () => {
    try {
      const res = await apiFetch('/api/player/me');
      const data = await res.json();
      if (data.success) setBalance(data.data.balance);
    } catch {}
  };

  const fetchHistory = async () => {
    try {
      const res = await apiFetch('/api/casino/keno/history');
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch {}
  };

  useEffect(() => {
    fetchBalance();
    fetchHistory();
  }, []);

  const togglePick = (num: number) => {
    if (playing) return;
    setSelectedPicks(prev =>
      prev.includes(num) ? prev.filter(p => p !== num) : prev.length < 10 ? [...prev, num] : prev
    );
    setLastResult(null);
    setDrawnNumbers([]);
    setResultAnimation('');
  };

  const quickPick = (count: number) => {
    if (playing) return;
    const pool = Array.from({ length: 40 }, (_, i) => i + 1);
    const picks: number[] = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picks.push(pool[idx]);
      pool.splice(idx, 1);
    }
    setSelectedPicks(picks.sort((a, b) => a - b));
    setLastResult(null);
    setDrawnNumbers([]);
  };

  const play = async () => {
    if (selectedPicks.length === 0) {
      setError('Select at least 1 number.');
      return;
    }
    const betNum = parseInt(betAmount, 10);
    if (isNaN(betNum) || betNum < 10 || betNum > 100000) {
      setError('Bet must be 10-100,000.');
      return;
    }

    setError('');
    setPlaying(true);
    setDrawnNumbers([]);
    setAnimatingDraw([]);
    setResultAnimation('');

    try {
      const res = await apiFetch('/api/casino/keno', {
        method: 'POST',
        body: JSON.stringify({ picks: selectedPicks, betAmount: betNum }),
      });
      const data = await res.json();

      if (!data.success) {
        setError(data.message);
        setPlaying(false);
        return;
      }

      // Animate drawn numbers one by one
      const drawn = data.data.drawn;
      for (let i = 0; i < drawn.length; i++) {
        await new Promise(r => setTimeout(r, 200));
        setAnimatingDraw(prev => [...prev, drawn[i]]);
      }

      setDrawnNumbers(drawn);
      setLastResult(data.data);
      setBalance(data.data.balance);
      setResultAnimation(data.data.result === 'win' ? 'win' : 'lose');
      fetchHistory();
    } catch {
      setError('Failed to play.');
    } finally {
      setPlaying(false);
    }
  };

  const getNumberState = (num: number): 'selected' | 'drawn' | 'match' | 'none' => {
    if (lastResult) {
      if (lastResult.picks.includes(num) && lastResult.drawn.includes(num)) return 'match';
      if (lastResult.drawn.includes(num)) return 'drawn';
      if (lastResult.picks.includes(num)) return 'selected';
    }
    if (selectedPicks.includes(num)) return 'selected';
    return 'none';
  };

  const betNum = parseInt(betAmount, 10);
  const potentialWin = !isNaN(betNum) && betNum > 0 && selectedPicks.length > 0
    ? Math.floor(betNum * (PAYOUT_TABLE[selectedPicks.length]?.[selectedPicks.length] || 1))
    : null;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Keno</h1>
          <p className="text-slate-400 text-sm">Pick 1-10 numbers, match the draw</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Balance</p>
          <p className="text-xl font-bold text-[#00d46a]">{balance !== null ? balance.toLocaleString() : '...'}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Main Game */}
        <div className="lg:col-span-2 space-y-4">
          {/* Number Grid */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-4">
            <div className="grid grid-cols-8 gap-2">
              {Array.from({ length: 40 }, (_, i) => i + 1).map(num => {
                const state = getNumberState(num);
                return (
                  <button
                    key={num}
                    onClick={() => togglePick(num)}
                    disabled={playing}
                    className={`
                      aspect-square rounded-lg font-bold text-sm transition-all duration-200
                      ${state === 'match' ? 'bg-yellow-500 text-black scale-110 shadow-lg shadow-yellow-500/30' : ''}
                      ${state === 'drawn' && !lastResult?.picks.includes(num) ? 'bg-red-500/30 text-red-400 border border-red-500/30' : ''}
                      ${state === 'selected' && !lastResult ? 'bg-[#00d46a] text-black scale-105' : ''}
                      ${state === 'selected' && lastResult ? 'bg-[#00d46a]/20 text-[#00d46a] border border-[#00d46a]/30' : ''}
                      ${state === 'none' ? 'bg-[#0a1f17] text-slate-400 hover:bg-[#122a1e] hover:text-white border border-white/5' : ''}
                      ${playing ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}
                    `}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controls */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex-1 min-w-[120px]">
                <label className="text-xs text-slate-500 uppercase tracking-wide block mb-1">Bet Amount</label>
                <input
                  type="number"
                  value={betAmount}
                  onChange={e => setBetAmount(e.target.value)}
                  disabled={playing}
                  className="w-full bg-[#0a1f17] border border-white/10 rounded-lg px-3 py-2 text-white font-bold focus:outline-none focus:border-[#00d46a]/50"
                  min={10}
                  max={100000}
                />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setBetAmount(String(Math.floor(parseInt(betAmount || '0', 10) / 2)))} disabled={playing} className="px-3 py-2 bg-[#0a1f17] border border-white/10 rounded-lg text-slate-400 text-xs font-bold hover:border-white/20">/2</button>
                <button onClick={() => setBetAmount(String(Math.floor(parseInt(betAmount || '0', 10) * 2)))} disabled={playing} className="px-3 py-2 bg-[#0a1f17] border border-white/10 rounded-lg text-slate-400 text-xs font-bold hover:border-white/20">x2</button>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-500">Quick Pick:</span>
              {[1, 2, 3, 5, 10].map(n => (
                <button key={n} onClick={() => quickPick(n)} disabled={playing} className="px-3 py-1 bg-[#0a1f17] border border-white/10 rounded-lg text-slate-400 text-xs hover:border-[#00d46a]/30 hover:text-[#00d46a]">
                  {n}
                </button>
              ))}
              <button onClick={() => { setSelectedPicks([]); setLastResult(null); setDrawnNumbers([]); }} disabled={playing} className="px-3 py-1 bg-[#0a1f17] border border-white/10 rounded-lg text-red-400 text-xs hover:border-red-500/30">
                Clear
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-400">
                <span className="font-bold text-white">{selectedPicks.length}</span> numbers selected
                {potentialWin && <span className="ml-2">Potential win: <span className="text-[#00d46a] font-bold">{potentialWin.toLocaleString()}</span></span>}
              </div>
              <button
                onClick={play}
                disabled={playing || selectedPicks.length === 0}
                className="px-8 py-3 bg-[#00d46a] text-black font-extrabold rounded-xl hover:bg-[#00d46a]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {playing ? 'Drawing...' : 'Play'}
              </button>
            </div>

            {error && <p className="text-red-400 text-sm">{error}</p>}

            {lastResult && (
              <div className={`p-4 rounded-xl border ${resultAnimation === 'win' ? 'bg-[#00d46a]/10 border-[#00d46a]/30' : 'bg-red-500/10 border-red-500/30'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className={`text-2xl font-extrabold ${resultAnimation === 'win' ? 'text-[#00d46a]' : 'text-red-400'}`}>
                      {resultAnimation === 'win' ? 'WIN!' : 'NO MATCH'}
                    </p>
                    <p className="text-slate-400 text-sm">
                      {lastResult.matches} match{lastResult.matches !== 1 ? 'es' : ''} | Multiplier: {lastResult.multiplier}x
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-xl font-bold ${lastResult.profit >= 0 ? 'text-[#00d46a]' : 'text-red-400'}`}>
                      {lastResult.profit >= 0 ? '+' : ''}{lastResult.profit.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* History */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-4">
            <h3 className="text-sm font-bold text-white mb-3 uppercase tracking-wide">History</h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {history.length === 0 && <p className="text-slate-500 text-xs">No games yet</p>}
              {history.map((row) => (
                <div key={row.id} className="flex items-center justify-between text-xs py-2 border-b border-white/5 last:border-0">
                  <div>
                    <span className={row.result === 'win' ? 'text-[#00d46a]' : 'text-red-400'}>
                      {row.matches ?? 0} matches
                    </span>
                    <span className="text-slate-500 ml-2">{row.betAmount}</span>
                  </div>
                  <span className={row.profit >= 0 ? 'text-[#00d46a]' : 'text-red-400'}>
                    {row.profit >= 0 ? '+' : ''}{row.profit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* How to Play */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl overflow-hidden">
            <button onClick={() => setShowHowToPlay(!showHowToPlay)} className="w-full p-4 text-left flex items-center justify-between hover:bg-white/5 transition-colors">
              <span className="text-sm font-bold text-white uppercase tracking-wide">How to Play</span>
              <span className="text-slate-500">{showHowToPlay ? '−' : '+'}</span>
            </button>
            {showHowToPlay && (
              <div className="px-4 pb-4 text-sm text-slate-400 space-y-2">
                <p>1. Pick 1-10 numbers from the 40-number grid.</p>
                <p>2. Click Play to draw 10 random numbers.</p>
                <p>3. Match numbers to win. More matches = bigger multiplier.</p>
                <p className="text-xs text-slate-500">House edge: 1%</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
