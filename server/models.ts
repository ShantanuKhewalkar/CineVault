import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const PreferencesSchema = new Schema(
  {
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    region: { type: String, default: 'IN' },
    preferredGenres: { type: [String], default: [] },
    preferredOttIds: { type: [Number], default: [] },
    spoilerProtection: { type: Boolean, default: true },
    availabilityAlerts: { type: Boolean, default: true },
  },
  { _id: false }
);

const ProfileSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    avatarColor: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
    preferences: { type: PreferencesSchema, default: () => ({}) },
  },
  { timestamps: true }
);

const PosterPaletteSchema = new Schema(
  {
    from: String,
    via: String,
    to: String,
    accent: String,
    motif: String,
  },
  { _id: false }
);

const LibraryEntrySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    profileId: { type: String, required: true, index: true },
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, enum: ['movie', 'tv'], required: true },
    title: { type: String, required: true },
    year: { type: Number, required: true },
    genres: { type: [String], default: [] },
    posterUrl: { type: String, default: null },
    backdropUrl: { type: String, default: null },
    posterPalette: { type: PosterPaletteSchema, required: true },
    voteAverage: { type: Number, default: 0 },
    runtimeMinutes: { type: Number, default: 0 },
    originalLanguage: { type: String, default: 'en' },
    languageLabel: { type: String, default: 'English' },
    director: { type: String },
    status: {
      type: String,
      enum: ['want_to_watch', 'currently_watching', 'watched', 'on_hold', 'dropped', 'completed'],
      default: 'want_to_watch',
    },
    inWishlist: { type: Boolean, default: false },
    personalRating: { type: Number, default: null },
    review: { type: String, default: '' },
    reviewHasSpoilers: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    startedAt: { type: String, default: null },
    completedAt: { type: String, default: null },
    currentSeason: { type: Number, default: 1 },
    currentEpisode: { type: Number, default: 1 },
    totalSeasons: { type: Number, default: 1 },
    totalEpisodes: { type: Number, default: 1 },
    watchedEpisodes: { type: [String], default: [] },
  },
  { timestamps: true }
);
LibraryEntrySchema.index({ userId: 1, profileId: 1, mediaType: 1, tmdbId: 1 }, { unique: true });

const CollectionItemSchema = new Schema(
  {
    tmdbId: Number,
    mediaType: String,
    title: String,
    year: Number,
    posterUrl: { type: String, default: null },
    posterPalette: PosterPaletteSchema,
    voteAverage: Number,
  },
  { _id: false }
);

const CollectionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    profileId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    items: { type: [CollectionItemSchema], default: [] },
  },
  { timestamps: true }
);

const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    profileId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    tmdbId: { type: Number },
    mediaType: { type: String },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const PasswordResetSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    used: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const ProfileModel = mongoose.models.Profile || mongoose.model('Profile', ProfileSchema);
export const LibraryEntryModel = mongoose.models.LibraryEntry || mongoose.model('LibraryEntry', LibraryEntrySchema);
export const CollectionModel = mongoose.models.Collection || mongoose.model('Collection', CollectionSchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const PasswordResetModel = mongoose.models.PasswordReset || mongoose.model('PasswordReset', PasswordResetSchema);
