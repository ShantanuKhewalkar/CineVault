import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Bookmark,
  Calendar,
  Clapperboard,
  Clock,
  Compass,
  Film,
  FolderHeart,
  History,
  Home,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Shuffle,
  Sparkles,
  Sun,
  Tv,
  User,
  X,
} from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import type { MediaItem } from '../shared/types';
import { RandomPickerModal } from './RandomPickerModal';

const NAV_GROUPS = [
  {
    label: 'Discover',
    items: [
      { to: '/dashboard', label: 'Home', icon: Home },
      { to: '/movies', label: 'Movies', icon: Film },
      { to: '/tv', label: 'TV Series', icon: Tv },
      { to: '/search', label: 'Search', icon: Search },
      { to: '/recommendations', label: 'For You', icon: Sparkles },
      { to: '/platforms', label: 'OTT Platforms', icon: Compass },
      { to: '/calendar', label: 'Calendar', icon: Calendar },
    ],
  },
  {
    label: 'My Library',
    items: [
      { to: '/watchlist', label: 'Watchlist', icon: Clapperboard },
      { to: '/wishlist', label: 'Wishlist', icon: Bookmark },
      { to: '/watching', label: 'Watching', icon: Clock },
      { to: '/collections', label: 'Collections', icon: FolderHeart },
      { to: '/history', label: 'History', icon: History },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/stats', label: 'Statistics', icon: BarChart3 },
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

interface AppShellProps {
  children: React.ReactNode;
  catalog: MediaItem[];
}

export function AppShell({ children, catalog }: AppShellProps) {
  const {
    user,
    profiles,
    activeProfile,
    notifications,
    authReady,
    theme,
    toggleTheme,
    switchProfile,
    logout,
    markAllNotificationsRead,
    toasts,
    dismissToast,
  } = useCineVault();

  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-black/10 dark:border-white/10 shrink-0">
        <Link
          to={user ? '/dashboard' : '/'}
          className="font-display text-lg font-bold tracking-tight text-[#14131A] dark:text-[#F4F2F8] whitespace-nowrap shrink-0"
          onClick={() => setMobileOpen(false)}
        >
          CineVault
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden h-8 w-8 rounded-lg flex items-center justify-center text-[#5C5868] dark:text-[#9D96AD]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-[#757082] dark:text-[#7D7690]">
              {group.label}
            </p>
            {group.items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#7C5CFC]/12 text-[#5B3CE6] dark:bg-[#8E73FF]/18 dark:text-[#EFEAFF]'
                      : 'text-[#4C4858] dark:text-[#A9A2B8] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#14131A] dark:hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {user && activeProfile && (
        <div className="p-3 border-t border-black/10 dark:border-white/10 space-y-2 shrink-0">
          {profiles.length > 1 && (
            <label className="block px-1">
              <span className="sr-only">Switch profile</span>
              <select
                value={activeProfile.id}
                onChange={(e) => switchProfile(e.target.value)}
                className="w-full rounded-lg bg-[#EEEBF3] dark:bg-[#1B1826] border border-black/10 dark:border-white/10 px-2.5 py-1.5 text-xs font-medium text-[#14131A] dark:text-[#F4F2F8]"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    Profile: {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex items-center justify-between gap-2 px-1.5 py-1">
            <Link
              to="/profile"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 min-w-0"
            >
              <span
                className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                style={{ backgroundColor: activeProfile.avatarColor }}
                aria-hidden="true"
              >
                {activeProfile.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#14131A] dark:text-[#F4F2F8] truncate">
                  {activeProfile.name}
                </p>
                <p className="text-[11px] text-[#5C5868] dark:text-[#8E879E] truncate">{user.username}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => {
                void logout().then(() => navigate('/'));
              }}
              aria-label="Sign out"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#5C5868] dark:text-[#9D96AD] hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F5F8] dark:bg-[#0B0A0F] text-[#14131A] dark:text-[#F4F2F8]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-[#100E17] border-r border-black/10 dark:border-white/10">
        {renderSidebarContent()}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-white dark:bg-[#100E17] border-r border-black/10 dark:border-white/10 h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-[#F6F5F8]/88 dark:bg-[#0B0A0F]/88 backdrop-blur-md border-b border-black/10 dark:border-white/10 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-9 w-9 rounded-lg flex items-center justify-center border border-black/10 dark:border-white/10 text-[#14131A] dark:text-[#F4F2F8] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <form onSubmit={handleQuickSearch} className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#757082] dark:text-[#8E879E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search titles..."
                aria-label="Quick search titles"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 text-sm text-[#14131A] dark:text-[#F4F2F8] placeholder:text-[#757082] dark:placeholder:text-[#7D7690]"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 text-xs font-medium text-[#14131A] dark:text-[#F4F2F8] hover:border-[#7C5CFC] transition-colors whitespace-nowrap shrink-0"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Random Pick</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`}
                className="relative h-9 w-9 rounded-lg flex items-center justify-center bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 text-[#14131A] dark:text-[#F4F2F8] hover:border-[#7C5CFC] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="sr-only">{unreadCount} unread</span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 p-4 shadow-xl z-40">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold">Notifications</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="text-xs font-medium text-[#6A48F5] dark:text-[#A18AFF] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#5C5868] dark:text-[#9D96AD] py-3">
                      No notifications yet.
                    </p>
                  ) : (
                    <ul className="space-y-2.5 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className={`text-xs border-b border-black/5 dark:border-white/5 pb-2 last:border-b-0 ${
                            n.read ? 'opacity-70' : ''
                          }`}
                        >
                          <p className="font-semibold text-[#14131A] dark:text-[#F4F2F8]">{n.title}</p>
                          <p className="text-[#5C5868] dark:text-[#9D96AD] mt-0.5">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-9 w-9 rounded-lg flex items-center justify-center bg-white dark:bg-[#161420] border border-black/10 dark:border-white/10 text-[#14131A] dark:text-[#F4F2F8] hover:border-[#7C5CFC] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {authReady && !user && (
              <Link
                to="/login"
                className="inline-flex items-center h-9 px-3.5 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>

      <RandomPickerModal open={pickerOpen} onClose={() => setPickerOpen(false)} catalog={catalog} />

      {/* Toast notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium border shadow-lg ${
              toast.tone === 'error'
                ? 'bg-[#2A1418] text-[#FECDD3] border-[#E11D48]/30'
                : toast.tone === 'success'
                ? 'bg-[#13111A] text-[#F4F2F8] border-[#7C5CFC]/40'
                : 'bg-white dark:bg-[#1B1826] text-[#14131A] dark:text-[#F4F2F8] border-black/10 dark:border-white/10'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
