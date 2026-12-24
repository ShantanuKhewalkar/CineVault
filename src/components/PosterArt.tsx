import { useState } from 'react';
import type { PosterPalette } from '../shared/types';

interface PosterArtProps {
  title: string;
  year: number;
  mediaType?: 'movie' | 'tv';
  posterUrl: string | null;
  palette: PosterPalette;
  size?: 'thumb' | 'card';
  className?: string;
}

function getMonogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

/**
 * Renders real poster photography (generated assets or TMDB posters) with a resilient
 * art-directed typographic poster fallback so no image frame ever appears broken or clipped.
 */
export function PosterArt({
  title,
  year,
  mediaType,
  posterUrl,
  palette,
  size = 'card',
  className = '',
}: PosterArtProps) {
  const [failed, setFailed] = useState(false);

  if (posterUrl && !failed) {
    return (
      <img
        src={posterUrl}
        alt={title}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`${title} poster artwork`}
      className={`relative w-full h-full overflow-hidden flex flex-col justify-between select-none ${
        size === 'thumb' ? 'p-2 items-center justify-center' : 'p-4'
      } ${className}`}
      style={{
        background: `linear-gradient(155deg, ${palette.from} 0%, ${palette.via} 52%, ${palette.to} 100%)`,
      }}
    >
      {/* Subtle geometric cinema motif */}
      <svg
        viewBox="0 0 240 320"
        className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
        aria-hidden="true"
        preserveAspectRatio="xMidYMid slice"
      >
        {palette.motif === 'orbit' && (
          <>
            <circle cx="120" cy="145" r="78" fill="none" stroke={palette.accent} strokeWidth="1" opacity="0.7" />
            <ellipse cx="120" cy="145" rx="112" ry="30" transform="rotate(-18 120 145)" fill="none" stroke={palette.accent} strokeWidth="1.2" opacity="0.85" />
            <circle cx="120" cy="145" r="34" fill={palette.accent} opacity="0.18" />
          </>
        )}
        {palette.motif === 'noir' && (
          <>
            <line x1="28" y1="0" x2="188" y2="320" stroke={palette.accent} strokeWidth="1" opacity="0.4" />
            <line x1="72" y1="0" x2="232" y2="320" stroke={palette.accent} strokeWidth="0.6" opacity="0.3" />
            <rect x="42" y="88" width="156" height="148" fill="none" stroke={palette.accent} strokeWidth="0.8" opacity="0.45" />
          </>
        )}
        {palette.motif === 'horizon' && (
          <>
            <circle cx="120" cy="168" r="56" fill={palette.accent} opacity="0.16" />
            <line x1="0" y1="168" x2="240" y2="168" stroke={palette.accent} strokeWidth="1" opacity="0.55" />
            <line x1="24" y1="192" x2="216" y2="192" stroke={palette.accent} strokeWidth="0.6" opacity="0.35" />
            <line x1="48" y1="212" x2="192" y2="212" stroke={palette.accent} strokeWidth="0.5" opacity="0.25" />
          </>
        )}
        {palette.motif === 'monolith' && (
          <>
            <rect x="86" y="48" width="68" height="224" fill={palette.accent} opacity="0.10" />
            <rect x="86" y="48" width="68" height="224" fill="none" stroke={palette.accent} strokeWidth="1" opacity="0.45" />
          </>
        )}
        {palette.motif === 'cinema' && (
          <>
            <polygon points="0,120 240,40 240,260 0,160" fill={palette.accent} opacity="0.12" />
            <circle cx="30" cy="140" r="18" fill="none" stroke={palette.accent} strokeWidth="1" opacity="0.55" />
          </>
        )}
        {palette.motif === 'prism' && (
          <>
            <polygon points="120,56 204,224 36,224" fill="none" stroke={palette.accent} strokeWidth="1" opacity="0.5" />
            <polygon points="120,92 178,210 62,210" fill={palette.accent} opacity="0.12" />
          </>
        )}
      </svg>

      {size === 'thumb' ? (
        <div className="relative flex flex-col items-center justify-center text-center gap-1">
          <div className="w-4 h-px" style={{ backgroundColor: palette.accent }} />
          <span className="font-display text-base font-semibold tracking-wider text-white/90">
            {getMonogram(title)}
          </span>
        </div>
      ) : (
        <>
          <div className="relative flex items-center justify-between text-[11px] font-mono tabular-nums text-white/65">
            <span>{year}</span>
            <span>{mediaType === 'tv' ? 'Series' : 'Film'}</span>
          </div>

          <div className="relative mt-auto">
            <div className="w-6 h-px mb-2.5" style={{ backgroundColor: palette.accent }} />
            <p className="font-display text-base sm:text-lg font-semibold leading-tight tracking-tight text-white line-clamp-3">
              {title}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
