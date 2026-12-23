import { useState, type FormEvent } from 'react';
import { LogOut, Save, Shield, User } from 'lucide-react';
import { api } from '../api/client';
import type { UserDto } from '../api/types';

interface SettingsPageProps {
  user: UserDto;
  defaultQuality: string;
  onChangeDefaultQuality: (q: string) => void;
  onLogout: () => void;
}

export function SettingsPage({ user, defaultQuality, onChangeDefaultQuality, onLogout }: SettingsPageProps) {
  const [audioLang, setAudioLang] = useState(user.Configuration?.AudioLanguagePreference || 'eng');
  const [subLang, setSubLang] = useState(user.Configuration?.SubtitleLanguagePreference || 'eng');
  const [subMode, setSubMode] = useState(user.Configuration?.SubtitleMode || 'Default');

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  const [prefMsg, setPrefMsg] = useState<string | null>(null);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const savePrefs = async (e: FormEvent) => {
    e.preventDefault();
    setPrefMsg(null);
    await api.updateUserConfiguration(user.Id, {
      ...(user.Configuration || {}),
      AudioLanguagePreference: audioLang,
      SubtitleLanguagePreference: subLang,
      SubtitleMode: subMode,
    });
    setPrefMsg('Playback preferences saved.');
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 4) {
      setPwMsg({ type: 'err', text: 'New password must be at least 4 characters.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    try {
      await api.updatePassword(user.Id, currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setPwMsg({ type: 'ok', text: 'Password updated successfully.' });
    } catch (err) {
      setPwMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update password.' });
    }
  };

  return (
    <div className="ff-page" style={{ maxWidth: 960, margin: '0 auto' }}>
      <div className="ff-page-header">
        <div>
          <h1 className="ff-page-title">Settings</h1>
          <p className="ff-page-subtitle">Manage your FREEFLIX profile, streaming quality, language preferences, and security.</p>
        </div>
        <button type="button" className="ff-btn ff-btn-danger" onClick={onLogout}>
          <LogOut size={16} /> Sign Out
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="ff-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            <div className="ff-avatar ff-avatar-lg" style={{ width: 64, height: 64, fontSize: '1.5rem' }}>
              {user.Name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div style={{ fontFamily: 'var(--ff-font-display)', fontSize: '1.25rem', fontWeight: 700 }}>{user.Name}</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <span className={`ff-badge ${user.Policy?.IsAdministrator ? 'ff-badge-red' : 'ff-badge-green'}`}>
                  {user.Policy?.IsAdministrator ? <Shield size={12} /> : <User size={12} />}
                  {user.Policy?.IsAdministrator ? 'Administrator' : 'Member'}
                </span>
              </div>
            </div>
          </div>

          <form onSubmit={savePrefs}>
            <h3>Playback &amp; Language</h3>
            {prefMsg ? <div className="ff-alert ff-alert-ok">{prefMsg}</div> : null}
            <div className="ff-auth-field">
              <label htmlFor="ff-default-quality">Default Streaming Quality</label>
              <select id="ff-default-quality" className="ff-select" value={defaultQuality} onChange={(e) => onChangeDefaultQuality(e.target.value)}>
                <option value="direct">Original (Direct Play)</option>
                <option value="1080p">1080p Full HD (8 Mbps)</option>
                <option value="720p">720p HD (4 Mbps)</option>
                <option value="480p">480p SD (1.5 Mbps)</option>
                <option value="360p">360p Data Saver</option>
              </select>
            </div>
            <div className="ff-auth-field">
              <label htmlFor="ff-audio-lang">Preferred Audio Language</label>
              <select id="ff-audio-lang" className="ff-select" value={audioLang} onChange={(e) => setAudioLang(e.target.value)}>
                <option value="eng">English</option>
                <option value="spa">Spanish</option>
                <option value="fra">French</option>
                <option value="deu">German</option>
                <option value="hin">Hindi</option>
                <option value="jpn">Japanese</option>
              </select>
            </div>
            <div className="ff-auth-field">
              <label htmlFor="ff-sub-lang">Preferred Subtitle Language</label>
              <select id="ff-sub-lang" className="ff-select" value={subLang} onChange={(e) => setSubLang(e.target.value)}>
                <option value="eng">English</option>
                <option value="spa">Spanish</option>
                <option value="fra">French</option>
                <option value="deu">German</option>
                <option value="hin">Hindi</option>
                <option value="jpn">Japanese</option>
              </select>
            </div>
            <div className="ff-auth-field">
              <label htmlFor="ff-sub-mode">Subtitle Mode</label>
              <select id="ff-sub-mode" className="ff-select" value={subMode} onChange={(e) => setSubMode(e.target.value)}>
                <option value="Default">Default</option>
                <option value="Always">Always On</option>
                <option value="None">Off</option>
              </select>
            </div>
            <button type="submit" className="ff-btn ff-btn-primary">
              <Save size={16} /> Save Preferences
            </button>
          </form>
        </div>

        <div className="ff-panel">
          <h3>Change Password</h3>
          {pwMsg ? (
            <div className={`ff-alert ${pwMsg.type === 'ok' ? 'ff-alert-ok' : 'ff-alert-error'}`}>{pwMsg.text}</div>
          ) : null}
          <form onSubmit={changePassword}>
            <div className="ff-auth-field">
              <label htmlFor="ff-cur-pw">Current Password</label>
              <input id="ff-cur-pw" type="password" className="ff-input" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required />
            </div>
            <div className="ff-auth-field">
              <label htmlFor="ff-new-pw">New Password</label>
              <input id="ff-new-pw" type="password" className="ff-input" value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
            </div>
            <div className="ff-auth-field">
              <label htmlFor="ff-confirm-pw">Confirm New Password</label>
              <input id="ff-confirm-pw" type="password" className="ff-input" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required />
            </div>
            <button type="submit" className="ff-btn ff-btn-light">Update Password</button>
          </form>

          <hr style={{ border: 'none', borderTop: '1px solid var(--ff-border)', margin: '26px 0' }} />

          <h3>About FREEFLIX</h3>
          <p style={{ margin: '0 0 8px', fontSize: '0.86rem', color: 'var(--ff-text-secondary)', lineHeight: 1.55 }}>
            <strong>FREEFLIX</strong> — Your Entertainment. Your Library. Your Freedom.
          </p>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ff-text-muted)', lineHeight: 1.55 }}>
            Independently branded open-source streaming platform built on the Jellyfin media server architecture (GNU GPL v2 or later). Not officially affiliated with the Jellyfin project.
          </p>
        </div>
      </div>
    </div>
  );
}
