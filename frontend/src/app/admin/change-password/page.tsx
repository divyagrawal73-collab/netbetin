'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/utils/api';
import ProtectedRoute from '@/components/ProtectedRoute';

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

      setSuccess('Password changed successfully.');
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
    <ProtectedRoute requiredRole="admin">
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 relative overflow-hidden">
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-yellow-500 rounded-full mix-blend-screen filter blur-[120px] opacity-8"></div>
      
      <div className="bg-white/95 backdrop-blur-sm p-8 rounded-2xl shadow-2xl w-full max-w-sm relative z-10 animate-scale-in">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-extrabold text-slate-900">Change Password</h1>
          <p className="text-sm text-slate-500 mt-1">Admin Account</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="currentPassword" className="block text-sm font-bold text-slate-700 mb-1.5">Current Password</label>
            <input id="currentPassword" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-500 focus:border-transparent transition-all" placeholder="Current password" />
          </div>

          <div>
            <label htmlFor="newPassword" className="block text-sm font-bold text-slate-700 mb-1.5">New Password</label>
            <input id="newPassword" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-500 focus:border-transparent transition-all" placeholder="Min 8 characters" />
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-bold text-slate-700 mb-1.5">Confirm New Password</label>
            <input id="confirmPassword" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-slate-500 focus:border-transparent transition-all" placeholder="Repeat new password" />
          </div>

          {error && <div className="bg-red-50 text-red-600 border border-red-200 text-sm font-semibold p-3 rounded-lg animate-fade-in">{error}</div>}
          {success && <div className="bg-green-50 text-green-600 border border-green-200 text-sm font-semibold p-3 rounded-lg animate-fade-in">{success}</div>}

          <button id="change-password-submit" type="submit" disabled={loading} className="w-full bg-gradient-to-r from-slate-800 to-slate-700 text-white py-2.5 rounded-lg text-sm font-bold hover:from-slate-700 hover:to-slate-600 disabled:opacity-50 transition-all duration-200 btn-press">
            {loading ? 'Updating...' : 'Change Password'}
          </button>

          <button id="go-back-btn" type="button" onClick={() => router.back()} className="w-full bg-slate-100 text-slate-700 py-2.5 rounded-lg text-sm font-bold hover:bg-slate-200 transition-colors">
            Go Back
          </button>
        </form>
      </div>
      </div>
    </ProtectedRoute>
  );
}
