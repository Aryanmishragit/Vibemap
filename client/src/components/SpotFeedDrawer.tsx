import { useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  Flame,
  MapPin,
  Navigation,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CROWD_META, PRICE_META, VIBE_TAG_META, formatDistance, timeAgo } from '../constants';
import type { Spot } from '../types';

type SortKey = 'distance' | 'score' | 'pulse';

interface SpotFeedDrawerProps {
  open: boolean;
  onToggleOpen: () => void;
  spots: Spot[];
  loading: boolean;
  selectedSpotId: string | null;
  onSelectSpot: (spot: Spot) => void;
  onToggleBookmark: (spotId: string) => void;
  radiusLabel: string;
}

export function SpotFeedDrawer({
  open,
  onToggleOpen,
  spots,
  loading,
  selectedSpotId,
  onSelectSpot,
  onToggleBookmark,
  radiusLabel,
}: SpotFeedDrawerProps) {
  const [sortBy, setSortBy] = useState<SortKey>('score');

  const sortedSpots = useMemo(() => {
    const copy = [...spots];
    if (sortBy === 'distance') {
      copy.sort((a, b) => (a.distance_meters ?? 999999) - (b.distance_meters ?? 999999));
    } else if (sortBy === 'pulse') {
      copy.sort((a, b) => {
        const aTime = a.latest_checkin_at ? new Date(a.latest_checkin_at).getTime() : 0;
        const bTime = b.latest_checkin_at ? new Date(b.latest_checkin_at).getTime() : 0;
        return bTime - aTime;
      });
    } else {
      copy.sort((a, b) => b.vibe_score - a.vibe_score);
    }
    return copy;
  }, [spots, sortBy]);

  if (!open) {
    return (
      <button
        onClick={onToggleOpen}
        className="glass-panel absolute left-4 top-[132px] z-[500] flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-zinc-100 shadow-2xl transition hover:border-[#A855F7]/50 hover:text-white"
      >
        <Sparkles className="h-3.5 w-3.5 text-[#A855F7]" />
        <span>{spots.length} Spots</span>
      </button>
    );
  }

  return (
    <aside className="glass-panel absolute bottom-4 left-4 top-[128px] z-[500] flex w-[320px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.65)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight text-white">
              Nearby Radar
            </h2>
            <span className="rounded-full bg-[#A855F7]/20 px-2 py-0.5 text-[10px] font-bold text-[#C084FC]">
              {spots.length}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            Scanning within <span className="font-medium text-zinc-200">{radiusLabel}</span>
          </p>
        </div>
        <button
          onClick={onToggleOpen}
          title="Collapse feed"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Sort pills */}
      <div className="flex items-center gap-1.5 border-b border-white/[0.06] px-3 py-2.5">
        {(
          [
            { key: 'score', label: 'Vibe Score', icon: Flame },
            { key: 'distance', label: 'Nearest', icon: Navigation },
            { key: 'pulse', label: 'Live Pulse', icon: Zap },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setSortBy(key)}
            className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
              sortBy === key
                ? 'border border-[#A855F7]/45 bg-[#A855F7]/20 text-white'
                : 'border border-transparent bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-zinc-200'
            }`}
          >
            <Icon className="h-3 w-3" />
            {label}
          </button>
        ))}
      </div>

      {/* Spot List */}
      <div className="vibe-scroll flex-1 space-y-2.5 overflow-y-auto p-3">
        {loading && spots.length === 0 ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-[108px] animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]"
              />
            ))}
          </div>
        ) : sortedSpots.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#A855F7]/15 text-[#C084FC]">
              <MapPin className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-zinc-200">Quiet on this radar</p>
            <p className="mt-1 text-xs text-zinc-500">
              Try expanding your radius to 10 km, clearing tag filters, or dropping a new pin.
            </p>
          </div>
        ) : (
          sortedSpots.map((spot) => {
            const isSelected = spot.id === selectedSpotId;
            const crowd = spot.latest_crowd_status
              ? CROWD_META[spot.latest_crowd_status]
              : null;
            const dist = formatDistance(spot.distance_meters);
            return (
              <div
                key={spot.id}
                onClick={() => onSelectSpot(spot)}
                className={`group relative cursor-pointer rounded-2xl border p-3.5 transition-all duration-200 ${
                  isSelected
                    ? 'border-[#A855F7]/65 bg-[#A855F7]/[0.11] shadow-[0_0_24px_rgba(168,85,247,0.18)]'
                    : 'border-white/[0.07] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-[13.5px] font-semibold text-zinc-100 group-hover:text-white">
                      {spot.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-zinc-400">
                      <span className="font-semibold text-zinc-300">
                        {PRICE_META[spot.price_tier].symbol}
                      </span>
                      {dist && (
                        <>
                          <span className="text-zinc-600">•</span>
                          <span>{dist}</span>
                        </>
                      )}
                      {crowd && (
                        <>
                          <span className="text-zinc-600">•</span>
                          <span className="inline-flex items-center gap-1 font-medium text-zinc-200">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{
                                backgroundColor: crowd.hex,
                                boxShadow: `0 0 8px ${crowd.hex}`,
                              }}
                            />
                            {crowd.short}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Vibe score + bookmark */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <div
                      title="Dynamic Vibe Score"
                      className="flex h-7 min-w-[34px] items-center justify-center rounded-xl border border-white/10 bg-[#0D0D12]/80 px-1.5 font-display text-xs font-bold text-white"
                    >
                      {spot.vibe_score}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleBookmark(spot.id);
                      }}
                      title={spot.is_bookmarked ? 'Remove bookmark' : 'Save spot'}
                      className={`flex h-7 w-7 items-center justify-center rounded-xl border transition ${
                        spot.is_bookmarked
                          ? 'border-[#FB7185]/45 bg-[#FB7185]/20 text-[#FB7185]'
                          : 'border-white/10 bg-white/[0.03] text-zinc-500 hover:border-white/25 hover:text-zinc-200'
                      }`}
                    >
                      <Bookmark
                        className="h-3.5 w-3.5"
                        fill={spot.is_bookmarked ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>
                </div>

                {/* Tags */}
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {spot.vibe_tags.slice(0, 3).map((tag) => {
                    const meta = VIBE_TAG_META[tag];
                    return (
                      <span
                        key={tag}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.bg} ${meta.border} ${meta.text}`}
                      >
                        <span>{meta.emoji}</span>
                        <span>{meta.short}</span>
                      </span>
                    );
                  })}
                </div>

                {/* Latest live pulse note */}
                {spot.latest_note && (
                  <p className="mt-2.5 line-clamp-1 rounded-xl border border-white/[0.05] bg-[#0D0D12]/55 px-2.5 py-1.5 text-[11px] text-zinc-300">
                    <span className="mr-1.5 text-zinc-500">
                      {timeAgo(spot.latest_checkin_at)}:
                    </span>
                    “{spot.latest_note}”
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
