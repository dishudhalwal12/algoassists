import { useEffect, useState } from 'react';
import { ShieldCheck, Users2 } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import SkeletonBlock from '../components/SkeletonBlock';
import StatsCard from '../components/StatsCard';
import StatusBanner from '../components/StatusBanner';
import { useAuth } from '../hooks/useAuth';
import { getAdminUsers, getUserStats } from '../lib/firestore';
import { formatDateTime, initials, statusTone } from '../lib/utils';

export default function AdminPanel() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    sessionsToday: 0,
    apiCalls: 0,
    errorsFixed: 0,
  });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);

    Promise.allSettled([getUserStats(user.uid, true), getAdminUsers()])
      .then(([statsResult, usersResult]) => {
        if (statsResult.status === 'fulfilled') {
          setStats(statsResult.value);
        }
        if (usersResult.status === 'fulfilled') {
          setUsers(usersResult.value);
        }
      })
      .finally(() => setLoading(false));
  }, [user?.uid]);

  const displayStats = stats;
  const displayUsers = users;
  const showingPreview = !displayUsers.length;

  return (
    <div className="space-y-6">
      <section className="hero-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="soft-stat-chip">
              <ShieldCheck size={14} />
              Admin command center
            </span>
            <h2 className="mt-4 text-[30px] font-bold tracking-[-0.06em] text-ink">
              Monitor adoption, surface user activity, and keep the admin view polished even before production volume lands.
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-[#555555]">
              Live Firestore metrics populate this page when available, while workspace records and summaries remain visible so the admin surface always feels complete and readable.
            </p>
          </div>
          <div className="glass-panel px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Environment</p>
            <p className="mt-2 text-lg font-semibold text-ink">Workspace status healthy</p>
          </div>
        </div>
      </section>

      {showingPreview ? (
        <StatusBanner
          tone="info"
          title="No admin records yet"
          description="User records and counts will appear here automatically as real account activity is written to Firestore."
        />
      ) : null}

      <section className="grid gap-5 xl:grid-cols-4">
        <StatsCard label="Total Users" value={displayStats.totalUsers} note="Registered users visible to the admin workspace." trend="Tenant growth" />
        <StatsCard label="Sessions Today" value={displayStats.sessionsToday} note="Sessions created across the app today." trend="Cross-product engagement" />
        <StatsCard label="API Calls" value={displayStats.apiCalls} note="Tracked usage across docs, explainers, GitHub, and detection." trend="Runtime throughput" />
        <StatsCard label="Errors Fixed" value={displayStats.errorsFixed} note="Fixes applied from saved detection sessions." trend="Developer impact" />
      </section>

      <section className="panel-card overflow-hidden">
        <div className="border-b border-border px-6 py-5">
          <div className="flex items-center gap-3">
            <Users2 size={18} className="text-accent" />
            <h2 className="panel-title">User Management</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted">Live user records, roles, and recent activity from Firestore.</p>
        </div>
        {loading ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonBlock key={index} className="h-16 w-full rounded-[18px]" />
            ))}
          </div>
        ) : (
          displayUsers.length ? (
            <div className="table-shell m-4 overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-[#fffaf7]">
                  <tr>
                    <th className="table-header px-6 py-4">User</th>
                    <th className="table-header px-6 py-4">Role</th>
                    <th className="table-header px-6 py-4">Sessions</th>
                    <th className="table-header px-6 py-4">Status</th>
                    <th className="table-header px-6 py-4">Last Seen</th>
                    <th className="table-header px-6 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-white">
                  {displayUsers.map((entry) => (
                    <tr key={entry.id} className="table-row-hover text-sm text-[#555555]">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
                            {initials(entry.name)}
                          </div>
                          <div>
                            <p className="font-medium text-ink">{entry.name}</p>
                            <p className="mt-1 text-xs text-muted">{entry.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">{entry.role}</td>
                      <td className="px-6 py-4">{entry.sessionsCount || 0}</td>
                      <td className="px-6 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone(entry.status)}`}>
                          {entry.status || 'Unknown'}
                        </span>
                      </td>
                      <td className="px-6 py-4">{formatDateTime(entry.lastSeenAt)}</td>
                      <td className="px-6 py-4">
                        <a
                          href={`mailto:${entry.email}`}
                          className="btn-secondary px-3 py-2 text-xs"
                        >
                          Email User
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                title="No users to manage yet"
                description="Once people sign up and create activity, their accounts will appear here with role and session details."
              />
            </div>
          )
        )}
      </section>
    </div>
  );
}
