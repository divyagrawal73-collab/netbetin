'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/utils/api';
import Logo from '@/components/Logo';
import { Eye, EyeOff, Shield, Zap, Clock } from 'lucide-react';

export default function PlayerLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/player/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message || 'Login failed.');
        return;
      }

      localStorage.setItem('token', data.token);
      router.push('/dashboard');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-black relative overflow-hidden">
      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-[#0a0a0a] via-[#111] to-[#0a0a0a] items-center justify-center p-12">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-amber-500 rounded-full mix-blend-screen filter blur-[180px] opacity-[0.08]"></div>
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-orange-500 rounded-full mix-blend-screen filter blur-[150px] opacity-[0.06]"></div>
        
        <div className="relative z-10 max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <Logo size="lg" />
            <div>
              <h1 className="text-4xl font-extrabold text-white">NetBet</h1>
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-[0.2em]">Private Casino</p>
            </div>
          </div>
          
          <h2 className="text-3xl font-bold text-white mb-4">
            Welcome to the<br />
            <span className="text-amber-400">Premium Casino</span>
          </h2>
          
          <p className="text-gray-400 mb-8 leading-relaxed">
            Experience the thrill of our provably fair casino games with instant payouts and a 1% house edge.
          </p>
          
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Shield size={18} className="text-amber-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Provably Fair</p>
                <p className="text-xs text-gray-500">Every game is transparent and verifiable</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <Zap size={18} className="text-green-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Instant Payouts</p>
                <p className="text-xs text-gray-500">Win and cash out immediately</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Clock size={18} className="text-blue-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">24/7 Access</p>
                <p className="text-xs text-gray-500">Play anytime, anywhere</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right side - Login Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden text-center mb-8">
            <div className="flex justify-center mb-3">
              <Logo size="lg" />
            </div>
            <h1 className="text-3xl font-extrabold text-white">NetBet</h1>
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-[0.2em]">Private Casino</p>
          </div>

          <div className="bg-[#111] border border-white/5 rounded-2xl p-8 shadow-2xl shadow-black/50">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-white mb-1">Sign In</h2>
              <p className="text-sm text-gray-500">Enter your credentials to continue</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label htmlFor="username" className="block text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500/30 transition-all placeholder:text-gray-600"
                  placeholder="Enter your username"
                  autoComplete="username"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg px-4 py-3 pr-12 text-sm text-white focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500/30 transition-all placeholder:text-gray-600"
                    placeholder="Enter your password"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-3 rounded-lg animate-fade-in">
                  {error}
                </div>
              )}

              <button
                id="login-button"
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-amber-500 to-orange-500 text-black py-3 rounded-lg text-sm font-bold hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 transition-all duration-200 btn-press shadow-lg shadow-amber-500/20"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin"></div>
                    Signing in...
                  </span>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-white/5 text-center">
              <p className="text-xs text-gray-600">
                Private access only. Contact admin for credentials.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
