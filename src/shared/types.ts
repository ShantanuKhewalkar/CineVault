export type MediaType = 'movie' | 'tv';

export type WatchStatus =
  | 'want_to_watch'
  | 'currently_watching'
  | 'watched'
  | 'on_hold'
  | 'dropped'
  | 'completed';

export type AvailabilityType = 'flatrate' | 'free' | 'rent' | 'buy';

export interface WatchProviderItem {
  providerId: number;
  providerName: string;
  logoPath: string | null;
  type: AvailabilityType;
  displayPriority: number;
}

export interface WatchProvidersResult {
  region: string;
  link: string | null;
  verified: boolean;
  reason: 'live_tmdb' | 'no_tmdb_key' | 'no_providers_in_region' | 'tmdb_error';
  flatrate: WatchProviderItem[];
  free: WatchProviderItem[];
  rent: WatchProviderItem[];
  buy: WatchProviderItem[];
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
}

export interface EpisodeSummary {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  overview: string;
  airDate: string;
  runtimeMinutes: number;
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate: string;
  episodes?: EpisodeSummary[];
}

export interface PosterPalette {
  from: string;
  via: string;
  to: string;
  accent: string;
  motif: 'noir' | 'orbit' | 'horizon' | 'monolith' | 'cinema' | 'prism';
}

export interface MediaItem {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  releaseDate: string;
  year: number;
  genres: string[];
  genreIds: number[];
  originalLanguage: string;
  languageLabel: string;
  voteAverage: number;
  voteCount: number;
  popularity: number;
  runtimeMinutes: number;
  totalSeasons?: number;
  totalEpisodes?: number;
  posterUrl: string | null;
  backdropUrl: string | null;
  posterPalette: PosterPalette;
  tagline?: string;
  director?: string;
  cast?: CastMember[];
  productionCompanies?: string[];
  trailerKey?: string | null;
  seasons?: SeasonSummary[];
  upcoming?: boolean;
  source: 'tmdb' | 'catalog';
  watchProviders?: WatchProvidersResult;
}

export interface OttPlatformMeta {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  color: string;
  url: string;
  regionHighlight: string;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  region: string;
  preferredGenres: string[];
  preferredOttIds: number[];
  spoilerProtection: boolean;
  availabilityAlerts: boolean;
}

export interface UserProfile {
  id: string;
  userId: string;
  name: string;
  avatarColor: string;
  isDefault: boolean;
  preferences: UserPreferences;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface LibraryEntry {
  id: string;
  userId: string;
  profileId: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number;
  genres: string[];
  posterUrl: string | null;
  backdropUrl: string | null;
  posterPalette: PosterPalette;
  voteAverage: number;
  runtimeMinutes: number;
  originalLanguage: string;
  languageLabel: string;
  director?: string;
  status: WatchStatus;
  inWishlist: boolean;
  personalRating: number | null;
  review: string;
  reviewHasSpoilers: boolean;
  notes: string;
  startedAt: string | null;
  completedAt: string | null;
  currentSeason: number;
  currentEpisode: number;
  totalSeasons: number;
  totalEpisodes: number;
  watchedEpisodes: string[]; // e.g. ["1-1", "1-2"]
  updatedAt: string;
  createdAt: string;
}

export interface CustomCollection {
  id: string;
  userId: string;
  profileId: string;
  name: string;
  description: string;
  items: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    year: number;
    posterUrl: string | null;
    posterPalette: PosterPalette;
    voteAverage: number;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  profileId: string;
  title: string;
  message: string;
  tmdbId?: number;
  mediaType?: MediaType;
  read: boolean;
  createdAt: string;
}

export interface ServiceStatus {
  tmdbConfigured: boolean;
  mongodbConnected: boolean;
  storageMode: 'mongodb' | 'local_json';
  smtpConfigured: boolean;
  defaultRegion: string;
}

export const WATCH_STATUS_LABELS: Record<WatchStatus, string> = {
  want_to_watch: 'Want to Watch',
  currently_watching: 'Currently Watching',
  watched: 'Watched',
  on_hold: 'On Hold',
  dropped: 'Dropped',
  completed: 'Completed',
};

export const OTT_PLATFORMS: OttPlatformMeta[] = [
  { id: 8, slug: 'netflix', name: 'Netflix', shortName: 'Netflix', color: '#E50914', url: 'https://www.netflix.com/in/', regionHighlight: 'Subscription' },
  { id: 119, slug: 'prime', name: 'Amazon Prime Video', shortName: 'Prime Video', color: '#00A8E1', url: 'https://www.primevideo.com/', regionHighlight: 'Subscription / Rent' },
  { id: 2336, slug: 'jiohotstar', name: 'JioHotstar', shortName: 'JioHotstar', color: '#1F80E0', url: 'https://www.hotstar.com/in', regionHighlight: 'Subscription / Free' },
  { id: 237, slug: 'sonyliv', name: 'SonyLIV', shortName: 'SonyLIV', color: '#F59E0B', url: 'https://www.sonyliv.com/', regionHighlight: 'Subscription / Free' },
  { id: 232, slug: 'zee5', name: 'ZEE5', shortName: 'ZEE5', color: '#9333EA', url: 'https://www.zee5.com/', regionHighlight: 'Subscription / Free' },
  { id: 350, slug: 'appletv', name: 'Apple TV+', shortName: 'Apple TV+', color: '#94A3B8', url: 'https://tv.apple.com/in', regionHighlight: 'Subscription / Buy' },
  { id: 192, slug: 'youtube', name: 'YouTube Movies', shortName: 'YouTube', color: '#EF4444', url: 'https://www.youtube.com/feed/storefront', regionHighlight: 'Rent / Buy' },
  { id: 11, slug: 'mubi', name: 'MUBI', shortName: 'MUBI', color: '#3B82F6', url: 'https://mubi.com/en/in', regionHighlight: 'Curated Cinema' },
];

export const ALL_GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Biography',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'History',
  'Horror',
  'Mystery',
  'Romance',
  'Science Fiction',
  'Thriller',
];

export const SUPPORTED_REGIONS = [
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' },
];

export const SUPPORTED_LANGUAGES = [
  { code: 'all', label: 'All Languages' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'te', label: 'Telugu' },
  { code: 'ko', label: 'Korean' },
  { code: 'ja', label: 'Japanese' },
  { code: 'fr', label: 'French' },
  { code: 'es', label: 'Spanish' },
];
