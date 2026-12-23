import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  FolderPlus,
  HardDrive,
  Play,
  RefreshCw,
  ScrollText,
  Server,
  Shield,
  Square,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  FreeflixSettings,
  LogFileInfo,
  ScheduledTaskInfo,
  SessionInfo,
  SystemInfo,
  UserDto,
  VirtualFolderInfo,
} from '../api/types';

type AdminTab = 'overview' | 'users' | 'libraries' | 'sessions' | 'tasks' | 'logs' | 'branding';

interface AdminDashboardProps {
  currentUser: UserDto;
  onCatalogUpdated: () => void;
}

export function AdminDashboard({ currentUser, onCatalogUpdated }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null);
  const [counts, setCounts] = useState({ MovieCount: 0, SeriesCount: 0, EpisodeCount: 0, ItemCount: 0 });
  const [users, setUsers] = useState<UserDto[]>([]);
  const [folders, setFolders] = useState<VirtualFolderInfo[]>([]);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [tasks, setTasks] = useState<ScheduledTaskInfo[]>([]);
  const [logs, setLogs] = useState<LogFileInfo[]>([]);
  const [selectedLog, setSelectedLog] = useState<string>('');
  const [logContent, setLogContent] = useState<string>('');
  const [ffSettings, setFfSettings] = useState<FreeflixSettings>({
    AllowSelfRegistration: true,
    ServerDisplayName: 'FREEFLIX',
    Tagline: 'Your Entertainment. Your Library. Your Freedom.',
  });

  const [newUserName, setNewUserName] = useState('');
  const [newUserPw, setNewUserPw] = useState('');
  const [libName, setLibName] = useState('');
  const [libType, setLibType] = useState('movies');
  const [libPath, setLibPath] = useState('');
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const flash = (type: 'ok' | 'err', text: string) => setMessage({ type, text });

  const refreshAll = async () => {
    const [info, cnt, usr, lib, ses, tsk, lg, st] = await Promise.all([
      api.getSystemInfo().catch(() => null),
      api.getCounts().catch(() => ({ MovieCount: 0, SeriesCount: 0, EpisodeCount: 0, ItemCount: 0 })),
      api.getAllUsers().catch(() => []),
      api.getVirtualFolders().catch(() => []),
      api.getSessions().catch(() => []),
      api.getScheduledTasks().catch(() => []),
      api.getLogs().catch(() => []),
      api.getFreeflixSettings().catch(() => null),
    ]);
    if (info) setSysInfo(info);
    setCounts(cnt);
    setUsers(usr);
    setFolders(lib);
    setSessions(ses);
    setTasks(tsk);
    setLogs(lg);
    if (st) setFfSettings(st);
  };

  useEffect(() => {
    if (!currentUser.Policy?.IsAdministrator) return;
    refreshAll();
  }, [currentUser]);

  if (!currentUser.Policy?.IsAdministrator) {
    return (
      <div className="ff-page">
        <div className="ff-empty">
          <Shield size={34} style={{ marginBottom: 10, color: 'var(--ff-accent)' }} />
          <h2 style={{ margin: '0 0 6px' }}>Administrator Access Required</h2>
          <p style={{ margin: 0 }}>Sign in with an administrator profile to manage FREEFLIX server settings, users, and libraries.</p>
        </div>
      </div>
    );
  }

  const handleScanAll = async () => {
    try {
      await api.scanLibraries();
      flash('ok', 'Library scan started.');
      onCatalogUpdated();
      window.setTimeout(refreshAll, 1500);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Scan failed.');
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.createUserAdmin(newUserName.trim(), newUserPw);
      setNewUserName('');
      setNewUserPw('');
      flash('ok', 'User account created.');
      refreshAll();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not create user.');
    }
  };

  const handleDeleteUser = async (u: UserDto) => {
    if (u.Id === currentUser.Id) return;
    try {
      await api.deleteUser(u.Id);
      flash('ok', `Removed user ${u.Name}.`);
      refreshAll();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not delete user.');
    }
  };

  const handleToggleAdmin = async (u: UserDto) => {
    try {
      const next = !u.Policy?.IsAdministrator;
      await api.setUserAdmin(u.Id, (u.Policy || {}) as unknown as Record<string, unknown>, next);
      flash('ok', `${u.Name} is now ${next ? 'an Administrator' : 'a Member'}.`);
      refreshAll();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not update policy.');
    }
  };

  const handleAddLibrary = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.addVirtualFolder(libName.trim(), libType, libPath.trim());
      setLibName('');
      setLibPath('');
      flash('ok', 'Media library added and scan initiated.');
      refreshAll();
      onCatalogUpdated();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not add library.');
    }
  };

  const handleRemoveLibrary = async (name: string) => {
    try {
      await api.removeVirtualFolder(name);
      flash('ok', `Removed library ${name}.`);
      refreshAll();
      onCatalogUpdated();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not remove library.');
    }
  };

  const handleViewLog = async (name: string) => {
    setSelectedLog(name);
    setLogContent('Loading log…');
    try {
      const txt = await api.getLogContent(name);
      setLogContent(txt.slice(-18000));
    } catch {
      setLogContent('Failed to load log content.');
    }
  };

  const handleSaveBranding = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const saved = await api.updateFreeflixSettings(ffSettings);
      setFfSettings(saved);
      flash('ok', 'FREEFLIX branding and registration settings saved.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const tabs: { id: AdminTab; label: string; icon: typeof Server }[] = [
    { id: 'overview', label: 'Overview', icon: Server },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'libraries', label: 'Libraries', icon: HardDrive },
    { id: 'sessions', label: 'Sessions', icon: Activity },
    { id: 'tasks', label: 'Tasks', icon: RefreshCw },
    { id: 'logs', label: 'Logs', icon: ScrollText },
    { id: 'branding', label: 'Branding', icon: Shield },
  ];

  return (
    <div className="ff-page">
      <div className="ff-page-header">
        <div>
          <h1 className="ff-page-title">Admin Dashboard</h1>
          <p className="ff-page-subtitle">Control FREEFLIX media libraries, users, transcoding server health, and scheduled tasks.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="ff-btn ff-btn-outline ff-btn-sm" onClick={refreshAll}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="ff-btn ff-btn-primary ff-btn-sm" onClick={handleScanAll}>
            <RefreshCw size={15} /> Scan All Libraries
          </button>
          <a href="/api-docs/swagger" target="_blank" rel="noreferrer" className="ff-btn ff-btn-glass ff-btn-sm">
            API Docs
          </a>
        </div>
      </div>

      <div className="ff-tabs" role="tablist">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" className={`ff-chip ${tab === t.id ? 'is-active' : ''}`} onClick={() => { setTab(t.id); setMessage(null); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {message ? <div className={`ff-alert ${message.type === 'ok' ? 'ff-alert-ok' : 'ff-alert-error'}`}>{message.text}</div> : null}

      {tab === 'overview' ? (
        <div>
          <div className="ff-stat-grid">
            <div className="ff-stat-card"><div className="ff-stat-label">Movies</div><div className="ff-stat-value">{counts.MovieCount}</div></div>
            <div className="ff-stat-card"><div className="ff-stat-label">TV Shows</div><div className="ff-stat-value">{counts.SeriesCount}</div></div>
            <div className="ff-stat-card"><div className="ff-stat-label">Episodes</div><div className="ff-stat-value">{counts.EpisodeCount}</div></div>
            <div className="ff-stat-card"><div className="ff-stat-label">Users</div><div className="ff-stat-value">{users.length}</div></div>
            <div className="ff-stat-card"><div className="ff-stat-label">Active Sessions</div><div className="ff-stat-value">{sessions.length}</div></div>
          </div>
          <div className="ff-panel">
            <h3>Server Information</h3>
            <table className="ff-table">
              <tbody>
                <tr><th>Platform</th><td>FREEFLIX ({ffSettings.Tagline})</td></tr>
                <tr><th>Media Engine</th><td>{sysInfo?.ProductName || 'Freeflix'} / Jellyfin {sysInfo?.Version} (GPL-2.0-or-later)</td></tr>
                <tr><th>Operating System</th><td>{sysInfo?.OperatingSystemDisplayName || sysInfo?.OperatingSystem || 'Linux Server'}</td></tr>
                <tr><th>Architecture</th><td>{sysInfo?.SystemArchitecture || sysInfo?.Architecture || '—'}</td></tr>
                <tr><th>FFmpeg / Encoder</th><td>{sysInfo?.EncoderLocation || 'Configured'}</td></tr>
                <tr><th>Data Path</th><td><code>{sysInfo?.ProgramDataPath || '—'}</code></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'users' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
          <div className="ff-panel" style={{ gridColumn: 'span 2' }}>
            <h3>Accounts ({users.length})</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="ff-table">
                <thead>
                  <tr><th>User</th><th>Role</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.Id}>
                      <td style={{ fontWeight: 600 }}>{u.Name}</td>
                      <td>
                        <span className={`ff-badge ${u.Policy?.IsAdministrator ? 'ff-badge-red' : 'ff-badge-green'}`}>
                          {u.Policy?.IsAdministrator ? 'Admin' : 'Member'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          {u.Id !== currentUser.Id ? (
                            <>
                              <button type="button" className="ff-btn ff-btn-outline ff-btn-sm" onClick={() => handleToggleAdmin(u)}>
                                {u.Policy?.IsAdministrator ? 'Demote' : 'Make Admin'}
                              </button>
                              <button type="button" className="ff-btn ff-btn-danger ff-btn-sm" onClick={() => handleDeleteUser(u)} aria-label={`Delete ${u.Name}`}>
                                <Trash2 size={14} />
                              </button>
                            </>
                          ) : <span style={{ color: 'var(--ff-text-muted)', fontSize: '0.8rem' }}>Current session</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ff-panel">
            <h3><UserPlus size={16} style={{ verticalAlign: -2, marginRight: 6 }} />Add User</h3>
            <form onSubmit={handleCreateUser}>
              <div className="ff-auth-field">
                <label htmlFor="ff-add-user">Username</label>
                <input id="ff-add-user" className="ff-input" value={newUserName} onChange={(e) => setNewUserName(e.target.value)} required />
              </div>
              <div className="ff-auth-field">
                <label htmlFor="ff-add-pw">Password</label>
                <input id="ff-add-pw" type="password" className="ff-input" value={newUserPw} onChange={(e) => setNewUserPw(e.target.value)} required />
              </div>
              <button type="submit" className="ff-btn ff-btn-primary">Create User</button>
            </form>
          </div>
        </div>
      ) : null}

      {tab === 'libraries' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
          <div className="ff-panel">
            <h3>Configured Libraries ({folders.length})</h3>
            {folders.length === 0 ? <p style={{ color: 'var(--ff-text-muted)' }}>No media folders configured yet.</p> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {folders.map((f) => (
                  <div key={f.Name} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--ff-border)', background: 'var(--ff-bg-elevated)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{f.Name} <span className="ff-badge" style={{ marginLeft: 6 }}>{f.CollectionType || 'mixed'}</span></div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ff-text-muted)', marginTop: 4 }}>{f.Locations.join(', ')}</div>
                    </div>
                    <button type="button" className="ff-btn ff-btn-danger ff-btn-sm" onClick={() => handleRemoveLibrary(f.Name)} aria-label={`Remove ${f.Name}`}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ff-panel">
            <h3><FolderPlus size={16} style={{ verticalAlign: -2, marginRight: 6 }} />Add Media Library</h3>
            <form onSubmit={handleAddLibrary}>
              <div className="ff-auth-field">
                <label htmlFor="ff-lib-name">Library Name</label>
                <input id="ff-lib-name" className="ff-input" placeholder="Movies" value={libName} onChange={(e) => setLibName(e.target.value)} required />
              </div>
              <div className="ff-auth-field">
                <label htmlFor="ff-lib-type">Content Type</label>
                <select id="ff-lib-type" className="ff-select" value={libType} onChange={(e) => setLibType(e.target.value)}>
                  <option value="movies">Movies</option>
                  <option value="tvshows">TV Shows</option>
                  <option value="music">Music</option>
                </select>
              </div>
              <div className="ff-auth-field">
                <label htmlFor="ff-lib-path">Server Folder Path</label>
                <input id="ff-lib-path" className="ff-input" placeholder="/media/movies" value={libPath} onChange={(e) => setLibPath(e.target.value)} required />
              </div>
              <button type="submit" className="ff-btn ff-btn-primary">Add Library</button>
            </form>
          </div>
        </div>
      ) : null}

      {tab === 'sessions' ? (
        <div className="ff-panel">
          <h3>Active Client Sessions ({sessions.length})</h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="ff-table">
              <thead><tr><th>Client</th><th>User</th><th>Now Playing</th><th>Control</th></tr></thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.Id}>
                    <td><strong>{s.Client}</strong><div style={{ fontSize: '0.78rem', color: 'var(--ff-text-muted)' }}>{s.DeviceName}</div></td>
                    <td>{s.UserName || '—'}</td>
                    <td>{s.NowPlayingItem ? s.NowPlayingItem.Name : <span style={{ color: 'var(--ff-text-muted)' }}>Idle</span>}</td>
                    <td>
                      {s.NowPlayingItem ? (
                        <button type="button" className="ff-btn ff-btn-danger ff-btn-sm" onClick={() => api.stopRemoteSession(s.Id).then(refreshAll)}>
                          <Square size={12} /> Stop
                        </button>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'tasks' ? (
        <div className="ff-panel">
          <h3>Scheduled Server Tasks</h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="ff-table">
              <thead><tr><th>Task</th><th>Category</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.Id}>
                    <td><strong>{t.Name}</strong><div style={{ fontSize: '0.78rem', color: 'var(--ff-text-muted)' }}>{t.Description}</div></td>
                    <td><span className="ff-badge">{t.Category}</span></td>
                    <td><span className={`ff-badge ${t.State === 'Running' ? 'ff-badge-amber' : 'ff-badge-green'}`}>{t.State}</span></td>
                    <td>
                      <button type="button" className="ff-btn ff-btn-outline ff-btn-sm" disabled={t.State === 'Running'} onClick={() => api.runScheduledTask(t.Id).then(() => { flash('ok', `Started task: ${t.Name}`); window.setTimeout(refreshAll, 1200); })}>
                        <Play size={12} /> Run
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'logs' ? (
        <div className="ff-panel">
          <h3>Server Logs</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {logs.slice(0, 8).map((l) => (
              <button key={l.Name} type="button" className={`ff-chip ${selectedLog === l.Name ? 'is-active' : ''}`} onClick={() => handleViewLog(l.Name)}>
                {l.Name}
              </button>
            ))}
          </div>
          {selectedLog ? <pre className="ff-log-viewer">{logContent}</pre> : <p style={{ color: 'var(--ff-text-muted)' }}>Select a log file above to inspect server activity.</p>}
        </div>
      ) : null}

      {tab === 'branding' ? (
        <div className="ff-panel" style={{ maxWidth: 640 }}>
          <h3>FREEFLIX Identity &amp; Registration</h3>
          <form onSubmit={handleSaveBranding}>
            <div className="ff-auth-field">
              <label htmlFor="ff-b-name">Server Display Name</label>
              <input id="ff-b-name" className="ff-input" value={ffSettings.ServerDisplayName} onChange={(e) => setFfSettings({ ...ffSettings, ServerDisplayName: e.target.value })} />
            </div>
            <div className="ff-auth-field">
              <label htmlFor="ff-b-tag">Tagline</label>
              <input id="ff-b-tag" className="ff-input" value={ffSettings.Tagline} onChange={(e) => setFfSettings({ ...ffSettings, Tagline: e.target.value })} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 20px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={ffSettings.AllowSelfRegistration}
                onChange={(e) => setFfSettings({ ...ffSettings, AllowSelfRegistration: e.target.checked })}
                style={{ width: 18, height: 18, accentColor: 'var(--ff-accent)' }}
              />
              <span>Allow public self-registration for standard member accounts</span>
            </label>
            <button type="submit" className="ff-btn ff-btn-primary">Save Branding Settings</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
