/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { CineVaultProvider, useCineVault } from './context/AuthContext';
import { apiRequest } from './lib/api';
import type { MediaItem } from './shared/types';
import { AppShell } from './components/AppShell';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorePage } from './pages/ExplorePage';
import { MediaDetailPage } from './pages/MediaDetailPage';
import {
  CurrentlyWatchingPage,
  WatchHistoryPage,
  WatchlistPage,
  WishlistPage,
} from './pages/LibraryPages';
import { CollectionsPage } from './pages/CollectionsPage';
import { CalendarPage, PlatformsPage, RecommendationsPage } from './pages/DiscoveryPages';
import { ProfilePage, SettingsPage, StatsPage } from './pages/AccountPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
});

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useCineVault();
  if (!authReady) {
    return (
      <div className="py-20 text-center text-sm text-[#5C5868] dark:text-[#9D96AD]">
        Loading your workspace...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function CineVaultRoutes() {
  const { activeProfile } = useCineVault();
  const region = activeProfile?.preferences?.region || 'IN';

  const { data, isLoading } = useQuery({
    queryKey: ['catalog-feed', region],
    queryFn: () => apiRequest<{ items: MediaItem[]; source: string; tmdbConfigured: boolean }>(`/api/tmdb/feed?region=${region}`),
  });

  const catalog = data?.items ?? [];

  return (
    <Routes>
      <Route path="/" element={<LandingPage catalog={catalog} />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
      <Route path="/reset-password" element={<AuthPage mode="reset" />} />

      <Route
        path="/dashboard"
        element={
          <AppShell catalog={catalog}>
            <DashboardPage catalog={catalog} loading={isLoading} />
          </AppShell>
        }
      />
      <Route
        path="/movies"
        element={
          <AppShell catalog={catalog}>
            <ExplorePage
              mode="movie"
              title="Explore Movies"
              subtitle="Filter theatrical hits, acclaimed indie cinema, and upcoming releases."
            />
          </AppShell>
        }
      />
      <Route
        path="/tv"
        element={
          <AppShell catalog={catalog}>
            <ExplorePage
              mode="tv"
              title="Explore TV Series"
              subtitle="Discover prestige dramas, limited series, and returning seasons."
            />
          </AppShell>
        }
      />
      <Route
        path="/search"
        element={
          <AppShell catalog={catalog}>
            <ExplorePage
              mode="all"
              title="Search & Discovery"
              subtitle="Find any movie, web series, director, actor, or genre."
            />
          </AppShell>
        }
      />
      <Route
        path="/movie/:id"
        element={
          <AppShell catalog={catalog}>
            <MediaDetailPage mediaType="movie" />
          </AppShell>
        }
      />
      <Route
        path="/tv/:id"
        element={
          <AppShell catalog={catalog}>
            <MediaDetailPage mediaType="tv" />
          </AppShell>
        }
      />
      <Route
        path="/recommendations"
        element={
          <AppShell catalog={catalog}>
            <RecommendationsPage catalog={catalog} />
          </AppShell>
        }
      />
      <Route
        path="/platforms"
        element={
          <AppShell catalog={catalog}>
            <PlatformsPage catalog={catalog} />
          </AppShell>
        }
      />
      <Route
        path="/calendar"
        element={
          <AppShell catalog={catalog}>
            <CalendarPage catalog={catalog} />
          </AppShell>
        }
      />

      {/* Protected personal library routes */}
      <Route
        path="/watchlist"
        element={
          <AppShell catalog={catalog}>
            <ProtectedRoute>
              <WatchlistPage />
            </ProtectedRoute>
          </AppShell>
        }
      />
      <Route
        path="/wishlist"
        element={
          <AppShell catalog={catalog}>
            <ProtectedRoute>
              <WishlistPage />
            </ProtectedRoute>
          </AppShell>
        }
      />
      <Route
        path="/watching"
        element={
          <AppShell catalog={catalog}>
            <ProtectedRoute>
              <CurrentlyWatchingPage />
            </ProtectedRoute>
          </AppShell>
        }
      />
      <Route
        path="/history"
        element={
          <AppShell catalog={catalog}>
            <ProtectedRoute>
              <WatchHistoryPage />
            </ProtectedRoute>
          </AppShell>
        }
      />
      <Route
        path="/collections"
        element={
          <AppShell catalog={catalog}>
            <ProtectedRoute>
              <CollectionsPage catalog={catalog} />
            </ProtectedRoute>
          </AppShell>
        }
      />
      <Route
        path="/stats"
        element={
          <AppShell catalog={catalog}>
            <ProtectedRoute>
              <StatsPage />
            </ProtectedRoute>
          </AppShell>
        }
      />
      <Route
        path="/profile"
        element={
          <AppShell catalog={catalog}>
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          </AppShell>
        }
      />
      <Route
        path="/settings"
        element={
          <AppShell catalog={catalog}>
            <SettingsPage />
          </AppShell>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CineVaultProvider>
        <BrowserRouter>
          <CineVaultRoutes />
        </BrowserRouter>
      </CineVaultProvider>
    </QueryClientProvider>
  );
}
