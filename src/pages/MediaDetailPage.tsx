import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  Play,
  PlayCircle,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useCineVault } from '../context/AuthContext';
import { formatRuntime } from '../utils/stats';
import {
  SUPPORTED_REGIONS,
  WATCH_STATUS_LABELS,
  type MediaItem,
  type MediaType,
  type WatchProvidersResult,
  type WatchStatus,
} from '../shared/types';
import { PosterArt } from '../components/PosterArt';
import { MediaRow } from '../components/MediaRow';

interface DetailResponse {
  item: MediaItem;
  similar: MediaItem[];
}

interface MediaDetailPageProps {
  mediaType: MediaType;
}

export function MediaDetailPage({ mediaType }: MediaDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const tmdbId = Number(id);
  const navigate = useNavigate();

  const {
    user,
    activeProfile,
    collections,
    findLibraryEntry,
    saveToLibrary,
    patchLibraryEntry,
    updateCollection,
    notify,
  } = useCineVault();

  const [region, setRegion] = useState(activeProfile?.preferences?.region || 'IN');
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [reviewDraft, setReviewDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [hasSpoilers, setHasSpoilers] = useState(false);
  const [revealSpoilerReview, setRevealSpoilerReview] = useState(false);
  const [revealEpisodeSpoilers, setRevealEpisodeSpoilers] = useState<Record<string, boolean>>({});
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [collectionMenuOpen, setCollectionMenuOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['detail', mediaType, tmdbId, region],
    enabled: Number.isInteger(tmdbId) && tmdbId > 0,
    queryFn: () => apiRequest<DetailResponse>(`/api/tmdb/${mediaType}/${tmdbId}?region=${region}`),
  });

  const item = data?.item;
  const entry = item ? findLibraryEntry(item.mediaType, item.tmdbId) : undefined;
  const spoilerProtection = activeProfile?.preferences?.spoilerProtection ?? true;

  useEffect(() => {
    setReviewDraft(entry?.review ?? '');
    setNotesDraft(entry?.notes ?? '');
    setHasSpoilers(Boolean(entry?.reviewHasSpoilers));
    setRevealSpoilerReview(false);
  }, [entry?.id, entry?.review, entry?.notes, entry?.reviewHasSpoilers]);

  useEffect(() => {
    if (item?.seasons && item.seasons.length > 0) {
      setSelectedSeason(entry?.currentSeason && entry.currentSeason <= item.seasons.length ? entry.currentSeason : item.seasons[0].seasonNumber);
    }
  }, [item?.tmdbId, item?.seasons, entry?.currentSeason]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-80 rounded-2xl bg-black/5 dark:bg-white/5" />
        <div className="h-32 rounded-xl bg-black/5 dark:bg-white/5" />
      </div>
    );
  }

  if (isError || !item) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-10 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold">Title not found</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          We couldn’t load metadata for this movie or TV series.
        </p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#7C5CFC] text-white text-sm font-medium px-4 py-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Go back
        </button>
      </div>
    );
  }

  const ensureAuth = () => {
    if (!user) {
      notify('Please sign in to save titles to your personal library.');
      navigate('/login');
      return false;
    }
    return true;
  };

  const handleStatusChange = async (nextStatus: WatchStatus) => {
    if (!ensureAuth()) return;
    if (entry) {
      await patchLibraryEntry(entry.id, { status: nextStatus });
    } else {
      await saveToLibrary(item, { status: nextStatus });
    }
    notify(`Marked "${item.title}" as ${WATCH_STATUS_LABELS[nextStatus]}.`, 'success');
  };

  const handleWishlist = async () => {
    if (!ensureAuth()) return;
    const next = !entry?.inWishlist;
    if (entry) {
      await patchLibraryEntry(entry.id, { inWishlist: next });
    } else {
      await saveToLibrary(item, { status: 'want_to_watch', inWishlist: true });
    }
    notify(next ? `Added "${item.title}" to wishlist.` : `Removed "${item.title}" from wishlist.`, 'success');
  };

  const handleRate = async (rating: number) => {
    if (!ensureAuth()) return;
    const nextRating = entry?.personalRating === rating ? null : rating;
    if (entry) {
      await patchLibraryEntry(entry.id, { personalRating: nextRating });
    } else {
      await saveToLibrary(item, { status: 'watched', personalRating: nextRating });
    }
    notify(nextRating ? `Rated "${item.title}" ${nextRating}/10.` : 'Personal rating cleared.', 'success');
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth()) return;
    if (entry) {
      await patchLibraryEntry(entry.id, {
        review: reviewDraft,
        notes: notesDraft,
        reviewHasSpoilers: hasSpoilers,
      });
    } else {
      await saveToLibrary(item, {
        status: 'want_to_watch',
        review: reviewDraft,
        notes: notesDraft,
        reviewHasSpoilers: hasSpoilers,
      });
    }
    notify('Saved review & personal notes.', 'success');
  };

  const handleToggleEpisode = async (seasonNum: number, epNum: number) => {
    if (!ensureAuth()) return;
    const key = `${seasonNum}-${epNum}`;
    const current = entry?.watchedEpisodes ?? [];
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    const totalEps = item.totalEpisodes ?? entry?.totalEpisodes ?? 10;
    const nextStatus: WatchStatus =
      next.length >= totalEps ? 'completed' : next.length > 0 ? 'currently_watching' : entry?.status ?? 'want_to_watch';

    if (entry) {
      await patchLibraryEntry(entry.id, {
        watchedEpisodes: next,
        currentSeason: seasonNum,
        currentEpisode: epNum + 1,
        status: nextStatus,
      });
    } else {
      await saveToLibrary(item, {
        watchedEpisodes: next,
        currentSeason: seasonNum,
        currentEpisode: epNum + 1,
        status: nextStatus,
      });
    }
    notify(
      current.includes(key) ? `Unmarked S${seasonNum}E${epNum}.` : `Marked S${seasonNum}E${epNum} as watched.`,
      'success'
    );
  };

  const handleToggleCollection = async (collectionId: string) => {
    if (!ensureAuth()) return;
    const col = collections.find((c) => c.id === collectionId);
    if (!col) return;
    const exists = col.items.some((i) => i.tmdbId === item.tmdbId && i.mediaType === item.mediaType);
    const nextItems = exists
      ? col.items.filter((i) => !(i.tmdbId === item.tmdbId && i.mediaType === item.mediaType))
      : [
          ...col.items,
          {
            tmdbId: item.tmdbId,
            mediaType: item.mediaType,
            title: item.title,
            year: item.year,
            posterUrl: item.posterUrl,
            posterPalette: item.posterPalette,
            voteAverage: item.voteAverage,
          },
        ];
    await updateCollection(col.id, { items: nextItems });
    notify(exists ? `Removed from "${col.name}".` : `Added to "${col.name}".`, 'success');
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        notify('Link copied to clipboard.', 'success');
      }
    } catch {
      notify('Unable to copy link.');
    }
  };

  const activeSeasonObj = item.seasons?.find((s) => s.seasonNumber === selectedSeason);
  const providers: WatchProvidersResult | undefined = item.watchProviders;

  return (
    <div className="space-y-10">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C5868] dark:text-[#9D96AD] hover:text-[#14131A] dark:hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Hero Detail Block */}
      <section className="relative overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 bg-[#12101A]">
        {item.backdropUrl && (
          <img
            src={item.backdropUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0B0A0F] via-[#0B0A0F]/82 to-[#0B0A0F]/55"
          aria-hidden="true"
        />

        <div className="relative p-6 sm:p-8 lg:p-10 flex flex-col md:flex-row gap-7 lg:gap-10">
          <div className="w-44 sm:w-56 aspect-[2/3] rounded-xl overflow-hidden shrink-0 border border-white/15 shadow-2xl mx-auto md:mx-0">
            <PosterArt
              title={item.title}
              year={item.year}
              mediaType={item.mediaType}
              posterUrl={item.posterUrl}
              palette={item.posterPalette}
            />
          </div>

          <div className="flex-1 min-w-0 space-y-5 text-white">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#C5B8FF] tabular-nums">
                {item.mediaType === 'tv' ? 'TV Series' : 'Movie'} · {item.releaseDate || item.year} ·{' '}
                {item.languageLabel} · {formatRuntime(item.runtimeMinutes)}
                {item.totalSeasons ? ` · ${item.totalSeasons} Seasons` : ''}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-balance">
                {item.title}
              </h1>
              {item.originalTitle && item.originalTitle !== item.title && (
                <p className="text-sm text-[#B8B2C6]">{item.originalTitle}</p>
              )}
              {item.tagline && (
                <p className="text-sm italic text-[#D6D0E2] pt-1">“{item.tagline}”</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E5A93D]">
                <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                {item.voteAverage.toFixed(1)} / 10
              </span>
              <span className="text-[#CFC9DC]">{item.genres.join(' · ')}</span>
              {item.director && (
                <span className="text-[#B8B2C6]">
                  Directed by <strong className="font-medium text-white">{item.director}</strong>
                </span>
              )}
            </div>

            <p className="text-sm sm:text-base text-[#DDD8E8] leading-relaxed max-w-3xl">{item.overview}</p>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleWishlist}
                className={`inline-flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium px-3.5 py-2 transition-colors whitespace-nowrap ${
                  entry?.inWishlist
                    ? 'bg-[#7C5CFC] hover:bg-[#6A48F5] text-white'
                    : 'bg-white/10 hover:bg-white/18 border border-white/15 text-white'
                }`}
              >
                {entry?.inWishlist ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                {entry?.inWishlist ? 'In Wishlist' : 'Add to Wishlist'}
              </button>

              <button
                type="button"
                onClick={() => void handleStatusChange('currently_watching')}
                className={`inline-flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium px-3.5 py-2 transition-colors whitespace-nowrap ${
                  entry?.status === 'currently_watching'
                    ? 'bg-[#7C5CFC] text-white'
                    : 'bg-white/10 hover:bg-white/18 border border-white/15 text-white'
                }`}
              >
                <PlayCircle className="w-4 h-4" />
                Watching
              </button>

              <button
                type="button"
                onClick={() => void handleStatusChange(item.mediaType === 'tv' ? 'completed' : 'watched')}
                className={`inline-flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium px-3.5 py-2 transition-colors whitespace-nowrap ${
                  entry?.status === 'watched' || entry?.status === 'completed'
                    ? 'bg-[#2D9C8F] text-white'
                    : 'bg-white/10 hover:bg-white/18 border border-white/15 text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                Watched
              </button>

              {item.trailerKey && (
                <button
                  type="button"
                  onClick={() => setTrailerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#14131A] hover:bg-white/90 text-xs sm:text-sm font-medium px-3.5 py-2 transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Trailer
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    if (ensureAuth()) setCollectionMenuOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs sm:text-sm font-medium px-3 py-2 transition-colors whitespace-nowrap"
                  aria-label="Add to custom collection"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span className="hidden sm:inline">Collect</span>
                </button>
                {collectionMenuOpen && (
                  <div className="absolute left-0 mt-2 w-60 rounded-xl bg-[#161420] border border-white/15 p-3 shadow-2xl z-30 space-y-2">
                    <p className="text-xs font-semibold text-white">Add to Collection</p>
                    {collections.length === 0 ? (
                      <Link to="/collections" className="text-xs text-[#A18AFF] hover:underline block">
                        Create your first collection
                      </Link>
                    ) : (
                      collections.map((c) => {
                        const inCol = c.items.some((i) => i.tmdbId === item.tmdbId && i.mediaType === item.mediaType);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => void handleToggleCollection(c.id)}
                            className="w-full text-left flex items-center justify-between text-xs px-2.5 py-2 rounded-lg hover:bg-white/10 text-[#E6E2F0]"
                          >
                            <span className="truncate">{c.name}</span>
                            <span className="text-[#A18AFF] shrink-0">{inCol ? 'Added' : 'Add'}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleShare()}
                aria-label="Share title"
                className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-white transition-colors"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            {/* Watch Status Dropdown & Personal 1-10 Rating */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-[#CFC9DC]">
                <span>Status</span>
                <select
                  aria-label="Change watch status"
                  value={entry?.status ?? ''}
                  onChange={(e) => {
                    if (e.target.value) void handleStatusChange(e.target.value as WatchStatus);
                  }}
                  className="rounded-lg bg-[#1B1826] border border-white/15 px-3 py-1.5 text-xs text-white"
                >
                  <option value="">Not in library</option>
                  {Object.entries(WATCH_STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-wrap items-center gap-1">
                <span className="text-xs text-[#CFC9DC] mr-2">Rate:</span>
                {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => void handleRate(n)}
                    aria-label={`Rate ${n} out of 10`}
                    className={`h-7 w-7 rounded-md text-xs font-mono tabular-nums transition-colors ${
                      entry?.personalRating === n
                        ? 'bg-[#E5A93D] text-[#0B0A0F] font-semibold'
                        : entry?.personalRating && n <= entry.personalRating
                        ? 'bg-[#E5A93D]/30 text-white'
                        : 'bg-white/10 text-[#CFC9DC] hover:bg-white/20'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Regional OTT Availability (STRICT HONESTY: never fabricates availability) */}
      <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">Where to Stream</h2>
            <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
              Verified regional streaming availability via TMDB Watch Providers API.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <span className="text-[#5C5868] dark:text-[#9D96AD]">Region</span>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              aria-label="Select streaming region"
              className="rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 py-1.5 text-xs"
            >
              {SUPPORTED_REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label} ({r.code})
                </option>
              ))}
            </select>
          </label>
        </div>

        {!providers?.verified ? (
          <div className="rounded-xl bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 p-4 text-sm text-[#4C4858] dark:text-[#C7C0D6] space-y-1">
            <p className="font-medium text-[#14131A] dark:text-white">
              {providers?.reason === 'no_providers_in_region'
                ? `No confirmed streaming offers listed in ${region} right now.`
                : 'Live OTT availability verification requires a TMDB API key.'}
            </p>
            <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">
              {providers?.reason === 'no_providers_in_region'
                ? 'Try switching regions above or check back later once digital distribution begins.'
                : `CineVault never guesses or hardcodes streaming platforms. Add TMDB_API_KEY in Settings → Secrets to fetch live ${region} subscription, free, rent, and buy providers.`}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {([
              { label: 'Subscription', items: providers.flatrate },
              { label: 'Free streaming', items: providers.free },
              { label: 'Rent', items: providers.rent },
              { label: 'Buy', items: providers.buy },
            ] as const).map(
              (group) =>
                group.items.length > 0 && (
                  <div key={group.label} className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#5C5868] dark:text-[#9D96AD]">{group.label}</h3>
                    <div className="flex flex-wrap gap-3">
                      {group.items.map((p) => (
                        <a
                          key={`${group.label}-${p.providerId}`}
                          href={providers.link || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2.5 rounded-xl bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3.5 py-2 hover:border-[#7C5CFC] transition-colors"
                        >
                          {p.logoPath && (
                            <img src={p.logoPath} alt="" referrerPolicy="no-referrer" className="w-6 h-6 rounded-md object-cover" />
                          )}
                          <span className="text-sm font-medium">{p.providerName}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )
            )}
            {providers.link && (
              <a
                href={providers.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6A48F5] dark:text-[#A18AFF] hover:underline"
              >
                View full provider links on TMDB <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </section>

      {/* TV Series Season & Episode Progress Tracker */}
      {item.mediaType === 'tv' && item.seasons && item.seasons.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">Episodes &amp; Progress</h2>
              <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
                {entry?.watchedEpisodes.length ?? 0} of {item.totalEpisodes ?? activeSeasonObj?.episodeCount ?? 0} episodes watched
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {item.seasons.map((s) => (
                <button
                  key={s.seasonNumber}
                  type="button"
                  onClick={() => setSelectedSeason(s.seasonNumber)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    selectedSeason === s.seasonNumber
                      ? 'bg-[#7C5CFC] text-white'
                      : 'bg-[#F6F5F8] dark:bg-[#1B1826] text-[#5C5868] dark:text-[#9D96AD]'
                  }`}
                >
                  Season {s.seasonNumber}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-black/10 dark:divide-white/10">
            {(activeSeasonObj?.episodes ??
              Array.from({ length: activeSeasonObj?.episodeCount ?? 8 }, (_, idx) => ({
                seasonNumber: selectedSeason,
                episodeNumber: idx + 1,
                name: `Episode ${idx + 1}`,
                overview: 'Episode synopsis available when live TMDB metadata is enabled.',
                airDate: activeSeasonObj?.airDate || '',
                runtimeMinutes: item.runtimeMinutes,
              }))
            ).map((ep) => {
              const key = `${ep.seasonNumber}-${ep.episodeNumber}`;
              const watched = Boolean(entry?.watchedEpisodes.includes(key));
              const isRevealed = Boolean(revealEpisodeSpoilers[key]);

              return (
                <div key={key} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-semibold tabular-nums">
                      S{ep.seasonNumber}E{ep.episodeNumber} · {ep.name}
                    </p>
                    {spoilerProtection && !watched && !isRevealed ? (
                      <button
                        type="button"
                        onClick={() => setRevealEpisodeSpoilers((prev) => ({ ...prev, [key]: true }))}
                        className="inline-flex items-center gap-1.5 text-xs text-[#6A48F5] dark:text-[#A18AFF] hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Reveal episode description (spoiler guard)
                      </button>
                    ) : (
                      <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] leading-relaxed">{ep.overview}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleEpisode(ep.seasonNumber, ep.episodeNumber)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      watched
                        ? 'bg-[#2D9C8F]/15 text-[#1E7A6F] dark:text-[#6EE7B7] border border-[#2D9C8F]/30'
                        : 'bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 hover:border-[#7C5CFC]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {watched ? 'Watched' : 'Mark watched'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Personal Review, Notes & Cast */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSaveNotes}
          className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">Personal Review &amp; Notes</h2>
            {spoilerProtection && entry?.reviewHasSpoilers && entry.review && (
              <button
                type="button"
                onClick={() => setRevealSpoilerReview((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6A48F5] dark:text-[#A18AFF]"
              >
                {revealSpoilerReview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {revealSpoilerReview ? 'Hide review' : 'Reveal spoiler review'}
              </button>
            )}
          </div>

          {spoilerProtection && entry?.reviewHasSpoilers && entry.review && !revealSpoilerReview ? (
            <div className="rounded-xl bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 p-4 text-sm text-[#5C5868] dark:text-[#9D96AD]">
              Your saved review is hidden by Spoiler Protection. Click “Reveal spoiler review” to view or edit.
            </div>
          ) : (
            <label className="block space-y-1.5 text-sm">
              <span className="text-[#5C5868] dark:text-[#9D96AD] text-xs font-medium">Review</span>
              <textarea
                rows={4}
                value={reviewDraft}
                onChange={(e) => setReviewDraft(e.target.value)}
                placeholder="Write your thoughts on direction, writing, performances, or ending..."
                className="w-full rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3.5 py-2.5 text-sm"
              />
            </label>
          )}

          <label className="block space-y-1.5 text-sm">
            <span className="text-[#5C5868] dark:text-[#9D96AD] text-xs font-medium">Private notes</span>
            <textarea
              rows={2}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Who recommended this, where you watched it, or rewatch notes..."
              className="w-full rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3.5 py-2.5 text-sm"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#5C5868] dark:text-[#9D96AD]">
              <input
                type="checkbox"
                checked={hasSpoilers}
                onChange={(e) => setHasSpoilers(e.target.checked)}
                className="accent-[#7C5CFC]"
              />
              Mark review as containing spoilers
            </label>
            <button
              type="submit"
              className="rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2 transition-colors"
            >
              Save Notes
            </button>
          </div>
        </form>

        <aside className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold mb-3">Cast &amp; Credits</h2>
            {item.cast && item.cast.length > 0 ? (
              <ul className="space-y-2.5">
                {item.cast.map((person) => (
                  <li key={person.id} className="text-sm flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{person.name}</span>
                    <span className="text-xs text-[#5C5868] dark:text-[#9D96AD] truncate">{person.character}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">Cast list loads with live TMDB metadata.</p>
            )}
          </div>

          {item.productionCompanies && item.productionCompanies.length > 0 && (
            <div className="pt-4 border-t border-black/10 dark:border-white/10">
              <h3 className="text-xs font-semibold text-[#5C5868] dark:text-[#9D96AD] mb-2">Production</h3>
              <p className="text-sm">{item.productionCompanies.join(', ')}</p>
            </div>
          )}
        </aside>
      </div>

      {data?.similar && data.similar.length > 0 && (
        <MediaRow title="Similar Titles" items={data.similar} />
      )}

      {/* Trailer Modal */}
      {trailerOpen && item.trailerKey && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${item.title} trailer`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setTrailerOpen(false)}
        >
          <div className="w-full max-w-4xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white">
              <p className="font-display text-lg font-semibold">{item.title} — Trailer</p>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                aria-label="Close trailer"
                className="h-9 w-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/10">
              <iframe
                title={`${item.title} trailer`}
                src={`https://www.youtube.com/embed/${encodeURIComponent(item.trailerKey)}?autoplay=1`}
                className="w-full h-full"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
