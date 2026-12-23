import { Film, Heart, Play, Star, Tv } from 'lucide-react';
import { api, formatRuntime } from '../api/client';
import type { BaseItemDto } from '../api/types';

interface MediaCardProps {
  item: BaseItemDto;
  landscape?: boolean;
  onSelect: (item: BaseItemDto) => void;
  onPlay?: (item: BaseItemDto) => void;
}

export function MediaCard({ item, landscape = false, onSelect, onPlay }: MediaCardProps) {
  const imgSrc = landscape
    ? api.backdropUrl(item, 640) || api.posterUrl(item, 640)
    : api.posterUrl(item, 420);

  const progress = item.UserData?.PlayedPercentage ?? 0;
  const rating = item.CommunityRating;
  const isFav = Boolean(item.UserData?.IsFavorite);
  const subtitle =
    item.Type === 'Episode' && item.SeriesName
      ? `${item.SeriesName} · S${item.ParentIndexNumber ?? 1}E${item.IndexNumber ?? 1}`
      : [item.ProductionYear, item.Type === 'Series' ? 'Series' : formatRuntime(item.RunTimeTicks)]
          .filter(Boolean)
          .join(' · ');

  return (
    <button
      type="button"
      className={`ff-card ${landscape ? 'ff-card-landscape' : ''}`}
      onClick={() => onSelect(item)}
      aria-label={item.Name}
    >
      <div className="ff-card-media">
        {imgSrc ? (
          <img src={imgSrc} alt={item.Name} loading="lazy" />
        ) : (
          <div className="ff-card-fallback">
            {item.Type === 'Series' ? <Tv size={28} /> : <Film size={28} />}
            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{item.Name}</span>
          </div>
        )}

        <div className="ff-card-top-badges">
          <div>
            {rating ? (
              <span className="ff-card-pill">
                <Star size={11} fill="#f4a261" color="#f4a261" />
                {rating.toFixed(1)}
              </span>
            ) : null}
          </div>
          {isFav ? (
            <span className="ff-card-pill" aria-label="Favourite">
              <Heart size={11} fill="#e63946" color="#e63946" />
            </span>
          ) : null}
        </div>

        <div className="ff-card-overlay">
          <div
            className="ff-card-play"
            onClick={(e) => {
              if (onPlay && item.Type !== 'Series') {
                e.stopPropagation();
                onPlay(item);
              }
            }}
          >
            <Play size={20} fill="#fff" style={{ marginLeft: 2 }} />
          </div>
        </div>

        {progress > 0 && progress < 98 ? (
          <div className="ff-card-progress" aria-label={`${Math.round(progress)}% watched`}>
            <span style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
        ) : null}
      </div>

      <div>
        <div className="ff-card-title">{item.Name}</div>
        <div className="ff-card-meta">{subtitle || item.Type}</div>
      </div>
    </button>
  );
}
