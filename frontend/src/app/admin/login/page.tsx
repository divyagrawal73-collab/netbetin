'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/utils/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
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
      const res = await apiFetch('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message || 'Login failed.');
        return;
      }

      localStorage.setItem('token', data.token);
      router.push('/admin/dashboard');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#000000] relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-green-500 rounded-full mix-blend-screen filter blur-[120px] opacity-8"></div>
      <div className="absolute bottom-1/3 left-1/3 w-64 h-64 bg-emerald-500 rounded-full mix-blend-screen filter blur-[100px] opacity-8"></div>
      
      <div className="bg-[#0f2d21]/90 backdrop-blur-sm p-8 rounded-2xl shadow-2xl w-full max-w-sm relative z-10 animate-scale-in border border-white/10">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-transparent">
            NetBet
          </h1>
          <p className="text-sm text-slate-500 mt-1">Admin Login</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label htmlFor="username" className="block text-sm font-bold text-slate-400 mb-1.5">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:ring-2 focus:ring-green-500/30 focus:border-green-500/30 transition-all placeholder:text-slate-600"
              placeholder="Enter admin username"
              autoComplete="username"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-bold text-slate-400 mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:ring-2 focus:ring-green-500/30 focus:border-green-500/30 transition-all placeholder:text-slate-600"
              placeholder="Enter password"
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-3 rounded-lg animate-fade-in">
              {error}
            </div>
          )}

          <button
            id="admin-login-button"
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-500 text-black py-2.5 rounded-lg text-sm font-bold hover:from-green-400 hover:to-emerald-400 disabled:opacity-50 transition-all duration-200 btn-press shadow-lg shadow-green-500/10"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}
