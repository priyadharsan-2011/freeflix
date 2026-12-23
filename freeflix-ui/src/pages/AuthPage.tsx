import { useState, type FormEvent } from 'react';
import { LogIn, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { api } from '../api/client';
import type { AuthSession, FreeflixInfo, UserDto } from '../api/types';

interface AuthPageProps {
  info: FreeflixInfo | null;
  publicUsers: UserDto[];
  needsSetup: boolean;
  onAuthenticated: (session: AuthSession) => void;
}

export function AuthPage({ info, publicUsers, needsSetup, onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'setup'>(needsSetup ? 'setup' : 'login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showProfiles, setShowProfiles] = useState(!needsSetup && publicUsers.length > 0);

  const allowReg = info?.AllowSelfRegistration ?? true;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!username.trim()) {
      setError('Please enter a username.');
      return;
    }

    if ((mode === 'register' || mode === 'setup') && password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'setup') {
        await api.setupFirstUser(username.trim(), password);
        const session = await api.login(username.trim(), password);
        onAuthenticated(session);
      } else if (mode === 'register') {
        await api.register(username.trim(), password);
        const session = await api.login(username.trim(), password);
        onAuthenticated(session);
      } else {
        const session = await api.login(username.trim(), password);
        onAuthenticated(session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const selectProfile = (u: UserDto) => {
    setUsername(u.Name);
    setPassword('');
    setMode('login');
    setShowProfiles(false);
    setNotice(`Sign in as ${u.Name}`);
  };

  return (
    <div className="ff-auth-screen">
      <img src="./freeflix-logo.svg" alt="FREEFLIX" style={{ height: 48, marginBottom: 10 }} />
      <p style={{ margin: '0 0 26px', color: 'var(--ff-text-secondary)', fontSize: '0.94rem', letterSpacing: '0.03em' }}>
        {info?.Tagline || 'Your Entertainment. Your Library. Your Freedom.'}
      </p>

      {showProfiles && publicUsers.length > 0 ? (
        <div style={{ textAlign: 'center', width: '100%', maxWidth: 820 }}>
          <h1 style={{ fontFamily: 'var(--ff-font-display)', fontSize: '1.9rem', margin: '0 0 8px' }}>Who&apos;s watching?</h1>
          <p style={{ color: 'var(--ff-text-muted)', margin: 0, fontSize: '0.9rem' }}>Choose a profile or sign in with another account</p>
          <div className="ff-profile-grid">
            {publicUsers.map((u) => (
              <button key={u.Id} type="button" className="ff-profile-tile" onClick={() => selectProfile(u)}>
                <div className="ff-avatar ff-avatar-lg">
                  {u.PrimaryImageTag ? <img src={api.userImageUrl(u.Id, u.PrimaryImageTag)} alt={u.Name} /> : u.Name.slice(0, 1).toUpperCase()}
                </div>
                <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{u.Name}</span>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 32, display: 'flex', justifyContent: 'center', gap: 12 }}>
            <button type="button" className="ff-btn ff-btn-outline" onClick={() => setShowProfiles(false)}>
              <LogIn size={16} /> Sign In with Username
            </button>
            {allowReg ? (
              <button
                type="button"
                className="ff-btn ff-btn-primary"
                onClick={() => {
                  setMode('register');
                  setShowProfiles(false);
                }}
              >
                <UserPlus size={16} /> Create Account
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="ff-auth-card">
          {mode === 'setup' ? (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ff-amber)', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                <ShieldCheck size={16} /> Initial Server Setup
              </div>
              <h1 style={{ margin: 0, fontFamily: 'var(--ff-font-display)', fontSize: '1.55rem' }}>Create Administrator Account</h1>
              <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--ff-text-secondary)' }}>
                Welcome to your new FREEFLIX media server. Set up the first admin profile to get started.
              </p>
            </div>
          ) : (
            <div className="ff-auth-tabs" role="tablist">
              <button type="button" className={`ff-auth-tab ${mode === 'login' ? 'is-active' : ''}`} onClick={() => { setMode('login'); setError(null); }}>
                Sign In
              </button>
              <button
                type="button"
                className={`ff-auth-tab ${mode === 'register' ? 'is-active' : ''}`}
                onClick={() => { setMode('register'); setError(null); }}
                disabled={!allowReg}
                title={allowReg ? 'Create a new account' : 'Self-registration is disabled'}
              >
                Register
              </button>
            </div>
          )}

          {error ? <div className="ff-alert ff-alert-error">{error}</div> : null}
          {notice && !error ? <div className="ff-alert ff-alert-ok">{notice}</div> : null}

          <form onSubmit={handleSubmit}>
            <div className="ff-auth-field">
              <label htmlFor="ff-auth-user">Username</label>
              <input
                id="ff-auth-user"
                className="ff-input"
                type="text"
                autoComplete="username"
                placeholder={mode === 'setup' ? 'admin' : 'Enter your username'}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="ff-auth-field">
              <label htmlFor="ff-auth-pass">Password</label>
              <input
                id="ff-auth-pass"
                className="ff-input"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={mode !== 'login'}
              />
            </div>

            {mode === 'register' || mode === 'setup' ? (
              <div className="ff-auth-field">
                <label htmlFor="ff-auth-confirm">Confirm Password</label>
                <input
                  id="ff-auth-confirm"
                  className="ff-input"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Confirm password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  required
                />
              </div>
            ) : null}

            <button type="submit" className="ff-btn ff-btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'setup'
                  ? 'Initialize FREEFLIX'
                  : mode === 'register'
                    ? 'Create Free Account'
                    : 'Sign In to FREEFLIX'}
            </button>
          </form>

          {!needsSetup && publicUsers.length > 0 ? (
            <button type="button" className="ff-btn ff-btn-outline ff-btn-sm" style={{ width: '100%', marginTop: 14 }} onClick={() => setShowProfiles(true)}>
              <Users size={15} /> Switch Profile
            </button>
          ) : null}
        </div>
      )}

      <p style={{ marginTop: 30, fontSize: '0.76rem', color: 'var(--ff-text-muted)', textAlign: 'center', maxWidth: 460 }}>
        FREEFLIX is an open-source media streaming platform powered by Jellyfin (GPL-2.0-or-later). Not officially affiliated with the Jellyfin project.
      </p>
    </div>
  );
}
