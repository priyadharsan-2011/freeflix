import { useEffect, useMemo, useState } from 'react';
import { Heart, Info, Play, Sparkles, Star } from 'lucide-react';
import { api, formatRuntime } from '../api/client';
import type { BaseItemDto } from '../api/types';
import { CarouselRow } from '../components/CarouselRow';

interface HomePageProps {
  userId: string;
  refreshKey: number;
  onSelect: (item: BaseItemDto) => void;
  onPlay: (item: BaseItemDto, startSeconds?: number) => void;
  onBrowseGenre: (genre: string) => void;
  onItemMutated: () => void;
}

export function HomePage({ userId, refreshKey, onSelect, onPlay, onBrowseGenre, onItemMutated }: HomePageProps) {
  const [resumeItems, setResumeItems] = useState<BaseItemDto[]>([]);
  const [latestItems, setLatestItems] = useState<BaseItemDto[]>([]);
  const [popularMovies, setPopularMovies] = useState<BaseItemDto[]>([]);
  const [trendingMovies, setTrendingMovies] = useState<BaseItemDto[]>([]);
  const [tvShows, setTvShows] = useState<BaseItemDto[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api.getResumeItems(userId, 12).catch(() => ({ Items: [], TotalRecordCount: 0 })),
      api.getLatestItems(userId, 'Movie,Series', 16).catch(() => []),
      api.getItems(userId, { IncludeItemTypes: 'Movie', Recursive: true, SortBy: 'CommunityRating,SortName', SortOrder: 'Descending', Limit: 16 }).catch(() => ({ Items: [], TotalRecordCount: 0 })),
      api.getItems(userId, { IncludeItemTypes: 'Movie', Recursive: true, SortBy: 'PlayCount,DateCreated', SortOrder: 'Descending', Limit: 16 }).catch(() => ({ Items: [], TotalRecordCount: 0 })),
      api.getItems(userId, { IncludeItemTypes: 'Series', Recursive: true, SortBy: 'CommunityRating,SortName', SortOrder: 'Descending', Limit: 16 }).catch(() => ({ Items: [], TotalRecordCount: 0 })),
      api.getGenres(userId).catch(() => ({ Items: [], TotalRecordCount: 0 })),
    ])
      .then(([resume, latest, popular, trending, shows, genreRes]) => {
        if (!alive) return;
        const seenLatest = new Set<string>();
        const uniqueLatest = (Array.isArray(latest) ? latest : []).filter((it) => {
          if (seenLatest.has(it.Id)) return false;
          seenLatest.add(it.Id);
          return true;
        });
        setResumeItems(resume.Items || []);
        setLatestItems(uniqueLatest);
        setPopularMovies(popular.Items || []);
        setTrendingMovies(trending.Items || []);
        setTvShows(shows.Items || []);
        setGenres((genreRes.Items || []).map((g) => g.Name).slice(0, 14));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId, refreshKey]);

  const heroItems = useMemo(() => {
    const pool = [...popularMovies, ...tvShows, ...latestItems];
    const seen = new Set<string>();
    return pool
      .filter((it) => {
        if (seen.has(it.Id)) return false;
        seen.add(it.Id);
        return Boolean(api.backdropUrl(it));
      })
      .slice(0, 5);
  }, [popularMovies, tvShows, latestItems]);

  useEffect(() => {
    if (heroItems.length <= 1) return;
    const t = window.setInterval(() => {
      setHeroIndex((i) => (i + 1) % heroItems.length);
    }, 9000);
    return () => window.clearInterval(t);
  }, [heroItems.length]);

  const activeHero = heroItems[heroIndex % Math.max(1, heroItems.length)];
  const activeHeroBackdrop = activeHero ? api.backdropUrl(activeHero, 1800) : null;

  const toggleHeroFav = async () => {
    if (!activeHero) return;
    await api.setFavorite(userId, activeHero.Id, !activeHero.UserData?.IsFavorite);
    onItemMutated();
  };

  if (loading && !activeHero) {
    return (
      <div className="ff-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', gap: 16 }}>
        <div className="ff-splash-bar" />
        <div style={{ color: 'var(--ff-text-secondary)', fontSize: '0.92rem' }}>Loading your cinema library…</div>
      </div>
    );
  }

  const hasAnyContent = heroItems.length > 0 || latestItems.length > 0 || popularMovies.length > 0 || tvShows.length > 0;

  return (
    <div>
      {activeHero ? (
        <section className="ff-hero" aria-label="Featured title">
          {activeHeroBackdrop ? (
            <img key={activeHero.Id} src={activeHeroBackdrop} alt={activeHero.Name} className="ff-hero-bg" />
          ) : null}
          <div className="ff-hero-vignette" />
          <div className="ff-hero-content" key={activeHero.Id}>
            <div className="ff-hero-kicker">
              <Sparkles size={14} /> Featured on FREEFLIX
            </div>
            <h1 className="ff-hero-title">{activeHero.Name}</h1>
            <div className="ff-hero-meta">
              {activeHero.CommunityRating ? (
                <span className="ff-badge ff-badge-amber">
                  <Star size={12} fill="#f4a261" color="#f4a261" />
                  {activeHero.CommunityRating.toFixed(1)}
                </span>
              ) : null}
              {activeHero.ProductionYear ? <span className="ff-badge">{activeHero.ProductionYear}</span> : null}
              {activeHero.RunTimeTicks ? <span className="ff-badge">{formatRuntime(activeHero.RunTimeTicks)}</span> : null}
              {activeHero.Genres?.slice(0, 3).map((g) => (
                <span key={g} className="ff-badge">{g}</span>
              ))}
            </div>
            {activeHero.Overview ? <p className="ff-hero-overview">{activeHero.Overview}</p> : null}
            <div className="ff-hero-actions">
              <button
                type="button"
                className="ff-btn ff-btn-light"
                onClick={() => (activeHero.Type === 'Series' ? onSelect(activeHero) : onPlay(activeHero))}
              >
                <Play size={18} fill="#09090b" /> Watch Now
              </button>
              <button type="button" className="ff-btn ff-btn-glass" onClick={() => onSelect(activeHero)}>
                <Info size={18} /> More Info
              </button>
              <button
                type="button"
                className={`ff-icon-btn ${activeHero.UserData?.IsFavorite ? 'is-active' : ''}`}
                onClick={toggleHeroFav}
                aria-label="Favourite featured title"
              >
                <Heart size={18} fill={activeHero.UserData?.IsFavorite ? '#e63946' : 'none'} />
              </button>
            </div>
          </div>

          {heroItems.length > 1 ? (
            <div className="ff-hero-dots" aria-label="Featured slides">
              {heroItems.map((h, i) => (
                <button
                  key={h.Id}
                  type="button"
                  className={`ff-hero-dot ${i === heroIndex ? 'is-active' : ''}`}
                  onClick={() => setHeroIndex(i)}
                  aria-label={`Show ${h.Name}`}
                />
              ))}
            </div>
          ) : null}
        </section>
      ) : (
        <section className="ff-page">
          <div className="ff-empty">
            <h1 className="ff-page-title" style={{ marginBottom: 10 }}>Welcome to FREEFLIX</h1>
            <p style={{ margin: '0 auto', maxWidth: 460 }}>
              No movies or TV shows are indexed yet. Open the <strong>Admin Dashboard</strong> to add a media folder and scan your library.
            </p>
          </div>
        </section>
      )}

      {hasAnyContent ? (
        <div className="ff-rows">
          <CarouselRow title="Continue Watching" items={resumeItems} landscape onSelect={onSelect} onPlay={onPlay} />
          <CarouselRow title="Trending Movies" items={trendingMovies} onSelect={onSelect} onPlay={onPlay} />
          <CarouselRow title="Recently Added" items={latestItems} onSelect={onSelect} onPlay={onPlay} />
          <CarouselRow title="Popular Movies" items={popularMovies} onSelect={onSelect} onPlay={onPlay} />
          <CarouselRow title="TV Shows" items={tvShows} onSelect={onSelect} />

          {genres.length > 0 ? (
            <section>
              <div className="ff-row-header">
                <h2 className="ff-row-title">Categories &amp; Genres</h2>
              </div>
              <div className="ff-genre-strip">
                {genres.map((g) => (
                  <button key={g} type="button" className="ff-genre-tile" onClick={() => onBrowseGenre(g)}>
                    {g}
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
