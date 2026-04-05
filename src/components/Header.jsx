import { Clock3, FileCode2, Plus } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import ApiSettingsButton from './ApiSettingsButton';
import { useAuth } from '../hooks/useAuth';
import { useWorkspace } from '../hooks/useWorkspace';
import { countCodeLines, formatDateTime } from '../lib/utils';

export default function Header({ title }) {
  const location = useLocation();
  const { profile, logout } = useAuth();
  const { workspace, resetWorkspace, setActiveFilePath } = useWorkspace();
  const isDashboard = location.pathname === '/dashboard';

  return (
    <header className="sticky top-0 z-20 border-b border-white/70 bg-[rgba(255,255,255,0.74)] backdrop-blur-xl">
      <div className="page-wrap flex flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-6 lg:px-8">
        <div>
          <p className="section-kicker">{profile?.role === 'Admin' ? 'Admin workspace' : 'Student workspace'}</p>
          <h1 className="mt-1 text-[28px] font-bold tracking-[-0.05em] text-ink">{title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
            <span className="soft-stat-chip">
              <FileCode2 size={13} />
              {workspace.path}
            </span>
            <span className="soft-stat-chip">
              <Clock3 size={13} />
              Updated {formatDateTime(workspace.importedAt)}
            </span>
            <span className="soft-stat-chip">{countCodeLines(workspace.code)} active-file lines</span>
            {workspace.importedFileCount ? (
              <span className="soft-stat-chip">{workspace.importedFileCount} imported file(s)</span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          {workspace.files.length ? (
            <select
              value={workspace.activeFilePath}
              onChange={(event) => setActiveFilePath(event.target.value)}
              className="input-surface min-w-[220px] py-2.5"
            >
              {workspace.files.map((file) => (
                <option key={file.path} value={file.path}>
                  {file.path}
                </option>
              ))}
            </select>
          ) : null}
          {isDashboard ? (
            <button type="button" onClick={resetWorkspace} className="btn-primary px-4 py-2.5">
              <Plus size={16} />
              New Session
            </button>
          ) : null}
          <ApiSettingsButton />
          <button
            type="button"
            onClick={logout}
            className="btn-secondary px-4 py-2.5"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}
