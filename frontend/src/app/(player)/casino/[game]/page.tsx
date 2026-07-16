'use client';

import React from 'react';
import DiceGame from '@/components/games/DiceGame';
import LimboGame from '@/components/games/LimboGame';
import MinesGame from '@/components/games/MinesGame';
import CrashGame from '@/components/games/CrashGame';
import PlinkoGame from '@/components/games/PlinkoGame';
import HiLoGame from '@/components/games/HiLoGame';
import KenoGame from '@/components/games/KenoGame';
import WheelGame from '@/components/games/WheelGame';

const gameLabels: Record<string, string> = {
  dice: 'Dice',
  limbo: 'Limbo',
  mines: 'Mines',
  plinko: 'Plinko',
  crash: 'Crash',
  hilo: 'Hi-Lo',
  keno: 'Keno',
  wheel: 'Wheel',
};

export default function GamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = React.use(params);
  const label = gameLabels[game] ?? game.charAt(0).toUpperCase() + game.slice(1);

  if (game === 'dice') {
    return <DiceGame />;
  }

  if (game === 'limbo') {
    return <LimboGame />;
  }

  if (game === 'mines') {
    return <MinesGame />;
  }

  if (game === 'crash') {
    return <CrashGame />;
  }

  if (game === 'plinko') {
    return <PlinkoGame />;
  }

  if (game === 'hilo') {
    return <HiLoGame />;
  }

  if (game === 'keno') {
    return <KenoGame />;
  }

  if (game === 'wheel') {
    return <WheelGame />;
  }

  return (
    <div className="max-w-md mx-auto">
      <h1 className="text-2xl font-bold text-white mb-2">{label}</h1>
      <div className="bg-[#111827] border border-white/5 rounded-xl p-8 text-center mt-8">
        <p className="text-4xl mb-4">🎮</p>
        <h2 className="text-xl font-semibold text-slate-200 mb-2">Coming Soon</h2>
        <p className="text-slate-400 text-sm">This game is under construction. Check back soon.</p>
      </div>
    </div>
  );
}
