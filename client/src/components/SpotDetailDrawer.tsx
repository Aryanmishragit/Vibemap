import { useState } from 'react';
import {
  Activity,
  Bookmark,
  Clock,
  Flame,
  Navigation,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CROWD_META, PRICE_META, VIBE_TAG_META, formatDistance, timeAgo } from '../constants';
import type { CrowdStatus, SpotDetail, User } from '../types';

interface SpotDetailDrawerProps {
  spot: SpotDetail | null;
  loading: boolean;
  currentUser: User | null;
  onClose: () => void;
  onToggleBookmark: (spotId: string) => void;
  onDeleteSpot: (spotId: string) => Promise<void>;
  onSubmitCheckin: (spotId: string, status: CrowdStatus, note: string) => Promise<void>;
  onRequireAuth: () => void;
}

export function SpotDetailDrawer({
  spot,
  loading,
  currentUser,
  onClose,
  onToggleBookmark,
  onDeleteSpot,
  onSubmitCheckin,
  onRequireAuth,
}: SpotDetailDrawerProps) {
  const [selectedStatus, setSelectedStatus] = useState<CrowdStatus>('peak');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!spot && !loading) return null;

  const isCreator = Boolean(currentUser && spot && spot.created_by === currentUser.id);
  const dist = spot ? formatDistance(spot.distance_meters) : null;

  async function handlePulse(e: React.FormEvent) {
    e.preventDefault();
    if (!spot) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmitCheckin(spot.id, selectedStatus, note.trim());
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post pulse');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!spot) return;
    if (!window.confirm(`Delete "${spot.name}" from VibeMap?`)) return;
    setDeleting(true);
    try {
      await onDeleteSpot(spot.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete spot');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <aside className="glass-panel absolute bottom-4 right-4 top-[128px] z-[520] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl shadow-[0_24px_75px_rgba(0,0,0,0.72)]">
      {loading && !spot ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Sparkles className="h-4 w-4 animate-spin text-[#A855F7]" />
            Loading spot vibes...
          </div>
        </div>
      ) : spot ? (
        <>
          {/* Header */}
          <div className="relative border-b border-white/[0.08] px-5 pb-4 pt-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {spot.latest_crowd_status ? (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                        CROWD_META[spot.latest_crowd_status].pillClass
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 animate-pulse rounded-full"
                        style={{ backgroundColor: CROWD_META[spot.latest_crowd_status].hex }}
                      />
                      {CROWD_META[spot.latest_crowd_status].label}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10.5px] font-medium text-zinc-400">
                      No live pulse yet
                    </span>
                  )}
                </div>

                <h2 className="mt-2 font-display text-xl font-bold leading-tight text-white">
                  {spot.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span className="font-semibold text-zinc-200">
                    {PRICE_META[spot.price_tier].symbol}{' '}
                    <span className="font-normal text-zinc-500">
                      ({PRICE_META[spot.price_tier].hint})
                    </span>
                  </span>
                  {dist && (
                    <span className="inline-flex items-center gap-1">
                      <Navigation className="h-3 w-3 text-[#34D399]" />
                      {dist}
                    </span>
                  )}
                </div>
              </div>

              <button
                onClick={onClose}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Action row */}
            <div className="mt-3.5 flex items-center gap-2">
              <button
                onClick={() => onToggleBookmark(spot.id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  spot.is_bookmarked
                    ? 'border-[#FB7185]/50 bg-[#FB7185]/20 text-[#FB7185]'
                    : 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]'
                }`}
              >
                <Bookmark
                  className="h-3.5 w-3.5"
                  fill={spot.is_bookmarked ? 'currentColor' : 'none'}
                />
                {spot.is_bookmarked ? 'Saved' : 'Save Spot'}
              </button>

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.08]"
              >
                <Navigation className="h-3.5 w-3.5 text-[#34D399]" />
                Maps
              </a>

              {isCreator && (
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  title="Delete your spot"
                  className="flex items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 p-2 text-rose-400 transition hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="vibe-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {/* Description */}
            {spot.description && (
              <p className="text-[13px] leading-relaxed text-zinc-300">{spot.description}</p>
            )}

            {/* Vibe Tags */}
            <div className="flex flex-wrap gap-1.5">
              {spot.vibe_tags.map((tag) => {
                const meta = VIBE_TAG_META[tag];
                return (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${meta.bg} ${meta.border} ${meta.text}`}
                  >
                    <span>{meta.emoji}</span>
                    <span>{meta.label}</span>
                  </span>
                );
              })}
            </div>

            {/* Dynamic Vibe Score Card */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D12]/65 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Flame className="h-4 w-4 text-[#FBBF24]" />
                  <span className="font-display text-xs font-semibold text-zinc-200">
                    Dynamic Vibe Score
                  </span>
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {spot.vibe_score}
                  <span className="text-xs font-normal text-zinc-500">/100</span>
                </div>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, spot.vibe_score))}%`,
                    background:
                      'linear-gradient(90deg, #A855F7 0%, #FB7185 55%, #FBBF24 100%)',
                  }}
                />
              </div>

              {spot.vibe_breakdown && spot.vibe_breakdown.length > 0 && (
                <div className="mt-2.5 space-y-1">
                  {spot.vibe_breakdown.map((item, idx) => (
                    <div
                      key={`${item.label}-${idx}`}
                      className="flex items-center justify-between text-[11px]"
                    >
                      <span className="text-zinc-400">{item.label}</span>
                      <span
                        className={`font-semibold ${
                          item.delta >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                        }`}
                      >
                        {item.delta >= 0 ? `+${item.delta}` : item.delta}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Pulse Check-In Composer */}
            <form
              onSubmit={handlePulse}
              className="rounded-2xl border border-[#A855F7]/25 bg-[#A855F7]/[0.06] p-3.5"
            >
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-[#C084FC]" />
                  <span className="font-display text-xs font-semibold text-white">
                    Drop a Live Pulse
                  </span>
                </div>
                <span className="text-[10px] text-zinc-400">Broadcasts real-time</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(['chill', 'moderate', 'peak'] as CrowdStatus[]).map((status) => {
                  const meta = CROWD_META[status];
                  const active = selectedStatus === status;
                  return (
                    <button
                      type="button"
                      key={status}
                      onClick={() => setSelectedStatus(status)}
                      className={`rounded-xl border px-2 py-2 text-center text-[10.5px] font-semibold transition ${
                        active
                          ? meta.pillClass
                          : 'border-white/10 bg-[#0D0D12]/55 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                      }`}
                    >
                      {meta.short}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  maxLength={140}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder='e.g. "Crazy sunset right now!"'
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0D0D12]/75 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none transition focus:border-[#A855F7]/60"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#FB7185] px-3.5 py-2 text-xs font-bold text-white shadow-glow-purple transition hover:opacity-95 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
              {!currentUser && (
                <p className="mt-2 text-[10.5px] text-zinc-400">
                  Log in to broadcast your live crowd pulse to everyone on the map.
                </p>
              )}
              {error && <p className="mt-2 text-[11px] text-rose-400">{error}</p>}
            </form>

            {/* Recent Check-Ins Timeline */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Recent Check-Ins
                </h3>
                <span className="text-[11px] text-zinc-500">
                  {spot.recent_checkins.length} updates
                </span>
              </div>

              {spot.recent_checkins.length === 0 ? (
                <p className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-4 text-center text-xs text-zinc-500">
                  No check-ins yet — be the first to pulse this spot!
                </p>
              ) : (
                <div className="space-y-2">
                  {spot.recent_checkins.map((c) => {
                    const meta = CROWD_META[c.crowd_status];
                    return (
                      <div
                        key={c.id}
                        className="rounded-2xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: meta.hex }}
                            />
                            <span className="text-xs font-semibold text-zinc-200">
                              @{c.username || 'explorer'}
                            </span>
                            <span className="text-[10px] font-medium text-zinc-400">
                              · {meta.short}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[10px] text-zinc-500">
                            <Clock className="h-2.5 w-2.5" />
                            {timeAgo(c.created_at)}
                          </span>
                        </div>
                        {c.note && (
                          <p className="mt-1 text-xs text-zinc-300">{c.note}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-1 text-center text-[10.5px] text-zinc-500">
              Pinned by <span className="text-zinc-300">@{spot.creator_username || 'community'}</span>{' '}
              · {spot.lat.toFixed(4)}, {spot.lng.toFixed(4)}
            </div>
          </div>
        </>
      ) : null}
    </aside>
  );
}
