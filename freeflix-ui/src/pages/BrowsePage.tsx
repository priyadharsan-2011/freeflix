import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { BaseItemDto } from '../api/types';
import { MediaCard } from '../components/MediaCard';

export type BrowseMode = 'movies' | 'tv' | 'library' | 'favourites' | 'search';

interface BrowsePageProps {
  userId: string;
  mode: BrowseMode;
  searchQuery: string;
  initialGenre?: string;
  refreshKey: number;
  onSelect: (item: BaseItemDto) => void;
  onPlay: (item: BaseItemDto, startSeconds?: number) => void;
}

export function BrowsePage({ userId, mode, searchQuery, initialGenre = '', refreshKey, onSelect, onPlay }: BrowsePageProps) {
  const [items, setItems] = useState<BaseItemDto[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [selectedGenre, setSelectedGenre] = useState<string>(initialGenre);
  const [sortBy, setSortBy] = useState<string>('SortName');
  const [sortOrder, setSortOrder] = useState<'Ascending' | 'Descending'>('Ascending');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [libraryTab, setLibraryTab] = useState<'all' | 'history' | 'resume'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedGenre(initialGenre);
  }, [initialGenre, mode]);

  useEffect(() => {
    api.getGenres(userId)
      .then((res) => setGenres((res.Items || []).map((g) => g.Name)))
      .catch(() => {});
  }, [userId]);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    const load = async () => {
      if (mode === 'library' && libraryTab === 'resume') {
        return api.getResumeItems(userId, 50);
      }

      const params: Record<string, string | number | boolean | undefined> = {
        Recursive: true,
        SortBy: sortBy,
        SortOrder: sortOrder,
        Limit: 100,
      };

      if (mode === 'movies') params.IncludeItemTypes = 'Movie';
      else if (mode === 'tv') params.IncludeItemTypes = 'Series';
      else if (mode === 'library' && libraryTab === 'history') {
        params.IncludeItemTypes = 'Movie,Episode';
        params.Filters = 'IsPlayed';
        params.SortBy = 'DatePlayed';
        params.SortOrder = 'Descending';
      } else if (mode === 'favourites') {
        params.IncludeItemTypes = 'Movie,Series,Episode';
        params.Filters = 'IsFavorite';
      } else {
        params.IncludeItemTypes = 'Movie,Series';
      }

      if (selectedGenre) params.Genres = selectedGenre;
      if (yearFilter) params.Years = yearFilter;
      if (searchQuery.trim()) params.SearchTerm = searchQuery.trim();

      return api.getItems(userId, params);
    };

    load()
      .then((res) => {
        if (alive) setItems(res.Items || []);
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [userId, mode, selectedGenre, sortBy, sortOrder, yearFilter, searchQuery, libraryTab, refreshKey]);

  const titleMap: Record<BrowseMode, { title: string; subtitle: string }> = {
    movies: { title: 'Movies', subtitle: 'Explore feature films with HD streaming, multiple audio tracks, and subtitles.' },
    tv: { title: 'TV Shows', subtitle: 'Series, seasons, and episodes synced with your watch progress.' },
    library: { title: 'My Library', subtitle: 'Browse everything indexed on your FREEFLIX server, continue watching, or revisit watch history.' },
    favourites: { title: 'Favourites', subtitle: 'Your personally curated watchlist of favourite movies and series.' },
    search: { title: searchQuery ? `Results for “${searchQuery}”` : 'Search Catalog', subtitle: 'Filter across movies, series, and genres in real time.' },
  };

  const years = ['2026', '2025', '2024', '2023', '2022', '2021', '2020'];

  return (
    <div className="ff-page">
      <div className="ff-page-header">
        <div>
          <h1 className="ff-page-title">{titleMap[mode].title}</h1>
          <p className="ff-page-subtitle">{titleMap[mode].subtitle}</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select
            className="ff-select"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="Filter by year"
          >
            <option value="">All Years</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            className="ff-select"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [by, ord] = e.target.value.split(':') as [string, 'Ascending' | 'Descending'];
              setSortBy(by);
              setSortOrder(ord);
            }}
            aria-label="Sort results"
          >
            <option value="SortName:Ascending">Title (A–Z)</option>
            <option value="SortName:Descending">Title (Z–A)</option>
            <option value="DateCreated:Descending">Recently Added</option>
            <option value="PremiereDate:Descending">Newest Releases</option>
            <option value="CommunityRating:Descending">Top Rated</option>
          </select>
        </div>
      </div>

      {mode === 'library' ? (
        <div className="ff-tabs">
          <button type="button" className={`ff-chip ${libraryTab === 'all' ? 'is-active' : ''}`} onClick={() => setLibraryTab('all')}>All Titles</button>
          <button type="button" className={`ff-chip ${libraryTab === 'resume' ? 'is-active' : ''}`} onClick={() => setLibraryTab('resume')}>Continue Watching</button>
          <button type="button" className={`ff-chip ${libraryTab === 'history' ? 'is-active' : ''}`} onClick={() => setLibraryTab('history')}>Watch History</button>
        </div>
      ) : null}

      {genres.length > 0 && !(mode === 'library' && libraryTab !== 'all') ? (
        <div className="ff-filter-bar" role="group" aria-label="Genre filter">
          <button type="button" className={`ff-chip ${selectedGenre === '' ? 'is-active' : ''}`} onClick={() => setSelectedGenre('')}>
            All Genres
          </button>
          {genres.slice(0, 14).map((g) => (
            <button key={g} type="button" className={`ff-chip ${selectedGenre === g ? 'is-active' : ''}`} onClick={() => setSelectedGenre(g)}>
              {g}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}>
          <div className="ff-splash-bar" />
        </div>
      ) : items.length === 0 ? (
        <div className="ff-empty">
          <p style={{ margin: 0, fontSize: '0.96rem' }}>No matching titles found.</p>
          {(selectedGenre || yearFilter || searchQuery) ? (
            <button
              type="button"
              className="ff-btn ff-btn-outline ff-btn-sm"
              style={{ marginTop: 14 }}
              onClick={() => {
                setSelectedGenre('');
                setYearFilter('');
              }}
            >
              Clear Filters
            </button>
          ) : null}
        </div>
      ) : (
        <div className="ff-grid">
          {items.map((item) => (
            <MediaCard
              key={item.Id}
              item={item}
              landscape={mode === 'library' && libraryTab === 'resume'}
              onSelect={onSelect}
              onPlay={onPlay}
            />
          ))}
        </div>
      )}
    </div>
  );
}
