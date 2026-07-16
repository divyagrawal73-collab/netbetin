import Link from 'next/link';
import { ArrowRight, Star, Zap, TrendingUp } from 'lucide-react';

const games = [
  {
    slug: 'dice',
    label: 'Dice',
    description: 'Roll the dice and test your luck.',
    gradient: 'from-amber-500 to-orange-600',
    bgGradient: 'from-amber-500/20 to-orange-600/20',
    icon: '🎲',
    tag: 'Popular',
    tagColor: 'bg-amber-500/20 text-amber-400',
  },
  {
    slug: 'limbo',
    label: 'Limbo',
    description: 'Set a multiplier and win big.',
    gradient: 'from-emerald-500 to-green-600',
    bgGradient: 'from-emerald-500/20 to-green-600/20',
    icon: '🎯',
    tag: 'High RTP',
    tagColor: 'bg-emerald-500/20 text-emerald-400',
  },
  {
    slug: 'mines',
    label: 'Mines',
    description: 'Avoid the mines, collect gems.',
    gradient: 'from-yellow-500 to-amber-600',
    bgGradient: 'from-yellow-500/20 to-amber-600/20',
    icon: '💣',
    tag: 'Strategy',
    tagColor: 'bg-yellow-500/20 text-yellow-400',
  },
  {
    slug: 'plinko',
    label: 'Plinko',
    description: 'Drop the ball, watch it fall.',
    gradient: 'from-cyan-500 to-blue-600',
    bgGradient: 'from-cyan-500/20 to-blue-600/20',
    icon: '📌',
    tag: 'Instant',
    tagColor: 'bg-cyan-500/20 text-cyan-400',
  },
  {
    slug: 'crash',
    label: 'Crash',
    description: 'Cash out before it crashes.',
    gradient: 'from-red-500 to-rose-600',
    bgGradient: 'from-red-500/20 to-rose-600/20',
    icon: '🚀',
    tag: 'Live',
    tagColor: 'bg-red-500/20 text-red-400',
  },
  {
    slug: 'hilo',
    label: 'Hi-Lo',
    description: 'Predict higher or lower cards.',
    gradient: 'from-violet-500 to-purple-600',
    bgGradient: 'from-violet-500/20 to-purple-600/20',
    icon: '🃏',
    tag: 'Cards',
    tagColor: 'bg-violet-500/20 text-violet-400',
  },
  {
    slug: 'keno',
    label: 'Keno',
    description: 'Pick numbers, match the draw.',
    gradient: 'from-pink-500 to-fuchsia-600',
    bgGradient: 'from-pink-500/20 to-fuchsia-600/20',
    icon: '🔢',
    tag: 'Lottery',
    tagColor: 'bg-pink-500/20 text-pink-400',
  },
  {
    slug: 'wheel',
    label: 'Wheel',
    description: 'Spin the wheel for multipliers.',
    gradient: 'from-orange-500 to-red-600',
    bgGradient: 'from-orange-500/20 to-red-600/20',
    icon: '🎡',
    tag: 'Bonus',
    tagColor: 'bg-orange-500/20 text-orange-400',
  },
];

export default function CasinoPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Banner */}
      <div className="relative bg-gradient-to-br from-[#111] via-[#0a0a0a] to-[#111] rounded-2xl p-6 lg:p-8 overflow-hidden border border-white/5">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500 rounded-full mix-blend-screen filter blur-[120px] opacity-[0.08]"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-orange-500 rounded-full mix-blend-screen filter blur-[100px] opacity-[0.06]"></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <Star size={16} className="text-amber-400" />
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Premium Casino</span>
          </div>
          <h1 className="text-2xl lg:text-4xl font-extrabold text-white mb-2">
            Casino Games
          </h1>
          <p className="text-gray-400 font-medium text-sm lg:text-base max-w-lg">
            All games feature a 1% house edge. Provably fair with instant payouts.
          </p>
          
          <div className="flex items-center gap-4 mt-4">
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <Zap size={14} className="text-amber-400" />
              <span>Instant Play</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <TrendingUp size={14} className="text-green-400" />
              <span>99% RTP</span>
            </div>
          </div>
        </div>
      </div>

      {/* Games Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
        {games.map((game) => (
          <Link
            key={game.slug}
            href={`/casino/${game.slug}`}
            className="group relative bg-[#111] border border-white/5 rounded-xl overflow-hidden hover:border-amber-500/30 hover:shadow-2xl hover:shadow-amber-500/10 hover:-translate-y-1 transition-all duration-300"
          >
            {/* Gradient overlay */}
            <div className={`absolute inset-0 bg-gradient-to-br ${game.bgGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}></div>
            
            {/* Top accent line */}
            <div className={`h-1 bg-gradient-to-r ${game.gradient}`}></div>
            
            <div className="relative p-5">
              <div className="flex items-start justify-between mb-4">
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${game.gradient} flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                  {game.icon}
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${game.tagColor}`}>
                  {game.tag}
                </span>
              </div>
              
              <h2 className="text-lg font-bold text-white mb-1 group-hover:text-amber-400 transition-colors">{game.label}</h2>
              <p className="text-sm text-gray-400 mb-3">{game.description}</p>
              
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 group-hover:text-amber-400 transition-colors">
                <span>Play Now</span>
                <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
