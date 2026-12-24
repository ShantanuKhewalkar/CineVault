import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info, Play, Plus, Star } from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import { buildRecommendations } from '../utils/recommendations';
import { computeWatchStats, formatRuntime } from '../utils/stats';
import type { MediaItem } from '../shared/types';
import { MediaRow } from '../components/MediaRow';
import { PosterArt } from '../components/PosterArt';

interface DashboardPageProps {
  catalog: MediaItem[];
  loading: boolean;
}

export function DashboardPage({ catalog, loading }: DashboardPageProps) {
  const { user, activeProfile, library, serviceStatus, patchLibraryEntry, notify } = useCineVault();

  const stats = useMemo(() => computeWatchStats(library), [library]);

  const recs = useMemo(() => {
    const prefs = activeProfile?.preferences ?? {
      theme: 'dark' as const,
      region: 'IN',
      preferredGenres: ['Drama', 'Science Fiction', 'Thriller'],
      preferredOttIds: [],
      spoilerProtection: true,
      availabilityAlerts: true,
    };
    return buildRecommendations(catalog, library, prefs);
  }, [catalog, library, activeProfile?.preferences]);

  const heroItem = catalog.find((i) => i.backdropUrl && i.posterUrl) ?? catalog[0];
  const trending = useMemo(() => [...catalog].sort((a, b) => b.popularity - a.popularity).slice(0, 10), [catalog]);
  const topRatedMovies = useMemo(
    () => catalog.filter((i) => i.mediaType === 'movie' && !i.upcoming).sort((a, b) => b.voteAverage - a.voteAverage).slice(0, 10),
    [catalog]
  );
  const popularTv = useMemo(
    () => catalog.filter((i) => i.mediaType === 'tv' && !i.upcoming).sort((a, b) => b.popularity - a.popularity).slice(0, 10),
    [catalog]
  );
  const recentReleases = useMemo(
    () => catalog.filter((i) => !i.upcoming).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate)).slice(0, 10),
    [catalog]
  );
  const upcoming = useMemo(() => catalog.filter((i) => i.upcoming), [catalog]);
  const currentlyWatching = useMemo(
    () => library.filter((e) => e.status === 'currently_watching'),
    [library]
  );
  const wishlistEntries = useMemo(
    () => library.filter((e) => e.inWishlist).slice(0, 6),
    [library]
  );

  const handleAdvanceEpisode = async (entryId: string, title: string, season: number, ep: number, totalEps: number, watched: string[]) => {
    const key = `${season}-${ep}`;
    const nextWatched = watched.includes(key) ? watched : [...watched, key];
    const done = nextWatched.length >= totalEps;
    await patchLibraryEntry(entryId, {
      watchedEpisodes: nextWatched,
      currentEpisode: ep + 1,
      status: done ? 'completed' : 'currently_watching',
    });
    notify(done ? `Completed "${title}".` : `Logged S${season}E${ep} of "${title}".`, 'success');
  };

  if (loading && catalog.length === 0) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-72 rounded-2xl bg-black/5 dark:bg-white/5" />
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-xl bg-black/5 dark:bg-white/5" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Welcome & Key Library Snapshot */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#14131A] dark:text-[#F4F2F8]">
            {user && activeProfile ? `Welcome back, ${activeProfile.name}` : 'Discover tonight’s watch'}
          </h1>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
            {activeProfile?.preferences?.region || 'IN'} region prioritized
            {stats.totalWatchHours > 0 ? ` · ${stats.totalWatchHours} hours logged` : ''}
          </p>
        </div>

        <div className="grid grid-cols-4 gap-4 sm:gap-6 border-t md:border-t-0 pt-3 md:pt-0 border-black/10 dark:border-white/10">
          <div>
            <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#14131A] dark:text-white">
              {stats.currentlyWatchingCount}
            </p>
            <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">Watching</p>
          </div>
          <div>
            <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#14131A] dark:text-white">
              {stats.wishlistCount}
            </p>
            <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">Wishlist</p>
          </div>
          <div>
            <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#14131A] dark:text-white">
              {stats.totalMoviesWatched + stats.totalSeriesCompleted}
            </p>
            <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">Finished</p>
          </div>
          <div>
            <p className="font-mono text-lg sm:text-xl font-semibold tabular-nums text-[#14131A] dark:text-white">
              {stats.averagePersonalRating ?? '—'}
            </p>
            <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">Avg Rating</p>
          </div>
        </div>
      </div>

      {/* Honest API status notice when TMDB live key is not yet configured */}
      {serviceStatus && !serviceStatus.tmdbConfigured && (
        <div className="flex items-center gap-2.5 rounded-xl bg-[#EEEBF3] dark:bg-[#161420] border border-black/10 dark:border-white/10 px-4 py-2.5 text-xs sm:text-sm text-[#4C4858] dark:text-[#C7C0D6]">
          <Info className="w-4 h-4 shrink-0 text-[#6A48F5] dark:text-[#A18AFF]" aria-hidden="true" />
          <p>
            Showing curated catalog data. Add <code className="font-mono text-xs">TMDB_API_KEY</code> in Secrets for live TMDB feeds and verified India OTT availability.
          </p>
        </div>
      )}

      {/* Hero Spotlight */}
      {heroItem && (
        <section className="relative overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-[#12101A]">
          {heroItem.backdropUrl && (
            <img
              src={heroItem.backdropUrl}
              alt={heroItem.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0A0F]/92 via-[#0B0A0F]/72 to-transparent" aria-hidden="true" />
          <div className="relative p-6 sm:p-10 lg:p-12 max-w-2xl space-y-4">
            <p className="text-xs font-medium text-[#C5B8FF] tabular-nums">
              Featured {heroItem.mediaType === 'tv' ? 'Series' : 'Film'} · {heroItem.year} ·{' '}
              {formatRuntime(heroItem.runtimeMinutes)} ·{' '}
              <span className="inline-flex items-center gap-0.5 text-[#E5A93D]">
                <Star className="w-3 h-3 fill-current" />
                {heroItem.voteAverage.toFixed(1)}
              </span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white text-balance">
              {heroItem.title}
            </h2>
            <p className="text-sm sm:text-base text-[#D6D0E2] line-clamp-3 leading-relaxed">
              {heroItem.overview}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={`/${heroItem.mediaType}/${heroItem.tmdbId}`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2.5 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                View Details
              </Link>
              <Link
                to="/search"
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium px-4 py-2.5 transition-colors whitespace-nowrap"
              >
                Explore Catalog
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Continue / Currently Watching */}
      {currentlyWatching.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
              Continue Watching
            </h2>
            <Link to="/watching" className="text-sm font-medium text-[#6A48F5] dark:text-[#A18AFF] hover:underline whitespace-nowrap">
              Manage progress
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentlyWatching.slice(0, 4).map((entry) => {
              const pct =
                entry.mediaType === 'tv'
                  ? Math.min(Math.round((entry.watchedEpisodes.length / Math.max(entry.totalEpisodes, 1)) * 100), 100)
                  : 50;
              return (
                <div
                  key={entry.id}
                  className="flex gap-4 rounded-xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-3.5"
                >
                  <Link
                    to={`/${entry.mediaType}/${entry.tmdbId}`}
                    className="w-20 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-black/10 dark:border-white/10"
                  >
                    <PosterArt
                      title={entry.title}
                      year={entry.year}
                      mediaType={entry.mediaType}
                      posterUrl={entry.posterUrl}
                      palette={entry.posterPalette}
                      size="thumb"
                    />
                  </Link>
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <Link
                        to={`/${entry.mediaType}/${entry.tmdbId}`}
                        className="font-display text-base font-semibold hover:text-[#7C5CFC] dark:hover:text-[#A18AFF] transition-colors truncate block"
                      >
                        {entry.title}
                      </Link>
                      <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] mt-0.5 tabular-nums">
                        {entry.mediaType === 'tv'
                          ? `Season ${entry.currentSeason} · Episode ${entry.currentEpisode} · ${entry.watchedEpisodes.length}/${entry.totalEpisodes} watched`
                          : `${entry.year} · ${formatRuntime(entry.runtimeMinutes)}`}
                      </p>
                      <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 mt-3 overflow-hidden">
                        <div className="h-full bg-[#7C5CFC] rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {entry.mediaType === 'tv' ? (
                        <button
                          type="button"
                          onClick={() =>
                            void handleAdvanceEpisode(
                              entry.id,
                              entry.title,
                              entry.currentSeason,
                              entry.currentEpisode,
                              entry.totalEpisodes,
                              entry.watchedEpisodes
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-xs font-medium px-3 py-1.5 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          Mark S{entry.currentSeason}E{entry.currentEpisode} Watched
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void patchLibraryEntry(entry.id, { status: 'watched' }).then(() =>
                              notify(`Marked "${entry.title}" as watched.`, 'success')
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-xs font-medium px-3 py-1.5 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Mark Watched
                        </button>
                      )}
                      <Link
                        to={`/${entry.mediaType}/${entry.tmdbId}`}
                        className="text-xs font-medium text-[#5C5868] dark:text-[#9D96AD] hover:text-[#14131A] dark:hover:text-white inline-flex items-center gap-1"
                      >
                        Details <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <MediaRow title="Trending Movies & Series" subtitle="Most talked-about titles this week" items={trending} seeAllTo="/search" />
      <MediaRow title="Recommended For You" subtitle="Personalized from your ratings, genres, and history" items={recs.forYou} seeAllTo="/recommendations" />
      <MediaRow title="Recently Released" items={recentReleases} seeAllTo="/movies" />
      <MediaRow title="Top-Rated Movies" items={topRatedMovies} seeAllTo="/movies" />
      <MediaRow title="Popular TV Series" items={popularTv} seeAllTo="/tv" />

      {/* Wishlist Preview */}
      {wishlistEntries.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
              Recently Added to Wishlist
            </h2>
            <Link to="/wishlist" className="text-sm font-medium text-[#6A48F5] dark:text-[#A18AFF] hover:underline whitespace-nowrap">
              View wishlist
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {wishlistEntries.map((entry) => (
              <Link
                key={entry.id}
                to={`/${entry.mediaType}/${entry.tmdbId}`}
                className="group space-y-2"
              >
                <div className="aspect-[2/3] rounded-xl overflow-hidden border border-black/10 dark:border-white/10 transition-transform duration-200 group-hover:-translate-y-1">
                  <PosterArt
                    title={entry.title}
                    year={entry.year}
                    mediaType={entry.mediaType}
                    posterUrl={entry.posterUrl}
                    palette={entry.posterPalette}
                  />
                </div>
                <p className="font-display text-sm font-semibold truncate group-hover:text-[#7C5CFC] dark:group-hover:text-[#A18AFF]">
                  {entry.title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <MediaRow title="Upcoming Releases" subtitle="Track upcoming theatrical and streaming premieres" items={upcoming} seeAllTo="/calendar" />
      )}
    </div>
  );
}
