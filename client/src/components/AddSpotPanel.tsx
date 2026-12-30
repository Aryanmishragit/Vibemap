import { useState } from 'react';
import { Crosshair, MapPin, Sparkles, X } from 'lucide-react';
import { ALL_VIBE_TAGS, PRICE_META, VIBE_TAG_META } from '../constants';
import type { PriceTier, VibeTag } from '../types';

interface AddSpotPanelProps {
  draftCoords: { lat: number; lng: number } | null;
  onUseCurrentCenter: () => void;
  onCancel: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    vibe_tags: VibeTag[];
    price_tier: PriceTier;
    lat: number;
    lng: number;
  }) => Promise<void>;
}

export function AddSpotPanel({
  draftCoords,
  onUseCurrentCenter,
  onCancel,
  onSubmit,
}: AddSpotPanelProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTags, setSelectedTags] = useState<VibeTag[]>(['sunset']);
  const [priceTier, setPriceTier] = useState<PriceTier>('Free');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleTag(tag: VibeTag) {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((t) => t !== tag) : prev;
      }
      if (prev.length >= 4) return prev;
      return [...prev, tag];
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draftCoords) {
      setError('Tap anywhere on the map first to drop your pin.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Give your aesthetic spot a short name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        vibe_tags: selectedTags,
        price_tier: priceTier,
        lat: draftCoords.lat,
        lng: draftCoords.lng,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not pin spot');
      setSaving(false);
    }
  }

  return (
    <aside className="glass-panel absolute bottom-4 right-4 top-[128px] z-[550] flex w-[350px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border-[#FB7185]/35 shadow-[0_24px_75px_rgba(0,0,0,0.75)]">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FB7185]/20 text-[#FB7185]">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">Drop a Vibe Pin</h2>
            <p className="text-[11px] text-zinc-400">Click anywhere on the map</p>
          </div>
        </div>
        <button
          onClick={onCancel}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="vibe-scroll flex-1 space-y-4 overflow-y-auto p-5">
        {/* Coordinate selector status */}
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0D0D12]/65 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Crosshair
              className={`h-4 w-4 ${draftCoords ? 'text-[#34D399]' : 'text-[#FB7185] animate-pulse'}`}
            />
            <div className="text-[11px]">
              {draftCoords ? (
                <span className="font-mono text-zinc-200">
                  {draftCoords.lat.toFixed(4)}, {draftCoords.lng.toFixed(4)}
                </span>
              ) : (
                <span className="text-[#FB7185]">Tap map to pick location</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onUseCurrentCenter}
            className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            Use center
          </button>
        </div>

        {/* Name */}
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Spot Name
          </label>
          <input
            type="text"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Secret Rooftop Chai Point"
            className="w-full rounded-xl border border-white/10 bg-[#0D0D12]/80 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#FB7185]/60"
          />
        </div>

        {/* Short Caption */}
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Short Caption
          </label>
          <textarea
            rows={3}
            maxLength={280}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's the vibe? Seating, music, lighting, best time..."
            className="w-full resize-none rounded-xl border border-white/10 bg-[#0D0D12]/80 px-3.5 py-2.5 text-xs leading-relaxed text-white placeholder-zinc-500 outline-none transition focus:border-[#A855F7]/60"
          />
        </div>

        {/* Vibe Tags */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Vibe Tags
            </label>
            <span className="text-[10px] text-zinc-500">{selectedTags.length}/4</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_VIBE_TAGS.map((tag) => {
              const meta = VIBE_TAG_META[tag];
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? `${meta.bg} ${meta.border} ${meta.text}`
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-zinc-200'
                  }`}
                >
                  <span>{meta.emoji}</span>
                  <span>{meta.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Price Tier */}
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Price Tier
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['Free', 'Low', 'Mid'] as PriceTier[]).map((tier) => {
              const active = priceTier === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setPriceTier(tier)}
                  className={`rounded-xl border px-2 py-2 text-center transition ${
                    active
                      ? 'border-[#34D399]/55 bg-[#34D399]/15 text-[#34D399]'
                      : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{PRICE_META[tier].symbol}</div>
                  <div className="text-[10px] opacity-80">{PRICE_META[tier].hint}</div>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#FB7185] to-[#FBBF24] py-3 font-display text-sm font-bold text-[#0D0D12] shadow-glow-coral transition hover:opacity-95 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {saving ? 'Dropping Pin...' : 'Pin Spot Live'}
        </button>
      </form>
    </aside>
  );
}
