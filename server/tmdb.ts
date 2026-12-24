import { CURATED_BY_KEY, CURATED_CATALOG } from './catalog';
import type {
  AvailabilityType,
  CastMember,
  MediaItem,
  MediaType,
  PosterPalette,
  WatchProviderItem,
  WatchProvidersResult,
} from '../src/shared/types';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';
const CACHE_TTL_MS = 1000 * 60 * 15; // 15 min

const cache = new Map<string, { expiresAt: number; data: unknown }>();

const GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Science Fiction',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action',
  10765: 'Science Fiction',
};

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
  ml: 'Malayalam',
  te: 'Telugu',
  ko: 'Korean',
  ja: 'Japanese',
  fr: 'French',
  es: 'Spanish',
  de: 'German',
};

const FALLBACK_PALETTES: PosterPalette[] = [
  { from: '#1A1624', via: '#282038', to: '#0B0A0F', accent: '#8E73FF', motif: 'noir' },
  { from: '#16202A', via: '#223242', to: '#0B0E14', accent: '#75C9E0', motif: 'horizon' },
  { from: '#241B16', via: '#38271E', to: '#0F0C0A', accent: '#E5A93D', motif: 'cinema' },
  { from: '#14221F', via: '#1F3630', to: '#0A100F', accent: '#6CC4A1', motif: 'prism' },
];

export function isTmdbConfigured(): boolean {
  return Boolean(process.env.TMDB_API_KEY?.trim() || process.env.TMDB_READ_ACCESS_TOKEN?.trim());
}

function unverifiedProviders(region: string, reason: WatchProvidersResult['reason']): WatchProvidersResult {
  return {
    region: region.toUpperCase(),
    link: null,
    verified: false,
    reason,
    flatrate: [],
    free: [],
    rent: [],
    buy: [],
  };
}

function validateRegion(region?: string): string {
  const code = (region || 'IN').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  return code.length === 2 ? code : 'IN';
}

async function fetchTmdbJson<T>(endpoint: string, params: Record<string, string | number> = {}): Promise<T | null> {
  if (!isTmdbConfigured()) return null;
  if (!endpoint.startsWith('/') || endpoint.includes('..')) {
    throw new Error('Invalid TMDB endpoint');
  }

  const url = new URL(`${TMDB_BASE}${endpoint}`);
  const headers: Record<string, string> = { Accept: 'application/json' };
  const bearer = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();

  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  } else if (apiKey) {
    url.searchParams.set('api_key', apiKey);
  }

  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }

  const cacheKey = `${url.pathname}?${[...url.searchParams.entries()]
    .filter(([k]) => k !== 'api_key')
    .sort()
    .map(([k, v]) => `${k}=${v}`)
    .join('&')}`;

  const hit = cache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.data as T;
  }

  const response = await fetch(url.toString(), { headers });
  if (!response.ok) {
    console.warn(`[CineVault] TMDB request failed (${response.status}) for ${endpoint}`);
    return null;
  }
  const data = (await response.json()) as T;
  cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data });
  return data;
}

interface RawTmdbMedia {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  original_language?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  tagline?: string;
  production_companies?: { name: string }[];
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path?: string | null }[];
    crew?: { name: string; job?: string }[];
  };
  videos?: {
    results?: { site: string; type: string; key: string }[];
  };
  seasons?: { season_number: number; name: string; episode_count: number; air_date?: string }[];
  'watch/providers'?: {
    results?: Record<string, {
      link?: string;
      flatrate?: { provider_id: number; provider_name: string; logo_path?: string | null; display_priority?: number }[];
      free?: { provider_id: number; provider_name: string; logo_path?: string | null; display_priority?: number }[];
      ads?: { provider_id: number; provider_name: string; logo_path?: string | null; display_priority?: number }[];
      rent?: { provider_id: number; provider_name: string; logo_path?: string | null; display_priority?: number }[];
      buy?: { provider_id: number; provider_name: string; logo_path?: string | null; display_priority?: number }[];
    }>;
  };
}

function mapProviderList(
  list: { provider_id: number; provider_name: string; logo_path?: string | null; display_priority?: number }[] | undefined,
  type: AvailabilityType
): WatchProviderItem[] {
  if (!Array.isArray(list)) return [];
  return list.map((p) => ({
    providerId: p.provider_id,
    providerName: p.provider_name,
    logoPath: p.logo_path ? `${TMDB_IMAGE_BASE}/w92${p.logo_path}` : null,
    type,
    displayPriority: p.display_priority ?? 99,
  }));
}

function parseWatchProviders(raw: RawTmdbMedia['watch/providers'], region: string): WatchProvidersResult {
  const safeRegion = validateRegion(region);
  const regionData = raw?.results?.[safeRegion];
  if (!regionData) {
    return unverifiedProviders(safeRegion, 'no_providers_in_region');
  }
  const flatrate = mapProviderList(regionData.flatrate, 'flatrate');
  const free = [...mapProviderList(regionData.free, 'free'), ...mapProviderList(regionData.ads, 'free')];
  const rent = mapProviderList(regionData.rent, 'rent');
  const buy = mapProviderList(regionData.buy, 'buy');
  return {
    region: safeRegion,
    link: regionData.link ?? null,
    verified: true,
    reason: 'live_tmdb',
    flatrate,
    free,
    rent,
    buy,
  };
}

function normalizeTmdbItem(raw: RawTmdbMedia, forcedType?: MediaType, region = 'IN'): MediaItem {
  const mediaType: MediaType = forcedType ?? (raw.media_type === 'tv' || raw.name ? 'tv' : 'movie');
  const releaseDate = raw.release_date || raw.first_air_date || '';
  const year = releaseDate ? Number(releaseDate.slice(0, 4)) || 2026 : 2026;
  const genreIds = raw.genre_ids ?? (raw.genres ? raw.genres.map((g) => g.id) : []);
  const genres = raw.genres
    ? raw.genres.map((g) => g.name)
    : genreIds.map((id) => GENRE_MAP[id]).filter(Boolean);
  const lang = raw.original_language || 'en';
  const directorCrew = raw.credits?.crew?.find((c) => c.job === 'Director');
  const trailer = raw.videos?.results?.find((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
  const cast: CastMember[] | undefined = raw.credits?.cast?.slice(0, 12).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.character || '',
    profilePath: c.profile_path ? `${TMDB_IMAGE_BASE}/w185${c.profile_path}` : null,
  }));

  const runtime =
    raw.runtime ||
    (Array.isArray(raw.episode_run_time) && raw.episode_run_time.length > 0 ? raw.episode_run_time[0] : mediaType === 'tv' ? 45 : 120);

  return {
    tmdbId: raw.id,
    mediaType,
    title: raw.title || raw.name || 'Untitled',
    originalTitle: raw.original_title || raw.original_name || raw.title || raw.name || 'Untitled',
    overview: raw.overview || 'Synopsis unavailable.',
    releaseDate,
    year,
    genres: genres.length > 0 ? genres : ['Drama'],
    genreIds,
    originalLanguage: lang,
    languageLabel: LANGUAGE_LABELS[lang] || lang.toUpperCase(),
    voteAverage: Number((raw.vote_average ?? 0).toFixed(1)),
    voteCount: raw.vote_count ?? 0,
    popularity: Math.round(raw.popularity ?? 0),
    runtimeMinutes: runtime,
    totalSeasons: raw.number_of_seasons,
    totalEpisodes: raw.number_of_episodes,
    posterUrl: raw.poster_path ? `${TMDB_IMAGE_BASE}/w500${raw.poster_path}` : null,
    backdropUrl: raw.backdrop_path ? `${TMDB_IMAGE_BASE}/w1280${raw.backdrop_path}` : null,
    posterPalette: FALLBACK_PALETTES[Math.abs(raw.id) % FALLBACK_PALETTES.length],
    tagline: raw.tagline,
    director: directorCrew?.name,
    cast,
    productionCompanies: raw.production_companies?.map((p) => p.name).slice(0, 4),
    trailerKey: trailer?.key ?? null,
    seasons: raw.seasons
      ?.filter((s) => s.season_number > 0)
      .map((s) => ({
        seasonNumber: s.season_number,
        name: s.name,
        episodeCount: s.episode_count,
        airDate: s.air_date || '',
      })),
    upcoming: releaseDate ? releaseDate > new Date().toISOString().slice(0, 10) : false,
    source: 'tmdb',
    watchProviders: raw['watch/providers']
      ? parseWatchProviders(raw['watch/providers'], region)
      : undefined,
  };
}

function attachUnverifiedProviders(item: MediaItem, region: string): MediaItem {
  return {
    ...item,
    watchProviders: item.watchProviders ?? unverifiedProviders(region, 'no_tmdb_key'),
  };
}

export async function getCatalogFeed(region = 'IN'): Promise<{
  items: MediaItem[];
  source: 'tmdb' | 'catalog';
  tmdbConfigured: boolean;
}> {
  const safeRegion = validateRegion(region);
  if (isTmdbConfigured()) {
    const [trendingMovies, trendingTv, topRatedMovies, upcomingMovies] = await Promise.all([
      fetchTmdbJson<{ results: RawTmdbMedia[] }>('/trending/movie/week', { region: safeRegion }),
      fetchTmdbJson<{ results: RawTmdbMedia[] }>('/trending/tv/week', { region: safeRegion }),
      fetchTmdbJson<{ results: RawTmdbMedia[] }>('/movie/top_rated', { region: safeRegion }),
      fetchTmdbJson<{ results: RawTmdbMedia[] }>('/movie/upcoming', { region: safeRegion }),
    ]);

    const merged = new Map<string, MediaItem>();
    for (const raw of trendingMovies?.results ?? []) {
      const m = normalizeTmdbItem(raw, 'movie', safeRegion);
      merged.set(`movie:${m.tmdbId}`, m);
    }
    for (const raw of trendingTv?.results ?? []) {
      const t = normalizeTmdbItem(raw, 'tv', safeRegion);
      merged.set(`tv:${t.tmdbId}`, t);
    }
    for (const raw of topRatedMovies?.results ?? []) {
      const m = normalizeTmdbItem(raw, 'movie', safeRegion);
      if (!merged.has(`movie:${m.tmdbId}`)) merged.set(`movie:${m.tmdbId}`, m);
    }
    for (const raw of upcomingMovies?.results ?? []) {
      const m = normalizeTmdbItem(raw, 'movie', safeRegion);
      m.upcoming = true;
      if (!merged.has(`movie:${m.tmdbId}`)) merged.set(`movie:${m.tmdbId}`, m);
    }

    if (merged.size > 0) {
      return { items: [...merged.values()], source: 'tmdb', tmdbConfigured: true };
    }
  }

  return {
    items: CURATED_CATALOG.map((item) => attachUnverifiedProviders(item, safeRegion)),
    source: 'catalog',
    tmdbConfigured: isTmdbConfigured(),
  };
}

export async function searchAndDiscover(params: {
  query?: string;
  mediaType?: 'all' | MediaType;
  genre?: string;
  year?: string;
  minRating?: number;
  language?: string;
  sort?: 'popular' | 'rating' | 'newest' | 'oldest' | 'az';
  ottProviderId?: number;
  region?: string;
  page?: number;
}): Promise<{ items: MediaItem[]; total: number; page: number; tmdbConfigured: boolean; ottFilterActive: boolean }> {
  const safeRegion = validateRegion(params.region);
  const page = Math.max(1, Number(params.page || 1));
  const query = (params.query || '').trim();
  const ottId = params.ottProviderId && Number.isFinite(params.ottProviderId) ? params.ottProviderId : undefined;

  if (isTmdbConfigured()) {
    let rawResults: RawTmdbMedia[] = [];
    if (query.length > 0) {
      const res = await fetchTmdbJson<{ results: RawTmdbMedia[] }>('/search/multi', {
        query,
        page,
        include_adult: 'false',
      });
      rawResults = (res?.results ?? []).filter((r) => r.media_type === 'movie' || r.media_type === 'tv');
    } else {
      const targetType: MediaType = params.mediaType === 'tv' ? 'tv' : 'movie';
      const sortMap: Record<string, string> = {
        popular: 'popularity.desc',
        rating: 'vote_average.desc',
        newest: targetType === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc',
        oldest: targetType === 'tv' ? 'first_air_date.asc' : 'primary_release_date.asc',
        az: 'original_title.asc',
      };
      const discoverParams: Record<string, string | number> = {
        page,
        watch_region: safeRegion,
        sort_by: sortMap[params.sort || 'popular'] || 'popularity.desc',
        'vote_count.gte': params.sort === 'rating' ? 150 : 20,
      };
      if (params.language && params.language !== 'all') {
        discoverParams.with_original_language = params.language;
      }
      if (params.year && /^\d{4}$/.test(params.year)) {
        discoverParams[targetType === 'tv' ? 'first_air_date_year' : 'primary_release_year'] = params.year;
      }
      if (params.genre && params.genre !== 'all') {
        const gEntry = Object.entries(GENRE_MAP).find(([, name]) => name.toLowerCase() === params.genre!.toLowerCase());
        if (gEntry) discoverParams.with_genres = gEntry[0];
      }
      if (ottId) {
        discoverParams.with_watch_providers = ottId;
      }
      const res = await fetchTmdbJson<{ results: RawTmdbMedia[] }>(`/discover/${targetType}`, discoverParams);
      rawResults = (res?.results ?? []).map((r) => ({ ...r, media_type: targetType }));
    }

    if (rawResults.length > 0) {
      let items = rawResults.map((r) => normalizeTmdbItem(r, undefined, safeRegion));
      if (params.mediaType && params.mediaType !== 'all') {
        items = items.filter((i) => i.mediaType === params.mediaType);
      }
      if (params.minRating && params.minRating > 0) {
        items = items.filter((i) => i.voteAverage >= params.minRating!);
      }
      return { items, total: items.length, page, tmdbConfigured: true, ottFilterActive: Boolean(ottId) };
    }
  }

  // Fallback to curated local catalog with full filter & sort logic (and honest OTT state)
  let items = CURATED_CATALOG.map((i) => attachUnverifiedProviders(i, safeRegion));

  if (query.length > 0) {
    const q = query.toLowerCase();
    items = items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.originalTitle.toLowerCase().includes(q) ||
        (i.director && i.director.toLowerCase().includes(q)) ||
        i.genres.some((g) => g.toLowerCase().includes(q)) ||
        (i.cast && i.cast.some((c) => c.name.toLowerCase().includes(q))) ||
        String(i.year).includes(q)
    );
  }
  if (params.mediaType && params.mediaType !== 'all') {
    items = items.filter((i) => i.mediaType === params.mediaType);
  }
  if (params.genre && params.genre !== 'all') {
    const g = params.genre.toLowerCase();
    items = items.filter((i) => i.genres.some((x) => x.toLowerCase() === g));
  }
  if (params.year && /^\d{4}$/.test(params.year)) {
    items = items.filter((i) => String(i.year) === params.year);
  }
  if (params.language && params.language !== 'all') {
    items = items.filter((i) => i.originalLanguage === params.language);
  }
  if (params.minRating && params.minRating > 0) {
    items = items.filter((i) => i.voteAverage >= params.minRating!);
  }

  // IMPORTANT: Never pretend a title streams on an OTT platform without verified TMDB provider data!
  if (ottId) {
    items = [];
  }

  const sortKey = params.sort || 'popular';
  items.sort((a, b) => {
    if (sortKey === 'rating') return b.voteAverage - a.voteAverage || b.voteCount - a.voteCount;
    if (sortKey === 'newest') return b.releaseDate.localeCompare(a.releaseDate);
    if (sortKey === 'oldest') return a.releaseDate.localeCompare(b.releaseDate);
    if (sortKey === 'az') return a.title.localeCompare(b.title);
    return b.popularity - a.popularity;
  });

  return {
    items,
    total: items.length,
    page: 1,
    tmdbConfigured: isTmdbConfigured(),
    ottFilterActive: Boolean(ottId),
  };
}

export async function getMediaDetail(
  mediaType: MediaType,
  tmdbId: number,
  region = 'IN'
): Promise<{ item: MediaItem | null; similar: MediaItem[] }> {
  const safeRegion = validateRegion(region);
  if (isTmdbConfigured()) {
    const [detailRaw, similarRaw] = await Promise.all([
      fetchTmdbJson<RawTmdbMedia>(`/${mediaType}/${tmdbId}`, {
        append_to_response: 'credits,videos,watch/providers',
      }),
      fetchTmdbJson<{ results: RawTmdbMedia[] }>(`/${mediaType}/${tmdbId}/similar`),
    ]);

    if (detailRaw) {
      return {
        item: normalizeTmdbItem(detailRaw, mediaType, safeRegion),
        similar: (similarRaw?.results ?? []).slice(0, 8).map((r) => normalizeTmdbItem(r, mediaType, safeRegion)),
      };
    }
  }

  const fallback = CURATED_BY_KEY.get(`${mediaType}:${tmdbId}`);
  if (!fallback) {
    return { item: null, similar: [] };
  }
  const genreSet = new Set(fallback.genres.map((g) => g.toLowerCase()));
  const similar = CURATED_CATALOG.filter(
    (c) => !(c.mediaType === mediaType && c.tmdbId === tmdbId) && c.genres.some((g) => genreSet.has(g.toLowerCase()))
  )
    .sort((a, b) => b.voteAverage - a.voteAverage)
    .slice(0, 6)
    .map((i) => attachUnverifiedProviders(i, safeRegion));

  return { item: attachUnverifiedProviders(fallback, safeRegion), similar };
}

export async function getWatchProviders(
  mediaType: MediaType,
  tmdbId: number,
  region = 'IN'
): Promise<WatchProvidersResult> {
  const safeRegion = validateRegion(region);
  if (!isTmdbConfigured()) {
    return unverifiedProviders(safeRegion, 'no_tmdb_key');
  }
  const data = await fetchTmdbJson<RawTmdbMedia['watch/providers']>(`/${mediaType}/${tmdbId}/watch/providers`);
  if (!data) {
    return unverifiedProviders(safeRegion, 'tmdb_error');
  }
  return parseWatchProviders(data, safeRegion);
}
