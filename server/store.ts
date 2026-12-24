import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { CURATED_BY_KEY } from './catalog';
import { hashPassword } from './auth';
import {
  CollectionModel,
  LibraryEntryModel,
  NotificationModel,
  PasswordResetModel,
  ProfileModel,
  UserModel,
} from './models';
import type {
  AppNotification,
  AuthUser,
  CustomCollection,
  LibraryEntry,
  MediaType,
  UserPreferences,
  UserProfile,
} from '../src/shared/types';

export interface StoredUser extends AuthUser {
  passwordHash: string;
}

export interface StoredResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  used: boolean;
}

interface LocalStoreData {
  users: StoredUser[];
  profiles: UserProfile[];
  library: LibraryEntry[];
  collections: CustomCollection[];
  notifications: AppNotification[];
  resetTokens: StoredResetToken[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'cinevault.store.json');

const AVATAR_COLORS = ['#7C5CFC', '#E5A93D', '#2D9C8F', '#D96B52', '#4F7CAC', '#A663CC'];

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  region: 'IN',
  preferredGenres: ['Drama', 'Science Fiction', 'Thriller'],
  preferredOttIds: [8, 119, 2336],
  spoilerProtection: true,
  availabilityAlerts: true,
};

let mongoConnected = false;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function emptyStore(): LocalStoreData {
  return {
    users: [],
    profiles: [],
    library: [],
    collections: [],
    notifications: [],
    resetTokens: [],
  };
}

let memoryStore: LocalStoreData = emptyStore();

function loadLocalStore(): void {
  ensureDataDir();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<LocalStoreData>;
      memoryStore = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
        library: Array.isArray(parsed.library) ? parsed.library : [],
        collections: Array.isArray(parsed.collections) ? parsed.collections : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        resetTokens: Array.isArray(parsed.resetTokens) ? parsed.resetTokens : [],
      };
    } catch {
      memoryStore = emptyStore();
    }
  } else {
    memoryStore = emptyStore();
    saveLocalStore();
  }
}

function saveLocalStore(): void {
  ensureDataDir();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(memoryStore, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export async function initDatabase(): Promise<{ storageMode: 'mongodb' | 'local_json'; mongodbConnected: boolean }> {
  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      mongoConnected = true;
      return { storageMode: 'mongodb', mongodbConnected: true };
    } catch (err) {
      console.warn('[CineVault] MongoDB connection failed; falling back to local persistent JSON store.', (err as Error).message);
      mongoConnected = false;
    }
  }
  loadLocalStore();
  return { storageMode: 'local_json', mongodbConnected: false };
}

export function isMongoConnected(): boolean {
  return mongoConnected;
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function toPublicUser(u: StoredUser): AuthUser {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    createdAt: u.createdAt,
    isDemo: Boolean(u.isDemo),
  };
}

function stripDoc<T>(doc: unknown): T {
  const obj = typeof (doc as { toObject?: () => Record<string, unknown> }).toObject === 'function'
    ? (doc as { toObject: () => Record<string, unknown> }).toObject()
    : (doc as Record<string, unknown>);
  const copy: Record<string, unknown> = { ...obj };
  delete copy._id;
  delete copy.__v;
  if (copy.createdAt instanceof Date) copy.createdAt = copy.createdAt.toISOString();
  if (copy.updatedAt instanceof Date) copy.updatedAt = copy.updatedAt.toISOString();
  return copy as T;
}

// --- Users ---
export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const normalized = email.trim().toLowerCase();
  if (mongoConnected) {
    const doc = await UserModel.findOne({ email: normalized }).lean();
    return doc ? stripDoc<StoredUser>(doc) : null;
  }
  return memoryStore.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  if (mongoConnected) {
    const doc = await UserModel.findOne({ id }).lean();
    return doc ? stripDoc<StoredUser>(doc) : null;
  }
  return memoryStore.users.find((u) => u.id === id) ?? null;
}

export async function createUser(params: {
  email: string;
  username: string;
  passwordHash: string;
  isDemo?: boolean;
}): Promise<{ user: AuthUser; profile: UserProfile }> {
  const now = new Date().toISOString();
  const user: StoredUser = {
    id: newId('usr'),
    email: params.email.trim().toLowerCase(),
    username: params.username.trim(),
    passwordHash: params.passwordHash,
    isDemo: Boolean(params.isDemo),
    createdAt: now,
  };
  const profile: UserProfile = {
    id: newId('prf'),
    userId: user.id,
    name: params.username.trim().split(' ')[0] || 'Main',
    avatarColor: AVATAR_COLORS[0],
    isDefault: true,
    preferences: { ...DEFAULT_PREFERENCES },
    createdAt: now,
  };

  if (mongoConnected) {
    await UserModel.create(user);
    await ProfileModel.create(profile);
  } else {
    memoryStore.users.push(user);
    memoryStore.profiles.push(profile);
    saveLocalStore();
  }
  return { user: toPublicUser(user), profile };
}

export async function updateUserPassword(userId: string, passwordHash: string): Promise<void> {
  if (mongoConnected) {
    await UserModel.updateOne({ id: userId }, { $set: { passwordHash } });
    return;
  }
  const user = memoryStore.users.find((u) => u.id === userId);
  if (user) {
    user.passwordHash = passwordHash;
    saveLocalStore();
  }
}

export async function updateUserUsername(userId: string, username: string): Promise<AuthUser | null> {
  if (mongoConnected) {
    const doc = await UserModel.findOneAndUpdate(
      { id: userId },
      { $set: { username: username.trim() } },
      { new: true }
    ).lean();
    return doc ? toPublicUser(stripDoc<StoredUser>(doc)) : null;
  }
  const user = memoryStore.users.find((u) => u.id === userId);
  if (!user) return null;
  user.username = username.trim();
  saveLocalStore();
  return toPublicUser(user);
}

// --- Password reset tokens ---
export async function saveResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
  const rec: StoredResetToken = {
    id: newId('rst'),
    userId,
    tokenHash,
    expiresAt: expiresAt.toISOString(),
    used: false,
  };
  if (mongoConnected) {
    await PasswordResetModel.create({ ...rec, expiresAt });
    return;
  }
  memoryStore.resetTokens.push(rec);
  saveLocalStore();
}

export async function consumeResetToken(tokenHash: string): Promise<string | null> {
  const now = Date.now();
  if (mongoConnected) {
    const doc = await PasswordResetModel.findOne({ tokenHash, used: false }).lean();
    if (!doc) return null;
    const expiry = new Date((doc as { expiresAt: Date }).expiresAt).getTime();
    if (expiry < now) return null;
    await PasswordResetModel.updateOne({ id: (doc as { id: string }).id }, { $set: { used: true } });
    return (doc as { userId: string }).userId;
  }
  const rec = memoryStore.resetTokens.find((t) => t.tokenHash === tokenHash && !t.used);
  if (!rec || new Date(rec.expiresAt).getTime() < now) return null;
  rec.used = true;
  saveLocalStore();
  return rec.userId;
}

// --- Profiles ---
export async function listProfiles(userId: string): Promise<UserProfile[]> {
  if (mongoConnected) {
    const docs = await ProfileModel.find({ userId }).sort({ createdAt: 1 }).lean();
    return docs.map((d) => stripDoc<UserProfile>(d));
  }
  return memoryStore.profiles.filter((p) => p.userId === userId);
}

export async function getProfile(userId: string, profileId: string): Promise<UserProfile | null> {
  if (mongoConnected) {
    const doc = await ProfileModel.findOne({ id: profileId, userId }).lean();
    return doc ? stripDoc<UserProfile>(doc) : null;
  }
  return memoryStore.profiles.find((p) => p.id === profileId && p.userId === userId) ?? null;
}

export async function createProfile(userId: string, name: string, avatarColor?: string): Promise<UserProfile> {
  const existing = await listProfiles(userId);
  const profile: UserProfile = {
    id: newId('prf'),
    userId,
    name: name.trim(),
    avatarColor: avatarColor || AVATAR_COLORS[existing.length % AVATAR_COLORS.length],
    isDefault: existing.length === 0,
    preferences: { ...DEFAULT_PREFERENCES },
    createdAt: new Date().toISOString(),
  };
  if (mongoConnected) {
    await ProfileModel.create(profile);
  } else {
    memoryStore.profiles.push(profile);
    saveLocalStore();
  }
  return profile;
}

export async function updateProfile(
  userId: string,
  profileId: string,
  patch: Partial<Pick<UserProfile, 'name' | 'avatarColor'>> & { preferences?: Partial<UserPreferences> }
): Promise<UserProfile | null> {
  const current = await getProfile(userId, profileId);
  if (!current) return null;
  const updated: UserProfile = {
    ...current,
    name: patch.name !== undefined ? patch.name.trim() || current.name : current.name,
    avatarColor: patch.avatarColor ?? current.avatarColor,
    preferences: patch.preferences ? { ...current.preferences, ...patch.preferences } : current.preferences,
  };
  if (mongoConnected) {
    await ProfileModel.updateOne(
      { id: profileId, userId },
      { $set: { name: updated.name, avatarColor: updated.avatarColor, preferences: updated.preferences } }
    );
  } else {
    const idx = memoryStore.profiles.findIndex((p) => p.id === profileId && p.userId === userId);
    if (idx !== -1) memoryStore.profiles[idx] = updated;
    saveLocalStore();
  }
  return updated;
}

export async function deleteProfile(userId: string, profileId: string): Promise<boolean> {
  const all = await listProfiles(userId);
  if (all.length <= 1) return false;
  const target = all.find((p) => p.id === profileId);
  if (!target) return false;

  if (mongoConnected) {
    await ProfileModel.deleteOne({ id: profileId, userId });
    await LibraryEntryModel.deleteMany({ userId, profileId });
    await CollectionModel.deleteMany({ userId, profileId });
    await NotificationModel.deleteMany({ userId, profileId });
  } else {
    memoryStore.profiles = memoryStore.profiles.filter((p) => !(p.id === profileId && p.userId === userId));
    memoryStore.library = memoryStore.library.filter((e) => !(e.profileId === profileId && e.userId === userId));
    memoryStore.collections = memoryStore.collections.filter((c) => !(c.profileId === profileId && c.userId === userId));
    memoryStore.notifications = memoryStore.notifications.filter((n) => !(n.profileId === profileId && n.userId === userId));
    saveLocalStore();
  }
  return true;
}

// --- Library ---
export async function listLibrary(userId: string, profileId: string): Promise<LibraryEntry[]> {
  if (mongoConnected) {
    const docs = await LibraryEntryModel.find({ userId, profileId }).sort({ updatedAt: -1 }).lean();
    return docs.map((d) => stripDoc<LibraryEntry>(d));
  }
  return memoryStore.library
    .filter((e) => e.userId === userId && e.profileId === profileId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function upsertLibraryEntry(
  userId: string,
  profileId: string,
  payload: Omit<LibraryEntry, 'id' | 'userId' | 'profileId' | 'createdAt' | 'updatedAt'>
): Promise<LibraryEntry> {
  const now = new Date().toISOString();
  if (mongoConnected) {
    const existing = await LibraryEntryModel.findOne({
      userId,
      profileId,
      mediaType: payload.mediaType,
      tmdbId: payload.tmdbId,
    }).lean();
    if (existing) {
      const updated = await LibraryEntryModel.findOneAndUpdate(
        { id: (existing as { id: string }).id, userId },
        { $set: { ...payload } },
        { new: true }
      ).lean();
      return stripDoc<LibraryEntry>(updated);
    }
    const created: LibraryEntry = {
      ...payload,
      id: newId('lib'),
      userId,
      profileId,
      createdAt: now,
      updatedAt: now,
    };
    await LibraryEntryModel.create(created);
    return created;
  }

  const idx = memoryStore.library.findIndex(
    (e) =>
      e.userId === userId &&
      e.profileId === profileId &&
      e.mediaType === payload.mediaType &&
      e.tmdbId === payload.tmdbId
  );
  if (idx !== -1) {
    const next: LibraryEntry = {
      ...memoryStore.library[idx],
      ...payload,
      updatedAt: now,
    };
    memoryStore.library[idx] = next;
    saveLocalStore();
    return next;
  }
  const created: LibraryEntry = {
    ...payload,
    id: newId('lib'),
    userId,
    profileId,
    createdAt: now,
    updatedAt: now,
  };
  memoryStore.library.push(created);
  saveLocalStore();
  return created;
}

export async function patchLibraryEntry(
  userId: string,
  entryId: string,
  patch: Partial<LibraryEntry>
): Promise<LibraryEntry | null> {
  const now = new Date().toISOString();
  const safePatch = { ...patch };
  delete (safePatch as Partial<LibraryEntry>).id;
  delete (safePatch as Partial<LibraryEntry>).userId;
  delete (safePatch as Partial<LibraryEntry>).profileId;

  if (mongoConnected) {
    const doc = await LibraryEntryModel.findOneAndUpdate(
      { id: entryId, userId },
      { $set: { ...safePatch } },
      { new: true }
    ).lean();
    return doc ? stripDoc<LibraryEntry>(doc) : null;
  }

  const idx = memoryStore.library.findIndex((e) => e.id === entryId && e.userId === userId);
  if (idx === -1) return null;
  const updated: LibraryEntry = {
    ...memoryStore.library[idx],
    ...safePatch,
    updatedAt: now,
  };
  memoryStore.library[idx] = updated;
  saveLocalStore();
  return updated;
}

export async function removeLibraryEntry(userId: string, entryId: string): Promise<boolean> {
  if (mongoConnected) {
    const res = await LibraryEntryModel.deleteOne({ id: entryId, userId });
    return (res.deletedCount ?? 0) > 0;
  }
  const before = memoryStore.library.length;
  memoryStore.library = memoryStore.library.filter((e) => !(e.id === entryId && e.userId === userId));
  if (memoryStore.library.length !== before) {
    saveLocalStore();
    return true;
  }
  return false;
}

// --- Collections ---
export async function listCollections(userId: string, profileId: string): Promise<CustomCollection[]> {
  if (mongoConnected) {
    const docs = await CollectionModel.find({ userId, profileId }).sort({ updatedAt: -1 }).lean();
    return docs.map((d) => stripDoc<CustomCollection>(d));
  }
  return memoryStore.collections
    .filter((c) => c.userId === userId && c.profileId === profileId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createCollection(
  userId: string,
  profileId: string,
  name: string,
  description: string
): Promise<CustomCollection> {
  const now = new Date().toISOString();
  const col: CustomCollection = {
    id: newId('col'),
    userId,
    profileId,
    name: name.trim(),
    description: description.trim(),
    items: [],
    createdAt: now,
    updatedAt: now,
  };
  if (mongoConnected) {
    await CollectionModel.create(col);
  } else {
    memoryStore.collections.push(col);
    saveLocalStore();
  }
  return col;
}

export async function updateCollection(
  userId: string,
  collectionId: string,
  patch: Partial<Pick<CustomCollection, 'name' | 'description' | 'items'>>
): Promise<CustomCollection | null> {
  const now = new Date().toISOString();
  if (mongoConnected) {
    const doc = await CollectionModel.findOneAndUpdate(
      { id: collectionId, userId },
      { $set: { ...patch } },
      { new: true }
    ).lean();
    return doc ? stripDoc<CustomCollection>(doc) : null;
  }
  const idx = memoryStore.collections.findIndex((c) => c.id === collectionId && c.userId === userId);
  if (idx === -1) return null;
  const updated: CustomCollection = {
    ...memoryStore.collections[idx],
    ...patch,
    updatedAt: now,
  };
  memoryStore.collections[idx] = updated;
  saveLocalStore();
  return updated;
}

export async function deleteCollection(userId: string, collectionId: string): Promise<boolean> {
  if (mongoConnected) {
    const res = await CollectionModel.deleteOne({ id: collectionId, userId });
    return (res.deletedCount ?? 0) > 0;
  }
  const before = memoryStore.collections.length;
  memoryStore.collections = memoryStore.collections.filter((c) => !(c.id === collectionId && c.userId === userId));
  if (memoryStore.collections.length !== before) {
    saveLocalStore();
    return true;
  }
  return false;
}

// --- Notifications ---
export async function listNotifications(userId: string, profileId: string): Promise<AppNotification[]> {
  if (mongoConnected) {
    const docs = await NotificationModel.find({ userId, profileId }).sort({ createdAt: -1 }).limit(30).lean();
    return docs.map((d) => stripDoc<AppNotification>(d));
  }
  return memoryStore.notifications
    .filter((n) => n.userId === userId && n.profileId === profileId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30);
}

export async function addNotification(
  userId: string,
  profileId: string,
  payload: { title: string; message: string; tmdbId?: number; mediaType?: MediaType }
): Promise<AppNotification> {
  const notif: AppNotification = {
    id: newId('ntf'),
    userId,
    profileId,
    title: payload.title,
    message: payload.message,
    tmdbId: payload.tmdbId,
    mediaType: payload.mediaType,
    read: false,
    createdAt: new Date().toISOString(),
  };
  if (mongoConnected) {
    await NotificationModel.create(notif);
  } else {
    memoryStore.notifications.unshift(notif);
    saveLocalStore();
  }
  return notif;
}

export async function markAllNotificationsRead(userId: string, profileId: string): Promise<void> {
  if (mongoConnected) {
    await NotificationModel.updateMany({ userId, profileId }, { $set: { read: true } });
    return;
  }
  for (const n of memoryStore.notifications) {
    if (n.userId === userId && n.profileId === profileId) n.read = true;
  }
  saveLocalStore();
}

/**
 * Ensures the sandboxed demo workspace exists and returns its user + default profile.
 * Uses a server-generated password hash so no hardcoded password ever reaches client code.
 */
export async function getOrSeedDemoUser(): Promise<{ user: AuthUser; profile: UserProfile }> {
  const demoEmail = 'demo@cinevault.app';
  const existing = await findUserByEmail(demoEmail);
  if (existing) {
    const profiles = await listProfiles(existing.id);
    if (profiles.length > 0) {
      return { user: toPublicUser(existing), profile: profiles[0] };
    }
  }

  const randomSecret = crypto.randomBytes(24).toString('hex');
  const { user, profile } = existing
    ? { user: toPublicUser(existing), profile: await createProfile(existing.id, 'Aarav') }
    : await createUser({
        email: demoEmail,
        username: 'Aarav Mehta',
        passwordHash: hashPassword(randomSecret),
        isDemo: true,
      });

  // Update primary profile name & create secondary profile for multi-profile demo
  await updateProfile(user.id, profile.id, {
    name: 'Aarav',
    avatarColor: '#7C5CFC',
    preferences: {
      theme: 'dark',
      region: 'IN',
      preferredGenres: ['Science Fiction', 'Drama', 'Thriller'],
      preferredOttIds: [8, 119, 2336],
      spoilerProtection: true,
      availabilityAlerts: true,
    },
  });
  await createProfile(user.id, 'Maya', '#E5A93D');

  const seedSpecs: Array<{
    key: string;
    status: LibraryEntry['status'];
    inWishlist: boolean;
    personalRating: number | null;
    review: string;
    reviewHasSpoilers: boolean;
    notes: string;
    startedAt: string | null;
    completedAt: string | null;
    currentSeason?: number;
    currentEpisode?: number;
    watchedEpisodes?: string[];
  }> = [
    {
      key: 'tv:95396',
      status: 'currently_watching',
      inWishlist: false,
      personalRating: 9,
      review: 'Razor-sharp production design and a hypnotic slow-burn mystery.',
      reviewHasSpoilers: false,
      notes: 'Watching one episode on Friday evenings.',
      startedAt: '2026-11-18T18:00:00.000Z',
      completedAt: null,
      currentSeason: 2,
      currentEpisode: 3,
      watchedEpisodes: ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7', '1-8', '1-9', '2-1', '2-2'],
    },
    {
      key: 'tv:76331',
      status: 'currently_watching',
      inWishlist: false,
      personalRating: 9,
      review: 'Dialogue feels like chamber music mixed with corporate sabotage.',
      reviewHasSpoilers: false,
      notes: 'Rewatching before finishing Season 3.',
      startedAt: '2026-10-05T19:00:00.000Z',
      completedAt: null,
      currentSeason: 1,
      currentEpisode: 7,
      watchedEpisodes: ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'],
    },
    {
      key: 'movie:693134',
      status: 'watched',
      inWishlist: false,
      personalRating: 9,
      review: 'Monumental sound design and haunting restraint in the final act.',
      reviewHasSpoilers: true,
      notes: 'Watched in IMAX.',
      startedAt: '2026-08-12T15:00:00.000Z',
      completedAt: '2026-08-12T17:46:00.000Z',
    },
    {
      key: 'movie:872585',
      status: 'watched',
      inWishlist: false,
      personalRating: 9,
      review: 'A gripping three-hour thriller built around memory and responsibility.',
      reviewHasSpoilers: false,
      notes: '',
      startedAt: '2026-07-04T19:00:00.000Z',
      completedAt: '2026-07-04T22:00:00.000Z',
    },
    {
      key: 'movie:1209290',
      status: 'want_to_watch',
      inWishlist: true,
      personalRating: null,
      review: '',
      reviewHasSpoilers: false,
      notes: 'Save for a quiet rainy weekend.',
      startedAt: null,
      completedAt: null,
    },
    {
      key: 'movie:496243',
      status: 'watched',
      inWishlist: false,
      personalRating: 10,
      review: 'Every frame serves the story. Flawless shift in tone at the midpoint.',
      reviewHasSpoilers: false,
      notes: 'All-time favorite.',
      startedAt: '2026-06-14T20:00:00.000Z',
      completedAt: '2026-06-14T22:15:00.000Z',
    },
    {
      key: 'movie:1022256',
      status: 'want_to_watch',
      inWishlist: true,
      personalRating: null,
      review: '',
      reviewHasSpoilers: false,
      notes: 'Recommended by friends for the screenplay twist.',
      startedAt: null,
      completedAt: null,
    },
    {
      key: 'tv:70523',
      status: 'completed',
      inWishlist: false,
      personalRating: 10,
      review: 'The tightest three-season puzzle box ever put on television.',
      reviewHasSpoilers: false,
      notes: 'Completed entire run.',
      startedAt: '2026-03-01T18:00:00.000Z',
      completedAt: '2026-05-19T21:00:00.000Z',
      currentSeason: 3,
      currentEpisode: 8,
      watchedEpisodes: Array.from({ length: 10 }, (_, i) => `1-${i + 1}`)
        .concat(Array.from({ length: 8 }, (_, i) => `2-${i + 1}`))
        .concat(Array.from({ length: 8 }, (_, i) => `3-${i + 1}`)),
    },
  ];

  for (const spec of seedSpecs) {
    const item = CURATED_BY_KEY.get(spec.key);
    if (!item) continue;
    await upsertLibraryEntry(user.id, profile.id, {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title,
      year: item.year,
      genres: item.genres,
      posterUrl: item.posterUrl,
      backdropUrl: item.backdropUrl,
      posterPalette: item.posterPalette,
      voteAverage: item.voteAverage,
      runtimeMinutes: item.runtimeMinutes,
      originalLanguage: item.originalLanguage,
      languageLabel: item.languageLabel,
      director: item.director,
      status: spec.status,
      inWishlist: spec.inWishlist,
      personalRating: spec.personalRating,
      review: spec.review,
      reviewHasSpoilers: spec.reviewHasSpoilers,
      notes: spec.notes,
      startedAt: spec.startedAt,
      completedAt: spec.completedAt,
      currentSeason: spec.currentSeason ?? 1,
      currentEpisode: spec.currentEpisode ?? 1,
      totalSeasons: item.totalSeasons ?? 1,
      totalEpisodes: item.totalEpisodes ?? (item.mediaType === 'tv' ? 10 : 1),
      watchedEpisodes: spec.watchedEpisodes ?? [],
    });
  }

  // Seed custom collections
  const col1 = await createCollection(
    user.id,
    profile.id,
    'Weekend Watchlist',
    'Focused dramas and sharp thrillers queued for quiet evenings.'
  );
  const col2 = await createCollection(
    user.id,
    profile.id,
    'All-Time Sci-Fi Classics',
    'Expansive world-building and contemplative science fiction.'
  );

  const weekendItems = ['movie:1209290', 'movie:1022256', 'movie:1168917']
    .map((k) => CURATED_BY_KEY.get(k))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .map((x) => ({
      tmdbId: x.tmdbId,
      mediaType: x.mediaType,
      title: x.title,
      year: x.year,
      posterUrl: x.posterUrl,
      posterPalette: x.posterPalette,
      voteAverage: x.voteAverage,
    }));
  await updateCollection(user.id, col1.id, { items: weekendItems });

  const sciFiItems = ['movie:693134', 'movie:157336', 'movie:27205']
    .map((k) => CURATED_BY_KEY.get(k))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .map((x) => ({
      tmdbId: x.tmdbId,
      mediaType: x.mediaType,
      title: x.title,
      year: x.year,
      posterUrl: x.posterUrl,
      posterPalette: x.posterPalette,
      voteAverage: x.voteAverage,
    }));
  await updateCollection(user.id, col2.id, { items: sciFiItems });

  await addNotification(user.id, profile.id, {
    title: 'Welcome to CineVault',
    message: 'Your demo profile is ready with curated watchlists, progress trackers, and collections.',
  });

  const refreshedProfile = (await getProfile(user.id, profile.id)) ?? profile;
  return { user, profile: refreshedProfile };
}
