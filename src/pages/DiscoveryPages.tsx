import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar as CalendarIcon, Check, ExternalLink, Info } from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import { buildRecommendations } from '../utils/recommendations';
import { OTT_PLATFORMS, type MediaItem } from '../shared/types';
import { MediaRow } from '../components/MediaRow';
import { PosterArt } from '../components/PosterArt';

// --- Recommendations Page ---
export function RecommendationsPage({ catalog }: { catalog: MediaItem[] }) {
  const { activeProfile, library, serviceStatus } = useCineVault();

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

  return (
    <div className="space-y-10">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Recommended For You</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          Personalized using your watched history, personal ratings, favourite genres, and directors.
        </p>
      </div>

      <MediaRow title="Recommended For You" items={recs.forYou} />
      {recs.becauseYouWatched.anchorTitle && recs.becauseYouWatched.items.length > 0 && (
        <MediaRow
          title={`Because You Watched ${recs.becauseYouWatched.anchorTitle}`}
          items={recs.becauseYouWatched.items}
        />
      )}
      <MediaRow title="Trending in Your Favourite Genres" items={recs.trendingInGenres} />
      <MediaRow title="Hidden Gems" subtitle="Acclaimed titles with slightly lower mainstream exposure" items={recs.hiddenGems} />
      <MediaRow title="Highly Rated" items={recs.highlyRated} />

      <section className="space-y-3">
        <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
          Available on Your OTT Platforms
        </h2>
        {recs.availableOnPlatforms.length > 0 ? (
          <MediaRow title="" items={recs.availableOnPlatforms} />
        ) : (
          <div className="flex items-start gap-3 rounded-xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-4 text-sm text-[#5C5868] dark:text-[#9D96AD]">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#7C5CFC]" />
            <p>
              {serviceStatus?.tmdbConfigured
                ? 'No verified streaming matches found in your selected region right now.'
                : 'Enable TMDB_API_KEY in Settings → Secrets to match recommendations against verified live OTT availability in India and other regions.'}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

// --- OTT Platforms Comparison & Preference Page ---
export function PlatformsPage({ catalog }: { catalog: MediaItem[] }) {
  const { user, activeProfile, updatePreferences, serviceStatus, notify } = useCineVault();
  const preferredIds = activeProfile?.preferences?.preferredOttIds ?? [];
  const region = activeProfile?.preferences?.region || 'IN';

  const togglePreferred = async (id: number, name: string) => {
    if (!user) {
      notify('Sign in to save your preferred streaming platforms.');
      return;
    }
    const next = preferredIds.includes(id) ? preferredIds.filter((x) => x !== id) : [...preferredIds, id];
    await updatePreferences({ preferredOttIds: next });
    notify(preferredIds.includes(id) ? `Removed ${name} from preferences.` : `Added ${name} to preferences.`, 'success');
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">OTT Platforms</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          Compare streaming services in {region} and select the subscriptions you use to personalize alerts and filters.
        </p>
      </div>

      {!serviceStatus?.tmdbConfigured && (
        <div className="flex items-start gap-3 rounded-xl bg-[#EEEBF3] dark:bg-[#161420] border border-black/10 dark:border-white/10 p-4 text-sm text-[#4C4858] dark:text-[#C7C0D6]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#6A48F5] dark:text-[#A18AFF]" />
          <p>
            Title-to-platform availability counts are only displayed when verified by the live TMDB Watch Providers API.
            Add <code className="font-mono text-xs">TMDB_API_KEY</code> in Settings → Secrets to populate exact catalogs per platform.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {OTT_PLATFORMS.map((platform) => {
          const isSelected = preferredIds.includes(platform.id);
          const verifiedCount = catalog.filter((item) => {
            if (!item.watchProviders?.verified) return false;
            return [...item.watchProviders.flatrate, ...item.watchProviders.free, ...item.watchProviders.rent, ...item.watchProviders.buy].some(
              (p) => p.providerId === platform.id
            );
          }).length;

          return (
            <div
              key={platform.id}
              className={`rounded-2xl bg-white dark:bg-[#13111A] border p-5 flex flex-col justify-between gap-5 transition-colors ${
                isSelected ? 'border-[#7C5CFC]' : 'border-black/10 dark:border-white/10'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: platform.color }} aria-hidden="true" />
                  <span className="text-xs text-[#5C5868] dark:text-[#9D96AD]">{platform.regionHighlight}</span>
                </div>
                <h2 className="font-display text-lg font-semibold">{platform.name}</h2>
                <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
                  {serviceStatus?.tmdbConfigured
                    ? `${verifiedCount} verified titles in current feed`
                    : 'Live catalog check requires TMDB key'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void togglePreferred(platform.id, platform.shortName)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium px-3 py-2 transition-colors ${
                    isSelected
                      ? 'bg-[#7C5CFC] text-white'
                      : 'bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 hover:border-[#7C5CFC]'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                  {isSelected ? 'Subscribed' : 'Select'}
                </button>
                <a
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${platform.name}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 dark:border-white/10 hover:border-[#7C5CFC]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- Release Calendar Page ---
export function CalendarPage({ catalog }: { catalog: MediaItem[] }) {
  const upcoming = useMemo(
    () =>
      catalog
        .filter((i) => i.upcoming || i.releaseDate >= '2026-01-01')
        .sort((a, b) => a.releaseDate.localeCompare(b.releaseDate)),
    [catalog]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    for (const item of upcoming) {
      const d = new Date(item.releaseDate || `${item.year}-01-01`);
      const label = Number.isNaN(d.getTime())
        ? `${item.year}`
        : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const arr = map.get(label) ?? [];
      arr.push(item);
      map.set(label, arr);
    }
    return [...map.entries()];
  }, [upcoming]);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Release Calendar</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          Upcoming theatrical premieres and returning web series organized by month.
        </p>
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-12 text-center space-y-2">
          <CalendarIcon className="w-7 h-7 mx-auto text-[#7C5CFC]" />
          <h2 className="font-display text-lg font-semibold">No upcoming releases listed</h2>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">Check back soon for new premiere dates.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([monthLabel, items]) => (
            <section key={monthLabel} className="space-y-3">
              <h2 className="font-display text-xl font-semibold border-b border-black/10 dark:border-white/10 pb-2">
                {monthLabel}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((item) => (
                  <Link
                    key={`${item.mediaType}:${item.tmdbId}`}
                    to={`/${item.mediaType}/${item.tmdbId}`}
                    className="flex gap-4 rounded-xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-3.5 hover:border-[#7C5CFC] transition-colors"
                  >
                    <div className="w-16 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
                      <PosterArt
                        title={item.title}
                        year={item.year}
                        mediaType={item.mediaType}
                        posterUrl={item.posterUrl}
                        palette={item.posterPalette}
                        size="thumb"
                      />
                    </div>
                    <div className="min-w-0 flex flex-col justify-center space-y-1">
                      <p className="text-xs font-mono tabular-nums text-[#6A48F5] dark:text-[#A18AFF]">
                        {item.releaseDate || item.year}
                      </p>
                      <h3 className="font-display text-base font-semibold truncate">{item.title}</h3>
                      <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] truncate">
                        {item.mediaType === 'tv' ? 'TV Series' : 'Movie'} · {item.genres.slice(0, 2).join(', ')}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
