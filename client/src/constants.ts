import type { CrowdStatus, PriceTier, RadarHub, Spot, VibeTag } from './types';

export const VIBE_TAG_META: Record<
  VibeTag,
  {
    label: string;
    short: string;
    emoji: string;
    hex: string;
    bg: string;
    border: string;
    text: string;
  }
> = {
  sunset: {
    label: 'Sunset',
    short: 'Sunset',
    emoji: '🌅',
    hex: '#FB7185',
    bg: 'bg-[#FB7185]/15',
    border: 'border-[#FB7185]/40',
    text: 'text-[#FB7185]',
  },
  study: {
    label: 'Study / Lo-Fi',
    short: 'Study',
    emoji: '🎧',
    hex: '#A855F7',
    bg: 'bg-[#A855F7]/15',
    border: 'border-[#A855F7]/40',
    text: 'text-[#C084FC]',
  },
  cafe: {
    label: 'Cafe',
    short: 'Cafe',
    emoji: '☕',
    hex: '#A855F7',
    bg: 'bg-[#A855F7]/15',
    border: 'border-[#A855F7]/35',
    text: 'text-[#D8B4FE]',
  },
  'photo-op': {
    label: 'Photo-Op',
    short: 'Photo-Op',
    emoji: '📸',
    hex: '#FB7185',
    bg: 'bg-[#FB7185]/15',
    border: 'border-[#FB7185]/35',
    text: 'text-[#FDA4AF]',
  },
  'broke-friendly': {
    label: 'Broke-Friendly',
    short: 'Broke-Friendly',
    emoji: '🪙',
    hex: '#34D399',
    bg: 'bg-[#34D399]/15',
    border: 'border-[#34D399]/40',
    text: 'text-[#34D399]',
  },
  'late-night': {
    label: 'Late-Night',
    short: 'Late-Night',
    emoji: '🌙',
    hex: '#FBBF24',
    bg: 'bg-[#FBBF24]/15',
    border: 'border-[#FBBF24]/40',
    text: 'text-[#FBBF24]',
  },
};

export const ALL_VIBE_TAGS: VibeTag[] = [
  'sunset',
  'study',
  'cafe',
  'photo-op',
  'broke-friendly',
  'late-night',
];

export const CROWD_META: Record<
  CrowdStatus,
  {
    label: string;
    short: string;
    description: string;
    hex: string;
    glow: string;
    glowSoft: string;
    pillClass: string;
    accent: 'mint' | 'purple' | 'amber';
  }
> = {
  chill: {
    label: 'Chill / Empty',
    short: 'Chill',
    description: 'Calm vibes, easy seating',
    hex: '#34D399',
    glow: 'rgba(52, 211, 153, 0.78)',
    glowSoft: 'rgba(52, 211, 153, 0.32)',
    pillClass: 'bg-[#34D399]/15 text-[#34D399] border-[#34D399]/40',
    accent: 'mint',
  },
  moderate: {
    label: 'Good Buzz',
    short: 'Moderate',
    description: 'Lively without chaos',
    hex: '#A855F7',
    glow: 'rgba(168, 85, 247, 0.78)',
    glowSoft: 'rgba(168, 85, 247, 0.34)',
    pillClass: 'bg-[#A855F7]/15 text-[#C084FC] border-[#A855F7]/40',
    accent: 'purple',
  },
  peak: {
    label: 'Peak Vibe Right Now',
    short: 'Peak Now',
    description: 'Full energy & happening',
    hex: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.85)',
    glowSoft: 'rgba(251, 191, 36, 0.36)',
    pillClass: 'bg-[#FBBF24]/15 text-[#FBBF24] border-[#FBBF24]/45',
    accent: 'amber',
  },
};

export const PRICE_META: Record<PriceTier, { label: string; symbol: string; hint: string }> = {
  Free: { label: 'Free', symbol: 'Free', hint: '₹0 entry' },
  Low: { label: '₹', symbol: '₹', hint: 'Under ₹200' },
  Mid: { label: '₹₹', symbol: '₹₹', hint: '₹200 – ₹600' },
};

export const RADIUS_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 2000, label: '2 km' },
  { value: 5000, label: '5 km' },
  { value: 10000, label: '10 km' },
  { value: 0, label: 'All City' },
];

export const RADAR_HUBS: RadarHub[] = [
  {
    id: 'navi-mumbai',
    label: 'Navi Mumbai',
    subtitle: 'Seawoods · Nerul · Vashi',
    lat: 19.035,
    lng: 73.018,
    zoom: 13,
  },
  {
    id: 'bandra',
    label: 'Bandra',
    subtitle: 'Carter Road · Pali Hill',
    lat: 19.066,
    lng: 72.828,
    zoom: 13,
  },
  {
    id: 'south-mumbai',
    label: 'South Mumbai',
    subtitle: 'Marine Drive · Kala Ghoda',
    lat: 18.936,
    lng: 72.828,
    zoom: 13,
  },
];

export function getPinColor(spot: Spot): {
  hex: string;
  glow: string;
  glowSoft: string;
  fastPulse: boolean;
} {
  if (spot.latest_crowd_status) {
    const meta = CROWD_META[spot.latest_crowd_status];
    return {
      hex: meta.hex,
      glow: meta.glow,
      glowSoft: meta.glowSoft,
      fastPulse: spot.latest_crowd_status === 'peak',
    };
  }
  const primaryTag = spot.vibe_tags[0];
  const hex = primaryTag ? VIBE_TAG_META[primaryTag].hex : '#A855F7';
  const glow =
    hex === '#FB7185'
      ? 'rgba(251, 113, 133, 0.72)'
      : hex === '#34D399'
      ? 'rgba(52, 211, 153, 0.72)'
      : hex === '#FBBF24'
      ? 'rgba(251, 191, 36, 0.75)'
      : 'rgba(168, 85, 247, 0.72)';
  return { hex, glow, glowSoft: glow.replace(/0\.\d+\)$/, '0.26)'), fastPulse: false };
}

export function formatDistance(meters?: number): string | null {
  if (meters === undefined || meters === null) return null;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
