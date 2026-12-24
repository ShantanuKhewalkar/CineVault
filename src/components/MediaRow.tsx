import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MediaItem } from '../shared/types';
import { MediaCard } from './MediaCard';

interface MediaRowProps {
  title: string;
  subtitle?: string;
  items: MediaItem[];
  seeAllTo?: string;
}

export function MediaRow({ title, subtitle, items, seeAllTo }: MediaRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scroll = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 640, behavior: 'smooth' });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#14131A] dark:text-[#F4F2F8]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {seeAllTo && (
            <Link
              to={seeAllTo}
              className="text-sm font-medium text-[#6A48F5] dark:text-[#A18AFF] hover:underline whitespace-nowrap shrink-0 mr-1"
            >
              View all
            </Link>
          )}
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label={`Scroll ${title} left`}
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 dark:border-white/10 text-[#5C5868] dark:text-[#9D96AD] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label={`Scroll ${title} right`}
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 dark:border-white/10 text-[#5C5868] dark:text-[#9D96AD] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div ref={scrollerRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-1 px-1">
        {items.map((item) => (
          <MediaCard key={`${item.mediaType}:${item.tmdbId}`} item={item} compact />
        ))}
      </div>
    </section>
  );
}
