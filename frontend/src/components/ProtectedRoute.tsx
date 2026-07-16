'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/utils/api';

interface Props {
  children: React.ReactNode;
  requiredRole: 'admin' | 'player';
}

export default function ProtectedRoute({ children, requiredRole }: Props) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const verify = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        router.replace(requiredRole === 'admin' ? '/admin/login' : '/login');
        return;
      }

      try {
        const res = await apiFetch('/api/me');
        if (!res.ok) {
          localStorage.removeItem('token');
          router.replace(requiredRole === 'admin' ? '/admin/login' : '/login');
          return;
        }
        const data = await res.json();
        const role = data.user?.role;

        if (role !== requiredRole) {
          router.replace(role === 'admin' ? '/admin/dashboard' : '/dashboard');
          return;
        }
        setAuthorized(true);
      } catch {
        router.replace(requiredRole === 'admin' ? '/admin/login' : '/login');
      }
    };

    verify();
  }, [router, requiredRole]);

  if (!authorized) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#000000]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-green-400 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 text-sm font-medium">Verifying session...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
