'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/utils/api';

interface DiceResult {
  roll: number;
  target: number;
  betType: string;
  multiplier: number;
  newBalance?: number;
  balance?: number;
  result: 'win' | 'loss';
  profit: number;
}

interface HistoryRow {
  id: number;
  betAmount: number;
  result: string;
  profit: number;
  multiplier: number;
  roll: number;
  target: number;
  betType: string;
  createdAt: string;
}

function calcMultiplier(betType: 'under' | 'over', target: number): number {
  const chanceToWin = betType === 'under' ? target : 100 - target;
  // 99/chanceToWin already embeds the 1% house edge
  const m = 99 / chanceToWin;
  return Math.round(m * 10000) / 10000;
}

export default function DiceGame() {
  const [balance, setBalance] = useState<number | null>(null);
  const [betAmount, setBetAmount] = useState('100');
  const [betType, setBetType] = useState<'under' | 'over'>('under');
  const [target, setTarget] = useState(50);
  
  const [rolling, setRolling] = useState(false);
  const [displayRoll, setDisplayRoll] = useState<string>('00.00');
  const [lastResult, setLastResult] = useState<DiceResult | null>(null);
  
  const [error, setError] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [resultAnimation, setResultAnimation] = useState('');

  const multiplier = calcMultiplier(betType, target);
  const chanceToWin = betType === 'under' ? target : 100 - target;
  const betNum = parseInt(betAmount, 10);
  const potentialWin = !isNaN(betNum) && betNum > 0 ? Math.floor(betNum * multiplier) : null;

  const fetchBalance = async () => {
    try {
      const res = await apiFetch('/api/player/me');
      const data = await res.json();
      if (data.success) setBalance(data.data.balance);
    } catch { /* silent */ }
  };

  const fetchHistory = async () => {
    try {
      const res = await apiFetch('/api/casino/dice/history');
      const data = await res.json();
      if (data.success) setHistory(data.data);
    } catch { /* silent */ }
  };

  useEffect(() => {
    fetchBalance();
    fetchHistory();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (rolling) {
      interval = setInterval(() => {
        setDisplayRoll((Math.random() * 99.99).toFixed(2));
      }, 50);
    }
    return () => clearInterval(interval);
  }, [rolling]);

  const handleRoll = async () => {
    setError('');
    const bet = parseInt(betAmount, 10);
    if (isNaN(bet) || bet <= 0) {
      setError('Enter a valid bet amount.');
      return;
    }
    
    setRolling(true);
    setLastResult(null);
    setResultAnimation('');
    
    try {
      const res = await apiFetch('/api/casino/dice', {
        method: 'POST',
        body: JSON.stringify({ betAmount: bet, betType, target }),
      });
      const data = await res.json();
      
      setTimeout(() => {
        if (data.success) {
          setDisplayRoll(data.data.roll.toFixed(2));
          setLastResult(data.data);
          setBalance(data.data.balance ?? data.data.newBalance);
          setResultAnimation(data.data.result === 'win' ? 'animate-bounce-in' : 'animate-shake');
          fetchHistory();
        } else {
          setError(data.message || 'Something went wrong.');
          setDisplayRoll('00.00');
        }
        setRolling(false);
      }, 600);
      
    } catch {
      setError('Unable to connect to server.');
      setRolling(false);
      setDisplayRoll('00.00');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-600">
            Digital Dice
          </h1>
          <p className="text-sm text-green-200/50 font-medium">Roll between 0.00 and 99.99</p>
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
        <div className="lg:col-span-2 bg-[#0a1f17] rounded-2xl shadow-2xl border border-white/10/50 overflow-hidden relative flex flex-col">
          
          {/* Visual Dice Scrambler Area */}
          <div className="p-12 text-center relative overflow-hidden flex-shrink-0">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-blue-500 rounded-full mix-blend-screen filter blur-[100px] opacity-20"></div>
            
            <p className="text-sm font-bold tracking-widest text-green-200/60 uppercase mb-4 relative z-10">
              {rolling ? 'Rolling...' : (lastResult ? (lastResult.result === 'win' ? 'Winner!' : 'House Wins') : 'Ready to Roll')}
            </p>
            
            <div className="relative inline-block z-10">
              <span className={`text-8xl font-black tracking-tighter transition-colors duration-300 ${resultAnimation} ${
                rolling ? 'text-white blur-[1px]' : 
                (lastResult?.result === 'win' ? 'text-green-400 drop-shadow-[0_0_25px_rgba(74,222,128,0.4)]' : 
                (lastResult?.result === 'loss' ? 'text-red-400 drop-shadow-[0_0_25px_rgba(248,113,113,0.4)]' : 'text-white'))
              }`}>
                {displayRoll}
              </span>
            </div>
            
            <div className="h-8 mt-6 relative z-10">
              {lastResult && !rolling && (
                <span className={`text-xl font-bold tracking-wide animate-fade-in-up ${lastResult.profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {lastResult.profit >= 0 ? '+' : ''}{lastResult.profit.toLocaleString()} Coins
                </span>
              )}
            </div>
          </div>

          {/* Controls Area */}
          <div className="p-8 space-y-6 bg-[#0f2d21]/50 flex-1 border-t border-white/10/50">
            
            {/* Stats Banner */}
            <div className="flex bg-[#0f2d21] rounded-xl border border-white/10 overflow-hidden">
              <div className="flex-1 p-4 text-center border-r border-white/10">
                <p className="text-[10px] text-green-200/50 font-bold uppercase tracking-wider mb-1">Multiplier</p>
                <p className="text-lg font-black text-blue-400">{multiplier.toFixed(4)}×</p>
              </div>
              <div className="flex-1 p-4 text-center border-r border-white/10">
                <p className="text-[10px] text-green-200/50 font-bold uppercase tracking-wider mb-1">Win Chance</p>
                <p className="text-lg font-black text-white">{chanceToWin.toFixed(2)}%</p>
              </div>
              <div className="flex-1 p-4 text-center">
                <p className="text-[10px] text-green-200/50 font-bold uppercase tracking-wider mb-1">Payout</p>
                <p className="text-lg font-black text-green-400">{potentialWin !== null ? potentialWin.toLocaleString() : '—'}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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

              {/* Bet Type */}
              <div>
                <label className="block text-sm font-bold text-green-200/60 mb-2">Bet Type</label>
                <div className="grid grid-cols-2 gap-1 bg-[#0f2d21] p-1 rounded-lg border border-white/10">
                  <button
                    onClick={() => setBetType('under')}
                    className={`py-2 rounded-md text-sm font-bold transition-all ${
                      betType === 'under' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-green-200/60 hover:text-white'
                    }`}
                  >
                    Roll Under
                  </button>
                  <button
                    onClick={() => setBetType('over')}
                    className={`py-2 rounded-md text-sm font-bold transition-all ${
                      betType === 'over' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-green-200/60 hover:text-white'
                    }`}
                  >
                    Roll Over
                  </button>
                </div>
              </div>
            </div>

            {/* Target Slider */}
            <div className="bg-[#0f2d21] p-5 rounded-xl border border-white/10">
              <div className="flex justify-between items-center mb-4">
                <label className="text-sm font-bold text-green-200/60">Target Number</label>
                <div className="bg-blue-500/10 text-blue-400 font-black text-xl px-4 py-1 rounded-lg border border-blue-500/20">
                  {target.toFixed(2)}
                </div>
              </div>
              
              <input
                type="range"
                min="2"
                max="98"
                step="0.01"
                value={target}
                onChange={(e) => setTarget(parseFloat(e.target.value))}
                className="w-full focus:outline-none"
              />
              <div className="flex justify-between text-xs font-bold text-green-200/50 mt-2">
                <span>2.00</span>
                <span>98.00</span>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-4 rounded-lg flex items-center gap-2 animate-fade-in">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                {error}
              </div>
            )}

            <button
              onClick={handleRoll}
              disabled={rolling}
              className={`w-full py-4 rounded-xl text-lg font-black text-white uppercase tracking-wider transition-all duration-200 btn-press ${
                rolling 
                  ? 'bg-slate-600 cursor-not-allowed opacity-80' 
                  : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 hover:shadow-lg hover:shadow-blue-500/25 hover:-translate-y-0.5 active:translate-y-0'
              }`}
            >
              {rolling ? 'Rolling...' : 'Place Bet'}
            </button>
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
              <div className="p-5 text-sm text-green-200/60 space-y-4 border-t border-white/10/50 leading-relaxed animate-fade-in">
                <p>The game generates a random number between <strong className="text-white">0.00</strong> and <strong className="text-white">99.99</strong>.</p>
                <div>
                  <strong className="block text-white mb-1">Roll Under:</strong>
                  You win if the generated number is strictly <span className="text-blue-400 font-semibold">less than</span> your target.
                </div>
                <div>
                  <strong className="block text-white mb-1">Roll Over:</strong>
                  You win if the generated number is strictly <span className="text-blue-400 font-semibold">greater than</span> your target.
                </div>
                <div className="pt-2 mt-2 border-t border-white/10/50">
                  <span className="inline-block bg-[#0f2d21] text-green-100 px-2 py-1 rounded text-xs font-bold mr-2">House Edge: 1%</span>
                  The payout multiplier is calculated dynamically based on your chosen win chance.
                </div>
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
                        <span className="text-sm font-bold text-white">{row.roll?.toFixed(2)}</span>
                      </div>
                      <p className="text-xs text-green-200/50 font-medium capitalize">{row.betType} {row.target?.toFixed(2)}</p>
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
            
            {history.length > 5 && (
              <p className="text-xs text-center text-green-200/50 mt-4 pt-4 border-t border-white/10/50">
                Showing last 5 of {history.length} games
              </p>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
