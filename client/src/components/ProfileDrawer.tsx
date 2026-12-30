import { useEffect, useState } from 'react';
import { Bookmark, LogOut, MapPin, Trash2, X } from 'lucide-react';
import { api } from '../api';
import { PRICE_META, VIBE_TAG_META } from '../constants';
import type { Spot, User } from '../types';

interface ProfileDrawerProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
  onLogout: () => void;
  onSelectSpot: (spot: Spot) => void;
  onDeleteSpot: (spotId: string) => Promise<void>;
  refreshNonce: number;
}

export function ProfileDrawer({
  open,
  user,
  onClose,
  onLogout,
  onSelectSpot,
  onDeleteSpot,
  refreshNonce,
}: ProfileDrawerProps) {
  const [tab, setTab] = useState<'bookmarks' | 'mine'>('bookmarks');
  const [bookmarks, setBookmarks] = useState<Spot[]>([]);
  const [mySpots, setMySpots] = useState<Spot[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    setLoading(true);
    Promise.all([api.getBookmarks(), api.getMySpots()])
      .then(([bm, mine]) => {
        if (!active) return;
        setBookmarks(bm.spots);
        setMySpots(mine.spots);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, user, refreshNonce]);

  if (!open || !user) return null;

  const list = tab === 'bookmarks' ? bookmarks : mySpots;

  return (
    <div className="fixed inset-0 z-[850] flex justify-end bg-black/45 backdrop-blur-sm">
      <div className="glass-panel flex h-full w-full max-w-[360px] flex-col border-l border-white/10 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#A855F7] to-[#FB7185] font-display text-sm font-bold text-white">
              {user.username.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-white">@{user.username}</h2>
              <p className="text-[11px] text-zinc-400">{user.email}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 border-b border-white/[0.06] p-3">
          <button
            onClick={() => setTab('bookmarks')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'bookmarks'
                ? 'border border-[#FB7185]/45 bg-[#FB7185]/15 text-[#FB7185]'
                : 'border border-transparent bg-white/[0.03] text-zinc-400 hover:text-white'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Saved ({bookmarks.length})
          </button>
          <button
            onClick={() => setTab('mine')}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'mine'
                ? 'border border-[#A855F7]/45 bg-[#A855F7]/15 text-[#C084FC]'
                : 'border border-transparent bg-white/[0.03] text-zinc-400 hover:text-white'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            My Pins ({mySpots.length})
          </button>
        </div>

        <div className="vibe-scroll flex-1 space-y-2.5 overflow-y-auto p-4">
          {loading ? (
            <p className="py-10 text-center text-xs text-zinc-500">Loading your vibes...</p>
          ) : list.length === 0 ? (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-10 text-center">
              <p className="text-sm font-medium text-zinc-300">
                {tab === 'bookmarks' ? 'No saved spots yet' : 'You haven’t pinned a spot yet'}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {tab === 'bookmarks'
                  ? 'Bookmark your go-to sunset or study spots to find them fast.'
                  : 'Hit "+ Pin Spot" to drop your favorite hidden gem on the map.'}
              </p>
            </div>
          ) : (
            list.map((spot) => (
              <div
                key={spot.id}
                onClick={() => {
                  onSelectSpot(spot);
                  onClose();
                }}
                className="cursor-pointer rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5 transition hover:border-[#A855F7]/40 hover:bg-white/[0.06]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-semibold text-white">
                      {spot.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      {PRICE_META[spot.price_tier].symbol} · Score {spot.vibe_score}
                    </p>
                  </div>
                  {tab === 'mine' && (
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (!window.confirm(`Delete "${spot.name}"?`)) return;
                        await onDeleteSpot(spot.id);
                        setMySpots((prev) => prev.filter((s) => s.id !== spot.id));
                        setBookmarks((prev) => prev.filter((s) => s.id !== spot.id));
                      }}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-400 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {spot.vibe_tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className={`rounded-full border px-2 py-0.5 text-[10px] ${VIBE_TAG_META[tag].bg} ${VIBE_TAG_META[tag].border} ${VIBE_TAG_META[tag].text}`}
                    >
                      {VIBE_TAG_META[tag].emoji} {VIBE_TAG_META[tag].short}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-white/[0.08] p-4">
          <button
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-semibold text-zinc-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log Out
          </button>
        </div>
      </div>
    </div>
  );
}
