import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, Compass, Play, Sparkles, Star } from 'lucide-react';
import { useCineVault } from '../context/AuthContext';
import { OTT_PLATFORMS, type MediaItem } from '../shared/types';
import { PosterArt } from '../components/PosterArt';

const HERO_BACKDROP = '/src/assets/images/cinevault_hero_backdrop_1798073150745.jpg';

interface LandingPageProps {
  catalog: MediaItem[];
}

export function LandingPage({ catalog }: LandingPageProps) {
  const { user, loginDemo, notify } = useCineVault();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [launchingDemo, setLaunchingDemo] = useState(false);

  useEffect(() => {
    if (searchParams.get('autostart') === '1') {
      if (user) {
        navigate('/dashboard', { replace: true });
      } else {
        void loginDemo()
          .then(() => navigate('/dashboard', { replace: true }))
          .catch(() => navigate('/dashboard', { replace: true }));
      }
    }
  }, [searchParams, user, loginDemo, navigate]);

  const featured = catalog.filter((i) => i.posterUrl).slice(0, 5);
  const showcase = featured.length >= 5 ? featured : catalog.slice(0, 5);

  const handleDemo = async () => {
    setLaunchingDemo(true);
    try {
      await loginDemo();
      navigate('/dashboard');
    } catch (err) {
      notify((err as Error).message || 'Could not launch demo workspace.', 'error');
    } finally {
      setLaunchingDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0A0F] text-[#F4F2F8]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-8 bg-[#0B0A0F]/80 backdrop-blur-md border-b border-white/10">
        <Link to="/" className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          CineVault
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#B8B2C6]" aria-label="Primary">
          <a href="#discover" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Discover
          </a>
          <a href="#streaming" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Streaming
          </a>
          <a href="#tracking" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Tracking
          </a>
          <Link to="/movies" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Catalog
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to={user ? '/dashboard' : '/register'}
            className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            {user ? 'Open Dashboard' : 'Get Started'}
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        <img
          src={HERO_BACKDROP}
          alt="Twilight cinema skyline"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0B0A0F] via-[#0B0A0F]/72 to-[#0B0A0F]/45"
          aria-hidden="true"
        />

        <div className="relative max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-20 sm:py-28 lg:py-36">
          <div className="max-w-2xl space-y-6">
            <p className="text-sm font-medium text-[#C5B8FF]">
              Cinema discovery · Region-aware streaming · Personal watch log
            </p>
            <h1 className="font-display text-[clamp(2.4rem,5vw,4rem)] font-semibold leading-[1.06] tracking-tight text-white text-balance">
              Every film you love, every series in progress, one quiet vault.
            </h1>
            <p className="text-base sm:text-lg text-[#CFC9DC] leading-relaxed max-w-xl">
              Track episodes, check verified regional OTT availability starting with India, curate custom
              collections, and revisit every rating you have ever logged.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleDemo}
                disabled={launchingDemo}
                className="inline-flex items-center gap-2 rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-60 text-white text-sm font-medium px-5 py-3 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                {launchingDemo ? 'Launching Demo...' : 'Explore Demo Workspace'}
              </button>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/15 text-white border border-white/15 text-sm font-medium px-5 py-3 transition-colors whitespace-nowrap"
              >
                {user ? 'Go to Library' : 'Sign In'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Poster Showcase */}
      <section id="discover" className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-16 lg:py-20 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Featured right now
            </h2>
            <p className="text-sm sm:text-base text-[#9D96AD]">
              Click any title to inspect synopses, cast credits, trailers, and verified platform availability.
            </p>
          </div>
          <Link
            to="/search"
            className="text-sm font-medium text-[#A18AFF] hover:underline whitespace-nowrap shrink-0"
          >
            Browse full catalog
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {showcase.map((item) => (
            <Link key={`${item.mediaType}:${item.tmdbId}`} to={`/${item.mediaType}/${item.tmdbId}`} className="group space-y-2.5">
              <div className="aspect-[2/3] rounded-xl overflow-hidden border border-white/10 bg-[#161420] transition-transform duration-200 group-hover:-translate-y-1">
                <PosterArt
                  title={item.title}
                  year={item.year}
                  mediaType={item.mediaType}
                  posterUrl={item.posterUrl}
                  palette={item.posterPalette}
                />
              </div>
              <div className="space-y-0.5">
                <p className="font-display text-sm font-semibold text-white group-hover:text-[#A18AFF] transition-colors truncate">
                  {item.title}
                </p>
                <p className="text-xs text-[#9D96AD] tabular-nums">
                  {item.year} · {item.genres[0]} ·{' '}
                  <span className="inline-flex items-center gap-0.5 text-[#E5A93D]">
                    <Star className="w-3 h-3 fill-current" />
                    {item.voteAverage.toFixed(1)}
                  </span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="tracking" className="border-t border-white/10 bg-[#100E17]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-16 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-14">
            <div className="space-y-3">
              <Bookmark className="w-5 h-5 text-[#A18AFF]" aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold text-white">Structured personal tracking</h3>
              <p className="text-sm text-[#A9A2B8] leading-relaxed">
                Move titles smoothly across Want to Watch, Currently Watching, On Hold, Dropped, Watched, and Completed.
                Log season and episode progress, personal ratings from 1 to 10, start dates, and spoiler-guarded reviews.
              </p>
            </div>
            <div className="space-y-3">
              <Compass className="w-5 h-5 text-[#A18AFF]" aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold text-white">Truthful regional availability</h3>
              <p className="text-sm text-[#A9A2B8] leading-relaxed">
                Powered by the server-side TMDB Watch Providers API prioritizing India. CineVault separates subscription,
                free, rent, and buy tiers — and never guesses or fabricates streaming availability when live data is unavailable.
              </p>
            </div>
            <div className="space-y-3">
              <Sparkles className="w-5 h-5 text-[#A18AFF]" aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold text-white">Multi-profile library &amp; stats</h3>
              <p className="text-sm text-[#A9A2B8] leading-relaxed">
                Keep separate household profiles with independent wishlists, custom collections, watch histories, genre
                charts, release calendars, and one-click CSV or PDF exports.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* OTT Ecosystem */}
      <section id="streaming" className="border-t border-white/10 max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 py-16 lg:py-20 space-y-8">
        <div className="max-w-xl space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Track the platforms you already pay for
          </h2>
          <p className="text-sm sm:text-base text-[#9D96AD]">
            Select your subscriptions in Preferences to personalize filters and wishlist availability alerts across India and global regions.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {OTT_PLATFORMS.map((p) => (
            <Link
              key={p.id}
              to="/platforms"
              className="rounded-xl bg-[#13111A] border border-white/10 p-4 hover:border-[#8E73FF]/60 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-semibold text-white">{p.shortName}</span>
                <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: p.color }} aria-hidden="true" />
              </div>
              <p className="text-xs text-[#9D96AD]">{p.regionHighlight}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-10 px-5 sm:px-8 lg:px-12">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#8E879E]">
          <p>© {new Date().getFullYear()} CineVault. Personal movie &amp; series tracker.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/movies" className="hover:text-white transition-colors">Movies</Link>
            <Link to="/tv" className="hover:text-white transition-colors">TV Series</Link>
            <Link to="/calendar" className="hover:text-white transition-colors">Calendar</Link>
            <Link to="/platforms" className="hover:text-white transition-colors">OTT Platforms</Link>
            <Link to="/login" className="hover:text-white transition-colors">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
