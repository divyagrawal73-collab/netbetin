"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import { Shield, Zap, Clock, Star, ChevronRight } from "lucide-react";

export default function Home() {
  const [backendStatus, setBackendStatus] = useState<string>("Loading...");

  useEffect(() => {
    const fetchBackendStatus = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/test`);
        if (response.ok) {
          const data = await response.json();
          setBackendStatus(data.status || "Backend Running");
        } else {
          setBackendStatus("Backend Offline");
        }
      } catch {
        setBackendStatus("Backend Offline");
      }
    };

    fetchBackendStatus();
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-black relative overflow-hidden">
      <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-amber-500 rounded-full mix-blend-screen filter blur-[180px] opacity-[0.08]"></div>
      <div className="absolute bottom-1/3 right-1/4 w-64 h-64 bg-orange-500 rounded-full mix-blend-screen filter blur-[150px] opacity-[0.06]"></div>

      <main className="flex flex-col items-center justify-center space-y-8 relative z-10 animate-fade-in px-4">
        <div className="flex items-center gap-3">
          <Logo size="lg" />
          <div>
            <h1 className="text-5xl lg:text-6xl font-extrabold text-white">
              Net<span className="text-amber-400">Bet</span>
            </h1>
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-[0.3em]">Private Casino</p>
          </div>
        </div>

        <p className="text-lg font-medium text-gray-400 text-center max-w-md">
          Premium casino games with provably fair technology and instant payouts.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 mt-4">
          <Link
            href="/login"
            className="group flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-black px-8 py-3.5 rounded-xl font-bold hover:from-amber-400 hover:to-orange-400 transition-all duration-200 btn-press shadow-lg shadow-amber-500/20"
          >
            Player Login
            <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            href="/admin/login"
            className="flex items-center justify-center gap-2 bg-white/5 text-white border border-white/10 px-8 py-3.5 rounded-xl font-bold hover:bg-white/10 transition-all duration-200 btn-press"
          >
            Admin Login
          </Link>
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-500">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
          <span>{backendStatus}</span>
        </div>

        <div className="grid grid-cols-3 gap-6 mt-8 pt-8 border-t border-white/5">
          <div className="text-center">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center mx-auto mb-2">
              <Shield size={18} className="text-amber-400" />
            </div>
            <p className="text-xs font-semibold text-white">Provably Fair</p>
            <p className="text-[10px] text-gray-600">1% House Edge</p>
          </div>
          <div className="text-center">
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center mx-auto mb-2">
              <Zap size={18} className="text-green-400" />
            </div>
            <p className="text-xs font-semibold text-white">Instant Payouts</p>
            <p className="text-[10px] text-gray-600">Win & Cash Out</p>
          </div>
          <div className="text-center">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center mx-auto mb-2">
              <Clock size={18} className="text-blue-400" />
            </div>
            <p className="text-xs font-semibold text-white">24/7 Access</p>
            <p className="text-[10px] text-gray-600">Play Anytime</p>
          </div>
        </div>
      </main>
    </div>
  );
}
