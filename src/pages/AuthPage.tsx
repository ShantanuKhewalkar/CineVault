import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Play } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useCineVault } from '../context/AuthContext';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthPageProps {
  mode: AuthMode;
}

export function AuthPage({ mode }: AuthPageProps) {
  const { login, register, loginDemo } = useCineVault();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email, password);
        navigate('/dashboard');
      } else if (mode === 'register') {
        if (username.trim().length < 2) {
          setError('Please enter a display name (at least 2 characters).');
          return;
        }
        if (password.length < 8) {
          setError('Password must be at least 8 characters long.');
          return;
        }
        await register(username.trim(), email.trim(), password);
        navigate('/dashboard');
      } else if (mode === 'forgot') {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        });
        setInfo(res.message);
      } else if (mode === 'reset') {
        const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: token.trim(), password }),
        });
        setInfo(res.message);
      }
    } catch (err) {
      setError((err as Error).message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginDemo();
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message || 'Could not start demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === 'login'
      ? 'Sign in to CineVault'
      : mode === 'register'
      ? 'Create your vault'
      : mode === 'forgot'
      ? 'Reset your password'
      : 'Choose a new password';

  const subcopy =
    mode === 'login'
      ? 'Pick up your watchlist, ratings, and episode progress right where you left off.'
      : mode === 'register'
      ? 'Private watchlists, multi-profile libraries, and regional OTT tracking in one account.'
      : mode === 'forgot'
      ? 'Enter the email address connected to your CineVault account.'
      : 'Paste your reset token and set a new password (at least 8 characters).';

  return (
    <div className="min-h-screen bg-[#0B0A0F] text-[#F4F2F8] flex flex-col">
      <div className="p-5 sm:px-8 flex items-center justify-between">
        <Link to="/" className="font-display text-lg font-bold text-white">
          CineVault
        </Link>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-[#A9A2B8] hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back home
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md rounded-2xl bg-[#13111A] border border-white/10 p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-semibold text-white">{heading}</h1>
            <p className="text-sm text-[#9D96AD]">{subcopy}</p>
          </div>

          {error && (
            <div role="alert" className="rounded-lg bg-[#2E1419] border border-[#E11D48]/35 px-3.5 py-2.5 text-sm text-[#FECDD3]">
              {error}
            </div>
          )}
          {info && (
            <div role="status" className="rounded-lg bg-[#1A2033] border border-[#7C5CFC]/35 px-3.5 py-2.5 text-sm text-[#DDD6FE]">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#CFC9DC] font-medium">Display name</span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full rounded-lg bg-[#1B1826] border border-white/10 px-3.5 py-2.5 text-white placeholder:text-[#7D7690]"
                />
              </label>
            )}

            {mode !== 'reset' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#CFC9DC] font-medium">Email address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg bg-[#1B1826] border border-white/10 px-3.5 py-2.5 text-white placeholder:text-[#7D7690]"
                />
              </label>
            )}

            {mode === 'reset' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#CFC9DC] font-medium">Reset token</span>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="w-full rounded-lg bg-[#1B1826] border border-white/10 px-3.5 py-2.5 text-white placeholder:text-[#7D7690]"
                />
              </label>
            )}

            {mode !== 'forgot' && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-[#CFC9DC] font-medium">
                  {mode === 'reset' ? 'New password' : 'Password'}
                </span>
                <input
                  type="password"
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'}
                  className="w-full rounded-lg bg-[#1B1826] border border-white/10 px-3.5 py-2.5 text-white placeholder:text-[#7D7690]"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 transition-colors"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Account'
                : mode === 'forgot'
                ? 'Send Reset Link'
                : 'Update Password'}
            </button>
          </form>

          {(mode === 'login' || mode === 'register') && (
            <button
              type="button"
              onClick={handleDemo}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-white px-4 py-2.5 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Try Demo Workspace
            </button>
          )}

          <div className="text-xs text-[#9D96AD] flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            {mode === 'login' && (
              <>
                <Link to="/forgot-password" className="hover:text-white transition-colors">
                  Forgot password?
                </Link>
                <Link to="/register" className="text-[#A18AFF] hover:underline">
                  Create an account
                </Link>
              </>
            )}
            {mode === 'register' && (
              <>
                <span>Already have an account?</span>
                <Link to="/login" className="text-[#A18AFF] hover:underline">
                  Sign in
                </Link>
              </>
            )}
            {(mode === 'forgot' || mode === 'reset') && (
              <>
                <Link to="/login" className="text-[#A18AFF] hover:underline">
                  Back to sign in
                </Link>
                {mode === 'forgot' && (
                  <Link to="/reset-password" className="hover:text-white transition-colors">
                    Have a reset token?
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
