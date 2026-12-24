import test from 'node:test';
import assert from 'node:assert/strict';
import { computeWatchStats, formatRuntime } from './stats';
import { buildRecommendations } from './recommendations';
import { buildWatchlistCsv, sanitizeCsvCell } from './csvExport';
import type { LibraryEntry, MediaItem, UserPreferences } from '../shared/types';

const samplePalette = {
  from: '#111111',
  via: '#222222',
  to: '#333333',
  accent: '#8E73FF',
  motif: 'noir' as const,
};

const baseEntry = (overrides: Partial<LibraryEntry>): LibraryEntry => ({
  id: 'e1',
  userId: 'u1',
  profileId: 'p1',
  tmdbId: 101,
  mediaType: 'movie',
  title: 'Test Film',
  year: 2024,
  genres: ['Drama'],
  posterUrl: null,
  backdropUrl: null,
  posterPalette: samplePalette,
  voteAverage: 8.2,
  runtimeMinutes: 120,
  originalLanguage: 'en',
  languageLabel: 'English',
  status: 'watched',
  inWishlist: false,
  personalRating: 9,
  review: '',
  reviewHasSpoilers: false,
  notes: '',
  startedAt: '2026-01-01T00:00:00.000Z',
  completedAt: '2026-01-01T00:00:00.000Z',
  currentSeason: 1,
  currentEpisode: 1,
  totalSeasons: 1,
  totalEpisodes: 1,
  watchedEpisodes: [],
  updatedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const baseMedia = (overrides: Partial<MediaItem>): MediaItem => ({
  tmdbId: 200,
  mediaType: 'movie',
  title: 'Candidate',
  originalTitle: 'Candidate',
  overview: 'Overview',
  releaseDate: '2025-05-01',
  year: 2025,
  genres: ['Thriller'],
  genreIds: [53],
  originalLanguage: 'en',
  languageLabel: 'English',
  voteAverage: 8.0,
  voteCount: 500,
  popularity: 80,
  runtimeMinutes: 115,
  posterUrl: null,
  backdropUrl: null,
  posterPalette: samplePalette,
  source: 'catalog',
  ...overrides,
});

test('computeWatchStats calculates totals, watch hours, and genre leaders accurately', () => {
  const entries: LibraryEntry[] = [
    baseEntry({ id: '1', tmdbId: 1, mediaType: 'movie', genres: ['Sci-Fi', 'Drama'], runtimeMinutes: 150, personalRating: 9 }),
    baseEntry({ id: '2', tmdbId: 2, mediaType: 'movie', genres: ['Drama'], runtimeMinutes: 120, status: 'want_to_watch', inWishlist: true, personalRating: null }),
    baseEntry({
      id: '3',
      tmdbId: 3,
      mediaType: 'tv',
      genres: ['Drama', 'Crime'],
      runtimeMinutes: 50,
      status: 'completed',
      totalEpisodes: 8,
      watchedEpisodes: ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7', '1-8'],
      personalRating: 8,
    }),
  ];

  const stats = computeWatchStats(entries);
  assert.equal(stats.totalMoviesWatched, 1);
  assert.equal(stats.totalSeriesCompleted, 1);
  assert.equal(stats.wishlistCount, 1);
  assert.equal(stats.averagePersonalRating, 8.5);
  assert.equal(stats.totalWatchMinutes, 150 + 8 * 50);
  assert.equal(stats.mostWatchedGenre, 'Drama');
  assert.equal(stats.favoriteMovie?.tmdbId, 1);
  assert.equal(stats.favoriteSeries?.tmdbId, 3);
});

test('formatRuntime formats minutes concisely', () => {
  assert.equal(formatRuntime(125), '2h 5m');
  assert.equal(formatRuntime(45), '45m');
  assert.equal(formatRuntime(120), '2h');
  assert.equal(formatRuntime(0), '—');
});

test('buildRecommendations ranks matching genres higher and excludes unverified OTT claims', () => {
  const prefs: UserPreferences = {
    theme: 'dark',
    region: 'IN',
    preferredGenres: ['Science Fiction'],
    preferredOttIds: [8],
    spoilerProtection: true,
    availabilityAlerts: true,
  };

  const catalog = [
    baseMedia({ tmdbId: 10, title: 'Comedy Flick', genres: ['Comedy'], voteAverage: 7.5, popularity: 100 }),
    baseMedia({ tmdbId: 11, title: 'Sci-Fi Masterpiece', genres: ['Science Fiction', 'Drama'], voteAverage: 8.6, popularity: 90 }),
    baseMedia({
      tmdbId: 12,
      title: 'Verified Streaming Drama',
      genres: ['Drama'],
      voteAverage: 7.9,
      watchProviders: {
        region: 'IN',
        link: 'https://www.themoviedb.org/',
        verified: true,
        reason: 'live_tmdb',
        flatrate: [{ providerId: 8, providerName: 'Netflix', logoPath: null, type: 'flatrate', displayPriority: 1 }],
        free: [],
        rent: [],
        buy: [],
      },
    }),
  ];

  const recs = buildRecommendations(catalog, [baseEntry({ tmdbId: 99, genres: ['Science Fiction'], personalRating: 10 })], prefs);
  assert.equal(recs.forYou[0]?.tmdbId, 11);
  assert.equal(recs.availableOnPlatforms.length, 1);
  assert.equal(recs.availableOnPlatforms[0]?.tmdbId, 12);
});

test('sanitizeCsvCell prevents spreadsheet formula injection', () => {
  assert.equal(sanitizeCsvCell('=CMD|calc'), `"'=CMD|calc"`);
  assert.equal(sanitizeCsvCell('+SUM(A1)'), `"'+SUM(A1)"`);
  assert.equal(sanitizeCsvCell('Normal "Title"'), `"Normal ""Title"""`);
  const csv = buildWatchlistCsv([baseEntry({ title: '=HYPERLINK("bad")' })]);
  assert.match(csv, /"'=HYPERLINK/);
});
