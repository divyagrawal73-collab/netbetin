'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/utils/api';

interface HistoryRow {
  id: number;
  betAmount: number;
  result: string;
  profit: number;
  multiplier: number;
  gameData?: {
    risk?: string;
    slotIndex?: number;
  };
  createdAt: string;
}

const ROWS = 8;
const SLOTS = 9;

const MULTIPLIER_TABLES: Record<string, number[]> = {
  low: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
  medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
  high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
};

export default function PlinkoGame() {
  const [balance, setBalance] = useState<number | null>(null);
  const [betAmount, setBetAmount] = useState('100');
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');

  const [dropping, setDropping] = useState(false);
  const [ballPosition, setBallPosition] = useState<number | null>(null);
  const [lastResult, setLastResult] = useState<{ slotIndex: number; multiplier: number; profit: number } | null>(null);

  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  const betNum = parseInt(betAmount, 10);

  const fetchBalance = async () => {
    try {
      const res = await apiFetch('/api/player/me');
      const data = await res.json();
      if (data.success) setBalance(data.data.balance);
    } catch { /* silent */ }
  };

  const fetchHistory = async () => {
    try {
      const res = await apiFetch('/api/casino/plinko/history');
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch { /* silent */ }
  };

  useEffect(() => {
    fetchBalance();
    fetchHistory();
  }, []);

  const handleDrop = async () => {
    setError('');
    setLastResult(null);
    setBallPosition(null);

    const bet = parseInt(betAmount, 10);
    if (isNaN(bet) || bet <= 0) {
      setError('Enter a valid bet amount.');
      return;
    }

    setDropping(true);

    try {
      const res = await apiFetch('/api/casino/plinko/drop', {
        method: 'POST',
        body: JSON.stringify({ betAmount: bet, risk }),
      });
      const data = await res.json();

      if (data.success) {
        const finalSlot = data.data.slotIndex;
        const path = generatePath(finalSlot);

        for (let i = 0; i < path.length; i++) {
          await new Promise(resolve => setTimeout(resolve, 100));
          setBallPosition(path[i]);
        }

        await new Promise(resolve => setTimeout(resolve, 200));
        setBallPosition(finalSlot);
        setLastResult({
          slotIndex: finalSlot,
          multiplier: data.data.multiplier,
          profit: data.data.profit,
        });
        setBalance(data.data.balance);
        fetchHistory();
      } else {
        setError(data.message || 'Failed to drop ball.');
      }
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setDropping(false);
    }
  };

  const generatePath = (finalSlot: number): number[] => {
    const path: number[] = [];
    let position = 4;

    for (let row = 0; row < ROWS; row++) {
      const targetOffset = finalSlot - 4;
      const progress = (row + 1) / ROWS;
      const shouldGoRight = Math.random() < (0.5 + targetOffset * 0.1 * progress);
      position += shouldGoRight ? 1 : -1;
      position = Math.max(0, Math.min(SLOTS - 1, position));
      path.push(position);
    }

    return path;
  };

  const getSlotColor = (index: number) => {
    const multipliers = MULTIPLIER_TABLES[risk];
    const mult = multipliers[index];

    if (lastResult?.slotIndex === index) {
      return 'bg-yellow-400 border-yellow-500 scale-110 shadow-lg shadow-yellow-500/30';
    }

    if (mult >= 10) return 'bg-purple-500/80 border-purple-400/50';
    if (mult >= 3) return 'bg-blue-500/80 border-blue-400/50';
    if (mult >= 1) return 'bg-green-500/80 border-green-400/50';
    return 'bg-red-500/80 border-red-400/50';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-600">
            Plinko
          </h1>
          <p className="text-sm text-green-200/50 font-medium">Drop the ball, win big</p>
        </div>
        <div className="text-right bg-[#0f2d21] px-5 py-2.5 rounded-xl shadow-lg border border-white/10">
          <p className="text-[10px] text-green-200/50 uppercase tracking-widest font-bold mb-1">Balance</p>
          <p className="text-2xl font-bold text-white tracking-tight">
            {balance !== null ? balance.toLocaleString() : '—'} <span className="text-base font-medium text-green-200/50">Coins</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Main Game Interface */}
        <div className="lg:col-span-2 bg-[#0a1f17] rounded-2xl shadow-2xl border border-white/10/50 overflow-hidden flex flex-col">

          {/* Plinko Board */}
          <div className="p-8 flex flex-col items-center">
            {/* Ball Drop Point */}
            <div className="relative w-full max-w-md mb-4">
              <div className="flex justify-center">
                <div className={`w-6 h-6 rounded-full bg-yellow-400 border-2 border-yellow-500 shadow-lg shadow-yellow-500/30 transition-all duration-100 ${
                  dropping ? 'animate-bounce' : ''
                }`}>
                  {dropping && ballPosition !== null && (
                    <div className="absolute inset-0 bg-yellow-300 rounded-full animate-ping opacity-50"></div>
                  )}
                </div>
              </div>
            </div>

            {/* Pegs Grid */}
            <div className="relative w-full max-w-md">
              {Array.from({ length: ROWS }).map((_, row) => (
                <div key={row} className="flex justify-center mb-2" style={{ paddingLeft: `${(row * 12)}px` }}>
                  {Array.from({ length: row + 3 }).map((_, peg) => {
                    const isActive = ballPosition !== null &&
                      dropping &&
                      Math.abs(ballPosition - (peg + (SLOTS - row - 3) / 2)) < 1;

                    return (
                      <div
                        key={peg}
                        className={`w-3 h-3 rounded-full mx-1 transition-all duration-100 ${
                          isActive
                            ? 'bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.8)]'
                            : 'bg-[#122a1e]'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Multiplier Slots */}
            <div className="flex justify-center gap-1 mt-4 w-full max-w-md">
              {MULTIPLIER_TABLES[risk].map((mult, index) => (
                <div
                  key={index}
                  className={`flex-1 py-2 rounded text-center text-xs font-black text-white border-2 transition-all duration-300 ${getSlotColor(index)}`}
                >
                  {mult}×
                </div>
              ))}
            </div>
          </div>

          {/* Result Display */}
          {lastResult && (
            <div className={`px-6 py-4 text-center animate-fade-in ${
              lastResult.profit >= 0 ? 'bg-green-500/10' : 'bg-red-500/10'
            }`}>
              <p className={`text-2xl font-black ${
                lastResult.profit >= 0 ? 'text-green-400' : 'text-red-400'
              }`}>
                {lastResult.profit >= 0 ? '+' : ''}{lastResult.profit.toLocaleString()} Coins
              </p>
              <p className="text-sm text-green-200/60">
                Landed on {lastResult.multiplier}× slot
              </p>
            </div>
          )}

          {/* Controls */}
          <div className="p-6 bg-[#0f2d21]/50 space-y-4 border-t border-white/10/50">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Bet Amount */}
              <div>
                <label className="block text-sm font-bold text-green-200/60 mb-2">Bet Amount</label>
                <div className="relative">
                  <input
                    type="number"
                    min="10"
                    max="100000"
                    value={betAmount}
                    onChange={(e) => setBetAmount(e.target.value)}
                    className="w-full bg-[#0f2d21] border border-white/15 text-white rounded-lg pl-4 pr-16 py-3 font-semibold focus:ring-2 focus:ring-[#00d46a] focus:border-transparent transition-all"
                    placeholder="100"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-1">
                    <button onClick={() => setBetAmount(Math.max(10, Math.floor(parseInt(betAmount || '0') / 2)).toString())} className="px-2 py-1 bg-[#0f2d21] hover:bg-[#122a1e] rounded text-xs font-bold text-green-100 transition-colors">/2</button>
                    <button onClick={() => setBetAmount(Math.min(100000, parseInt(betAmount || '0') * 2).toString())} className="px-2 py-1 bg-[#0f2d21] hover:bg-[#122a1e] rounded text-xs font-bold text-green-100 transition-colors">x2</button>
                  </div>
                </div>
              </div>

              {/* Risk Level */}
              <div>
                <label className="block text-sm font-bold text-green-200/60 mb-2">Risk Level</label>
                <div className="grid grid-cols-3 gap-1 bg-[#0f2d21] p-1 rounded-lg border border-white/10">
                  {(['low', 'medium', 'high'] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setRisk(level)}
                      className={`py-2 rounded-md text-sm font-bold capitalize transition-all ${
                        risk === level
                          ? level === 'low' ? 'bg-green-500 text-white shadow-lg shadow-green-500/20'
                            : level === 'medium' ? 'bg-yellow-500 text-white shadow-lg shadow-yellow-500/20'
                            : 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                          : 'text-green-200/60 hover:text-white'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-3 rounded-lg animate-fade-in">
                {error}
              </div>
            )}

            <button
              onClick={handleDrop}
              disabled={dropping}
              className={`w-full py-4 rounded-xl text-lg font-black text-white uppercase tracking-wider transition-all duration-200 btn-press ${
                dropping
                  ? 'bg-[#122a1e] cursor-not-allowed'
                  : 'bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 hover:shadow-lg hover:shadow-cyan-500/25 hover:-translate-y-0.5 active:translate-y-0'
              }`}
            >
              {dropping ? 'Dropping...' : 'Drop Ball'}
            </button>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">

          {/* Multiplier Table */}
          <div className="bg-[#0a1f17] rounded-2xl border border-white/10/50 p-5">
            <h3 className="font-bold text-white mb-4">Multiplier Table</h3>
            <div className="space-y-2">
              {MULTIPLIER_TABLES[risk].map((mult, index) => (
                <div key={index} className="flex justify-between items-center text-sm">
                  <span className="text-green-200/60">Slot {index + 1}</span>
                  <span className={`font-bold ${mult >= 3 ? 'text-green-400' : mult >= 1 ? 'text-white' : 'text-red-400'}`}>
                    {mult}×
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* How to Play */}
          <div className="bg-[#0a1f17] rounded-2xl border border-white/10/50 overflow-hidden">
            <button
              onClick={() => setShowHowToPlay(!showHowToPlay)}
              className="w-full flex justify-between items-center p-5 bg-[#0f2d21]/50 hover:bg-[#0f2d21] transition-colors"
            >
              <h3 className="font-bold text-white">How to Play</h3>
              <svg className={`w-5 h-5 text-green-200/60 transform transition-transform ${showHowToPlay ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>

            {showHowToPlay && (
              <div className="p-5 text-sm text-green-200/60 space-y-3 border-t border-white/10/50 leading-relaxed animate-fade-in">
                <p>Choose your bet amount and risk level, then drop the ball!</p>
                <p>The ball bounces through pegs and lands in a multiplier slot.</p>
                <p><strong className="text-green-400">Center slots</strong> have lower multipliers but higher chance.</p>
                <p><strong className="text-purple-400">Edge slots</strong> have higher multipliers but lower chance.</p>
                <p><strong className="text-white">Higher risk</strong> = bigger potential wins (and bigger losses).</p>
                <p className="text-xs text-green-200/50 pt-2 border-t border-white/10/50">House Edge: 1%</p>
              </div>
            )}
          </div>

          {/* History */}
          <div className="bg-[#0a1f17] rounded-2xl border border-white/10/50 p-5">
            <h3 className="font-bold text-white mb-4 flex items-center justify-between">
              Recent Plays
              <span className="text-xs bg-[#0f2d21] text-green-200/60 px-2 py-1 rounded-full">{history.length}</span>
            </h3>

            {history.length === 0 ? (
              <p className="text-sm text-green-200/50 text-center py-8 italic">No games played yet.</p>
            ) : (
              <div className="space-y-2">
                {history.slice(0, 5).map((row, i) => (
                  <div key={row.id} className="flex items-center justify-between p-3 rounded-lg bg-[#0f2d21]/50 border border-white/10/30 hover:bg-[#0f2d21] transition-all animate-fade-in-up" style={{ animationDelay: `${i * 50}ms` }}>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`w-2 h-2 rounded-full ${row.result === 'win' ? 'bg-green-400' : 'bg-red-400'}`}></span>
                        <span className="text-sm font-bold text-white">{row.betAmount} Coins</span>
                      </div>
                      <p className="text-xs text-green-200/50 font-medium capitalize">{row.gameData?.risk || 'medium'} risk</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${row.profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {row.profit >= 0 ? '+' : ''}{row.profit.toLocaleString()}
                      </p>
                      <p className="text-xs text-green-200/50 font-medium">{Number(row.multiplier ?? 0).toFixed(2)}×</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
