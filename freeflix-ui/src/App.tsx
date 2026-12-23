import { useEffect, useState } from 'react';
import {
  Bookmark,
  Film,
  Heart,
  Home,
  Search,
  Settings,
  Shield,
  Tv,
} from 'lucide-react';
import { api, loadStoredSession } from './api/client';
import type { AuthSession, BaseItemDto, FreeflixInfo, UserDto } from './api/types';
import { DetailModal } from './components/DetailModal';
import { VideoPlayer } from './components/VideoPlayer';
import { AdminDashboard } from './pages/AdminDashboard';
import { AuthPage } from './pages/AuthPage';
import { BrowsePage, type BrowseMode } from './pages/BrowsePage';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';

type Route = 'home' | 'movies' | 'tv' | 'library' | 'favourites' | 'settings' | 'admin' | 'search';

export function App() {
  const [booting, setBooting] = useState(true);
  const [ffInfo, setFfInfo] = useState<FreeflixInfo | null>(null);
  const [publicUsers, setPublicUsers] = useState<UserDto[]>([]);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);

  const [route, setRoute] = useState<Route>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [genreJump, setGenreJump] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [detailItem, setDetailItem] = useState<BaseItemDto | null>(null);
  const [playingItem, setPlayingItem] = useState<{ item: BaseItemDto; startSeconds: number } | null>(null);
  const [defaultQuality, setDefaultQuality] = useState<string>(() => localStorage.getItem('ff_quality') || 'direct');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const boot = async () => {
      try {
        const [sys, info, users] = await Promise.all([
          api.getPublicSystemInfo().catch(() => null),
          api.getFreeflixInfo().catch(() => null),
          api.getPublicUsers().catch(() => []),
        ]);
        if (info) setFfInfo(info);
        setPublicUsers(users);
        setNeedsSetup(sys ? !sys.StartupWizardCompleted && users.length === 0 : false);

        const stored = loadStoredSession();
        if (stored?.AccessToken) {
          api.setToken(stored.AccessToken);
          try {
            const me = await api.getCurrentUser();
            setSession({ ...stored, User: me });
          } catch {
            api.setToken(undefined);
            setSession(null);
          }
        }
      } finally {
        window.setTimeout(() => setBooting(false), 380);
      }
    };
    boot();
  }, []);

  const handleAuthenticated = async (next: AuthSession) => {
    setSession(next);
    setNeedsSetup(false);
    setRoute('home');
    api.getPublicUsers().then(setPublicUsers).catch(() => {});
  };

  const handleLogout = async () => {
    await api.logout();
    setSession(null);
    setDetailItem(null);
    setPlayingItem(null);
    setRoute('home');
    api.getPublicUsers().then(setPublicUsers).catch(() => {});
  };

  const handlePlay = (item: BaseItemDto, startSeconds = 0) => {
    setDetailItem(null);
    setPlayingItem({ item, startSeconds });
  };

  const handleClosePlayer = () => {
    setPlayingItem(null);
    setRefreshKey((k) => k + 1);
  };

  const handleChangeQuality = (q: string) => {
    setDefaultQuality(q);
    localStorage.setItem('ff_quality', q);
  };

  if (booting) {
    return (
      <div className="ff-splash" role="status" aria-label="Loading FREEFLIX">
        <img src="./freeflix-logo.svg" alt="FREEFLIX" className="ff-splash-logo" />
        <div className="ff-splash-tagline">Your Entertainment. Your Library. Your Freedom.</div>
        <div className="ff-splash-bar" />
      </div>
    );
  }

  if (!session) {
    return (
      <AuthPage
        info={ffInfo}
        publicUsers={publicUsers}
        needsSetup={needsSetup}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const user = session.User;
  const isAdmin = Boolean(user.Policy?.IsAdministrator);

  const navItems: { id: Route; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'movies', label: 'Movies', icon: Film },
    { id: 'tv', label: 'TV Shows', icon: Tv },
    { id: 'library', label: 'My Library', icon: Bookmark },
    { id: 'favourites', label: 'Favourites', icon: Heart },
    { id: 'settings', label: 'Settings', icon: Settings },
    ...(isAdmin ? [{ id: 'admin' as Route, label: 'Admin Dashboard', icon: Shield }] : []),
  ];

  const navigate = (next: Route) => {
    setRoute(next);
    if (next !== 'search') setSearchQuery('');
    if (next !== 'library' && next !== 'movies') setGenreJump('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="ff-app">
      <header className={`ff-navbar ${scrolled || route !== 'home' ? 'is-scrolled' : ''}`}>
        <div className="ff-nav-left">
          <button type="button" className="ff-brand" onClick={() => navigate('home')} aria-label="FREEFLIX Home">
            <img src="./freeflix-logo.svg" alt="FREEFLIX" />
          </button>
          <nav className="ff-nav-links" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ff-nav-link ${route === item.id ? 'is-active' : ''}`}
                onClick={() => navigate(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="ff-nav-right">
          <div className="ff-search-wrap">
            <Search size={15} />
            <input
              type="search"
              className="ff-search-input"
              placeholder="Search titles, genres…"
              value={searchQuery}
              onChange={(e) => {
                const v = e.target.value;
                setSearchQuery(v);
                if (v.trim()) setRoute('search');
                else if (route === 'search') setRoute('home');
              }}
              aria-label="Search library"
            />
          </div>

          <button type="button" className="ff-profile-btn" onClick={() => navigate('settings')} aria-label="Account Settings">
            <div className="ff-avatar">
              {user.PrimaryImageTag ? <img src={api.userImageUrl(user.Id, user.PrimaryImageTag)} alt={user.Name} /> : user.Name.slice(0, 1).toUpperCase()}
            </div>
            <span className="ff-profile-name">{user.Name}</span>
          </button>
        </div>
      </header>

      <main className="ff-main">
        {route === 'home' ? (
          <HomePage
            userId={user.Id}
            refreshKey={refreshKey}
            onSelect={setDetailItem}
            onPlay={handlePlay}
            onBrowseGenre={(g) => {
              setGenreJump(g);
              setRoute('library');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onItemMutated={() => setRefreshKey((k) => k + 1)}
          />
        ) : null}

        {route === 'movies' || route === 'tv' || route === 'library' || route === 'favourites' || route === 'search' ? (
          <BrowsePage
            userId={user.Id}
            mode={route as BrowseMode}
            searchQuery={searchQuery}
            initialGenre={genreJump}
            refreshKey={refreshKey}
            onSelect={setDetailItem}
            onPlay={handlePlay}
          />
        ) : null}

        {route === 'settings' ? (
          <SettingsPage
            user={user}
            defaultQuality={defaultQuality}
            onChangeDefaultQuality={handleChangeQuality}
            onLogout={handleLogout}
          />
        ) : null}

        {route === 'admin' ? (
          <AdminDashboard currentUser={user} onCatalogUpdated={() => setRefreshKey((k) => k + 1)} />
        ) : null}
      </main>

      <footer className="ff-footer">
        <div>
          <strong style={{ color: 'var(--ff-text)' }}>FREEFLIX</strong> · Your Entertainment. Your Library. Your Freedom.
        </div>
        <div>
          Open-source platform built on Jellyfin (GPL-2.0-or-later) · Not officially affiliated with Jellyfin
        </div>
      </footer>

      <nav className="ff-mobile-nav" aria-label="Mobile navigation">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" className={route === item.id ? 'is-active' : ''} onClick={() => navigate(item.id)}>
              <Icon size={20} />
              <span>{item.label.replace('My ', '')}</span>
            </button>
          );
        })}
        <button type="button" className={route === 'settings' || route === 'admin' ? 'is-active' : ''} onClick={() => navigate(isAdmin ? 'admin' : 'settings')}>
          {isAdmin ? <Shield size={20} /> : <Settings size={20} />}
          <span>{isAdmin ? 'Admin' : 'Settings'}</span>
        </button>
      </nav>

      {detailItem ? (
        <DetailModal
          userId={user.Id}
          item={detailItem}
          onClose={() => setDetailItem(null)}
          onPlay={handlePlay}
          onSelectItem={setDetailItem}
          onItemMutated={() => setRefreshKey((k) => k + 1)}
        />
      ) : null}

      {playingItem ? (
        <VideoPlayer
          userId={user.Id}
          item={playingItem.item}
          initialStartSeconds={playingItem.startSeconds}
          defaultQuality={defaultQuality}
          onClose={handleClosePlayer}
        />
      ) : null}
    </div>
  );
}
export default App;
