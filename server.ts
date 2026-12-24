import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  clearSessionCookie,
  extractAuth,
  generateOpaqueToken,
  hashPassword,
  requireAuth,
  setSessionCookie,
  sha256Hex,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth';
import { isSmtpConfigured, sendMail } from './server/mailer';
import {
  addNotification,
  consumeResetToken,
  createCollection,
  createProfile,
  createUser,
  deleteCollection,
  deleteProfile,
  findUserByEmail,
  findUserById,
  getOrSeedDemoUser,
  getProfile,
  initDatabase,
  isMongoConnected,
  listCollections,
  listLibrary,
  listNotifications,
  listProfiles,
  markAllNotificationsRead,
  patchLibraryEntry,
  removeLibraryEntry,
  saveResetToken,
  updateCollection,
  updateProfile,
  updateUserPassword,
  updateUserUsername,
  upsertLibraryEntry,
} from './server/store';
import {
  getCatalogFeed,
  getMediaDetail,
  getWatchProviders,
  isTmdbConfigured,
  searchAndDiscover,
} from './server/tmdb';
import type { MediaType, WatchStatus } from './src/shared/types';

const ALLOWED_STATUSES = new Set<WatchStatus>([
  'want_to_watch',
  'currently_watching',
  'watched',
  'on_hold',
  'dropped',
  'completed',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function parsePositiveInt(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

async function startServer() {
  const dbInfo = await initDatabase();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (do NOT set X-Frame-Options because AI Studio renders in an iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Service status (public, no secrets exposed)
  app.get('/api/status', (_req, res) => {
    res.json({
      tmdbConfigured: isTmdbConfigured(),
      mongodbConnected: isMongoConnected(),
      storageMode: dbInfo.storageMode,
      smtpConfigured: isSmtpConfigured(),
      defaultRegion: 'IN',
    });
  });

  // --- Auth routes ---
  app.post('/api/auth/register', async (req, res) => {
    try {
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const username = sanitizeString(req.body?.username, 60);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (username.length < 2) {
        res.status(400).json({ error: 'Display name must be at least 2 characters.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const { user, profile } = await createUser({
        email,
        username,
        passwordHash: hashPassword(password),
      });
      await addNotification(user.id, profile.id, {
        title: 'Welcome to CineVault',
        message: 'Start discovering titles, building your wishlist, and tracking progress across profiles.',
      });

      const token = signSessionToken(user.id, user.email);
      setSessionCookie(req, res, token);
      res.status(201).json({ user, profiles: [profile], activeProfileId: profile.id, token });
    } catch (err) {
      console.error('[CineVault] register error:', (err as Error).message);
      res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!EMAIL_RE.test(email) || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const user = await findUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const profiles = await listProfiles(user.id);
      const token = signSessionToken(user.id, user.email);
      setSessionCookie(req, res, token);
      res.json({
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          createdAt: user.createdAt,
          isDemo: Boolean(user.isDemo),
        },
        profiles,
        activeProfileId: profiles[0]?.id ?? null,
        token,
      });
    } catch (err) {
      console.error('[CineVault] login error:', (err as Error).message);
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/auth/demo', async (req, res) => {
    try {
      const { user, profile } = await getOrSeedDemoUser();
      const profiles = await listProfiles(user.id);
      const token = signSessionToken(user.id, user.email);
      setSessionCookie(req, res, token);
      res.json({
        user,
        profiles,
        activeProfileId: profile.id,
        token,
      });
    } catch (err) {
      console.error('[CineVault] demo auth error:', (err as Error).message);
      res.status(500).json({ error: 'Unable to launch demo workspace.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', async (req: AuthenticatedRequest, res) => {
    const auth = extractAuth(req);
    if (!auth) {
      res.json({ authenticated: false, user: null, profiles: [], activeProfileId: null });
      return;
    }
    const user = await findUserById(auth.userId);
    if (!user) {
      clearSessionCookie(req, res);
      res.json({ authenticated: false, user: null, profiles: [], activeProfileId: null });
      return;
    }
    const profiles = await listProfiles(user.id);
    res.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        createdAt: user.createdAt,
        isDemo: Boolean(user.isDemo),
      },
      profiles,
      activeProfileId: profiles[0]?.id ?? null,
    });
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      if (!EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const user = await findUserByEmail(email);
      if (user) {
        const rawToken = generateOpaqueToken();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
        await saveResetToken(user.id, sha256Hex(rawToken), expiresAt);
        const appUrl = process.env.APP_URL || 'http://localhost:3000';
        const resetLink = `${appUrl.replace(/\/$/, '')}/reset-password?token=${rawToken}`;

        if (isSmtpConfigured()) {
          await sendMail({
            to: user.email,
            subject: 'CineVault Password Reset',
            text: `Reset your CineVault password using this link (expires in 15 minutes): ${resetLink}`,
          });
          res.json({
            ok: true,
            emailSent: true,
            message: 'If that account exists, a password reset link has been sent to your email.',
          });
          return;
        }
      }
      res.json({
        ok: true,
        emailSent: false,
        message: isSmtpConfigured()
          ? 'If that account exists, a password reset link has been sent to your email.'
          : 'Password reset token created. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in Secrets to enable email delivery.',
      });
    } catch (err) {
      console.error('[CineVault] forgot-password error:', (err as Error).message);
      res.status(500).json({ error: 'Unable to process password reset request.' });
    }
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const token = sanitizeString(req.body?.token, 128);
      const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!token) {
        res.status(400).json({ error: 'Reset token is required.' });
        return;
      }
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters long.' });
        return;
      }
      const userId = await consumeResetToken(sha256Hex(token));
      if (!userId) {
        res.status(400).json({ error: 'Reset token is invalid or has expired.' });
        return;
      }
      await updateUserPassword(userId, hashPassword(newPassword));
      res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
    } catch (err) {
      console.error('[CineVault] reset-password error:', (err as Error).message);
      res.status(500).json({ error: 'Unable to reset password.' });
    }
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!currentPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Current password and a new password (min 8 chars) are required.' });
      return;
    }
    const user = await findUserById(req.authUserId!);
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    await updateUserPassword(user.id, hashPassword(newPassword));
    res.json({ ok: true, message: 'Password updated.' });
  });

  app.patch('/api/account', requireAuth, async (req: AuthenticatedRequest, res) => {
    const username = sanitizeString(req.body?.username, 60);
    if (username.length < 2) {
      res.status(400).json({ error: 'Username must be at least 2 characters.' });
      return;
    }
    const updated = await updateUserUsername(req.authUserId!, username);
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: updated });
  });

  // --- Profiles ---
  app.get('/api/profiles', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profiles = await listProfiles(req.authUserId!);
    res.json({ profiles });
  });

  app.post('/api/profiles', requireAuth, async (req: AuthenticatedRequest, res) => {
    const name = sanitizeString(req.body?.name, 40);
    const avatarColor = sanitizeString(req.body?.avatarColor, 20) || undefined;
    if (name.length < 1) {
      res.status(400).json({ error: 'Profile name is required.' });
      return;
    }
    const existing = await listProfiles(req.authUserId!);
    if (existing.length >= 6) {
      res.status(400).json({ error: 'You can create up to 6 profiles per account.' });
      return;
    }
    const profile = await createProfile(req.authUserId!, name, avatarColor);
    res.status(201).json({ profile });
  });

  app.patch('/api/profiles/:profileId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { profileId } = req.params;
    const rawPrefs = req.body?.preferences;
    const prefsPatch = rawPrefs && typeof rawPrefs === 'object' ? {
      ...(rawPrefs.theme === 'dark' || rawPrefs.theme === 'light' ? { theme: rawPrefs.theme } : {}),
      ...(typeof rawPrefs.region === 'string' ? { region: rawPrefs.region.toUpperCase().slice(0, 2) } : {}),
      ...(Array.isArray(rawPrefs.preferredGenres)
        ? { preferredGenres: rawPrefs.preferredGenres.filter((g: unknown) => typeof g === 'string').slice(0, 14) }
        : {}),
      ...(Array.isArray(rawPrefs.preferredOttIds)
        ? { preferredOttIds: rawPrefs.preferredOttIds.filter((id: unknown) => Number.isInteger(id)).slice(0, 20) }
        : {}),
      ...(typeof rawPrefs.spoilerProtection === 'boolean' ? { spoilerProtection: rawPrefs.spoilerProtection } : {}),
      ...(typeof rawPrefs.availabilityAlerts === 'boolean' ? { availabilityAlerts: rawPrefs.availabilityAlerts } : {}),
    } : undefined;

    const updated = await updateProfile(req.authUserId!, profileId, {
      name: typeof req.body?.name === 'string' ? sanitizeString(req.body.name, 40) : undefined,
      avatarColor: typeof req.body?.avatarColor === 'string' ? sanitizeString(req.body.avatarColor, 20) : undefined,
      preferences: prefsPatch,
    });
    if (!updated) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ profile: updated });
  });

  app.delete('/api/profiles/:profileId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const ok = await deleteProfile(req.authUserId!, req.params.profileId);
    if (!ok) {
      res.status(400).json({ error: 'At least one profile must remain on your account.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- TMDB Discovery & Watch Providers Proxy ---
  app.get('/api/tmdb/feed', async (req, res) => {
    try {
      const region = sanitizeString(req.query.region, 2) || 'IN';
      const feed = await getCatalogFeed(region);
      res.json(feed);
    } catch (err) {
      console.error('[CineVault] feed error:', (err as Error).message);
      res.status(502).json({ error: 'Unable to load catalog feed.' });
    }
  });

  app.get('/api/tmdb/search', async (req, res) => {
    try {
      const mediaTypeParam = req.query.mediaType;
      const mediaType =
        mediaTypeParam === 'movie' || mediaTypeParam === 'tv' ? mediaTypeParam : 'all';
      const sortParam = String(req.query.sort || 'popular');
      const sort = (['popular', 'rating', 'newest', 'oldest', 'az'].includes(sortParam)
        ? sortParam
        : 'popular') as 'popular' | 'rating' | 'newest' | 'oldest' | 'az';
      const ottProviderId = req.query.ott ? parsePositiveInt(req.query.ott) ?? undefined : undefined;

      const results = await searchAndDiscover({
        query: sanitizeString(req.query.q, 100),
        mediaType,
        genre: sanitizeString(req.query.genre, 40) || 'all',
        year: sanitizeString(req.query.year, 4),
        minRating: Number(req.query.minRating || 0) || 0,
        language: sanitizeString(req.query.language, 8) || 'all',
        sort,
        ottProviderId,
        region: sanitizeString(req.query.region, 2) || 'IN',
        page: Number(req.query.page || 1) || 1,
      });
      res.json(results);
    } catch (err) {
      console.error('[CineVault] search error:', (err as Error).message);
      res.status(502).json({ error: 'Search service unavailable.' });
    }
  });

  app.get('/api/tmdb/:mediaType/:tmdbId/providers', async (req, res) => {
    const mediaType = req.params.mediaType;
    if (mediaType !== 'movie' && mediaType !== 'tv') {
      res.status(400).json({ error: 'Invalid media type.' });
      return;
    }
    const tmdbId = parsePositiveInt(req.params.tmdbId);
    if (!tmdbId) {
      res.status(400).json({ error: 'Invalid TMDB ID.' });
      return;
    }
    const region = sanitizeString(req.query.region, 2) || 'IN';
    const providers = await getWatchProviders(mediaType, tmdbId, region);
    res.json(providers);
  });

  app.get('/api/tmdb/:mediaType/:tmdbId', async (req, res) => {
    const mediaType = req.params.mediaType;
    if (mediaType !== 'movie' && mediaType !== 'tv') {
      res.status(400).json({ error: 'Invalid media type.' });
      return;
    }
    const tmdbId = parsePositiveInt(req.params.tmdbId);
    if (!tmdbId) {
      res.status(400).json({ error: 'Invalid TMDB ID.' });
      return;
    }
    const region = sanitizeString(req.query.region, 2) || 'IN';
    const result = await getMediaDetail(mediaType, tmdbId, region);
    if (!result.item) {
      res.status(404).json({ error: 'Title not found.' });
      return;
    }
    res.json(result);
  });

  // --- Library CRUD ---
  app.get('/api/library', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profileId = sanitizeString(req.query.profileId, 64);
    if (!profileId) {
      res.status(400).json({ error: 'profileId query parameter is required.' });
      return;
    }
    const profile = await getProfile(req.authUserId!, profileId);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const entries = await listLibrary(req.authUserId!, profileId);
    res.json({ entries });
  });

  app.post('/api/library', requireAuth, async (req: AuthenticatedRequest, res) => {
    const body = req.body ?? {};
    const profileId = sanitizeString(body.profileId, 64);
    const tmdbId = parsePositiveInt(body.tmdbId);
    const mediaType = body.mediaType === 'tv' ? 'tv' : body.mediaType === 'movie' ? 'movie' : null;
    const status = ALLOWED_STATUSES.has(body.status) ? (body.status as WatchStatus) : 'want_to_watch';

    if (!profileId || !tmdbId || !mediaType) {
      res.status(400).json({ error: 'profileId, tmdbId, and mediaType are required.' });
      return;
    }
    const profile = await getProfile(req.authUserId!, profileId);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const now = new Date().toISOString();
    const ratingVal =
      typeof body.personalRating === 'number' && body.personalRating >= 1 && body.personalRating <= 10
        ? Math.round(body.personalRating)
        : null;

    const palette = body.posterPalette && typeof body.posterPalette === 'object'
      ? {
          from: sanitizeString(body.posterPalette.from, 20) || '#1A1624',
          via: sanitizeString(body.posterPalette.via, 20) || '#2C2318',
          to: sanitizeString(body.posterPalette.to, 20) || '#0B0A0F',
          accent: sanitizeString(body.posterPalette.accent, 20) || '#8E73FF',
          motif: (['noir', 'orbit', 'horizon', 'monolith', 'cinema', 'prism'].includes(body.posterPalette.motif)
            ? body.posterPalette.motif
            : 'noir') as 'noir' | 'orbit' | 'horizon' | 'monolith' | 'cinema' | 'prism',
        }
      : { from: '#1A1624', via: '#2C2318', to: '#0B0A0F', accent: '#8E73FF', motif: 'noir' as const };

    const entry = await upsertLibraryEntry(req.authUserId!, profileId, {
      tmdbId,
      mediaType,
      title: sanitizeString(body.title, 200) || 'Untitled',
      year: Number(body.year) || 2026,
      genres: Array.isArray(body.genres) ? body.genres.filter((g: unknown) => typeof g === 'string').slice(0, 8) : [],
      posterUrl: typeof body.posterUrl === 'string' && (body.posterUrl.startsWith('/') || body.posterUrl.startsWith('https://')) ? body.posterUrl : null,
      backdropUrl: typeof body.backdropUrl === 'string' && (body.backdropUrl.startsWith('/') || body.backdropUrl.startsWith('https://')) ? body.backdropUrl : null,
      posterPalette: palette,
      voteAverage: Number(body.voteAverage) || 0,
      runtimeMinutes: Number(body.runtimeMinutes) || (mediaType === 'tv' ? 45 : 120),
      originalLanguage: sanitizeString(body.originalLanguage, 8) || 'en',
      languageLabel: sanitizeString(body.languageLabel, 32) || 'English',
      director: body.director ? sanitizeString(body.director, 80) : undefined,
      status,
      inWishlist: Boolean(body.inWishlist),
      personalRating: ratingVal,
      review: sanitizeString(body.review, 2000),
      reviewHasSpoilers: Boolean(body.reviewHasSpoilers),
      notes: sanitizeString(body.notes, 1000),
      startedAt:
        typeof body.startedAt === 'string'
          ? body.startedAt
          : status === 'currently_watching' || status === 'watched' || status === 'completed'
          ? now
          : null,
      completedAt:
        typeof body.completedAt === 'string'
          ? body.completedAt
          : status === 'watched' || status === 'completed'
          ? now
          : null,
      currentSeason: Math.max(1, Number(body.currentSeason) || 1),
      currentEpisode: Math.max(1, Number(body.currentEpisode) || 1),
      totalSeasons: Math.max(1, Number(body.totalSeasons) || 1),
      totalEpisodes: Math.max(1, Number(body.totalEpisodes) || (mediaType === 'tv' ? 10 : 1)),
      watchedEpisodes: Array.isArray(body.watchedEpisodes)
        ? body.watchedEpisodes.filter((e: unknown) => typeof e === 'string' && /^\d+-\d+$/.test(e)).slice(0, 600)
        : [],
    });

    res.status(201).json({ entry });
  });

  app.patch('/api/library/:entryId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const body = req.body ?? {};
    const patch: Record<string, unknown> = {};
    const now = new Date().toISOString();

    if (body.status !== undefined) {
      if (!ALLOWED_STATUSES.has(body.status)) {
        res.status(400).json({ error: 'Invalid watch status.' });
        return;
      }
      patch.status = body.status;
      if (body.status === 'currently_watching' && body.startedAt === undefined) {
        patch.startedAt = now;
      }
      if ((body.status === 'watched' || body.status === 'completed') && body.completedAt === undefined) {
        patch.completedAt = now;
      }
    }
    if (typeof body.inWishlist === 'boolean') patch.inWishlist = body.inWishlist;
    if (body.personalRating === null) {
      patch.personalRating = null;
    } else if (typeof body.personalRating === 'number' && body.personalRating >= 1 && body.personalRating <= 10) {
      patch.personalRating = Math.round(body.personalRating);
    }
    if (typeof body.review === 'string') patch.review = sanitizeString(body.review, 2000);
    if (typeof body.reviewHasSpoilers === 'boolean') patch.reviewHasSpoilers = body.reviewHasSpoilers;
    if (typeof body.notes === 'string') patch.notes = sanitizeString(body.notes, 1000);
    if (typeof body.startedAt === 'string' || body.startedAt === null) patch.startedAt = body.startedAt;
    if (typeof body.completedAt === 'string' || body.completedAt === null) patch.completedAt = body.completedAt;
    if (Number.isInteger(body.currentSeason) && body.currentSeason >= 1) patch.currentSeason = body.currentSeason;
    if (Number.isInteger(body.currentEpisode) && body.currentEpisode >= 1) patch.currentEpisode = body.currentEpisode;
    if (Array.isArray(body.watchedEpisodes)) {
      patch.watchedEpisodes = body.watchedEpisodes
        .filter((e: unknown) => typeof e === 'string' && /^\d+-\d+$/.test(e))
        .slice(0, 600);
    }

    const updated = await patchLibraryEntry(req.authUserId!, req.params.entryId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Library entry not found.' });
      return;
    }
    res.json({ entry: updated });
  });

  app.delete('/api/library/:entryId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const ok = await removeLibraryEntry(req.authUserId!, req.params.entryId);
    if (!ok) {
      res.status(404).json({ error: 'Library entry not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Collections CRUD ---
  app.get('/api/collections', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profileId = sanitizeString(req.query.profileId, 64);
    if (!profileId) {
      res.status(400).json({ error: 'profileId query parameter is required.' });
      return;
    }
    const profile = await getProfile(req.authUserId!, profileId);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const collections = await listCollections(req.authUserId!, profileId);
    res.json({ collections });
  });

  app.post('/api/collections', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profileId = sanitizeString(req.body?.profileId, 64);
    const name = sanitizeString(req.body?.name, 80);
    const description = sanitizeString(req.body?.description, 300);
    if (!profileId || name.length < 2) {
      res.status(400).json({ error: 'Profile and collection name (min 2 chars) are required.' });
      return;
    }
    const profile = await getProfile(req.authUserId!, profileId);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const collection = await createCollection(req.authUserId!, profileId, name, description);
    res.status(201).json({ collection });
  });

  app.patch('/api/collections/:collectionId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const patch: Record<string, unknown> = {};
    if (typeof req.body?.name === 'string') patch.name = sanitizeString(req.body.name, 80);
    if (typeof req.body?.description === 'string') patch.description = sanitizeString(req.body.description, 300);
    if (Array.isArray(req.body?.items)) {
      patch.items = req.body.items.slice(0, 100).map((it: Record<string, unknown>) => ({
        tmdbId: Number(it.tmdbId) || 0,
        mediaType: (it.mediaType === 'tv' ? 'tv' : 'movie') as MediaType,
        title: sanitizeString(it.title, 200),
        year: Number(it.year) || 2026,
        posterUrl: typeof it.posterUrl === 'string' && (it.posterUrl.startsWith('/') || it.posterUrl.startsWith('https://')) ? it.posterUrl : null,
        posterPalette: it.posterPalette && typeof it.posterPalette === 'object'
          ? it.posterPalette
          : { from: '#1A1624', via: '#2C2318', to: '#0B0A0F', accent: '#8E73FF', motif: 'noir' },
        voteAverage: Number(it.voteAverage) || 0,
      }));
    }
    const updated = await updateCollection(req.authUserId!, req.params.collectionId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    res.json({ collection: updated });
  });

  app.delete('/api/collections/:collectionId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const ok = await deleteCollection(req.authUserId!, req.params.collectionId);
    if (!ok) {
      res.status(404).json({ error: 'Collection not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Notifications ---
  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profileId = sanitizeString(req.query.profileId, 64);
    if (!profileId) {
      res.status(400).json({ error: 'profileId query parameter is required.' });
      return;
    }
    const profile = await getProfile(req.authUserId!, profileId);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const notifications = await listNotifications(req.authUserId!, profileId);
    res.json({ notifications });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profileId = sanitizeString(req.body?.profileId, 64);
    if (!profileId) {
      res.status(400).json({ error: 'profileId is required.' });
      return;
    }
    await markAllNotificationsRead(req.authUserId!, profileId);
    res.json({ ok: true });
  });

  app.post('/api/notifications/check-availability', requireAuth, async (req: AuthenticatedRequest, res) => {
    const profileId = sanitizeString(req.body?.profileId, 64);
    const profile = await getProfile(req.authUserId!, profileId);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    if (!isTmdbConfigured()) {
      res.json({
        checked: 0,
        matches: 0,
        message: 'Live OTT availability alerts require TMDB_API_KEY in Secrets.',
      });
      return;
    }
    const entries = (await listLibrary(req.authUserId!, profileId)).filter((e) => e.inWishlist);
    const preferred = new Set(profile.preferences.preferredOttIds);
    let matches = 0;
    for (const entry of entries.slice(0, 10)) {
      const providers = await getWatchProviders(entry.mediaType, entry.tmdbId, profile.preferences.region);
      if (!providers.verified) continue;
      const streaming = [...providers.flatrate, ...providers.free].filter(
        (p) => preferred.size === 0 || preferred.has(p.providerId)
      );
      if (streaming.length > 0) {
        matches += 1;
        await addNotification(req.authUserId!, profileId, {
          title: `${entry.title} is now streaming`,
          message: `Available on ${streaming.map((s) => s.providerName).join(', ')} in ${providers.region}.`,
          tmdbId: entry.tmdbId,
          mediaType: entry.mediaType,
        });
      }
    }
    res.json({ checked: Math.min(entries.length, 10), matches });
  });

  // --- Static / Vite middleware ---
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `[CineVault] Running on http://localhost:${port} (storage: ${dbInfo.storageMode}, TMDB: ${isTmdbConfigured() ? 'live' : 'curated preview'})`
    );
  });
}

startServer().catch((err) => {
  console.error('[CineVault] Failed to start server:', err);
  process.exit(1);
});
