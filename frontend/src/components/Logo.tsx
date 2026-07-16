import { Dice5 } from 'lucide-react';

export default function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 22 : 16;

  return (
    <div className={`${dims} rounded-lg bg-gradient-to-br from-green-400 to-emerald-500 flex items-center justify-center shadow-lg shadow-green-500/20 shrink-0`}>
      <Dice5 size={iconSize} className="text-black" />
    </div>
  );
}
