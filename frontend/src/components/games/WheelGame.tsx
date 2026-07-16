'use client';

import { useEffect, useState, useRef } from 'react';
import { apiFetch } from '@/utils/api';

interface WheelSegment {
  multiplier: number;
  color: string;
  label: string;
}

interface WheelResult {
  risk: string;
  segmentIndex: number;
  multiplier: number;
  color: string;
  label: string;
  segments: WheelSegment[];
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
  risk: string;
  createdAt: string;
}

const RISK_SEGMENTS: Record<string, WheelSegment[]> = {
  low: [
    { multiplier: 1.2, color: '#22c55e', label: '1.2x' },
    { multiplier: 1.2, color: '#22c55e', label: '1.2x' },
    { multiplier: 1.2, color: '#22c55e', label: '1.2x' },
    { multiplier: 1.5, color: '#3b82f6', label: '1.5x' },
    { multiplier: 1.5, color: '#3b82f6', label: '1.5x' },
    { multiplier: 2, color: '#eab308', label: '2x' },
    { multiplier: 3, color: '#f97316', label: '3x' },
    { multiplier: 5, color: '#ef4444', label: '5x' },
  ],
  medium: [
    { multiplier: 1.2, color: '#22c55e', label: '1.2x' },
    { multiplier: 1.2, color: '#22c55e', label: '1.2x' },
    { multiplier: 1.5, color: '#3b82f6', label: '1.5x' },
    { multiplier: 1.5, color: '#3b82f6', label: '1.5x' },
    { multiplier: 2, color: '#eab308', label: '2x' },
    { multiplier: 3, color: '#f97316', label: '3x' },
    { multiplier: 5, color: '#ef4444', label: '5x' },
    { multiplier: 10, color: '#a855f7', label: '10x' },
  ],
  high: [
    { multiplier: 1.2, color: '#22c55e', label: '1.2x' },
    { multiplier: 1.5, color: '#3b82f6', label: '1.5x' },
    { multiplier: 2, color: '#eab308', label: '2x' },
    { multiplier: 2, color: '#eab308', label: '2x' },
    { multiplier: 3, color: '#f97316', label: '3x' },
    { multiplier: 3, color: '#f97316', label: '3x' },
    { multiplier: 5, color: '#ef4444', label: '5x' },
    { multiplier: 10, color: '#a855f7', label: '10x' },
    { multiplier: 20, color: '#ec4899', label: '20x' },
    { multiplier: 50, color: '#facc15', label: '50x' },
  ],
};

export default function WheelGame() {
  const [balance, setBalance] = useState<number | null>(null);
  const [betAmount, setBetAmount] = useState('100');
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');
  const [spinning, setSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<WheelResult | null>(null);
  const [rotation, setRotation] = useState(0);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [resultAnimation, setResultAnimation] = useState('');
  const wheelRef = useRef<HTMLDivElement>(null);

  const segments = RISK_SEGMENTS[risk];
  const segmentAngle = 360 / segments.length;

  const fetchBalance = async () => {
    try {
      const res = await apiFetch('/api/player/me');
      const data = await res.json();
      if (data.success) setBalance(data.data.balance);
    } catch {}
  };

  const fetchHistory = async () => {
    try {
      const res = await apiFetch('/api/casino/wheel/history');
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch {}
  };

  useEffect(() => {
    fetchBalance();
    fetchHistory();
  }, []);

  const spin = async () => {
    const betNum = parseInt(betAmount, 10);
    if (isNaN(betNum) || betNum < 10 || betNum > 100000) {
      setError('Bet must be 10-100,000.');
      return;
    }

    setError('');
    setSpinning(true);
    setLastResult(null);
    setResultAnimation('');

    try {
      const res = await apiFetch('/api/casino/wheel', {
        method: 'POST',
        body: JSON.stringify({ betAmount: betNum, risk }),
      });
      const data = await res.json();

      if (!data.success) {
        setError(data.message);
        setSpinning(false);
        return;
      }

      const result = data.data as WheelResult;
      const resultIdx = result.segmentIndex;

      // Calculate target rotation: multiple full spins + land on segment
      const targetSegmentAngle = resultIdx * segmentAngle + segmentAngle / 2;
      const fullSpins = 5 + Math.floor(Math.random() * 3);
      const targetRotation = rotation + fullSpins * 360 + (360 - targetSegmentAngle);

      setRotation(targetRotation);

      // Wait for animation
      setTimeout(() => {
        setLastResult(result);
        setBalance(result.balance);
        setResultAnimation(result.result === 'win' ? 'win' : 'lose');
        setSpinning(false);
        fetchHistory();
      }, 3500);
    } catch {
      setError('Failed to spin.');
      setSpinning(false);
    }
  };

  const betNum = parseInt(betAmount, 10);
  const maxMultiplier = Math.max(...segments.map(s => s.multiplier));
  const potentialWin = !isNaN(betNum) && betNum > 0 ? Math.floor(betNum * maxMultiplier) : null;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Wheel</h1>
          <p className="text-slate-400 text-sm">Spin the wheel, win multipliers</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Balance</p>
          <p className="text-xl font-bold text-[#00d46a]">{balance !== null ? balance.toLocaleString() : '...'}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Main Game */}
        <div className="lg:col-span-2 space-y-4">
          {/* Wheel Display */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-6 flex flex-col items-center">
            {/* Pointer */}
            <div className="relative w-full max-w-[320px] mb-[-16px] z-10">
              <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-white mx-auto drop-shadow-lg" />
            </div>

            {/* Wheel */}
            <div className="relative w-[300px] h-[300px]">
              <div
                ref={wheelRef}
                className="w-full h-full rounded-full border-4 border-white/20 transition-transform ease-out"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transitionDuration: spinning ? '3.5s' : '0s',
                }}
              >
                <svg viewBox="0 0 200 200" className="w-full h-full">
                  {segments.map((seg, i) => {
                    const startAngle = i * segmentAngle;
                    const endAngle = (i + 1) * segmentAngle;
                    const startRad = (startAngle - 90) * (Math.PI / 180);
                    const endRad = (endAngle - 90) * (Math.PI / 180);
                    const x1 = 100 + 95 * Math.cos(startRad);
                    const y1 = 100 + 95 * Math.sin(startRad);
                    const x2 = 100 + 95 * Math.cos(endRad);
                    const y2 = 100 + 95 * Math.sin(endRad);
                    const largeArc = segmentAngle > 180 ? 1 : 0;
                    const midAngle = ((startAngle + endAngle) / 2 - 90) * (Math.PI / 180);
                    const textX = 100 + 65 * Math.cos(midAngle);
                    const textY = 100 + 65 * Math.sin(midAngle);

                    return (
                      <g key={i}>
                        <path
                          d={`M100,100 L${x1},${y1} A95,95 0 ${largeArc},1 ${x2},${y2} Z`}
                          fill={seg.color}
                          stroke="#0a1f17"
                          strokeWidth="1"
                        />
                        <text
                          x={textX}
                          y={textY}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="white"
                          fontSize="10"
                          fontWeight="bold"
                          transform={`rotate(${(startAngle + endAngle) / 2}, ${textX}, ${textY})`}
                        >
                          {seg.label}
                        </text>
                      </g>
                    );
                  })}
                  {/* Center circle */}
                  <circle cx="100" cy="100" r="25" fill="#0a1f17" stroke="white" strokeWidth="2" />
                  <text x="100" y="100" textAnchor="middle" dominantBaseline="central" fill="white" fontSize="8" fontWeight="bold">
                    SPIN
                  </text>
                </svg>
              </div>
            </div>

            {/* Result Display */}
            {lastResult && (
              <div className={`mt-4 text-center ${resultAnimation === 'win' ? 'animate-pulse' : ''}`}>
                <p className={`text-3xl font-extrabold ${lastResult.multiplier >= 5 ? 'text-yellow-400' : lastResult.multiplier >= 2 ? 'text-[#00d46a]' : 'text-white'}`}>
                  {lastResult.label}
                </p>
                <p className={`text-lg font-bold ${lastResult.profit >= 0 ? 'text-[#00d46a]' : 'text-red-400'}`}>
                  {lastResult.profit >= 0 ? '+' : ''}{lastResult.profit.toLocaleString()}
                </p>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-4 space-y-4">
            {/* Risk Selector */}
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wide block mb-2">Risk Level</label>
              <div className="flex gap-2">
                {(['low', 'medium', 'high'] as const).map(r => (
                  <button
                    key={r}
                    onClick={() => { setRisk(r); setLastResult(null); }}
                    disabled={spinning}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm uppercase transition-all ${
                      risk === r
                        ? r === 'low' ? 'bg-green-500 text-black' : r === 'medium' ? 'bg-yellow-500 text-black' : 'bg-red-500 text-white'
                        : 'bg-[#0a1f17] text-slate-400 border border-white/10 hover:border-white/20'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="text-xs text-slate-500 uppercase tracking-wide block mb-1">Bet Amount</label>
                <input
                  type="number"
                  value={betAmount}
                  onChange={e => setBetAmount(e.target.value)}
                  disabled={spinning}
                  className="w-full bg-[#0a1f17] border border-white/10 rounded-lg px-3 py-2 text-white font-bold focus:outline-none focus:border-[#00d46a]/50"
                  min={10}
                  max={100000}
                />
              </div>
              <div className="flex gap-2 pt-5">
                <button onClick={() => setBetAmount(String(Math.floor(parseInt(betAmount || '0', 10) / 2)))} disabled={spinning} className="px-3 py-2 bg-[#0a1f17] border border-white/10 rounded-lg text-slate-400 text-xs font-bold">/2</button>
                <button onClick={() => setBetAmount(String(Math.floor(parseInt(betAmount || '0', 10) * 2)))} disabled={spinning} className="px-3 py-2 bg-[#0a1f17] border border-white/10 rounded-lg text-slate-400 text-xs font-bold">x2</button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-400">
                Max win: <span className="text-[#00d46a] font-bold">{potentialWin ? potentialWin.toLocaleString() : '...'}</span>
              </div>
              <button
                onClick={spin}
                disabled={spinning}
                className="px-8 py-3 bg-[#00d46a] text-black font-extrabold rounded-xl hover:bg-[#00d46a]/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {spinning ? 'Spinning...' : 'Spin'}
              </button>
            </div>

            {error && <p className="text-red-400 text-sm">{error}</p>}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Multiplier Table */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-4">
            <h3 className="text-sm font-bold text-white mb-3 uppercase tracking-wide">Multipliers ({risk})</h3>
            <div className="space-y-1.5">
              {[...segments].reverse().map((seg, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: seg.color }} />
                    <span className="text-slate-400">{seg.label}</span>
                  </div>
                  <span className="text-slate-500">
                    {segments.filter(s => s.multiplier === seg.multiplier).length}/{segments.length}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* History */}
          <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-4">
            <h3 className="text-sm font-bold text-white mb-3 uppercase tracking-wide">History</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {history.length === 0 && <p className="text-slate-500 text-xs">No spins yet</p>}
              {history.map((row) => (
                <div key={row.id} className="flex items-center justify-between text-xs py-2 border-b border-white/5 last:border-0">
                  <div>
                    <span className="text-white font-bold">{row.multiplier}x</span>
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
                <p>1. Select your risk level (low/medium/high).</p>
                <p>2. Enter your bet amount and click Spin.</p>
                <p>3. The wheel spins and lands on a multiplier.</p>
                <p>4. Higher risk = higher potential multipliers.</p>
                <p className="text-xs text-slate-500">House edge: 1%</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
