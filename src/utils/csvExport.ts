import { WATCH_STATUS_LABELS, type LibraryEntry } from '../shared/types';

/**
 * Neutralize spreadsheet formula injection characters before quoting CSV cells.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildWatchlistCsv(entries: LibraryEntry[]): string {
  const headers = [
    'Title',
    'Type',
    'Year',
    'Status',
    'Wishlist',
    'Personal Rating',
    'TMDB Rating',
    'Genres',
    'Started',
    'Completed',
    'Progress',
    'Notes',
  ];

  const rows = entries.map((entry) => {
    const progress =
      entry.mediaType === 'tv'
        ? `S${entry.currentSeason}E${entry.currentEpisode} (${entry.watchedEpisodes.length}/${entry.totalEpisodes || 0})`
        : entry.status === 'watched' || entry.status === 'completed'
        ? '100%'
        : '0%';

    return [
      sanitizeCsvCell(entry.title),
      sanitizeCsvCell(entry.mediaType === 'tv' ? 'TV Series' : 'Movie'),
      sanitizeCsvCell(entry.year),
      sanitizeCsvCell(WATCH_STATUS_LABELS[entry.status]),
      sanitizeCsvCell(entry.inWishlist ? 'Yes' : 'No'),
      sanitizeCsvCell(entry.personalRating ?? ''),
      sanitizeCsvCell(entry.voteAverage.toFixed(1)),
      sanitizeCsvCell(entry.genres.join(', ')),
      sanitizeCsvCell(entry.startedAt ? entry.startedAt.slice(0, 10) : ''),
      sanitizeCsvCell(entry.completedAt ? entry.completedAt.slice(0, 10) : ''),
      sanitizeCsvCell(progress),
      sanitizeCsvCell(entry.notes),
    ].join(',');
  });

  return [headers.map((h) => sanitizeCsvCell(h)).join(','), ...rows].join('\n');
}

export function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
