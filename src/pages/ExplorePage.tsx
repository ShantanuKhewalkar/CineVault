import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw, Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useCineVault } from '../context/AuthContext';
import {
  ALL_GENRES,
  OTT_PLATFORMS,
  SUPPORTED_LANGUAGES,
  type MediaItem,
  type MediaType,
} from '../shared/types';
import { MediaCard } from '../components/MediaCard';

interface ExplorePageProps {
  mode: 'all' | MediaType;
  title: string;
  subtitle: string;
}

interface SearchResponse {
  items: MediaItem[];
  total: number;
  page: number;
  tmdbConfigured: boolean;
  ottFilterActive: boolean;
}

export function ExplorePage({ mode, title, subtitle }: ExplorePageProps) {
  const { activeProfile } = useCineVault();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [mediaType, setMediaType] = useState<'all' | MediaType>(mode);
  const [genre, setGenre] = useState(searchParams.get('genre') || 'all');
  const [year, setYear] = useState('');
  const [language, setLanguage] = useState('all');
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<'popular' | 'rating' | 'newest' | 'oldest' | 'az'>('popular');
  const [ott, setOtt] = useState(searchParams.get('ott') || '');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setMediaType(mode);
    setPage(1);
  }, [mode]);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null && qParam !== query) {
      setQuery(qParam);
      setDebouncedQuery(qParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  const region = activeProfile?.preferences?.region || 'IN';

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['discover', debouncedQuery, mediaType, genre, year, language, minRating, sort, ott, region, page],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (debouncedQuery.trim()) qs.set('q', debouncedQuery.trim());
      qs.set('mediaType', mediaType);
      if (genre !== 'all') qs.set('genre', genre);
      if (year.trim()) qs.set('year', year.trim());
      if (language !== 'all') qs.set('language', language);
      if (minRating > 0) qs.set('minRating', String(minRating));
      qs.set('sort', sort);
      if (ott) qs.set('ott', ott);
      qs.set('region', region);
      qs.set('page', String(page));
      return apiRequest<SearchResponse>(`/api/tmdb/search?${qs.toString()}`);
    },
  });

  const resetFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setGenre('all');
    setYear('');
    setLanguage('all');
    setMinRating(0);
    setSort('popular');
    setOtt('');
    setMediaType(mode);
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">{subtitle}</p>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#757082] dark:text-[#8E879E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, actor, director, genre, or year..."
              aria-label="Search titles"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 text-sm"
            />
          </div>
          {mode === 'all' && (
            <div className="flex items-center p-1 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 shrink-0">
              {(['all', 'movie', 'tv'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setMediaType(t);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    mediaType === t
                      ? 'bg-white dark:bg-[#2A253A] text-[#14131A] dark:text-white shadow-sm'
                      : 'text-[#5C5868] dark:text-[#9D96AD]'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'movie' ? 'Movies' : 'TV Series'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <select
            aria-label="Filter by genre"
            value={genre}
            onChange={(e) => {
              setGenre(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 text-xs font-medium"
          >
            <option value="all">All Genres</option>
            {ALL_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by language"
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 text-xs font-medium"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            placeholder="Year (e.g. 2024)"
            aria-label="Filter by release year"
            value={year}
            onChange={(e) => {
              setYear(e.target.value.replace(/\D/g, '').slice(0, 4));
              setPage(1);
            }}
            className="h-9 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 text-xs font-medium"
          />

          <select
            aria-label="Filter by minimum rating"
            value={minRating}
            onChange={(e) => {
              setMinRating(Number(e.target.value));
              setPage(1);
            }}
            className="h-9 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 text-xs font-medium"
          >
            <option value={0}>Any Rating</option>
            <option value={7}>7.0+ Rated</option>
            <option value={7.5}>7.5+ Rated</option>
            <option value={8}>8.0+ Rated</option>
            <option value={8.5}>8.5+ Rated</option>
          </select>

          <select
            aria-label="Filter by OTT platform"
            value={ott}
            onChange={(e) => {
              setOtt(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 text-xs font-medium"
          >
            <option value="">All Platforms ({region})</option>
            {OTT_PLATFORMS.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.shortName}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort results"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="h-9 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 text-xs font-medium"
          >
            <option value="popular">Most Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Recently Released</option>
            <option value="oldest">Oldest First</option>
            <option value="az">A – Z</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs text-[#5C5868] dark:text-[#9D96AD]">
          <span className="tabular-nums">
            {isLoading ? 'Loading catalog...' : `${data?.total ?? 0} titles`}
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 hover:text-[#14131A] dark:hover:text-white transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Reset filters
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {isError && (
        <div className="rounded-xl border border-[#E11D48]/30 bg-[#E11D48]/10 px-4 py-3 text-sm text-[#E11D48] dark:text-[#FECDD3]">
          {(error as Error).message || 'Could not load catalog results.'}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 animate-pulse">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[2/3] rounded-xl bg-black/5 dark:bg-white/5" />
              <div className="h-4 w-3/4 rounded bg-black/5 dark:bg-white/5" />
            </div>
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 px-6 py-14 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold">
            {data.ottFilterActive && !data.tmdbConfigured
              ? 'Live OTT platform filtering requires TMDB API configuration'
              : 'No matching titles found'}
          </h2>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] max-w-md mx-auto">
            {data.ottFilterActive && !data.tmdbConfigured
              ? 'CineVault never fabricates streaming availability. Set TMDB_API_KEY in Secrets to filter verified platform catalogs in India and other regions.'
              : 'Try clearing a filter or broadening your search term.'}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2 transition-colors"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {data?.items.map((item) => (
            <MediaCard key={`${item.mediaType}:${item.tmdbId}`} item={item} />
          ))}
        </div>
      )}

      {/* Pagination (when TMDB live paging is active) */}
      {data?.tmdbConfigured && data.items.length > 0 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-black/10 dark:border-white/10 px-4 py-2 text-sm font-medium disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-mono tabular-nums text-[#5C5868] dark:text-[#9D96AD]">Page {page}</span>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-black/10 dark:border-white/10 px-4 py-2 text-sm font-medium"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
