'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/utils/api';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('All fields are required.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 64) {
      setError('New password must be between 8 and 64 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message || 'Password change failed.');
        return;
      }

      setSuccess('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto animate-fade-in">
      <h1 className="text-xl font-extrabold text-white mb-6 text-center">Change Password</h1>

      <div className="bg-[#0f2d21] border border-white/5 rounded-xl p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="currentPassword" className="block text-[11px] font-bold text-slate-500 mb-1.5 uppercase tracking-wider">
              Current Password
            </label>
            <input
              id="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/5 rounded-lg px-4 py-2.5 text-sm text-white focus:ring-2 focus:ring-green-500/30 focus:border-green-500/30 transition-all placeholder:text-slate-600"
              placeholder="Current password"
            />
          </div>

          <div>
            <label htmlFor="newPassword" className="block text-[11px] font-bold text-slate-500 mb-1.5 uppercase tracking-wider">
              New Password
            </label>
            <input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/5 rounded-lg px-4 py-2.5 text-sm text-white focus:ring-2 focus:ring-green-500/30 focus:border-green-500/30 transition-all placeholder:text-slate-600"
              placeholder="Min 8 characters"
            />
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-[11px] font-bold text-slate-500 mb-1.5 uppercase tracking-wider">
              Confirm New Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-white/[0.03] border border-white/5 rounded-lg px-4 py-2.5 text-sm text-white focus:ring-2 focus:ring-green-500/30 focus:border-green-500/30 transition-all placeholder:text-slate-600"
              placeholder="Repeat new password"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold p-3 rounded-lg animate-fade-in">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-green-500/10 text-green-400 border border-green-500/20 text-sm font-semibold p-3 rounded-lg animate-fade-in">
              {success}
            </div>
          )}

          <button
            id="change-password-submit"
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-500 text-black py-2.5 rounded-lg text-sm font-bold hover:from-green-400 hover:to-emerald-400 disabled:opacity-50 transition-all duration-200 btn-press"
          >
            {loading ? 'Updating...' : 'Save'}
          </button>
        </form>
      </div>
    </div>
  );
}
