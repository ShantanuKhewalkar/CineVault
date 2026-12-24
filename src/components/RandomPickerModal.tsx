import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shuffle, Star, X } from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import { ALL_GENRES, type MediaItem } from '../shared/types';
import { PosterArt } from './PosterArt';

interface RandomPickerModalProps {
  open: boolean;
  onClose: () => void;
  catalog: MediaItem[];
}

export function RandomPickerModal({ open, onClose, catalog }: RandomPickerModalProps) {
  const { library } = useCineVault();
  const [source, setSource] = useState<'catalog' | 'wishlist'>('catalog');
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');
  const [picked, setPicked] = useState<MediaItem | null>(null);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);

  if (!open) return null;

  const spin = () => {
    const wishlistItems: MediaItem[] = library
      .filter((e) => e.inWishlist)
      .map((e) => ({
        tmdbId: e.tmdbId,
        mediaType: e.mediaType,
        title: e.title,
        originalTitle: e.title,
        overview: e.notes || 'Saved on your personal wishlist.',
        releaseDate: `${e.year}-01-01`,
        year: e.year,
        genres: e.genres,
        genreIds: [],
        originalLanguage: e.originalLanguage,
        languageLabel: e.languageLabel,
        voteAverage: e.voteAverage,
        voteCount: 0,
        popularity: 50,
        runtimeMinutes: e.runtimeMinutes,
        posterUrl: e.posterUrl,
        backdropUrl: e.backdropUrl,
        posterPalette: e.posterPalette,
        source: 'catalog',
      }));

    let pool = source === 'wishlist' ? wishlistItems : catalog;
    if (typeFilter !== 'all') pool = pool.filter((i) => i.mediaType === typeFilter);
    if (genreFilter !== 'all') {
      const g = genreFilter.toLowerCase();
      pool = pool.filter((i) => i.genres.some((x) => x.toLowerCase() === g));
    }

    if (pool.length === 0) {
      setPicked(null);
      setEmptyMessage(
        source === 'wishlist'
          ? 'No wishlist titles match those filters yet. Try switching to the full catalog.'
          : 'No titles match those filters. Broaden the genre or format.'
      );
      return;
    }

    setEmptyMessage(null);
    const randomIdx = Math.floor(Math.random() * pool.length);
    setPicked(pool[randomIdx]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Random Watch Picker"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#14131A] dark:text-[#F4F2F8]">
              Random Watch Picker
            </h2>
            <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] mt-1">
              Let CineVault pick your next film or series from your wishlist or catalog.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Random Watch Picker"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-[#5C5868] dark:text-[#9D96AD] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">
            <span>Pick from</span>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as 'catalog' | 'wishlist')}
              className="w-full rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 py-2 text-sm text-[#14131A] dark:text-[#F4F2F8]"
            >
              <option value="catalog">Full Catalog</option>
              <option value="wishlist">My Wishlist</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">
            <span>Format</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'movie' | 'tv')}
              className="w-full rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 py-2 text-sm text-[#14131A] dark:text-[#F4F2F8]"
            >
              <option value="all">Movies &amp; TV</option>
              <option value="movie">Movies only</option>
              <option value="tv">TV Series only</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">
            <span>Genre</span>
            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              className="w-full rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 py-2 text-sm text-[#14131A] dark:text-[#F4F2F8]"
            >
              <option value="all">Any genre</option>
              {ALL_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={spin}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2.5 transition-colors"
        >
          <Shuffle className="w-4 h-4" />
          {picked ? 'Pick another title' : 'Pick something to watch'}
        </button>

        {emptyMessage && (
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] text-center py-3">{emptyMessage}</p>
        )}

        {picked && (
          <div className="flex gap-4 pt-2 border-t border-black/10 dark:border-white/10">
            <div className="w-24 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
              <PosterArt
                title={picked.title}
                year={picked.year}
                mediaType={picked.mediaType}
                posterUrl={picked.posterUrl}
                palette={picked.posterPalette}
              />
            </div>
            <div className="flex flex-col justify-between min-w-0">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-[#14131A] dark:text-[#F4F2F8] truncate">
                  {picked.title}
                </h3>
                <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
                  {picked.year} · {picked.mediaType === 'tv' ? 'TV Series' : 'Movie'} ·{' '}
                  <span className="inline-flex items-center gap-0.5 text-[#92400E] dark:text-[#E5A93D]">
                    <Star className="w-3 h-3 fill-current" />
                    {picked.voteAverage.toFixed(1)}
                  </span>
                </p>
                <p className="text-sm text-[#5C5868] dark:text-[#B4AEC2] line-clamp-3 pt-1">
                  {picked.overview}
                </p>
              </div>
              <Link
                to={`/${picked.mediaType}/${picked.tmdbId}`}
                onClick={onClose}
                className="text-sm font-medium text-[#6A48F5] dark:text-[#A18AFF] hover:underline mt-3 w-fit"
              >
                Open title details
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
