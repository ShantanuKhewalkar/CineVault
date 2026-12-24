import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type {
  AppNotification,
  AuthUser,
  CustomCollection,
  LibraryEntry,
  MediaItem,
  ServiceStatus,
  UserPreferences,
  UserProfile,
  WatchStatus,
} from '../shared/types';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'neutral' | 'success' | 'error';
}

interface AuthResponse {
  user: AuthUser;
  profiles: UserProfile[];
  activeProfileId: string | null;
  token?: string;
}

interface CineVaultContextValue {
  user: AuthUser | null;
  profiles: UserProfile[];
  activeProfile: UserProfile | null;
  library: LibraryEntry[];
  collections: CustomCollection[];
  notifications: AppNotification[];
  serviceStatus: ServiceStatus | null;
  authReady: boolean;
  theme: 'dark' | 'light';
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
  updateAccountName: (username: string) => Promise<void>;
  switchProfile: (profileId: string) => void;
  createProfile: (name: string, avatarColor?: string) => Promise<UserProfile>;
  deleteProfile: (profileId: string) => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  saveToLibrary: (
    item: MediaItem,
    overrides?: Partial<{
      status: WatchStatus;
      inWishlist: boolean;
      personalRating: number | null;
      review: string;
      reviewHasSpoilers: boolean;
      notes: string;
      currentSeason: number;
      currentEpisode: number;
      watchedEpisodes: string[];
    }>
  ) => Promise<LibraryEntry | null>;
  patchLibraryEntry: (entryId: string, patch: Partial<LibraryEntry>) => Promise<LibraryEntry | null>;
  deleteLibraryEntry: (entryId: string) => Promise<void>;
  findLibraryEntry: (mediaType: 'movie' | 'tv', tmdbId: number) => LibraryEntry | undefined;
  refreshProfileData: () => Promise<void>;
  createCollection: (name: string, description: string) => Promise<CustomCollection>;
  updateCollection: (
    id: string,
    patch: Partial<Pick<CustomCollection, 'name' | 'description' | 'items'>>
  ) => Promise<CustomCollection>;
  deleteCollection: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  checkAvailabilityAlerts: () => Promise<{ checked: number; matches: number; message?: string }>;
}

const CineVaultContext = createContext<CineVaultContextValue | null>(null);

const THEME_STORAGE_KEY = 'cinevault_theme';

export function CineVaultProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [collections, setCollections] = useState<CustomCollection[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [serviceStatus, setServiceStatus] = useState<ServiceStatus | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [theme, setThemeState] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage restrictions
    }
    return 'dark';
  });

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null,
    [profiles, activeProfileId]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastItem['tone'] = 'neutral') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismissToast(id), 3600);
    },
    [dismissToast]
  );

  const applyThemeClass = useCallback((next: 'dark' | 'light') => {
    const root = document.documentElement;
    if (next === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme, applyThemeClass]);

  // Initial service status + session restore
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await apiRequest<ServiceStatus>('/api/status');
        if (active) setServiceStatus(status);
      } catch {
        // non-fatal
      }
      try {
        const me = await apiRequest<AuthResponse>('/api/auth/me');
        if (!active) return;
        if (me.user) {
          setUser(me.user);
          setProfiles(me.profiles);
          setActiveProfileId(me.activeProfileId ?? me.profiles[0]?.id ?? null);
          const prefTheme = me.profiles[0]?.preferences?.theme;
          if (prefTheme === 'dark' || prefTheme === 'light') {
            setThemeState(prefTheme);
          }
        } else {
          setUser(null);
          setProfiles([]);
          setActiveProfileId(null);
        }
      } catch {
        if (active) {
          setUser(null);
          setProfiles([]);
          setActiveProfileId(null);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadProfileData = useCallback(async (profileId: string) => {
    try {
      const [libRes, colRes, notifRes] = await Promise.all([
        apiRequest<{ entries: LibraryEntry[] }>(`/api/library?profileId=${encodeURIComponent(profileId)}`),
        apiRequest<{ collections: CustomCollection[] }>(`/api/collections?profileId=${encodeURIComponent(profileId)}`),
        apiRequest<{ notifications: AppNotification[] }>(`/api/notifications?profileId=${encodeURIComponent(profileId)}`),
      ]);
      setLibrary(libRes.entries);
      setCollections(colRes.collections);
      setNotifications(notifRes.notifications);
    } catch (err) {
      notify((err as Error).message || 'Could not load profile data.', 'error');
    }
  }, [notify]);

  useEffect(() => {
    if (user && activeProfile?.id) {
      void loadProfileData(activeProfile.id);
    } else {
      setLibrary([]);
      setCollections([]);
      setNotifications([]);
    }
  }, [user, activeProfile?.id, loadProfileData]);

  const applyAuthSession = useCallback((res: AuthResponse) => {
    if (res.token) setAuthToken(res.token);
    setUser(res.user);
    setProfiles(res.profiles);
    setActiveProfileId(res.activeProfileId ?? res.profiles[0]?.id ?? null);
    const prefTheme = res.profiles.find((p) => p.id === res.activeProfileId)?.preferences?.theme;
    if (prefTheme === 'dark' || prefTheme === 'light') {
      setThemeState(prefTheme);
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      applyAuthSession(res);
      notify(`Welcome back, ${res.user.username.split(' ')[0]}.`, 'success');
    },
    [applyAuthSession, notify]
  );

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      const res = await apiRequest<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, email, password }),
      });
      applyAuthSession(res);
      notify('Your CineVault account is ready.', 'success');
    },
    [applyAuthSession, notify]
  );

  const loginDemo = useCallback(async () => {
    const res = await apiRequest<AuthResponse>('/api/auth/demo', { method: 'POST' });
    applyAuthSession(res);
    notify('Exploring demo workspace as Aarav.', 'success');
  }, [applyAuthSession, notify]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
      setUser(null);
      setProfiles([]);
      setActiveProfileId(null);
      setLibrary([]);
      setCollections([]);
      setNotifications([]);
      notify('Signed out of CineVault.');
    }
  }, [notify]);

  const updateAccountName = useCallback(
    async (username: string) => {
      const res = await apiRequest<{ user: AuthUser }>('/api/account', {
        method: 'PATCH',
        body: JSON.stringify({ username }),
      });
      setUser(res.user);
      notify('Account display name updated.', 'success');
    },
    [notify]
  );

  const switchProfile = useCallback(
    (profileId: string) => {
      const target = profiles.find((p) => p.id === profileId);
      if (!target) return;
      setActiveProfileId(target.id);
      if (target.preferences?.theme) setThemeState(target.preferences.theme);
      notify(`Switched profile to ${target.name}.`);
    },
    [profiles, notify]
  );

  const createProfile = useCallback(
    async (name: string, avatarColor?: string) => {
      const res = await apiRequest<{ profile: UserProfile }>('/api/profiles', {
        method: 'POST',
        body: JSON.stringify({ name, avatarColor }),
      });
      setProfiles((prev) => [...prev, res.profile]);
      notify(`Profile "${res.profile.name}" created.`, 'success');
      return res.profile;
    },
    [notify]
  );

  const deleteProfile = useCallback(
    async (profileId: string) => {
      await apiRequest(`/api/profiles/${encodeURIComponent(profileId)}`, { method: 'DELETE' });
      setProfiles((prev) => {
        const remaining = prev.filter((p) => p.id !== profileId);
        if (activeProfileId === profileId) {
          setActiveProfileId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
      notify('Profile removed.');
    },
    [activeProfileId, notify]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      if (!activeProfile) return;
      const res = await apiRequest<{ profile: UserProfile }>(
        `/api/profiles/${encodeURIComponent(activeProfile.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ preferences: patch }),
        }
      );
      setProfiles((prev) => prev.map((p) => (p.id === res.profile.id ? res.profile : p)));
      if (patch.theme) setThemeState(patch.theme);
    },
    [activeProfile]
  );

  const setTheme = useCallback(
    (next: 'dark' | 'light') => {
      setThemeState(next);
      if (user && activeProfile) {
        void updatePreferences({ theme: next }).catch(() => {
          // keep local visual switch
        });
      }
    },
    [user, activeProfile, updatePreferences]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const findLibraryEntry = useCallback(
    (mediaType: 'movie' | 'tv', tmdbId: number) =>
      library.find((e) => e.mediaType === mediaType && e.tmdbId === tmdbId),
    [library]
  );

  const saveToLibrary = useCallback(
    async (
      item: MediaItem,
      overrides: Partial<{
        status: WatchStatus;
        inWishlist: boolean;
        personalRating: number | null;
        review: string;
        reviewHasSpoilers: boolean;
        notes: string;
        currentSeason: number;
        currentEpisode: number;
        watchedEpisodes: string[];
      }> = {}
    ) => {
      if (!user || !activeProfile) {
        notify('Please sign in to save titles to your personal library.', 'error');
        return null;
      }
      const existing = findLibraryEntry(item.mediaType, item.tmdbId);
      const res = await apiRequest<{ entry: LibraryEntry }>('/api/library', {
        method: 'POST',
        body: JSON.stringify({
          profileId: activeProfile.id,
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
          status: overrides.status ?? existing?.status ?? 'want_to_watch',
          inWishlist: overrides.inWishlist ?? existing?.inWishlist ?? false,
          personalRating: overrides.personalRating !== undefined ? overrides.personalRating : existing?.personalRating ?? null,
          review: overrides.review ?? existing?.review ?? '',
          reviewHasSpoilers: overrides.reviewHasSpoilers ?? existing?.reviewHasSpoilers ?? false,
          notes: overrides.notes ?? existing?.notes ?? '',
          currentSeason: overrides.currentSeason ?? existing?.currentSeason ?? 1,
          currentEpisode: overrides.currentEpisode ?? existing?.currentEpisode ?? 1,
          totalSeasons: item.totalSeasons ?? existing?.totalSeasons ?? 1,
          totalEpisodes: item.totalEpisodes ?? existing?.totalEpisodes ?? (item.mediaType === 'tv' ? 10 : 1),
          watchedEpisodes: overrides.watchedEpisodes ?? existing?.watchedEpisodes ?? [],
        }),
      });
      setLibrary((prev) => {
        const exists = prev.some((e) => e.id === res.entry.id);
        return exists ? prev.map((e) => (e.id === res.entry.id ? res.entry : e)) : [res.entry, ...prev];
      });
      return res.entry;
    },
    [user, activeProfile, findLibraryEntry, notify]
  );

  const patchLibraryEntry = useCallback(
    async (entryId: string, patch: Partial<LibraryEntry>) => {
      if (!user) return null;
      const res = await apiRequest<{ entry: LibraryEntry }>(`/api/library/${encodeURIComponent(entryId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setLibrary((prev) => prev.map((e) => (e.id === res.entry.id ? res.entry : e)));
      return res.entry;
    },
    [user]
  );

  const deleteLibraryEntry = useCallback(
    async (entryId: string) => {
      await apiRequest(`/api/library/${encodeURIComponent(entryId)}`, { method: 'DELETE' });
      setLibrary((prev) => prev.filter((e) => e.id !== entryId));
      notify('Removed from your library.');
    },
    [notify]
  );

  const refreshProfileData = useCallback(async () => {
    if (activeProfile?.id) {
      await loadProfileData(activeProfile.id);
    }
  }, [activeProfile?.id, loadProfileData]);

  const createCollection = useCallback(
    async (name: string, description: string) => {
      if (!activeProfile) throw new Error('No active profile');
      const res = await apiRequest<{ collection: CustomCollection }>('/api/collections', {
        method: 'POST',
        body: JSON.stringify({ profileId: activeProfile.id, name, description }),
      });
      setCollections((prev) => [res.collection, ...prev]);
      notify(`Created collection "${res.collection.name}".`, 'success');
      return res.collection;
    },
    [activeProfile, notify]
  );

  const updateCollection = useCallback(
    async (id: string, patch: Partial<Pick<CustomCollection, 'name' | 'description' | 'items'>>) => {
      const res = await apiRequest<{ collection: CustomCollection }>(`/api/collections/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setCollections((prev) => prev.map((c) => (c.id === res.collection.id ? res.collection : c)));
      return res.collection;
    },
    []
  );

  const deleteCollection = useCallback(
    async (id: string) => {
      await apiRequest(`/api/collections/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setCollections((prev) => prev.filter((c) => c.id !== id));
      notify('Collection deleted.');
    },
    [notify]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!activeProfile) return;
    await apiRequest('/api/notifications/read-all', {
      method: 'POST',
      body: JSON.stringify({ profileId: activeProfile.id }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [activeProfile]);

  const checkAvailabilityAlerts = useCallback(async () => {
    if (!activeProfile) return { checked: 0, matches: 0 };
    const res = await apiRequest<{ checked: number; matches: number; message?: string }>(
      '/api/notifications/check-availability',
      {
        method: 'POST',
        body: JSON.stringify({ profileId: activeProfile.id }),
      }
    );
    await loadProfileData(activeProfile.id);
    return res;
  }, [activeProfile, loadProfileData]);

  const value = useMemo<CineVaultContextValue>(
    () => ({
      user,
      profiles,
      activeProfile,
      library,
      collections,
      notifications,
      serviceStatus,
      authReady,
      theme,
      toasts,
      notify,
      dismissToast,
      toggleTheme,
      setTheme,
      login,
      register,
      loginDemo,
      logout,
      updateAccountName,
      switchProfile,
      createProfile,
      deleteProfile,
      updatePreferences,
      saveToLibrary,
      patchLibraryEntry,
      deleteLibraryEntry,
      findLibraryEntry,
      refreshProfileData,
      createCollection,
      updateCollection,
      deleteCollection,
      markAllNotificationsRead,
      checkAvailabilityAlerts,
    }),
    [
      user,
      profiles,
      activeProfile,
      library,
      collections,
      notifications,
      serviceStatus,
      authReady,
      theme,
      toasts,
      notify,
      dismissToast,
      toggleTheme,
      setTheme,
      login,
      register,
      loginDemo,
      logout,
      updateAccountName,
      switchProfile,
      createProfile,
      deleteProfile,
      updatePreferences,
      saveToLibrary,
      patchLibraryEntry,
      deleteLibraryEntry,
      findLibraryEntry,
      refreshProfileData,
      createCollection,
      updateCollection,
      deleteCollection,
      markAllNotificationsRead,
      checkAvailabilityAlerts,
    ]
  );

  return <CineVaultContext.Provider value={value}>{children}</CineVaultContext.Provider>;
}

export function useCineVault(): CineVaultContextValue {
  const ctx = useContext(CineVaultContext);
  if (!ctx) {
    throw new Error('useCineVault must be used within CineVaultProvider');
  }
  return ctx;
}
