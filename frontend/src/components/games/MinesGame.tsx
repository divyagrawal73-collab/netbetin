'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/utils/api';

interface GameState {
  betAmount: number;
  minesCount: number;
  revealed: number[];
  gemsFound: number;
  currentMultiplier: number;
  potentialWin: number;
  balance: number;
}

interface HistoryRow {
  id: number;
  betAmount: number;
  result: string;
  profit: number;
  multiplier: number;
  gameData?: {
    minesCount?: number;
    gemsFound?: number;
  };
  createdAt: string;
}

const GRID_SIZE = 25;

export default function MinesGame() {
  const [balance, setBalance] = useState<number | null>(null);
  const [betAmount, setBetAmount] = useState('100');
  const [minesCount, setMinesCount] = useState(3);

  const [gameActive, setGameActive] = useState(false);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [mines, setMines] = useState<number[]>([]);
  const [gemsFound, setGemsFound] = useState(0);
  const [currentMultiplier, setCurrentMultiplier] = useState(1);
  const [hitMine, setHitMine] = useState<number | null>(null);
  const [gameResult, setGameResult] = useState<'win' | 'loss' | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  const betNum = parseInt(betAmount, 10);
  const potentialWin = !isNaN(betNum) && betNum > 0 ? Math.floor(betNum * currentMultiplier) : null;
  const potentialProfit = potentialWin !== null ? potentialWin - betNum : null;

  const fetchBalance = async () => {
    try {
      const res = await apiFetch('/api/player/me');
      const data = await res.json();
      if (data.success) setBalance(data.data.balance);
    } catch { /* silent */ }
  };

  const fetchHistory = async () => {
    try {
      const res = await apiFetch('/api/casino/mines/history');
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch { /* silent */ }
  };

  const fetchGameState = async () => {
    try {
      const res = await apiFetch('/api/casino/mines/state');
      const data = await res.json();
      if (data.success && data.data) {
        setGameActive(true);
        setGameState(data.data);
        setRevealed(data.data.revealed);
        setGemsFound(data.data.gemsFound);
        setCurrentMultiplier(data.data.currentMultiplier);
        setBalance(data.data.balance);
      }
    } catch { /* silent */ }
  };

  useEffect(() => {
    fetchBalance();
    fetchHistory();
    fetchGameState();
  }, []);

  const handleStartGame = async () => {
    setError('');
    setGameResult(null);
    setHitMine(null);
    setRevealed([]);
    setMines([]);
    setGemsFound(0);
    setCurrentMultiplier(1);

    const bet = parseInt(betAmount, 10);
    if (isNaN(bet) || bet <= 0) {
      setError('Enter a valid bet amount.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/mines/start', {
        method: 'POST',
        body: JSON.stringify({ betAmount: bet, mines: minesCount }),
      });
      const data = await res.json();

      if (data.success) {
        setGameActive(true);
        setBalance(data.data.balance);
        setGameState({
          betAmount: bet,
          minesCount: data.data.minesCount,
          revealed: [],
          gemsFound: 0,
          currentMultiplier: 1,
          potentialWin: bet,
          balance: data.data.balance,
        });
      } else {
        setError(data.message || 'Failed to start game.');
      }
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleReveal = async (tile: number) => {
    if (!gameActive || revealed.includes(tile) || gameResult) return;

    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/mines/reveal', {
        method: 'POST',
        body: JSON.stringify({ tile }),
      });
      const data = await res.json();

      if (data.success) {
        if (data.data.result === 'loss') {
          setGameResult('loss');
          setHitMine(data.data.hitMine);
          setMines(data.data.mines);
          setRevealed(data.data.revealed);
          setGameActive(false);
          fetchBalance();
          fetchHistory();
        } else {
          setRevealed(data.data.revealed);
          setGemsFound(data.data.gemsFound);
          setCurrentMultiplier(data.data.currentMultiplier);
        }
      } else {
        setError(data.message || 'Failed to reveal tile.');
      }
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCashOut = async () => {
    if (!gameActive || gemsFound === 0) return;

    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/mines/cashout', {
        method: 'POST',
      });
      const data = await res.json();

      if (data.success) {
        setGameResult('win');
        setMines(data.data.mines);
        setRevealed(data.data.revealed);
        setBalance(data.data.balance);
        setGameActive(false);
        fetchHistory();
      } else {
        setError(data.message || 'Failed to cash out.');
      }
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const getTileContent = (tile: number) => {
    if (gameResult && mines.includes(tile)) {
      return <span className="text-2xl animate-bounce-in">💣</span>;
    }
    if (revealed.includes(tile)) {
      return <span className="text-2xl animate-bounce-in">💎</span>;
    }
    if (hitMine === tile) {
      return <span className="text-2xl animate-pulse">💣</span>;
    }
    return null;
  };

  const getTileStyle = (tile: number) => {
    if (hitMine === tile) {
      return 'bg-red-500/20 border-red-500 animate-pulse';
    }
    if (revealed.includes(tile)) {
      return 'bg-green-500/10 border-green-500/30';
    }
    if (gameResult && mines.includes(tile)) {
      return 'bg-red-500/10 border-red-500/30';
    }
    if (!gameActive && !gameResult) {
      return 'bg-[#0f2d21] border-white/10 cursor-not-allowed';
    }
    return 'bg-[#0f2d21] border-white/15 hover:bg-[#122a1e] hover:border-white/20 cursor-pointer active:scale-95 transition-all duration-150';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500">
            Mines
          </h1>
          <p className="text-sm text-green-200/50 font-medium">Find gems, avoid mines</p>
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

          {/* Game Status Bar */}
          <div className="bg-[#0f2d21] px-6 py-4 flex items-center justify-between border-b border-white/10/50">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-[10px] text-green-200/50 uppercase tracking-wider font-bold">Bet</p>
                <p className="text-lg font-black text-white">{gameState?.betAmount?.toLocaleString() || betAmount}</p>
              </div>
              <div>
                <p className="text-[10px] text-green-200/50 uppercase tracking-wider font-bold">Mines</p>
                <p className="text-lg font-black text-white">{minesCount}</p>
              </div>
              <div>
                <p className="text-[10px] text-green-200/50 uppercase tracking-wider font-bold">Gems</p>
                <p className="text-lg font-black text-green-400">{gemsFound}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-green-200/50 uppercase tracking-wider font-bold">Multiplier</p>
              <p className="text-2xl font-black text-yellow-400">{currentMultiplier.toFixed(2)}×</p>
            </div>
          </div>

          {/* 5x5 Grid */}
          <div className="p-6 bg-gradient-to-br from-slate-800/50 to-slate-900 flex-1 flex items-center justify-center">
            <div className="grid grid-cols-5 gap-2 w-full max-w-md">
              {Array.from({ length: GRID_SIZE }).map((_, tile) => (
                <button
                  key={tile}
                  onClick={() => handleReveal(tile)}
                  disabled={!gameActive || revealed.includes(tile) || loading || !!gameResult}
                  className={`aspect-square rounded-xl border-2 flex items-center justify-center font-bold text-lg transition-all duration-150 ${getTileStyle(tile)}`}
                >
                  {getTileContent(tile)}
                </button>
              ))}
            </div>
          </div>

          {/* Controls Area */}
          <div className="p-6 bg-[#0f2d21]/50 space-y-4 border-t border-white/10/50">
            {/* Profit Display */}
            {gameActive && gemsFound > 0 && (
              <div className="flex items-center justify-center gap-4 py-3 bg-green-500/10 rounded-xl border border-green-500/20 animate-fade-in">
                <div className="text-center">
                  <p className="text-[10px] text-green-400 font-bold uppercase">Potential Win</p>
                  <p className="text-xl font-black text-green-400">{potentialWin?.toLocaleString()} Coins</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-green-400 font-bold uppercase">Profit</p>
                  <p className="text-xl font-black text-green-500">+{potentialProfit?.toLocaleString()}</p>
                </div>
              </div>
            )}

            {/* Game Over Display */}
            {gameResult && (
              <div className={`text-center py-4 rounded-xl border-2 animate-bounce-in ${
                gameResult === 'win'
                  ? 'bg-green-500/10 border-green-500/30'
                  : 'bg-red-500/10 border-red-500/30'
              }`}>
                <p className={`text-2xl font-black ${gameResult === 'win' ? 'text-green-400' : 'text-red-400'}`}>
                  {gameResult === 'win' ? `You Won ${potentialWin?.toLocaleString()} Coins!` : 'Boom! You hit a mine!'}
                </p>
                {gameResult === 'loss' && (
                  <p className="text-sm text-red-400 mt-1">Lost {gameState?.betAmount?.toLocaleString()} Coins</p>
                )}
              </div>
            )}

            {!gameActive && !gameResult && (
              <div className="grid grid-cols-2 gap-4">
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

                <div>
                  <label className="block text-sm font-bold text-green-200/60 mb-2">Number of Mines</label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={minesCount}
                    onChange={(e) => setMinesCount(Math.min(24, Math.max(1, parseInt(e.target.value) || 1)))}
                    className="w-full bg-[#0f2d21] border border-white/15 text-white rounded-lg px-4 py-3 font-semibold focus:ring-2 focus:ring-[#00d46a] focus:border-transparent transition-all"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-3 rounded-lg animate-fade-in">
                {error}
              </div>
            )}

            <div className="flex gap-4">
              {!gameActive && !gameResult && (
                <button
                  onClick={handleStartGame}
                  disabled={loading}
                  className={`flex-1 py-4 rounded-xl text-lg font-black text-white uppercase tracking-wider transition-all duration-200 btn-press ${
                    loading
                      ? 'bg-[#122a1e] cursor-not-allowed'
                      : 'bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-300 hover:to-orange-400 hover:shadow-lg hover:shadow-yellow-500/25 hover:-translate-y-0.5 active:translate-y-0'
                  }`}
                >
                  {loading ? 'Starting...' : 'Start Game'}
                </button>
              )}

              {gameActive && (
                <button
                  onClick={handleCashOut}
                  disabled={loading || gemsFound === 0}
                  className={`flex-1 py-4 rounded-xl text-lg font-black uppercase tracking-wider transition-all duration-200 btn-press ${
                    gemsFound === 0
                      ? 'bg-[#0f2d21] text-green-200/50 cursor-not-allowed'
                      : 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 text-white hover:shadow-lg hover:shadow-green-500/25 hover:-translate-y-0.5 active:translate-y-0'
                  }`}
                >
                  {loading ? 'Cashing Out...' : `Cash Out ${potentialWin?.toLocaleString() || 0} Coins`}
                </button>
              )}

              {gameResult && (
                <button
                  onClick={() => {
                    setGameResult(null);
                    setHitMine(null);
                    setMines([]);
                    setRevealed([]);
                    setGemsFound(0);
                    setCurrentMultiplier(1);
                    setGameActive(false);
                  }}
                  className="flex-1 py-4 rounded-xl text-lg font-black text-white uppercase tracking-wider bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-300 hover:to-orange-400 transition-all duration-200 btn-press"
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
                <p>Place a bet and choose how many mines to hide in the 5×5 grid.</p>
                <p>Click tiles to reveal them. Find <strong className="text-green-400">💎 gems</strong> to increase your multiplier.</p>
                <p>Avoid <strong className="text-red-400">💣 mines</strong> or you lose your bet!</p>
                <p><strong className="text-white">Cash out anytime</strong> to lock in your winnings.</p>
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
                      <p className="text-xs text-green-200/50 font-medium">{row.gameData?.gemsFound || 0} gems • {row.gameData?.minesCount || 0} mines</p>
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
