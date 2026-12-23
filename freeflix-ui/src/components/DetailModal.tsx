import { useEffect, useState } from 'react';
import { Check, Heart, Play, RotateCcw, Star, X } from 'lucide-react';
import { api, formatRuntime } from '../api/client';
import type { BaseItemDto } from '../api/types';
import { MediaCard } from './MediaCard';

interface DetailModalProps {
  userId: string;
  item: BaseItemDto;
  onClose: () => void;
  onPlay: (item: BaseItemDto, startSeconds?: number) => void;
  onSelectItem: (item: BaseItemDto) => void;
  onItemMutated: () => void;
}

export function DetailModal({ userId, item: initialItem, onClose, onPlay, onSelectItem, onItemMutated }: DetailModalProps) {
  const [item, setItem] = useState<BaseItemDto>(initialItem);
  const [seasons, setSeasons] = useState<BaseItemDto[]>([]);
  const [activeSeasonId, setActiveSeasonId] = useState<string>('');
  const [episodes, setEpisodes] = useState<BaseItemDto[]>([]);
  const [similar, setSimilar] = useState<BaseItemDto[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setItem(initialItem);
    setSeasons([]);
    setEpisodes([]);
    setSimilar([]);

    api.getItem(userId, initialItem.Id)
      .then((full) => {
        if (alive) setItem(full);
      })
      .catch(() => {});

    api.getSimilarItems(userId, initialItem.Id, 8)
      .then((res) => {
        if (alive) setSimilar(res.Items || []);
      })
      .catch(() => {});

    if (initialItem.Type === 'Series') {
      api.getSeasons(userId, initialItem.Id)
        .then((res) => {
          if (!alive) return;
          const list = res.Items || [];
          setSeasons(list);
          if (list.length > 0) setActiveSeasonId(list[0].Id);
        })
        .catch(() => {});
    }

    return () => {
      alive = false;
    };
  }, [userId, initialItem]);

  useEffect(() => {
    if (item.Type !== 'Series' || !activeSeasonId) return;
    let alive = true;
    api.getEpisodes(userId, item.Id, activeSeasonId)
      .then((res) => {
        if (alive) setEpisodes(res.Items || []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId, item.Id, item.Type, activeSeasonId]);

  const toggleFavorite = async () => {
    setBusy(true);
    const next = !item.UserData?.IsFavorite;
    try {
      await api.setFavorite(userId, item.Id, next);
      setItem({ ...item, UserData: { ...item.UserData, IsFavorite: next } });
      onItemMutated();
    } finally {
      setBusy(false);
    }
  };

  const togglePlayed = async () => {
    setBusy(true);
    const next = !item.UserData?.Played;
    try {
      await api.setPlayed(userId, item.Id, next);
      setItem({ ...item, UserData: { ...item.UserData, Played: next, PlayedPercentage: next ? 100 : 0 } });
      onItemMutated();
    } finally {
      setBusy(false);
    }
  };

  const backdrop = api.backdropUrl(item, 1400);
  const poster = api.posterUrl(item, 420);
  const resumeSeconds = item.UserData?.PlaybackPositionTicks ? item.UserData.PlaybackPositionTicks / 10_000_000 : 0;
  const mediaStreams = item.MediaSources?.[0]?.MediaStreams ?? [];
  const audioCount = mediaStreams.filter((s) => s.Type === 'Audio').length;
  const subCount = mediaStreams.filter((s) => s.Type === 'Subtitle').length;
  const videoStream = mediaStreams.find((s) => s.Type === 'Video');
  const resolutionLabel =
    videoStream?.Height && videoStream.Height >= 2000
      ? '4K UHD'
      : videoStream?.Height && videoStream.Height >= 1000
        ? '1080p HD'
        : videoStream?.Height && videoStream.Height >= 700
          ? '720p HD'
          : videoStream?.Height
            ? `${videoStream.Height}p`
            : null;

  const handlePrimaryPlay = () => {
    if (item.Type === 'Series') {
      if (episodes.length > 0) onPlay(episodes[0], 0);
      return;
    }
    onPlay(item, resumeSeconds > 5 ? resumeSeconds : 0);
  };

  return (
    <div className="ff-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={item.Name}>
      <div className="ff-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ff-icon-btn ff-modal-close" onClick={onClose} aria-label="Close details">
          <X size={20} />
        </button>

        <div className="ff-detail-hero">
          {backdrop ? <img src={backdrop} alt={item.Name} /> : null}
        </div>

        <div className="ff-detail-body">
          <div className="ff-detail-grid">
            <div className="ff-detail-poster">
              {poster ? <img src={poster} alt={item.Name} /> : null}
            </div>
            <div>
              <h2 className="ff-detail-title">{item.Name}</h2>
              <div className="ff-hero-meta" style={{ marginBottom: 14 }}>
                {item.CommunityRating ? (
                  <span className="ff-badge ff-badge-amber">
                    <Star size={12} fill="#f4a261" color="#f4a261" />
                    {item.CommunityRating.toFixed(1)}
                  </span>
                ) : null}
                {item.ProductionYear ? <span className="ff-badge">{item.ProductionYear}</span> : null}
                {item.OfficialRating ? <span className="ff-badge">{item.OfficialRating}</span> : null}
                {item.RunTimeTicks ? <span className="ff-badge">{formatRuntime(item.RunTimeTicks)}</span> : null}
                {resolutionLabel ? <span className="ff-badge ff-badge-red">{resolutionLabel}</span> : null}
                {audioCount > 1 ? <span className="ff-badge">{audioCount} Audio</span> : null}
                {subCount > 0 ? <span className="ff-badge">{subCount} Subtitles</span> : null}
              </div>

              {item.Genres?.length ? (
                <div style={{ color: 'var(--ff-text-secondary)', fontSize: '0.86rem', marginBottom: 16 }}>
                  {item.Genres.join(' · ')}
                </div>
              ) : null}

              <div className="ff-hero-actions">
                <button
                  type="button"
                  className="ff-btn ff-btn-primary"
                  onClick={handlePrimaryPlay}
                  disabled={item.Type === 'Series' && episodes.length === 0}
                >
                  <Play size={18} fill="#fff" />
                  {resumeSeconds > 5 && item.Type !== 'Series' ? 'Resume Playback' : 'Play Now'}
                </button>
                {resumeSeconds > 5 && item.Type !== 'Series' ? (
                  <button type="button" className="ff-btn ff-btn-glass" onClick={() => onPlay(item, 0)}>
                    <RotateCcw size={16} />
                    Start Over
                  </button>
                ) : null}
                <button
                  type="button"
                  className={`ff-icon-btn ${item.UserData?.IsFavorite ? 'is-active' : ''}`}
                  onClick={toggleFavorite}
                  disabled={busy}
                  title={item.UserData?.IsFavorite ? 'Remove from Favourites' : 'Add to Favourites'}
                  aria-label="Toggle Favourite"
                >
                  <Heart size={18} fill={item.UserData?.IsFavorite ? '#e63946' : 'none'} />
                </button>
                <button
                  type="button"
                  className={`ff-icon-btn ${item.UserData?.Played ? 'is-active' : ''}`}
                  onClick={togglePlayed}
                  disabled={busy}
                  title={item.UserData?.Played ? 'Mark as Unwatched' : 'Mark as Watched'}
                  aria-label="Toggle Watched"
                >
                  <Check size={18} />
                </button>
              </div>
            </div>
          </div>

          {item.Overview ? <p className="ff-detail-overview">{item.Overview}</p> : null}

          {item.Type === 'Series' && seasons.length > 0 ? (
            <div style={{ marginTop: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <h3 style={{ margin: 0, fontFamily: 'var(--ff-font-display)' }}>Episodes</h3>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {seasons.map((s) => (
                    <button
                      key={s.Id}
                      type="button"
                      className={`ff-chip ${activeSeasonId === s.Id ? 'is-active' : ''}`}
                      onClick={() => setActiveSeasonId(s.Id)}
                    >
                      {s.Name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="ff-episode-list">
                {episodes.map((ep) => {
                  const thumb = api.backdropUrl(ep, 360) || api.posterUrl(ep, 360);
                  return (
                    <div key={ep.Id} className="ff-episode-row">
                      <div className="ff-episode-thumb">
                        {thumb ? <img src={thumb} alt={ep.Name} /> : null}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>
                          {ep.IndexNumber ? `${ep.IndexNumber}. ` : ''}
                          {ep.Name}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--ff-text-secondary)', lineHeight: 1.45 }}>
                          {ep.Overview || 'Ready to stream in HD.'}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--ff-text-muted)', marginTop: 4 }}>
                          {formatRuntime(ep.RunTimeTicks)}
                        </div>
                      </div>
                      <button type="button" className="ff-btn ff-btn-light ff-btn-sm" onClick={() => onPlay(ep, 0)}>
                        <Play size={14} fill="#09090b" /> Play
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {item.People?.length ? (
            <div style={{ marginTop: 26 }}>
              <h3 style={{ margin: '0 0 12px', fontFamily: 'var(--ff-font-display)', fontSize: '1.05rem' }}>Cast & Crew</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {item.People.slice(0, 10).map((p, idx) => (
                  <span key={`${p.Name}-${idx}`} className="ff-badge" style={{ padding: '6px 12px' }}>
                    {p.Name}
                    {p.Role ? <span style={{ color: 'var(--ff-text-muted)' }}> · {p.Role}</span> : null}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {similar.length > 0 ? (
            <div style={{ marginTop: 30 }}>
              <h3 style={{ margin: '0 0 14px', fontFamily: 'var(--ff-font-display)', fontSize: '1.1rem' }}>More Like This</h3>
              <div className="ff-carousel">
                {similar.map((s) => (
                  <MediaCard key={s.Id} item={s} onSelect={onSelectItem} />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
