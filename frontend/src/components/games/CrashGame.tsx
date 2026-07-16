'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { apiFetch } from '@/utils/api';

interface HistoryRow {
  id: number;
  betAmount: number;
  result: string;
  profit: number;
  multiplier: number;
  gameData?: {
    crashPoint?: number;
    cashedOutAt?: number;
  };
  createdAt: string;
}

export default function CrashGame() {
  const [balance, setBalance] = useState<number | null>(null);
  const [betAmount, setBetAmount] = useState('100');

  const [gameActive, setGameActive] = useState(false);
  const [currentMultiplier, setCurrentMultiplier] = useState(1.00);
  const [crashPoint, setCrashPoint] = useState<number | null>(null);
  const [gameResult, setGameResult] = useState<'win' | 'loss' | null>(null);
  const [resultMessage, setResultMessage] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  const multiplierRef = useRef(1.00);
  const gameStartTime = useRef<number>(0);
  const animationFrame = useRef<number>(0);
  const hasCashedOut = useRef(false);
  const hasCrashed = useRef(false);

  const betNum = parseInt(betAmount, 10);
  const potentialWin = !isNaN(betNum) && betNum > 0 ? Math.floor(betNum * currentMultiplier) : null;

  const fetchBalance = useCallback(async () => {
    try {
      const res = await apiFetch('/api/player/me');
      const data = await res.json();
      if (data.success) setBalance(data.data.balance);
    } catch { /* silent */ }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await apiFetch('/api/casino/crash/history');
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchBalance();
    fetchHistory();
  }, []);

  useEffect(() => {
    if (!gameActive) return;

    const animate = () => {
      const elapsed = (Date.now() - gameStartTime.current) / 1000;
      const newMultiplier = 1 + Math.pow(elapsed, 1.5) / 10;
      const rounded = Math.round(newMultiplier * 100) / 100;

      multiplierRef.current = rounded;
      setCurrentMultiplier(rounded);

      animationFrame.current = requestAnimationFrame(animate);
    };

    animationFrame.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrame.current) {
        cancelAnimationFrame(animationFrame.current);
      }
    };
  }, [gameActive]);

  const handleStartGame = async () => {
    setError('');
    setGameResult(null);
    setResultMessage('');
    setCrashPoint(null);
    setCurrentMultiplier(1.00);
    multiplierRef.current = 1.00;
    hasCashedOut.current = false;
    hasCrashed.current = false;

    const bet = parseInt(betAmount, 10);
    if (isNaN(bet) || bet <= 0) {
      setError('Enter a valid bet amount.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/crash/start', {
        method: 'POST',
        body: JSON.stringify({ betAmount: bet }),
      });
      const data = await res.json();

      if (data.success) {
        setGameActive(true);
        setBalance(data.data.balance);
        gameStartTime.current = Date.now();
      } else {
        setError(data.message || 'Failed to start game.');
      }
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCashOut = async () => {
    if (!gameActive || hasCashedOut.current || hasCrashed.current) return;

    hasCashedOut.current = true;

    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/crash/cashout', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await res.json();

      if (data.success) {
        setGameResult(data.data.result);
        if (data.data.crashPoint) setCrashPoint(data.data.crashPoint);

        if (data.data.result === 'win') {
          setBalance(data.data.balance);
          setResultMessage(`Cashed out at ${data.data.cashedOutAt}×! Won ${data.data.profit.toLocaleString()} Coins!`);
        } else {
          setResultMessage(data.data.message || 'Crashed before you could cash out!');
        }

        setGameActive(false);
        fetchHistory();
      } else {
        hasCashedOut.current = false;
        setError(data.message || 'Failed to cash out.');
      }
    } catch {
      hasCashedOut.current = false;
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  // Poll game state to detect server-side crash
  useEffect(() => {
    if (!gameActive || hasCashedOut.current || hasCrashed.current) return;

    const pollInterval = setInterval(async () => {
      try {
        const res = await apiFetch('/api/casino/crash/state');
        const data = await res.json();

        if (data.success && data.data) {
          if (data.data.crashed) {
            // Server detected crash - game is over
            if (!hasCrashed.current && !hasCashedOut.current) {
              hasCrashed.current = true;
              setGameActive(false);
              setCrashPoint(data.data.crashPoint);
              setGameResult('loss');
              setResultMessage(`Crashed at ${data.data.crashPoint}×! You lost your bet.`);
              fetchHistory();
              fetchBalance();
            }
          } else if (data.data.currentMultiplier) {
            // Update multiplier from server to stay in sync
            const serverMultiplier = data.data.currentMultiplier;
            if (serverMultiplier > multiplierRef.current) {
              multiplierRef.current = serverMultiplier;
              setCurrentMultiplier(serverMultiplier);
            }
          }
        }
      } catch { /* silent */ }
    }, 500);

    return () => clearInterval(pollInterval);
  }, [gameActive, fetchHistory, fetchBalance]);

  const getMultiplierColor = () => {
    if (gameResult === 'win') return 'text-green-400';
    if (gameResult === 'loss') return 'text-red-400';
    if (currentMultiplier >= 10) return 'text-yellow-400';
    if (currentMultiplier >= 5) return 'text-orange-400';
    return 'text-white';
  };

  const getMultiplierGlow = () => {
    if (gameResult === 'win') return 'drop-shadow-[0_0_30px_rgba(74,222,128,0.5)]';
    if (gameResult === 'loss') return 'drop-shadow-[0_0_30px_rgba(248,113,113,0.5)]';
    if (currentMultiplier >= 10) return 'drop-shadow-[0_0_25px_rgba(250,204,21,0.4)]';
    if (currentMultiplier >= 5) return 'drop-shadow-[0_0_25px_rgba(249,115,22,0.4)]';
    return 'drop-shadow-[0_0_20px_rgba(255,255,255,0.2)]';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-600">
            Crash
          </h1>
          <p className="text-sm text-green-200/50 font-medium">Cash out before it crashes</p>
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

          {/* Multiplier Display Area */}
          <div className="p-16 text-center relative overflow-hidden flex-shrink-0 min-h-[300px] flex flex-col items-center justify-center">
            <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full mix-blend-screen filter blur-[120px] transition-all duration-500 ${
              gameResult === 'win' ? 'bg-green-500 opacity-30' :
              gameResult === 'loss' ? 'bg-red-500 opacity-30' :
              currentMultiplier >= 10 ? 'bg-yellow-500 opacity-25' :
              currentMultiplier >= 5 ? 'bg-orange-500 opacity-20' :
              'bg-white opacity-5'
            }`}></div>

            <p className="text-sm font-bold tracking-widest text-green-200/60 uppercase mb-6 relative z-10">
              {gameActive ? 'In Progress...' : (gameResult === 'win' ? 'Cashed Out!' : gameResult === 'loss' ? 'Crashed!' : 'Ready to Play')}
            </p>

            <div className="relative inline-block z-10">
              <span className={`text-9xl font-black tracking-tighter transition-colors duration-200 ${getMultiplierColor()} ${getMultiplierGlow()}`}>
                {currentMultiplier.toFixed(2)}×
              </span>
            </div>

            <div className="h-10 mt-8 relative z-10">
              {gameActive && !gameResult && (
                <span className="text-xl font-bold text-slate-300 animate-pulse">
                  Potential: {potentialWin?.toLocaleString()} Coins
                </span>
              )}
              {gameResult && (
                <span className={`text-2xl font-black animate-bounce-in ${
                  gameResult === 'win' ? 'text-green-400' : 'text-red-400'
                }`}>
                  {resultMessage}
                </span>
              )}
            </div>
          </div>

          {/* Controls Area */}
          <div className="p-8 space-y-6 bg-[#0f2d21]/50 border-t border-white/10/50">
            {/* Bet Info Bar */}
            <div className="flex bg-[#0f2d21] rounded-xl border border-white/10 overflow-hidden">
              <div className="flex-1 p-4 text-center border-r border-white/10">
                <p className="text-[10px] text-green-200/50 font-bold uppercase tracking-wider mb-1">Your Bet</p>
                <p className="text-lg font-black text-white">{gameActive ? betNum.toLocaleString() : betAmount}</p>
              </div>
              <div className="flex-1 p-4 text-center border-r border-white/10">
                <p className="text-[10px] text-green-200/50 font-bold uppercase tracking-wider mb-1">Current Multiplier</p>
                <p className={`text-lg font-black ${getMultiplierColor()}`}>{currentMultiplier.toFixed(2)}×</p>
              </div>
              <div className="flex-1 p-4 text-center">
                <p className="text-[10px] text-green-200/50 font-bold uppercase tracking-wider mb-1">Potential Win</p>
                <p className="text-lg font-black text-green-400">{gameActive ? potentialWin?.toLocaleString() : '—'}</p>
              </div>
            </div>

            {/* Bet Amount Input */}
            {!gameActive && !gameResult && (
              <div className="max-w-xs">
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
                    <button onClick={() => setBetAmount(Math.max(10, Math.floor(parseInt(betAmount || '0') / 2)).toString())} className="px-2 py-1 bg-[#0f2d21] hover:bg-[#122a1e] rounded text-xs font-bold text-slate-300 transition-colors">/2</button>
                    <button onClick={() => setBetAmount(Math.min(100000, parseInt(betAmount || '0') * 2).toString())} className="px-2 py-1 bg-[#0f2d21] hover:bg-[#122a1e] rounded text-xs font-bold text-slate-300 transition-colors">x2</button>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-3 rounded-lg animate-fade-in">
                {error}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-4">
              {!gameActive && !gameResult && (
                <button
                  onClick={handleStartGame}
                  disabled={loading}
                  className={`flex-1 py-4 rounded-xl text-lg font-black text-white uppercase tracking-wider transition-all duration-200 btn-press ${
                    loading
                      ? 'bg-slate-600 cursor-not-allowed'
                      : 'bg-gradient-to-r from-red-500 to-orange-600 hover:from-red-400 hover:to-orange-500 hover:shadow-lg hover:shadow-red-500/25 hover:-translate-y-0.5 active:translate-y-0'
                  }`}
                >
                  {loading ? 'Starting...' : 'Place Bet & Start'}
                </button>
              )}

              {gameActive && (
                <button
                  onClick={handleCashOut}
                  disabled={loading || hasCashedOut.current}
                  className={`flex-1 py-4 rounded-xl text-lg font-black uppercase tracking-wider transition-all duration-200 btn-press ${
                    hasCashedOut.current
                      ? 'bg-[#0f2d21] text-green-200/50 cursor-not-allowed'
                      : 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 text-white hover:shadow-lg hover:shadow-green-500/25 hover:-translate-y-0.5 active:translate-y-0 animate-pulse'
                  }`}
                >
                  {loading ? 'Processing...' : `Cash Out ${potentialWin?.toLocaleString() || 0} Coins`}
                </button>
              )}

              {gameResult && (
                <button
                  onClick={() => {
                    setGameResult(null);
                    setResultMessage('');
                    setCrashPoint(null);
                    setCurrentMultiplier(1.00);
                    multiplierRef.current = 1.00;
                    hasCashedOut.current = false;
                    hasCrashed.current = false;
                  }}
                  className="flex-1 py-4 rounded-xl text-lg font-black text-white uppercase tracking-wider bg-gradient-to-r from-red-500 to-orange-600 hover:from-red-400 hover:to-orange-500 transition-all duration-200 btn-press"
                >
                  Play Again
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">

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
                <p>Place a bet and watch the multiplier increase from 1.00×</p>
                <p>The multiplier can <strong className="text-red-400">crash</strong> at any moment!</p>
                <p><strong className="text-green-400">Cash out</strong> before the crash to lock in your winnings.</p>
                <p>The longer you wait, the higher the reward - but the risk increases too!</p>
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
                      <p className="text-xs text-green-200/50 font-medium">
                        {row.result === 'win' ? `Cashed at ${row.gameData?.cashedOutAt?.toFixed(2)}×` : `Crashed at ${row.gameData?.crashPoint?.toFixed(2)}×`}
                      </p>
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
