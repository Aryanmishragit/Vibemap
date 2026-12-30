import { useState } from 'react';
import { Lock, Mail, Sparkles, User as UserIcon, X } from 'lucide-react';
import { api } from '../api';
import type { User } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: User) => void;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ username, email, password });
      onSuccess(res.token, res.user);
      onClose();
      setUsername('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo() {
    setMode('login');
    setEmail('aarav@vibemap.demo');
    setPassword('vibemap123');
    setError(null);
  }

  return (
    <div className="fixed inset-0 z-[900] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md">
      <div className="glass-panel relative w-full max-w-sm overflow-hidden rounded-3xl border-white/15 p-6 shadow-[0_30px_90px_rgba(0,0,0,0.85)]">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/35 bg-[#A855F7]/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#C084FC]">
            <Sparkles className="h-3 w-3" />
            VibeMap Account
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            {mode === 'login' ? 'Welcome back' : 'Join the radar'}
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Pin hidden gems, bookmark favorites & send live crowd pulses.
          </p>
        </div>

        {/* Toggle tabs */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.08] bg-[#0D0D12]/65 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'login'
                ? 'bg-[#A855F7] text-white shadow-glow-purple'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'register'
                ? 'bg-[#A855F7] text-white shadow-glow-purple'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div className="relative">
              <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (e.g. rohan.dusk)"
                className="w-full rounded-xl border border-white/10 bg-[#0D0D12]/80 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#A855F7]/60"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full rounded-xl border border-white/10 bg-[#0D0D12]/80 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#A855F7]/60"
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="w-full rounded-xl border border-white/10 bg-[#0D0D12]/80 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#A855F7]/60"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-[#A855F7] to-[#FB7185] py-2.5 font-display text-sm font-bold text-white shadow-glow-purple transition hover:opacity-95 disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Enter VibeMap'
              : 'Create Account'}
          </button>
        </form>

        <button
          type="button"
          onClick={fillDemo}
          className="mt-3 w-full rounded-xl border border-white/10 bg-white/[0.03] py-2 text-[11px] font-medium text-zinc-400 transition hover:border-[#34D399]/40 hover:text-[#34D399]"
        >
          Use demo account (aarav@vibemap.demo)
        </button>
      </div>
    </div>
  );
}
