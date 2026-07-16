'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import { apiFetch } from '@/utils/api';

interface DashboardStats {
  totalPlayers: number;
  activePlayers: number;
  inactivePlayers: number;
  totalCoins: number;
}

interface Player {
  id: number;
  player_code: string;
  username: string;
  balance: number;
  is_active: boolean;
  created_at: string;
}

interface AdminMatch {
  id: string;
  sport: string;
  home_team: string;
  away_team: string;
  status: string;
  is_betting_suspended: boolean;
}

function AdminDashboardContent() {
  const router = useRouter();
  
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [search, setSearch] = useState('');
  const [matches, setMatches] = useState<AdminMatch[]>([]);

  const [showCreateMatch, setShowCreateMatch] = useState(false);
  const [showResolveMatch, setShowResolveMatch] = useState<AdminMatch | null>(null);

  const [matchSport, setMatchSport] = useState('soccer');
  const [matchHomeTeam, setMatchHomeTeam] = useState('');
  const [matchAwayTeam, setMatchAwayTeam] = useState('');
  const [matchStartTime, setMatchStartTime] = useState('');
  const [resolveHomeScore, setResolveHomeScore] = useState('0');
  const [resolveAwayScore, setResolveAwayScore] = useState('0');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState<Player | null>(null);
  const [showView, setShowView] = useState<Player | null>(null);
  const [showDelete, setShowDelete] = useState<Player | null>(null);

  const [createUsername, setCreateUsername] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [editUsername, setEditUsername] = useState('');

  const [showCoins, setShowCoins] = useState<Player | null>(null);
  const [coinAction, setCoinAction] = useState<'add' | 'remove'>('add');
  const [coinAmount, setCoinAmount] = useState('');
  const [coinError, setCoinError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadData = async (searchQuery = '') => {
    setLoading(true);
    setError('');
    try {
      const statsRes = await apiFetch('/api/admin/dashboard');
      const statsData = await statsRes.json();
      if (statsData.success) setStats(statsData.data);

      const url = `/api/admin/players${searchQuery ? `?search=${encodeURIComponent(searchQuery)}` : ''}`;
      const playersRes = await apiFetch(url);
      const playersData = await playersRes.json();
      if (playersData.success) {
        setPlayers(playersData.data);
      } else {
        setError(playersData.message || 'Failed to fetch players');
      }

      const matchesRes = await apiFetch('/api/sports/matches');
      const matchesData = await matchesRes.json();
      if (matchesData.success) {
        setMatches(matchesData.data);
      }
    } catch {
      setError('Unable to connect to the server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      loadData(search);
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [search]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/admin/login');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/api/admin/players', {
        method: 'POST',
        body: JSON.stringify({ username: createUsername, password: createPassword }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCreate(false);
        setCreateUsername('');
        setCreatePassword('');
        loadData(search);
      } else {
        setError(data.message);
      }
    } catch {
      setError('Error creating player');
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEdit) return;
    setError('');
    try {
      const res = await apiFetch(`/api/admin/players/${showEdit.id}`, {
        method: 'PUT',
        body: JSON.stringify({ username: editUsername }),
      });
      const data = await res.json();
      if (data.success) {
        setShowEdit(null);
        setEditUsername('');
        loadData(search);
      } else {
        setError(data.message);
      }
    } catch {
      setError('Error editing player');
    }
  };

  const handleToggleStatus = async (player: Player) => {
    setError('');
    try {
      const res = await apiFetch(`/api/admin/players/${player.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: player.is_active ? 'Inactive' : 'Active' }),
      });
      const data = await res.json();
      if (data.success) {
        loadData(search);
      } else {
        setError(data.message);
      }
    } catch {
      setError('Error toggling status');
    }
  };

  const handleDelete = async () => {
    if (!showDelete) return;
    setError('');
    try {
      const res = await apiFetch(`/api/admin/players/${showDelete.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setShowDelete(null);
        loadData(search);
      } else {
        setError(data.message);
      }
    } catch {
      setError('Error deleting player');
    }
  };

  const handleCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showCoins) return;
    setCoinError('');
    setSuccessMessage('');

    const amountNum = parseInt(coinAmount, 10);
    if (isNaN(amountNum) || amountNum <= 0) {
      setCoinError('Amount must be greater than zero.');
      return;
    }

    try {
      const res = await apiFetch(`/api/admin/players/${showCoins.id}/balance`, {
        method: 'PATCH',
        body: JSON.stringify({ action: coinAction, amount: amountNum }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCoins(null);
        setCoinAmount('');
        setSuccessMessage(`Successfully updated balance for ${showCoins.username}.`);
        loadData(search);
        setTimeout(() => setSuccessMessage(''), 5000);
      } else {
        setCoinError(data.message);
      }
    } catch {
      setCoinError('Error updating balance.');
    }
  };

  const handleToggleSuspend = async (matchId: string, currentSuspended: boolean) => {
    try {
      const res = await apiFetch(`/api/admin/sports/matches/${matchId}/suspend`, {
        method: 'PUT',
        body: JSON.stringify({ suspend: !currentSuspended }),
      });
      if (res.ok) {
        loadData(search);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/api/admin/sports/matches', {
        method: 'POST',
        body: JSON.stringify({
          sport: matchSport,
          home_team: matchHomeTeam,
          away_team: matchAwayTeam,
          start_time: new Date(matchStartTime).toISOString(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCreateMatch(false);
        setMatchHomeTeam('');
        setMatchAwayTeam('');
        setMatchStartTime('');
        loadData(search);
      } else {
        setError(data.message);
      }
    } catch {
      setError('Error creating match');
    }
  };

  const handleResolveMatch = async () => {
    if (!showResolveMatch) return;
    setError('');
    try {
      const res = await apiFetch(`/api/admin/sports/matches/${showResolveMatch.id}/resolve`, {
        method: 'PUT',
        body: JSON.stringify({
          result: {
            home_score: parseInt(resolveHomeScore, 10),
            away_score: parseInt(resolveAwayScore, 10),
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowResolveMatch(null);
        setResolveHomeScore('0');
        setResolveAwayScore('0');
        loadData(search);
      } else {
        setError(data.message);
      }
    } catch {
      setError('Error resolving match');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8 text-slate-800 animate-fade-in">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">Admin Dashboard</h1>
            <p className="text-sm text-slate-500 mt-1">Manage players and matches</p>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/admin/change-password')}
              className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              Change Password
            </button>
            <button
              onClick={handleLogout}
              className="bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-600 transition-colors btn-press"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Banners */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-600 px-4 py-3 rounded-lg mb-4 animate-fade-in">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="bg-green-500/10 border border-green-500/20 text-green-600 px-4 py-3 rounded-lg mb-4 animate-fade-in">
            {successMessage}
          </div>
        )}

        {/* Statistics */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8 stagger-children">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all animate-fade-in-up">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">👥</div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Players</h2>
              </div>
              <p className="text-3xl font-extrabold text-slate-900">{stats.totalPlayers}</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all animate-fade-in-up">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center text-green-500">✅</div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active</h2>
              </div>
              <p className="text-3xl font-extrabold text-green-600">{stats.activePlayers}</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all animate-fade-in-up">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center text-red-500">❌</div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Inactive</h2>
              </div>
              <p className="text-3xl font-extrabold text-red-600">{stats.inactivePlayers}</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-all animate-fade-in-up">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center text-yellow-500">💰</div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Coins</h2>
              </div>
              <p className="text-3xl font-extrabold text-yellow-600">{stats.totalCoins.toLocaleString()}</p>
            </div>
          </div>
        )}

        {/* Player Management */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-extrabold text-slate-900">Players</h2>
            <div className="flex space-x-4">
              <input
                type="text"
                placeholder="Search by username..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border border-slate-300 rounded-lg px-4 py-2 w-64 text-sm focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
              />
              <button
                onClick={() => setShowCreate(true)}
                className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors text-sm font-bold btn-press"
              >
                Create Player
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Username</th>
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Balance</th>
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && players.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-500">Loading...</td>
                  </tr>
                ) : players.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-500">No players found.</td>
                  </tr>
                ) : (
                  players.map((player) => (
                    <tr key={player.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-bold">{player.username}</td>
                      <td className="p-3 font-bold text-blue-600">{player.balance.toLocaleString()}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${player.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {player.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="p-3 space-x-2">
                        <button onClick={() => setShowView(player)} className="text-slate-600 hover:text-slate-900 text-sm font-medium transition-colors">View</button>
                        <button onClick={() => { setEditUsername(player.username); setShowEdit(player); }} className="text-indigo-600 hover:text-indigo-900 text-sm font-medium transition-colors">Edit</button>
                        <button onClick={() => { setCoinError(''); setCoinAmount(''); setCoinAction('add'); setShowCoins(player); }} className="text-emerald-600 hover:text-emerald-900 text-sm font-bold bg-emerald-50 px-2 py-1 rounded transition-colors">Manage Coins</button>
                        <button onClick={() => handleToggleStatus(player)} className="text-orange-600 hover:text-orange-900 text-sm font-medium transition-colors">{player.is_active ? 'Deactivate' : 'Activate'}</button>
                        <button onClick={() => setShowDelete(player)} className="text-red-600 hover:text-red-900 text-sm font-medium transition-colors">Delete</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sports Management */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-extrabold text-slate-900">Live & Upcoming Matches</h2>
            <button
              onClick={() => setShowCreateMatch(true)}
              className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors text-sm font-bold btn-press"
            >
              + Add Match
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Sport</th>
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Match</th>
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                  <th className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {matches.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-500">No matches found.</td>
                  </tr>
                ) : (
                  matches.map((match) => (
                    <tr key={match.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-medium uppercase text-sm">{match.sport}</td>
                      <td className="p-3 font-bold">{match.home_team} vs {match.away_team}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${match.is_betting_suspended ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                          {match.is_betting_suspended ? 'Suspended' : 'Active'}
                        </span>
                      </td>
                      <td className="p-3 space-x-2">
                        <button
                          onClick={() => handleToggleSuspend(match.id, match.is_betting_suspended)}
                          className={`px-3 py-1 rounded-lg text-sm font-bold text-white transition-colors btn-press ${match.is_betting_suspended ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600'}`}
                        >
                          {match.is_betting_suspended ? 'Unsuspend' : 'Suspend'}
                        </button>
                        {match.status !== 'finished' && (
                          <button
                            onClick={() => { setResolveHomeScore('0'); setResolveAwayScore('0'); setShowResolveMatch(match); }}
                            className="px-3 py-1 rounded-lg text-sm font-bold text-white bg-blue-500 hover:bg-blue-600 transition-colors btn-press"
                          >
                            Resolve
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showCoins && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-scale-in">
            <h2 className="text-xl font-extrabold mb-4">Manage Coins</h2>
            <div className="mb-4 space-y-1">
              <p className="text-sm text-slate-500">Player: <span className="font-bold text-slate-800">{showCoins.username}</span></p>
              <p className="text-sm text-slate-500">Balance: <span className="font-bold text-blue-600">{showCoins.balance.toLocaleString()}</span></p>
            </div>
            {coinError && <div className="bg-red-50 text-red-600 text-sm p-2 rounded mb-4 border border-red-200">{coinError}</div>}
            <form onSubmit={handleCoins}>
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 mb-1">Action</label>
                <select value={coinAction} onChange={(e) => setCoinAction(e.target.value as 'add' | 'remove')} className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white">
                  <option value="add">Add Coins</option>
                  <option value="remove">Remove Coins</option>
                </select>
              </div>
              <div className="mb-6">
                <label className="block text-sm font-bold text-slate-700 mb-1">Amount</label>
                <input type="number" required min="1" value={coinAmount} onChange={(e) => setCoinAmount(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" placeholder="e.g. 500" />
              </div>
              <div className="flex justify-end space-x-3">
                <button type="button" onClick={() => setShowCoins(null)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-bold transition-colors btn-press">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-scale-in">
            <h2 className="text-xl font-extrabold mb-4">Create Player</h2>
            <form onSubmit={handleCreate}>
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 mb-1">Username</label>
                <input type="text" required value={createUsername} onChange={(e) => setCreateUsername(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              </div>
              <div className="mb-6">
                <label className="block text-sm font-bold text-slate-700 mb-1">Password</label>
                <input type="password" required value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              </div>
              <div className="flex justify-end space-x-3">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 font-bold btn-press">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEdit && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-scale-in">
            <h2 className="text-xl font-extrabold mb-4">Edit Player</h2>
            <form onSubmit={handleEdit}>
              <div className="mb-6">
                <label className="block text-sm font-bold text-slate-700 mb-1">Username</label>
                <input type="text" required value={editUsername} onChange={(e) => setEditUsername(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              </div>
              <div className="flex justify-end space-x-3">
                <button type="button" onClick={() => setShowEdit(null)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-bold btn-press">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showView && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-scale-in">
            <h2 className="text-xl font-extrabold mb-4">Player Details</h2>
            <div className="space-y-3 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <p><span className="font-bold text-slate-500">ID:</span> {showView.id}</p>
              <p><span className="font-bold text-slate-500">Username:</span> {showView.username}</p>
              <p><span className="font-bold text-slate-500">Code:</span> {showView.player_code}</p>
              <p><span className="font-bold text-slate-500">Balance:</span> {showView.balance.toLocaleString()}</p>
              <p><span className="font-bold text-slate-500">Status:</span> {showView.is_active ? 'Active' : 'Inactive'}</p>
              <p><span className="font-bold text-slate-500">Created:</span> {new Date(showView.created_at).toLocaleString()}</p>
            </div>
            <div className="flex justify-end">
              <button onClick={() => setShowView(null)} className="px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300 font-medium">Close</button>
            </div>
          </div>
        </div>
      )}

      {showDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-scale-in">
            <h2 className="text-xl font-extrabold mb-4 text-red-600">Delete Player</h2>
            <p className="mb-2">Are you sure you want to delete <span className="font-bold">{showDelete.username}</span>?</p>
            <p className="text-sm text-slate-500 mb-6 border-l-4 border-red-500 pl-3">This action cannot be undone.</p>
            <div className="flex justify-end space-x-3">
              <button onClick={() => setShowDelete(null)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Cancel</button>
              <button onClick={handleDelete} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-bold btn-press">Delete</button>
            </div>
          </div>
        </div>
      )}

      {showCreateMatch && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-scale-in">
            <h2 className="text-xl font-extrabold mb-4">Create Match</h2>
            <form onSubmit={handleCreateMatch}>
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 mb-1">Sport</label>
                <select value={matchSport} onChange={(e) => setMatchSport(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2">
                  <option value="soccer">Soccer</option>
                  <option value="basketball">Basketball</option>
                  <option value="tennis">Tennis</option>
                  <option value="cricket">Cricket</option>
                  <option value="baseball">Baseball</option>
                  <option value="football">Football</option>
                  <option value="mma">MMA</option>
                </select>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 mb-1">Home Team</label>
                <input type="text" required value={matchHomeTeam} onChange={(e) => setMatchHomeTeam(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" placeholder="e.g. Manchester United" />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 mb-1">Away Team</label>
                <input type="text" required value={matchAwayTeam} onChange={(e) => setMatchAwayTeam(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" placeholder="e.g. Arsenal" />
              </div>
              <div className="mb-6">
                <label className="block text-sm font-bold text-slate-700 mb-1">Start Time</label>
                <input type="datetime-local" required value={matchStartTime} onChange={(e) => setMatchStartTime(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              </div>
              <div className="flex justify-end space-x-3">
                <button type="button" onClick={() => setShowCreateMatch(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 font-bold btn-press">Create Match</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showResolveMatch && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-scale-in">
            <h2 className="text-xl font-extrabold mb-4">Resolve Match</h2>
            <div className="mb-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <p className="font-bold">{showResolveMatch.home_team} vs {showResolveMatch.away_team}</p>
              <p className="text-sm text-slate-500 capitalize">{showResolveMatch.sport}</p>
            </div>
            <div className="flex space-x-4 mb-6">
              <div className="flex-1">
                <label className="block text-sm font-bold text-slate-700 mb-1">{showResolveMatch.home_team} Score</label>
                <input type="number" min="0" value={resolveHomeScore} onChange={(e) => setResolveHomeScore(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-center text-lg font-bold" />
              </div>
              <div className="flex items-center text-2xl font-bold text-slate-400 pt-6">-</div>
              <div className="flex-1">
                <label className="block text-sm font-bold text-slate-700 mb-1">{showResolveMatch.away_team} Score</label>
                <input type="number" min="0" value={resolveAwayScore} onChange={(e) => setResolveAwayScore(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-center text-lg font-bold" />
              </div>
            </div>
            <div className="flex justify-end space-x-3">
              <button type="button" onClick={() => setShowResolveMatch(null)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium">Cancel</button>
              <button onClick={handleResolveMatch} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-bold btn-press">Resolve Match</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <ProtectedRoute requiredRole="admin">
      <AdminDashboardContent />
    </ProtectedRoute>
  );
}
