import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import {
  BellRing,
  Bookmark,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import { buildWatchlistCsv, downloadTextFile } from '../utils/csvExport';
import { formatRuntime } from '../utils/stats';
import {
  ALL_GENRES,
  WATCH_STATUS_LABELS,
  type LibraryEntry,
  type WatchStatus,
} from '../shared/types';
import { PosterArt } from '../components/PosterArt';

function exportPdf(title: string, entries: LibraryEntry[]) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text(`CineVault — ${title}`, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(`Generated ${new Date().toLocaleDateString()} · ${entries.length} titles`, 14, 25);

  let y = 36;
  doc.setTextColor(20);
  for (const entry of entries) {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    const line = `${entry.title} (${entry.year}) · ${entry.mediaType === 'tv' ? 'TV' : 'Movie'} · ${WATCH_STATUS_LABELS[entry.status]}${entry.personalRating ? ` · ${entry.personalRating}/10` : ''}`;
    doc.text(line.slice(0, 95), 14, y);
    y += 7;
  }
  doc.save(`cinevault-${title.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

function ExportActions({ title, entries }: { title: string; entries: LibraryEntry[] }) {
  const { notify } = useCineVault();
  if (entries.length === 0) return null;

  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={() => {
          downloadTextFile(
            buildWatchlistCsv(entries),
            `cinevault-${title.toLowerCase().replace(/\s+/g, '-')}.csv`,
            'text/csv;charset=utf-8;'
          );
          notify('Exported CSV file.', 'success');
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#161420] px-3 py-2 text-xs font-medium hover:border-[#7C5CFC] transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Export CSV
      </button>
      <button
        type="button"
        onClick={() => {
          exportPdf(title, entries);
          notify('Exported PDF file.', 'success');
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#161420] px-3 py-2 text-xs font-medium hover:border-[#7C5CFC] transition-colors whitespace-nowrap"
      >
        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
        Export PDF
      </button>
    </div>
  );
}

// --- Watchlist Page ---
export function WatchlistPage() {
  const { library, patchLibraryEntry, deleteLibraryEntry, notify } = useCineVault();
  const [tab, setTab] = useState<'all' | 'movie' | 'tv'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WatchStatus>('all');

  const filtered = useMemo(
    () =>
      library.filter((e) => {
        if (tab !== 'all' && e.mediaType !== tab) return false;
        if (statusFilter !== 'all' && e.status !== statusFilter) return false;
        return true;
      }),
    [library, tab, statusFilter]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">My Watchlist</h1>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
            {library.length} titles tracked across movies and TV series
          </p>
        </div>
        <ExportActions title="Watchlist" entries={filtered} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-[#EEEBF3] dark:bg-[#161420] border border-black/10 dark:border-white/10">
          {(['all', 'movie', 'tv'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t
                  ? 'bg-white dark:bg-[#2A253A] text-[#14131A] dark:text-white shadow-sm'
                  : 'text-[#5C5868] dark:text-[#9D96AD]'
              }`}
            >
              {t === 'all' ? 'All Titles' : t === 'movie' ? 'Movies' : 'TV Series'}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter watchlist by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | WatchStatus)}
          className="h-9 rounded-lg bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 px-3 text-xs font-medium"
        >
          <option value="all">All Statuses</option>
          {Object.entries(WATCH_STATUS_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-12 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold">No titles in this view</h2>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
            Discover movies and web series to build your personal library.
          </p>
          <Link
            to="/search"
            className="inline-flex items-center rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2 transition-colors"
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-black/10 dark:border-white/10 text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Progress</th>
                <th className="py-3 px-4 text-right">Rating</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5 text-sm">
              {filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <Link to={`/${entry.mediaType}/${entry.tmdbId}`} className="flex items-center gap-3 min-w-0">
                      <div className="w-10 aspect-[2/3] rounded overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
                        <PosterArt
                          title={entry.title}
                          year={entry.year}
                          mediaType={entry.mediaType}
                          posterUrl={entry.posterUrl}
                          palette={entry.posterPalette}
                          size="thumb"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-semibold truncate">{entry.title}</p>
                        <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
                          {entry.year} · {entry.genres[0] || 'Drama'}
                        </p>
                      </div>
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#5C5868] dark:text-[#9D96AD]">
                    {entry.mediaType === 'tv' ? 'TV Series' : 'Movie'}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`Status for ${entry.title}`}
                      value={entry.status}
                      onChange={(e) =>
                        void patchLibraryEntry(entry.id, { status: e.target.value as WatchStatus }).then(() =>
                          notify(`Updated "${entry.title}" to ${WATCH_STATUS_LABELS[e.target.value as WatchStatus]}.`, 'success')
                        )
                      }
                      className="rounded-md bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 py-1 text-xs"
                    >
                      {Object.entries(WATCH_STATUS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#5C5868] dark:text-[#9D96AD]">
                    {entry.mediaType === 'tv'
                      ? `${entry.watchedEpisodes.length}/${entry.totalEpisodes} ep`
                      : entry.status === 'watched' || entry.status === 'completed'
                      ? 'Done'
                      : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {entry.personalRating ? (
                      <span className="inline-flex items-center gap-1 text-[#92400E] dark:text-[#E5A93D] font-semibold">
                        <Star className="w-3 h-3 fill-current" />
                        {entry.personalRating}/10
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void deleteLibraryEntry(entry.id)}
                      aria-label={`Remove ${entry.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C5868] dark:text-[#9D96AD] hover:text-[#E11D48] hover:bg-[#E11D48]/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// --- Wishlist Page ---
export function WishlistPage() {
  const { library, patchLibraryEntry, checkAvailabilityAlerts, notify } = useCineVault();
  const [genre, setGenre] = useState('all');
  const [type, setType] = useState<'all' | 'movie' | 'tv'>('all');
  const [sortBy, setSortBy] = useState<'added' | 'rating' | 'release'>('added');
  const [checkingAlerts, setCheckingAlerts] = useState(false);

  const items = useMemo(() => {
    const list = library.filter((e) => {
      if (!e.inWishlist) return false;
      if (type !== 'all' && e.mediaType !== type) return false;
      if (genre !== 'all' && !e.genres.some((g) => g.toLowerCase() === genre.toLowerCase())) return false;
      return true;
    });
    list.sort((a, b) => {
      if (sortBy === 'rating') return b.voteAverage - a.voteAverage;
      if (sortBy === 'release') return b.year - a.year;
      return b.createdAt.localeCompare(a.createdAt);
    });
    return list;
  }, [library, genre, type, sortBy]);

  const handleCheckAlerts = async () => {
    setCheckingAlerts(true);
    try {
      const res = await checkAvailabilityAlerts();
      if (res.message) {
        notify(res.message);
      } else {
        notify(`Checked ${res.checked} wishlisted titles · ${res.matches} streaming matches.`, 'success');
      }
    } catch (err) {
      notify((err as Error).message || 'Could not check availability.', 'error');
    } finally {
      setCheckingAlerts(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">My Wishlist</h1>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
            Save movies and series you want to watch next.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCheckAlerts}
          disabled={checkingAlerts}
          className="inline-flex items-center gap-2 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#161420] px-3.5 py-2 text-xs font-medium hover:border-[#7C5CFC] transition-colors whitespace-nowrap"
        >
          <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
          {checkingAlerts ? 'Checking...' : 'Check OTT Alerts'}
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filter wishlist by type"
          value={type}
          onChange={(e) => setType(e.target.value as 'all' | 'movie' | 'tv')}
          className="h-9 rounded-lg bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 px-3 text-xs font-medium"
        >
          <option value="all">Movies &amp; TV</option>
          <option value="movie">Movies</option>
          <option value="tv">TV Series</option>
        </select>

        <select
          aria-label="Filter wishlist by genre"
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          className="h-9 rounded-lg bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 px-3 text-xs font-medium"
        >
          <option value="all">All Genres</option>
          {ALL_GENRES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort wishlist"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'added' | 'rating' | 'release')}
          className="h-9 rounded-lg bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 px-3 text-xs font-medium"
        >
          <option value="added">Date Added</option>
          <option value="rating">Highest Rated</option>
          <option value="release">Release Year</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-14 text-center space-y-3">
          <Bookmark className="w-8 h-8 mx-auto text-[#7C5CFC]" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold">Your wishlist is empty</h2>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] max-w-md mx-auto">
            Bookmark any movie or web series while browsing to keep it queued here for your next evening watch.
          </p>
          <Link
            to="/search"
            className="inline-flex items-center rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2 transition-colors"
          >
            Discover Titles
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((entry) => (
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
                    className="font-display text-base font-semibold truncate block hover:text-[#7C5CFC]"
                  >
                    {entry.title}
                  </Link>
                  <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] tabular-nums mt-0.5">
                    {entry.year} · {entry.mediaType === 'tv' ? 'TV Series' : 'Movie'} · {entry.voteAverage.toFixed(1)}
                  </p>
                  {entry.notes && (
                    <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] mt-2 line-clamp-2">{entry.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() =>
                      void patchLibraryEntry(entry.id, { status: 'currently_watching', inWishlist: false }).then(() =>
                        notify(`Moved "${entry.title}" to Currently Watching.`, 'success')
                      )
                    }
                    className="rounded-md bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-xs font-medium px-2.5 py-1.5"
                  >
                    Start Watching
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void patchLibraryEntry(entry.id, { inWishlist: false }).then(() =>
                        notify(`Removed "${entry.title}" from wishlist.`)
                      )
                    }
                    className="text-xs text-[#5C5868] dark:text-[#9D96AD] hover:text-[#E11D48] px-2 py-1"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// --- Currently Watching Page ---
export function CurrentlyWatchingPage() {
  const { library, patchLibraryEntry, notify } = useCineVault();
  const watching = useMemo(() => library.filter((e) => e.status === 'currently_watching'), [library]);

  const logNextEpisode = async (entry: LibraryEntry) => {
    const key = `${entry.currentSeason}-${entry.currentEpisode}`;
    const nextWatched = entry.watchedEpisodes.includes(key)
      ? entry.watchedEpisodes
      : [...entry.watchedEpisodes, key];
    const done = nextWatched.length >= Math.max(entry.totalEpisodes, 1);
    await patchLibraryEntry(entry.id, {
      watchedEpisodes: nextWatched,
      currentEpisode: entry.currentEpisode + 1,
      status: done ? 'completed' : 'currently_watching',
    });
    notify(done ? `Completed "${entry.title}".` : `Logged S${entry.currentSeason}E${entry.currentEpisode}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Currently Watching</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          Track active series progress and finish movies in your queue.
        </p>
      </div>

      {watching.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-12 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold">Nothing in progress right now</h2>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
            Mark any movie or series as Currently Watching to track your progress here.
          </p>
          <Link
            to="/wishlist"
            className="inline-flex items-center rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2"
          >
            Open Wishlist
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {watching.map((entry) => {
            const pct =
              entry.mediaType === 'tv'
                ? Math.min(Math.round((entry.watchedEpisodes.length / Math.max(entry.totalEpisodes, 1)) * 100), 100)
                : 50;
            return (
              <div
                key={entry.id}
                className="flex gap-4 rounded-xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-4"
              >
                <Link
                  to={`/${entry.mediaType}/${entry.tmdbId}`}
                  className="w-24 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-black/10 dark:border-white/10"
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
                      className="font-display text-lg font-semibold truncate block hover:text-[#7C5CFC]"
                    >
                      {entry.title}
                    </Link>
                    <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] tabular-nums mt-0.5">
                      {entry.mediaType === 'tv'
                        ? `Season ${entry.currentSeason} · Episode ${entry.currentEpisode} · ${entry.watchedEpisodes.length}/${entry.totalEpisodes} (${pct}%)`
                        : `${entry.year} · ${formatRuntime(entry.runtimeMinutes)}`}
                    </p>
                    <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 mt-3 overflow-hidden">
                      <div className="h-full rounded-full bg-[#7C5CFC] transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-4">
                    {entry.mediaType === 'tv' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void logNextEpisode(entry)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-xs font-medium px-3 py-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Log S{entry.currentSeason}E{entry.currentEpisode}
                        </button>
                        <Link
                          to={`/${entry.mediaType}/${entry.tmdbId}`}
                          className="rounded-lg border border-black/10 dark:border-white/10 text-xs font-medium px-3 py-1.5 hover:border-[#7C5CFC]"
                        >
                          Continue Watching
                        </Link>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void patchLibraryEntry(entry.id, { status: 'watched' }).then(() =>
                              notify(`Marked "${entry.title}" as watched.`, 'success')
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-xs font-medium px-3 py-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Watched
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void patchLibraryEntry(entry.id, { status: 'want_to_watch', inWishlist: true }).then(() =>
                              notify(`Moved "${entry.title}" back to wishlist.`)
                            )
                          }
                          className="rounded-lg border border-black/10 dark:border-white/10 text-xs font-medium px-3 py-1.5"
                        >
                          Move to Wishlist
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// --- Watch History Page ---
export function WatchHistoryPage() {
  const { library } = useCineVault();
  const history = useMemo(
    () =>
      library
        .filter((e) => e.status === 'watched' || e.status === 'completed')
        .sort((a, b) => (b.completedAt || b.updatedAt).localeCompare(a.completedAt || a.updatedAt)),
    [library]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Watch History</h1>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
            Chronological log of {history.length} completed films and series
          </p>
        </div>
        <ExportActions title="Watch History" entries={history} />
      </div>

      {history.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-12 text-center space-y-2">
          <h2 className="font-display text-lg font-semibold">No completed titles yet</h2>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
            Titles you mark as Watched or Completed will appear here chronologically.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-black/10 dark:divide-white/10 rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10">
          {history.map((entry) => (
            <Link
              key={entry.id}
              to={`/${entry.mediaType}/${entry.tmdbId}`}
              className="flex items-center justify-between gap-4 p-4 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 aspect-[2/3] rounded overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
                  <PosterArt
                    title={entry.title}
                    year={entry.year}
                    mediaType={entry.mediaType}
                    posterUrl={entry.posterUrl}
                    palette={entry.posterPalette}
                    size="thumb"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-semibold truncate">{entry.title}</p>
                  <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
                    {entry.year} · {entry.mediaType === 'tv' ? 'Series' : 'Movie'} · {entry.genres.slice(0, 2).join(', ')}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                {entry.personalRating && (
                  <p className="text-sm font-mono font-semibold text-[#92400E] dark:text-[#E5A93D] tabular-nums">
                    {entry.personalRating}/10
                  </p>
                )}
                <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] font-mono tabular-nums">
                  {(entry.completedAt || entry.updatedAt).slice(0, 10)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
