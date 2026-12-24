import type { LibraryEntry, MediaItem, UserPreferences } from '../shared/types';

export interface ScoredRecommendation {
  item: MediaItem;
  score: number;
  reasons: string[];
}

export interface RecommendationBuckets {
  forYou: MediaItem[];
  becauseYouWatched: { anchorTitle: string | null; items: MediaItem[] };
  hiddenGems: MediaItem[];
  highlyRated: MediaItem[];
  trendingInGenres: MediaItem[];
  availableOnPlatforms: MediaItem[];
}

/**
 * Pure deterministic recommendation scoring engine.
 * Ranks unseen catalog/TMDB items using genre affinity, director matches,
 * user ratings, preferred genres, popularity, and verified OTT providers.
 */
export function buildRecommendations(
  catalog: MediaItem[],
  library: LibraryEntry[],
  preferences: UserPreferences
): RecommendationBuckets {
  const seenKeys = new Set(library.map((e) => `${e.mediaType}:${e.tmdbId}`));
  const watchedEntries = library.filter(
    (e) => e.status === 'watched' || e.status === 'completed' || (e.personalRating !== null && e.personalRating >= 7)
  );

  // Build genre affinity weights from rated & watched titles + explicit preferences
  const genreWeights = new Map<string, number>();
  for (const g of preferences.preferredGenres) {
    genreWeights.set(g.toLowerCase(), (genreWeights.get(g.toLowerCase()) ?? 0) + 3);
  }
  const favoriteDirectors = new Set<string>();
  for (const entry of library) {
    const ratingBoost = entry.personalRating !== null ? (entry.personalRating - 5) * 0.8 : entry.status === 'watched' || entry.status === 'completed' ? 1.5 : 0.6;
    if (ratingBoost <= 0) continue;
    for (const g of entry.genres) {
      const key = g.toLowerCase();
      genreWeights.set(key, (genreWeights.get(key) ?? 0) + ratingBoost);
    }
    if (entry.director && (entry.personalRating === null || entry.personalRating >= 8)) {
      favoriteDirectors.add(entry.director.toLowerCase());
    }
  }

  const preferredOttSet = new Set(preferences.preferredOttIds);

  const candidates = catalog.filter((item) => !seenKeys.has(`${item.mediaType}:${item.tmdbId}`));
  const pool = candidates.length >= 6 ? candidates : catalog;

  const scored: ScoredRecommendation[] = pool.map((item) => {
    let score = item.voteAverage * 1.4 + Math.min(item.popularity / 40, 3);
    const reasons: string[] = [];

    let matchedGenreWeight = 0;
    const matchedGenres: string[] = [];
    for (const g of item.genres) {
      const w = genreWeights.get(g.toLowerCase()) ?? 0;
      if (w > 0) {
        matchedGenreWeight += w;
        matchedGenres.push(g);
      }
    }
    score += Math.min(matchedGenreWeight, 14);
    if (matchedGenres.length > 0) {
      reasons.push(`Matches ${matchedGenres.slice(0, 2).join(' & ')}`);
    }

    if (item.director && favoriteDirectors.has(item.director.toLowerCase())) {
      score += 6;
      reasons.push(`From ${item.director}`);
    }

    const verifiedProviders = item.watchProviders?.verified
      ? [...item.watchProviders.flatrate, ...item.watchProviders.free]
      : [];
    const matchingOtt = verifiedProviders.some((p) => preferredOttSet.has(p.providerId));
    if (matchingOtt) {
      score += 3;
      reasons.push('Available on your platform');
    }

    return { item, score, reasons };
  });

  scored.sort((a, b) => b.score - a.score);

  const forYou = scored.slice(0, 8).map((s) => s.item);

  // Anchor title for "Because You Watched"
  const sortedAnchor = [...watchedEntries].sort((a, b) => (b.personalRating ?? 7) - (a.personalRating ?? 7));
  const anchor = sortedAnchor[0] ?? null;
  let becauseItems: MediaItem[] = [];
  if (anchor) {
    const anchorGenres = new Set(anchor.genres.map((g) => g.toLowerCase()));
    becauseItems = pool
      .filter((item) => !(item.tmdbId === anchor.tmdbId && item.mediaType === anchor.mediaType))
      .map((item) => {
        const overlap = item.genres.filter((g) => anchorGenres.has(g.toLowerCase())).length;
        const typeBonus = item.mediaType === anchor.mediaType ? 0.5 : 0;
        return { item, overlap: overlap + typeBonus };
      })
      .filter((x) => x.overlap > 0)
      .sort((a, b) => b.overlap - a.overlap || b.item.voteAverage - a.item.voteAverage)
      .slice(0, 6)
      .map((x) => x.item);
  }

  // Hidden gems: high rating, lower mainstream popularity
  const hiddenGems = [...pool]
    .filter((item) => item.voteAverage >= 7.7)
    .sort((a, b) => b.voteAverage / Math.log10(Math.max(b.popularity, 10) + 10) - a.voteAverage / Math.log10(Math.max(a.popularity, 10) + 10))
    .slice(0, 6);

  const highlyRated = [...catalog]
    .sort((a, b) => b.voteAverage - a.voteAverage || b.voteCount - a.voteCount)
    .slice(0, 6);

  const trendingInGenres = [...catalog]
    .filter((item) => {
      if (genreWeights.size === 0) return true;
      return item.genres.some((g) => genreWeights.has(g.toLowerCase()));
    })
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 6);

  // STRICT: only include items where live TMDB provider verification confirms availability
  const availableOnPlatforms = catalog.filter((item) => {
    if (!item.watchProviders?.verified) return false;
    const allStream = [...item.watchProviders.flatrate, ...item.watchProviders.free];
    if (preferredOttSet.size === 0) return allStream.length > 0;
    return allStream.some((p) => preferredOttSet.has(p.providerId));
  });

  return {
    forYou,
    becauseYouWatched: {
      anchorTitle: anchor?.title ?? null,
      items: becauseItems,
    },
    hiddenGems,
    highlyRated,
    trendingInGenres,
    availableOnPlatforms,
  };
}
