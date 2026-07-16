'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import { apiFetch } from '@/utils/api';
import {
  LayoutDashboard,
  Dice5,
  CircleDot,
  KeyRound,
  LogOut,
  Wallet,
  Menu,
  X,
  ChevronRight,
  Trophy,
} from 'lucide-react';
import Logo from '@/components/Logo';

const navLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/casino', label: 'Casino', icon: Dice5 },
  { href: '/sports', label: 'Sports', icon: CircleDot },
  { href: '/change-password', label: 'Password', icon: KeyRound },
];

function TopBar({ balance, username }: { balance: number; username: string }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  return (
    <>
      <header className="h-16 bg-[#0a0a0a]/90 backdrop-blur-xl border-b border-white/5 flex items-center justify-between px-4 lg:px-6 shrink-0 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-colors"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <Logo size="sm" />
            <span className="text-lg font-extrabold text-white tracking-tight">
              Net<span className="text-amber-400">Bet</span>
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#111] rounded-lg px-4 py-2 border border-white/5">
            <Wallet size={16} className="text-amber-400" />
            <span className="text-sm font-bold text-amber-400">{balance.toLocaleString()}</span>
            <span className="text-xs text-gray-500">coins</span>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-xs font-bold text-black">
              {username.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm font-medium text-gray-300">{username}</span>
          </div>
        </div>
      </header>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/80 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <div className={`fixed top-16 left-0 bottom-0 w-64 bg-[#0a0a0a] border-r border-white/5 z-50 transform transition-transform duration-300 lg:hidden ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <nav className="flex flex-col gap-1 p-3 mt-2">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== '/dashboard' && pathname.startsWith(link.href));
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                <Icon size={18} />
                <span>{link.label}</span>
                {isActive && <ChevronRight size={14} className="ml-auto text-amber-400/60" />}
              </Link>
            );
          })}
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-gray-500 hover:bg-red-500/10 hover:text-red-400 transition-all duration-200 mt-4 border border-transparent"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </nav>
      </div>
    </>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  return (
    <aside className="w-60 min-h-screen bg-[#0a0a0a] border-r border-white/5 flex flex-col shrink-0 relative overflow-hidden hidden lg:flex">
      <div className="absolute top-0 left-0 w-40 h-40 bg-amber-500 rounded-full mix-blend-screen filter blur-[120px] opacity-[0.04]"></div>
      <div className="absolute bottom-0 right-0 w-28 h-28 bg-orange-500 rounded-full mix-blend-screen filter blur-[100px] opacity-[0.03]"></div>

      <div className="mb-8 px-5 pt-6 relative z-10">
        <div className="flex items-center gap-2.5">
          <Logo size="md" />
          <div>
            <span className="text-xl font-extrabold text-white tracking-tight block">
              Net<span className="text-amber-400">Bet</span>
            </span>
            <p className="text-[9px] text-gray-600 font-semibold uppercase tracking-[0.2em]">Private Casino</p>
          </div>
        </div>
      </div>

      <nav className="flex flex-col gap-1 flex-1 relative z-10 px-3">
        {navLinks.map((link) => {
          const isActive = pathname === link.href || (link.href !== '/dashboard' && pathname.startsWith(link.href));
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`group flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-lg shadow-amber-500/5'
                  : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              <Icon size={18} className={isActive ? 'text-amber-400' : 'text-gray-500 group-hover:text-gray-300'} />
              <span>{link.label}</span>
              {isActive && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></div>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="relative z-10 mt-auto p-3 border-t border-white/5">
        <div className="bg-[#111] rounded-lg p-3 mb-3 border border-white/5">
          <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
            <Trophy size={12} className="text-amber-400" />
            <span>House Edge</span>
          </div>
          <p className="text-lg font-bold text-white">1%</p>
          <p className="text-[10px] text-gray-600">Provably Fair</p>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium text-gray-500 hover:bg-red-500/10 hover:text-red-400 transition-all duration-200"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default function PlayerLayout({ children }: { children: React.ReactNode }) {
  const [player, setPlayer] = useState<{ username: string; balance: number } | null>(null);

  useEffect(() => {
    const fetchMe = async () => {
      try {
        const res = await apiFetch('/api/player/me');
        const data = await res.json();
        if (data.success) {
          setPlayer(data.data);
        }
      } catch {}
    };
    fetchMe();
    const interval = setInterval(fetchMe, 15000);
    return () => clearInterval(interval);
  }, []);

  return (
    <ProtectedRoute requiredRole="player">
      <div className="flex min-h-screen bg-black">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <TopBar balance={player?.balance ?? 0} username={player?.username ?? ''} />
          <main className="flex-1 p-4 lg:p-6 overflow-auto animate-fade-in">
            {children}
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
