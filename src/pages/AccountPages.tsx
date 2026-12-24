import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Moon, Plus, Sun, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useCineVault } from '../context/AuthContext';
import { computeWatchStats } from '../utils/stats';
import {
  ALL_GENRES,
  OTT_PLATFORMS,
  SUPPORTED_REGIONS,
} from '../shared/types';
import { PosterArt } from '../components/PosterArt';

// --- Statistics Dashboard ---
export function StatsPage() {
  const { library, activeProfile } = useCineVault();
  const stats = useMemo(() => computeWatchStats(library), [library]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Viewing Statistics</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          Personal cinema habits for {activeProfile?.name || 'your profile'}.
        </p>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Movies Watched', value: stats.totalMoviesWatched },
          { label: 'Series Completed', value: stats.totalSeriesCompleted },
          { label: 'Currently Watching', value: stats.currentlyWatchingCount },
          { label: 'Wishlist', value: stats.wishlistCount },
          { label: 'Watch Time (hrs)', value: stats.totalWatchHours },
          { label: 'Avg Rating', value: stats.averagePersonalRating ?? '—' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-4 space-y-1"
          >
            <p className="font-mono text-2xl font-semibold tabular-nums">{kpi.value}</p>
            <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold">Most Watched Genres</h2>
          {stats.genreBreakdown.length === 0 ? (
            <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] py-12 text-center">
              Log watched titles to see your genre distribution.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.genreBreakdown.map((g) => ({
                    ...g,
                    label: g.genre === 'Science Fiction' ? 'Sci-Fi' : g.genre,
                  }))}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(150,150,170,0.18)" />
                  <XAxis dataKey="label" interval={0} tick={{ fontSize: 11, fill: '#9D96AD' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9D96AD' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#161420',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '8px',
                      color: '#F4F2F8',
                    }}
                  />
                  <Bar dataKey="count" fill="#7C5CFC" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold">Personal Rating Distribution</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.ratingDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(150,150,170,0.18)" />
                <XAxis dataKey="rating" tick={{ fontSize: 11, fill: '#9D96AD' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#9D96AD' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#161420',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    color: '#F4F2F8',
                  }}
                />
                <Bar dataKey="count" fill="#E5A93D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Favorites */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          { label: 'Favourite Movie', entry: stats.favoriteMovie },
          { label: 'Favourite Series', entry: stats.favoriteSeries },
        ].map(({ label, entry }) => (
          <div
            key={label}
            className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-5 space-y-3"
          >
            <p className="text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">{label}</p>
            {entry ? (
              <Link to={`/${entry.mediaType}/${entry.tmdbId}`} className="flex items-center gap-4 group">
                <div className="w-16 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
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
                  <p className="font-display text-lg font-semibold truncate group-hover:text-[#7C5CFC]">
                    {entry.title}
                  </p>
                  <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] tabular-nums">
                    {entry.year} · Your Rating: {entry.personalRating}/10
                  </p>
                </div>
              </Link>
            ) : (
              <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">Rate titles from 1 to 10 to highlight your favorites.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// --- User Profile & Multi-Profile Support ---
export function ProfilePage() {
  const {
    user,
    profiles,
    activeProfile,
    library,
    switchProfile,
    createProfile,
    deleteProfile,
    updatePreferences,
    notify,
  } = useCineVault();

  const stats = useMemo(() => computeWatchStats(library), [library]);
  const [newProfileName, setNewProfileName] = useState('');
  const [creating, setCreating] = useState(false);

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    setCreating(true);
    try {
      const p = await createProfile(newProfileName.trim());
      setNewProfileName('');
      switchProfile(p.id);
    } catch (err) {
      notify((err as Error).message || 'Could not create profile.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const toggleGenre = async (genre: string) => {
    if (!activeProfile) return;
    const current = activeProfile.preferences.preferredGenres;
    const next = current.includes(genre) ? current.filter((g) => g !== genre) : [...current, genre];
    await updatePreferences({ preferredGenres: next });
  };

  const toggleOtt = async (id: number) => {
    if (!activeProfile) return;
    const current = activeProfile.preferences.preferredOttIds;
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    await updatePreferences({ preferredOttIds: next });
  };

  if (!user || !activeProfile) return null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5 rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6">
        <span
          className="h-20 w-20 rounded-full flex items-center justify-center font-display text-3xl font-semibold text-white shrink-0"
          style={{ backgroundColor: activeProfile.avatarColor }}
          aria-hidden="true"
        >
          {activeProfile.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">{activeProfile.name}</h1>
          <p className="text-sm text-[#5C5868] dark:text-[#9D96AD] truncate">
            {user.username} · {user.email}
          </p>
          <p className="text-xs text-[#757082] dark:text-[#8E879E] tabular-nums pt-1">
            {stats.totalMoviesWatched} movies watched · {stats.totalSeriesCompleted} series completed ·{' '}
            {stats.totalWatchHours}h total · Top genre: {stats.mostWatchedGenre || '—'}
          </p>
        </div>
      </div>

      {/* Multi-Profile Manager */}
      <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-5">
        <h2 className="font-display text-xl font-semibold">Household Profiles</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {profiles.map((p) => {
            const isActive = p.id === activeProfile.id;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  isActive ? 'border-[#7C5CFC] bg-[#7C5CFC]/5' : 'border-black/10 dark:border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => switchProfile(p.id)}
                  className="flex items-center gap-3 min-w-0 text-left flex-1"
                >
                  <span
                    className="h-9 w-9 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{p.name}</p>
                    <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">
                      {isActive ? 'Active profile' : 'Switch profile'}
                    </p>
                  </div>
                </button>
                {profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void deleteProfile(p.id)}
                    aria-label={`Delete profile ${p.name}`}
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5C5868] hover:text-[#E11D48]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleCreateProfile} className="flex flex-col sm:flex-row gap-3 max-w-md pt-2">
          <input
            type="text"
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            placeholder="New profile name"
            aria-label="New profile name"
            className="flex-1 h-10 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 text-sm"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Profile
          </button>
        </form>
      </section>

      {/* Favourite Genres */}
      <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">Favourite Genres</h2>
        <div className="flex flex-wrap gap-2">
          {ALL_GENRES.map((g) => {
            const active = activeProfile.preferences.preferredGenres.includes(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() => void toggleGenre(g)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#7C5CFC] text-white'
                    : 'bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 hover:border-[#7C5CFC]'
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </section>

      {/* Favourite OTT Platforms */}
      <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">Preferred OTT Platforms</h2>
        <div className="flex flex-wrap gap-2">
          {OTT_PLATFORMS.map((p) => {
            const active = activeProfile.preferences.preferredOttIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void toggleOtt(p.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#7C5CFC] text-white'
                    : 'bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 hover:border-[#7C5CFC]'
                }`}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// --- Settings Page ---
export function SettingsPage() {
  const {
    user,
    activeProfile,
    theme,
    setTheme,
    updatePreferences,
    updateAccountName,
    serviceStatus,
    notify,
  } = useCineVault();

  const [username, setUsername] = useState(user?.username || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  const handleAccountSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      await updateAccountName(username);
    } catch (err) {
      notify((err as Error).message || 'Could not update display name.', 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated successfully.', 'success');
    } catch (err) {
      notify((err as Error).message || 'Could not update password.', 'error');
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-[#5C5868] dark:text-[#9D96AD]">
          Manage appearance, region defaults, privacy controls, and account security.
        </p>
      </div>

      {/* Appearance & Preferences */}
      <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold">Appearance &amp; Playback Defaults</h2>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Theme</p>
            <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">Switch between Dark and Light modes.</p>
          </div>
          <div className="inline-flex p-1 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                theme === 'dark' ? 'bg-[#7C5CFC] text-white' : 'text-[#5C5868] dark:text-[#9D96AD]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                theme === 'light' ? 'bg-[#7C5CFC] text-white' : 'text-[#5C5868] dark:text-[#9D96AD]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
          </div>
        </div>

        {activeProfile && (
          <>
            <div className="flex items-center justify-between gap-4 pt-3 border-t border-black/5 dark:border-white/5">
              <div>
                <p className="text-sm font-medium">Default Streaming Region</p>
                <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">Prioritized for OTT availability checks.</p>
              </div>
              <select
                aria-label="Default streaming region"
                value={activeProfile.preferences.region}
                onChange={(e) =>
                  void updatePreferences({ region: e.target.value }).then(() =>
                    notify(`Region set to ${e.target.value}.`, 'success')
                  )
                }
                className="h-9 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 text-xs font-medium"
              >
                {SUPPORTED_REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label} ({r.code})
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between gap-4 pt-3 border-t border-black/5 dark:border-white/5 cursor-pointer">
              <div>
                <p className="text-sm font-medium">Spoiler Protection</p>
                <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">
                  Hide unwatched episode descriptions and flagged reviews behind a reveal toggle.
                </p>
              </div>
              <input
                type="checkbox"
                checked={activeProfile.preferences.spoilerProtection}
                onChange={(e) => void updatePreferences({ spoilerProtection: e.target.checked })}
                className="h-4 w-4 accent-[#7C5CFC]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 pt-3 border-t border-black/5 dark:border-white/5 cursor-pointer">
              <div>
                <p className="text-sm font-medium">Wishlist Availability Alerts</p>
                <p className="text-xs text-[#5C5868] dark:text-[#9D96AD]">
                  Receive alerts when wishlisted titles stream on your selected OTT platforms.
                </p>
              </div>
              <input
                type="checkbox"
                checked={activeProfile.preferences.availabilityAlerts}
                onChange={(e) => void updatePreferences({ availabilityAlerts: e.target.checked })}
                className="h-4 w-4 accent-[#7C5CFC]"
              />
            </label>
          </>
        )}
      </section>

      {/* Account */}
      {user && (
        <form
          onSubmit={handleAccountSave}
          className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold">Account Details</h2>
          <label className="block space-y-1 text-sm">
            <span className="text-xs font-medium text-[#5C5868] dark:text-[#9D96AD]">Display name</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-10 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={savingAccount}
            className="rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2"
          >
            Save Name
          </button>
        </form>
      )}

      {/* Password Update */}
      {user && !user.isDemo && (
        <form
          onSubmit={handlePasswordChange}
          className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold">Change Password</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              aria-label="Current password"
              className="h-10 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              aria-label="New password"
              className="h-10 rounded-lg bg-[#F6F5F8] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-sm font-medium px-4 py-2"
          >
            Update Password
          </button>
        </form>
      )}

      {/* Backend Configuration Reference (no secrets shown) */}
      {serviceStatus && (
        <section className="rounded-2xl bg-white dark:bg-[#13111A] border border-black/10 dark:border-white/10 p-6 space-y-2 text-sm">
          <h2 className="font-display text-lg font-semibold">Connected Services</h2>
          <p className="text-[#5C5868] dark:text-[#9D96AD]">
            TMDB Live API: <strong className="text-[#14131A] dark:text-white">{serviceStatus.tmdbConfigured ? 'Connected' : 'Curated catalog mode (set TMDB_API_KEY in Secrets)'}</strong>
          </p>
          <p className="text-[#5C5868] dark:text-[#9D96AD]">
            Database: <strong className="text-[#14131A] dark:text-white">{serviceStatus.mongodbConnected ? 'MongoDB Atlas' : 'Local persistent server store (set MONGODB_URI in Secrets for Atlas)'}</strong>
          </p>
          <p className="text-[#5C5868] dark:text-[#9D96AD]">
            Email Delivery: <strong className="text-[#14131A] dark:text-white">{serviceStatus.smtpConfigured ? 'SMTP configured' : 'Not configured (optional SMTP_* env vars)'}</strong>
          </p>
        </section>
      )}
    </div>
  );
}
