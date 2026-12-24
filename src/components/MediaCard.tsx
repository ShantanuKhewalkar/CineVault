import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, CheckCircle2, PlayCircle, Star } from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import { WATCH_STATUS_LABELS, type MediaItem } from '../shared/types';
import { PosterArt } from './PosterArt';

interface MediaCardProps {
  item: MediaItem;
  compact?: boolean;
}

export function MediaCard({ item, compact = false }: MediaCardProps) {
  const { user, findLibraryEntry, saveToLibrary, patchLibraryEntry, notify } = useCineVault();
  const entry = findLibraryEntry(item.mediaType, item.tmdbId);
  const href = `/${item.mediaType}/${item.tmdbId}`;

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      notify('Sign in to add titles to your wishlist.');
      return;
    }
    if (entry) {
      const next = !entry.inWishlist;
      await patchLibraryEntry(entry.id, { inWishlist: next });
      notify(next ? `Added "${item.title}" to wishlist.` : `Removed "${item.title}" from wishlist.`);
    } else {
      await saveToLibrary(item, { status: 'want_to_watch', inWishlist: true });
      notify(`Added "${item.title}" to wishlist.`, 'success');
    }
  };

  return (
    <article className={`group flex flex-col min-w-0 ${compact ? 'w-[170px] sm:w-[186px] shrink-0' : 'w-full'}`}>
      <Link
        to={href}
        className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#181622] border border-black/10 dark:border-white/10 transition-transform duration-200 ease-out group-hover:-translate-y-1"
      >
        <PosterArt
          title={item.title}
          year={item.year}
          mediaType={item.mediaType}
          posterUrl={item.posterUrl}
          palette={item.posterPalette}
        />

        {/* Subtle bottom scrim strictly for quick hover affordance */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={entry?.inWishlist ? `Remove ${item.title} from wishlist` : `Add ${item.title} to wishlist`}
          className={`absolute top-2.5 right-2.5 h-8 w-8 rounded-lg flex items-center justify-center transition-opacity duration-150 ${
            entry?.inWishlist
              ? 'bg-[#7C5CFC] text-white opacity-100'
              : 'bg-black/65 text-white/90 hover:bg-black/85 opacity-0 group-hover:opacity-100 focus:opacity-100'
          }`}
        >
          {entry?.inWishlist ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
        </button>
      </Link>

      <div className="pt-2.5 space-y-1 min-w-0">
        <Link
          to={href}
          className="block font-display text-[15px] font-semibold leading-snug text-[#14131A] dark:text-[#F4F2F8] hover:text-[#7C5CFC] dark:hover:text-[#A18AFF] transition-colors truncate"
        >
          {item.title}
        </Link>

        {/* Unboxed zero-pill metadata line */}
        <div className="flex items-center gap-1.5 text-xs text-[#5C5868] dark:text-[#9D96AD] truncate tabular-nums">
          <span>{item.year}</span>
          <span aria-hidden="true">·</span>
          <span>{item.mediaType === 'tv' ? 'Series' : 'Movie'}</span>
          {item.voteAverage > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 text-[#92400E] dark:text-[#E5A93D] font-medium">
                <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                {item.voteAverage.toFixed(1)}
              </span>
            </>
          )}
        </div>

        <p className="text-xs text-[#5C5868] dark:text-[#8E879E] truncate">
          {item.genres[0] || 'Drama'}
          {entry ? (
            <>
              {' · '}
              <span className="inline-flex items-center gap-1 text-[#6A48F5] dark:text-[#B4A2FF] font-medium">
                {entry.status === 'currently_watching' && <PlayCircle className="w-3 h-3" aria-hidden="true" />}
                {(entry.status === 'watched' || entry.status === 'completed') && (
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                )}
                {WATCH_STATUS_LABELS[entry.status]}
              </span>
            </>
          ) : item.upcoming ? (
            <>
              {' · '}
              <span>Upcoming</span>
            </>
          ) : null}
        </p>
      </div>
    </article>
  );
}
