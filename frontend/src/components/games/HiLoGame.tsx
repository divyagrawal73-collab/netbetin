'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/utils/api';

interface Card {
  rank: string;
  suit: string;
  value: number;
}

interface GameState {
  card: Card;
  multiplier: number;
  betAmount: number;
  potentialWin: number;
}

interface HistoryRow {
  id: number;
  betAmount: number;
  result: string;
  profit: number;
  multiplier: number;
  gameData?: {
    cashedOut?: boolean;
  };
  createdAt: string;
}

const SUIT_SYMBOLS: Record<string, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

const SUIT_COLORS: Record<string, string> = {
  hearts: 'text-red-500',
  diamonds: 'text-red-500',
  clubs: 'text-slate-900',
  spades: 'text-slate-900',
};

export default function HiLoGame() {
  const [balance, setBalance] = useState<number | null>(null);
  const [betAmount, setBetAmount] = useState('100');

  const [gameActive, setGameActive] = useState(false);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [currentCard, setCurrentCard] = useState<Card | null>(null);
  const [currentMultiplier, setCurrentMultiplier] = useState(1);
  const [gameResult, setGameResult] = useState<'win' | 'loss' | null>(null);
  const [resultMessage, setResultMessage] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  const betNum = parseInt(betAmount, 10);
  const potentialWin = !isNaN(betNum) && betNum > 0 ? Math.floor(betNum * currentMultiplier) : null;

  const fetchBalance = async () => {
    try {
      const res = await apiFetch('/api/player/me');
      const data = await res.json();
      if (data.success) setBalance(data.data.balance);
    } catch { /* silent */ }
  };

  const fetchHistory = async () => {
    try {
      const res = await apiFetch('/api/casino/hilo/history');
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch { /* silent */ }
  };

  const fetchGameState = async () => {
    try {
      const res = await apiFetch('/api/casino/hilo/state');
      const data = await res.json();
      if (data.success && data.data) {
        setGameActive(true);
        setGameState(data.data);
        setCurrentCard(data.data.card);
        setCurrentMultiplier(data.data.multiplier);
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
    setResultMessage('');
    setCurrentCard(null);
    setCurrentMultiplier(1);

    const bet = parseInt(betAmount, 10);
    if (isNaN(bet) || bet <= 0) {
      setError('Enter a valid bet amount.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/hilo/start', {
        method: 'POST',
        body: JSON.stringify({ betAmount: bet }),
      });
      const data = await res.json();

      if (data.success) {
        setGameActive(true);
        setBalance(data.data.balance);
        setCurrentCard(data.data.card);
        setCurrentMultiplier(data.data.multiplier);
        setGameState({
          card: data.data.card,
          multiplier: data.data.multiplier,
          betAmount: bet,
          potentialWin: bet,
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

  const handleGuess = async (direction: 'higher' | 'lower') => {
    if (!gameActive || gameResult) return;

    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/hilo/guess', {
        method: 'POST',
        body: JSON.stringify({ direction }),
      });
      const data = await res.json();

      if (data.success) {
        if (data.data.result === 'loss') {
          setGameResult('loss');
          setCurrentCard(data.data.card);
          setResultMessage(data.data.message);
          setGameActive(false);
          fetchBalance();
          fetchHistory();
        } else if (data.data.result === 'push') {
          setCurrentCard(data.data.card);
          setResultMessage(data.data.message);
          setTimeout(() => setResultMessage(''), 2000);
        } else {
          setCurrentCard(data.data.card);
          setCurrentMultiplier(data.data.multiplier);
        }
      } else {
        setError(data.message || 'Failed to make guess.');
      }
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCashOut = async () => {
    if (!gameActive || currentMultiplier <= 1) return;

    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/casino/hilo/cashout', {
        method: 'POST',
      });
      const data = await res.json();

      if (data.success) {
        setGameResult('win');
        setBalance(data.data.balance);
        setResultMessage(`You won ${data.data.profit} coins!`);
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

  const getCardStyle = (suit: string) => {
    return SUIT_COLORS[suit] || 'text-white';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-500">
            Hi-Lo
          </h1>
          <p className="text-sm text-green-200/50 font-medium">Predict higher or lower</p>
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
            </div>
            <div className="text-right">
              <p className="text-[10px] text-green-200/50 uppercase tracking-wider font-bold">Multiplier</p>
              <p className="text-2xl font-black text-green-400">{currentMultiplier.toFixed(2)}×</p>
            </div>
          </div>

          {/* Card Display Area */}
          <div className="p-6 bg-gradient-to-br from-slate-800/50 to-slate-900 flex-1 flex items-center justify-center">
            {currentCard ? (
              <div className="relative">
                {/* Playing Card */}
                <div className={`w-48 h-72 bg-white rounded-2xl shadow-2xl flex flex-col items-center justify-between p-6 border-4 border-slate-200 ${gameResult === 'loss' ? 'animate-shake' : gameResult === 'win' ? 'animate-bounce' : ''}`}>
                  {/* Top Left */}
                  <div className={`self-start flex flex-col items-center ${getCardStyle(currentCard.suit)}`}>
                    <span className="text-2xl font-black">{currentCard.rank}</span>
                    <span className="text-3xl">{SUIT_SYMBOLS[currentCard.suit]}</span>
                  </div>
                  
                  {/* Center Suit */}
                  <div className={`text-7xl ${getCardStyle(currentCard.suit)}`}>
                    {SUIT_SYMBOLS[currentCard.suit]}
                  </div>
                  
                  {/* Bottom Right (inverted) */}
                  <div className={`self-end flex flex-col items-center rotate-180 ${getCardStyle(currentCard.suit)}`}>
                    <span className="text-2xl font-black">{currentCard.rank}</span>
                    <span className="text-3xl">{SUIT_SYMBOLS[currentCard.suit]}</span>
                  </div>
                </div>

                {/* Card Glow Effect */}
                {gameActive && (
                  <div className="absolute inset-0 bg-green-500/20 rounded-2xl blur-xl -z-10 animate-pulse"></div>
                )}
              </div>
            ) : (
              <div className="w-48 h-72 bg-[#0f2d21] rounded-2xl border-4 border-dashed border-white/15 flex items-center justify-center">
                <p className="text-green-200/50 text-center text-sm font-medium">Place a bet to start</p>
              </div>
            )}
          </div>

          {/* Result Message */}
          {resultMessage && (
            <div className={`px-6 py-3 text-center font-bold ${
              gameResult === 'win' 
                ? 'bg-green-500/20 text-green-400' 
                : gameResult === 'loss' 
                  ? 'bg-red-500/20 text-red-400'
                  : 'bg-yellow-500/20 text-yellow-400'
            }`}>
              {resultMessage}
            </div>
          )}

          {/* Controls Area */}
          <div className="p-6 bg-[#0f2d21]/50 space-y-4 border-t border-white/10/50">
            {/* Potential Win Display */}
            {gameActive && currentMultiplier > 1 && (
              <div className="flex items-center justify-center gap-4 py-3 bg-green-500/10 rounded-xl border border-green-500/20 animate-fade-in">
                <div className="text-center">
                  <p className="text-[10px] text-green-400 font-bold uppercase">Potential Win</p>
                  <p className="text-xl font-black text-green-400">{potentialWin?.toLocaleString()} Coins</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-green-400 font-bold uppercase">Profit</p>
                  <p className="text-xl font-black text-green-500">+{(potentialWin! - betNum).toLocaleString()}</p>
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
                  {gameResult === 'win' ? 'You Won!' : 'Game Over!'}
                </p>
                {gameResult === 'loss' && (
                  <p className="text-sm text-red-400 mt-1">Lost {gameState?.betAmount?.toLocaleString()} Coins</p>
                )}
              </div>
            )}

            {!gameActive && !gameResult && (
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
                      : 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 hover:shadow-lg hover:shadow-green-500/25 hover:-translate-y-0.5 active:translate-y-0'
                  }`}
                >
                  {loading ? 'Starting...' : 'Start Game'}
                </button>
              )}

              {gameActive && (
                <>
                  <button
                    onClick={() => handleGuess('higher')}
                    disabled={loading}
                    className={`flex-1 py-4 rounded-xl text-lg font-black uppercase tracking-wider transition-all duration-200 btn-press ${
                      loading
                        ? 'bg-[#122a1e] cursor-not-allowed'
                        : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 hover:shadow-lg hover:shadow-blue-500/25 hover:-translate-y-0.5 active:translate-y-0'
                    }`}
                  >
                    {loading ? '...' : '↑ Higher'}
                  </button>
                  <button
                    onClick={() => handleGuess('lower')}
                    disabled={loading}
                    className={`flex-1 py-4 rounded-xl text-lg font-black uppercase tracking-wider transition-all duration-200 btn-press ${
                      loading
                        ? 'bg-[#122a1e] cursor-not-allowed'
                        : 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-400 hover:to-red-400 hover:shadow-lg hover:shadow-orange-500/25 hover:-translate-y-0.5 active:translate-y-0'
                    }`}
                  >
                    {loading ? '...' : '↓ Lower'}
                  </button>
                  <button
                    onClick={handleCashOut}
                    disabled={loading || currentMultiplier <= 1}
                    className={`flex-1 py-4 rounded-xl text-lg font-black uppercase tracking-wider transition-all duration-200 btn-press ${
                      currentMultiplier <= 1
                        ? 'bg-[#0f2d21] text-green-200/50 cursor-not-allowed'
                        : 'bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-300 hover:to-orange-400 text-white hover:shadow-lg hover:shadow-yellow-500/25 hover:-translate-y-0.5 active:translate-y-0'
                    }`}
                  >
                    {loading ? '...' : `Cash Out ${potentialWin?.toLocaleString() || 0}`}
                  </button>
                </>
              )}

              {gameResult && (
                <button
                  onClick={() => {
                    setGameResult(null);
                    setResultMessage('');
                    setCurrentCard(null);
                    setCurrentMultiplier(1);
                    setGameActive(false);
                  }}
                  className="flex-1 py-4 rounded-xl text-lg font-black text-white uppercase tracking-wider bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 transition-all duration-200 btn-press"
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
                <p>Place a bet and predict if the next card will be <strong className="text-blue-400">higher</strong> or <strong className="text-orange-400">lower</strong>.</p>
                <p>If you're correct, your multiplier increases based on the probability.</p>
                <p>Equal cards result in a <strong className="text-yellow-400">push</strong> - no loss, guess again.</p>
                <p><strong className="text-white">Cash out anytime</strong> to lock in your winnings.</p>
                <p className="text-xs text-green-200/50 pt-2 border-t border-white/10/50">Card Values: 2-10, J=11, Q=12, K=13, A=14</p>
                <p className="text-xs text-green-200/50">House Edge: 1%</p>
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
                      <p className="text-xs text-green-200/50 font-medium">{row.gameData?.cashedOut ? 'Cashed out' : 'Lost'}</p>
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
