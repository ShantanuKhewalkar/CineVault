import type { LibraryEntry } from '../shared/types';

export interface WatchStats {
  totalMoviesWatched: number;
  totalSeriesCompleted: number;
  currentlyWatchingCount: number;
  wishlistCount: number;
  watchlistCount: number;
  averagePersonalRating: number | null;
  totalWatchMinutes: number;
  totalWatchHours: number;
  mostWatchedGenre: string | null;
  favoriteMovie: LibraryEntry | null;
  favoriteSeries: LibraryEntry | null;
  genreBreakdown: { genre: string; count: number }[];
  ratingDistribution: { rating: number; count: number }[];
  statusBreakdown: { status: string; label: string; count: number }[];
}

export function computeWatchStats(entries: LibraryEntry[]): WatchStats {
  const watchedMovies = entries.filter(
    (e) => e.mediaType === 'movie' && (e.status === 'watched' || e.status === 'completed')
  );
  const completedSeries = entries.filter(
    (e) => e.mediaType === 'tv' && (e.status === 'completed' || e.status === 'watched')
  );
  const currentlyWatching = entries.filter((e) => e.status === 'currently_watching');
  const wishlist = entries.filter((e) => e.inWishlist);

  const ratedEntries = entries.filter(
    (e): e is LibraryEntry & { personalRating: number } =>
      typeof e.personalRating === 'number' && e.personalRating >= 1 && e.personalRating <= 10
  );
  const averagePersonalRating =
    ratedEntries.length > 0
      ? Number((ratedEntries.reduce((sum, e) => sum + e.personalRating, 0) / ratedEntries.length).toFixed(1))
      : null;

  let totalWatchMinutes = 0;
  for (const entry of entries) {
    if (entry.mediaType === 'movie') {
      if (entry.status === 'watched' || entry.status === 'completed') {
        totalWatchMinutes += Math.max(entry.runtimeMinutes || 110, 0);
      }
    } else {
      const epRuntime = Math.max(entry.runtimeMinutes || 45, 0);
      if (entry.status === 'completed' || entry.status === 'watched') {
        const epCount = Math.max(entry.watchedEpisodes.length, entry.totalEpisodes || 8);
        totalWatchMinutes += epCount * epRuntime;
      } else {
        totalWatchMinutes += entry.watchedEpisodes.length * epRuntime;
      }
    }
  }

  const genreCounts = new Map<string, number>();
  for (const entry of entries) {
    if (entry.status === 'watched' || entry.status === 'completed' || entry.status === 'currently_watching') {
      for (const genre of entry.genres) {
        genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1);
      }
    }
  }
  const genreBreakdown = [...genreCounts.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const mostWatchedGenre = genreBreakdown[0]?.genre ?? null;

  const favoriteMovie =
    entries
      .filter((e) => e.mediaType === 'movie' && e.personalRating !== null)
      .sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0) || b.voteAverage - a.voteAverage)[0] ?? null;

  const favoriteSeries =
    entries
      .filter((e) => e.mediaType === 'tv' && e.personalRating !== null)
      .sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0) || b.voteAverage - a.voteAverage)[0] ?? null;

  const ratingBins = new Array(10).fill(0);
  for (const entry of ratedEntries) {
    const idx = Math.min(Math.max(Math.round(entry.personalRating), 1), 10) - 1;
    ratingBins[idx] += 1;
  }
  const ratingDistribution = ratingBins.map((count, idx) => ({ rating: idx + 1, count }));

  const statusOrder: Array<{ key: LibraryEntry['status']; label: string }> = [
    { key: 'currently_watching', label: 'Watching' },
    { key: 'want_to_watch', label: 'Plan to Watch' },
    { key: 'watched', label: 'Watched' },
    { key: 'completed', label: 'Completed' },
    { key: 'on_hold', label: 'On Hold' },
    { key: 'dropped', label: 'Dropped' },
  ];
  const statusBreakdown = statusOrder
    .map((s) => ({
      status: s.key,
      label: s.label,
      count: entries.filter((e) => e.status === s.key).length,
    }))
    .filter((s) => s.count > 0);

  return {
    totalMoviesWatched: watchedMovies.length,
    totalSeriesCompleted: completedSeries.length,
    currentlyWatchingCount: currentlyWatching.length,
    wishlistCount: wishlist.length,
    watchlistCount: entries.length,
    averagePersonalRating,
    totalWatchMinutes,
    totalWatchHours: Math.round((totalWatchMinutes / 60) * 10) / 10,
    mostWatchedGenre,
    favoriteMovie,
    favoriteSeries,
    genreBreakdown,
    ratingDistribution,
    statusBreakdown,
  };
}

export function formatRuntime(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}
