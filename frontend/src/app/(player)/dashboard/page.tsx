'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/utils/api';
import Link from 'next/link';
import {
  Dice5,
  CircleDot,
  TrendingUp,
  Trophy,
  ArrowUpRight,
  Activity,
  Wallet,
  BarChart3,
  Flame,
  Target,
  Zap,
} from 'lucide-react';

interface PlayerData {
  id: number;
  username: string;
  balance: number;
  status: string;
}

interface BetRecord {
  id: string;
  bet_amount: number;
  profit: number;
  status: string;
  created_at: string;
  sport?: string;
  home_team?: string;
  away_team?: string;
}

export default function PlayerDashboard() {
  const router = useRouter();
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [recentBets, setRecentBets] = useState<BetRecord[]>([]);
  const [stats, setStats] = useState({ total: 0, won: 0, lost: 0, winRate: 0 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMe = async () => {
      try {
        const res = await apiFetch('/api/player/me');
        const data = await res.json();
        if (data.success) {
          setPlayer(data.data);
        } else {
          setError('Unable to load your account.');
        }
      } catch {
        setError('Unable to load your account.');
      } finally {
        setLoading(false);
      }
    };

    const fetchBets = async () => {
      try {
        const res = await apiFetch('/api/sports/bet-history');
        const data = await res.json();
        if (data.success && data.data) {
          const bets = data.data.slice(0, 5);
          setRecentBets(bets);
          const all = data.data;
          const won = all.filter((b: BetRecord) => b.status === 'won').length;
          const lost = all.filter((b: BetRecord) => b.status === 'lost').length;
          const total = won + lost;
          setStats({ total: all.length, won, lost, winRate: total > 0 ? Math.round((won / total) * 100) : 0 });
        }
      } catch {}
    };

    fetchMe();
    fetchBets();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-500 text-sm font-medium">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg max-w-md animate-fade-in">
        {error}
      </div>
    );
  }

  if (!player) return null;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Balance Card */}
      <div className="relative bg-gradient-to-br from-[#111] via-[#0a0a0a] to-[#111] rounded-2xl p-6 lg:p-8 overflow-hidden animate-fade-in-up border border-white/5">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500 rounded-full mix-blend-screen filter blur-[120px] opacity-[0.08]"></div>
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-orange-500 rounded-full mix-blend-screen filter blur-[100px] opacity-[0.06]"></div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-[0.15em] mb-1">Welcome back</p>
            <h1 className="text-2xl font-extrabold text-white mb-3">{player.username}</h1>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl lg:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">
                {player.balance.toLocaleString()}
              </span>
              <span className="text-sm font-medium text-gray-500">coins</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              href="/casino"
              className="flex items-center gap-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 px-5 py-2.5 rounded-lg text-sm font-bold border border-amber-500/20 transition-all duration-200 btn-press"
            >
              <Dice5 size={16} />
              Play Casino
            </Link>
            <Link
              href="/sports"
              className="flex items-center gap-2 bg-green-500/10 hover:bg-green-500/20 text-green-400 px-5 py-2.5 rounded-lg text-sm font-bold border border-green-500/20 transition-all duration-200 btn-press"
            >
              <CircleDot size={16} />
              Bet Sports
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 stagger-children">
        {[
          { label: 'Total Bets', value: stats.total, icon: BarChart3, color: 'text-gray-300', bgColor: 'bg-white/5' },
          { label: 'Wins', value: stats.won, icon: Trophy, color: 'text-green-400', bgColor: 'bg-green-500/10' },
          { label: 'Losses', value: stats.lost, icon: Activity, color: 'text-red-400', bgColor: 'bg-red-500/10' },
          { label: 'Win Rate', value: `${stats.winRate}%`, icon: TrendingUp, color: 'text-amber-400', bgColor: 'bg-amber-500/10' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[#111] border border-white/5 rounded-xl p-4 animate-fade-in-up hover:border-white/10 transition-colors"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">{stat.label}</span>
              <div className={`w-8 h-8 rounded-lg ${stat.bgColor} flex items-center justify-center`}>
                <stat.icon size={14} className={stat.color} />
              </div>
            </div>
            <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Quick Games */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Flame size={16} className="text-amber-400" />
          <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Quick Play</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 stagger-children">
          {[
            { href: '/casino/dice', label: 'Dice', gradient: 'from-amber-500 to-orange-600', icon: '🎲' },
            { href: '/casino/limbo', label: 'Limbo', gradient: 'from-emerald-500 to-green-600', icon: '🎯' },
            { href: '/casino/mines', label: 'Mines', gradient: 'from-yellow-500 to-amber-600', icon: '💣' },
            { href: '/casino/crash', label: 'Crash', gradient: 'from-red-500 to-rose-600', icon: '🚀' },
            { href: '/casino/plinko', label: 'Plinko', gradient: 'from-cyan-500 to-blue-600', icon: '📌' },
          ].map((game) => (
            <Link
              key={game.href}
              href={game.href}
              className="group flex items-center gap-3 bg-[#111] border border-white/5 rounded-xl p-4 hover:border-amber-500/30 hover:bg-white/[0.02] transition-all duration-200 animate-fade-in-up"
            >
              <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${game.gradient} flex items-center justify-center text-lg shadow-lg shrink-0 group-hover:scale-110 transition-transform`}>
                {game.icon}
              </div>
              <div>
                <span className="text-sm font-bold text-white group-hover:text-amber-400 transition-colors block">{game.label}</span>
                <span className="text-[10px] text-gray-600">Play now</span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-[#111] border border-white/5 rounded-xl overflow-hidden animate-fade-in-up">
        <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target size={14} className="text-amber-400" />
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Recent Bets</h2>
          </div>
          <Link href="/sports" className="text-xs font-bold text-amber-400 hover:text-amber-300 transition-colors flex items-center gap-1">
            View All <ArrowUpRight size={12} />
          </Link>
        </div>
        {recentBets.length === 0 ? (
          <div className="p-8 text-center">
            <Wallet size={24} className="mx-auto text-gray-700 mb-2" />
            <p className="text-sm text-gray-500">No bets placed yet. Start playing!</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {recentBets.map((bet) => (
              <div key={bet.id} className="px-5 py-3 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                    bet.status === 'won' ? 'bg-green-500/10 text-green-400' :
                    bet.status === 'lost' ? 'bg-red-500/10 text-red-400' :
                    'bg-gray-500/10 text-gray-400'
                  }`}>
                    {bet.status === 'won' ? 'W' : bet.status === 'lost' ? 'L' : 'P'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {bet.home_team && bet.away_team ? `${bet.home_team} vs ${bet.away_team}` : 'Casino Game'}
                    </p>
                    <p className="text-xs text-gray-500">{bet.bet_amount} coins</p>
                  </div>
                </div>
                <span className={`text-sm font-bold shrink-0 ${
                  bet.profit > 0 ? 'text-green-400' : bet.profit < 0 ? 'text-red-400' : 'text-gray-500'
                }`}>
                  {bet.profit > 0 ? '+' : ''}{bet.profit}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
