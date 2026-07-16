'use client';

export default function GameError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#000000] flex items-center justify-center p-4">
      <div className="bg-[#111] border border-white/10 rounded-2xl p-8 max-w-md w-full text-center">
        <h2 className="text-2xl font-bold text-white mb-2">Game Error</h2>
        <p className="text-slate-400 mb-6">
          Something went wrong loading this game.
        </p>
        <button
          onClick={reset}
          className="px-6 py-3 bg-yellow-500 text-black rounded-lg font-bold hover:bg-yellow-400 transition-colors"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
