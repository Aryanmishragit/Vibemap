export type VibeTag =
  | 'sunset'
  | 'study'
  | 'cafe'
  | 'photo-op'
  | 'broke-friendly'
  | 'late-night';

export type PriceTier = 'Free' | 'Low' | 'Mid';
export type CrowdStatus = 'chill' | 'moderate' | 'peak';

export interface User {
  id: string;
  username: string;
  email: string;
  created_at: string;
}

export interface Checkin {
  id: string;
  spot_id: string;
  user_id: string | null;
  username?: string;
  crowd_status: CrowdStatus;
  note: string | null;
  created_at: string;
}

export interface VibeBreakdownItem {
  label: string;
  delta: number;
}

export interface Spot {
  id: string;
  created_by: string | null;
  creator_username?: string | null;
  name: string;
  description: string | null;
  vibe_tags: VibeTag[];
  price_tier: PriceTier;
  lat: number;
  lng: number;
  distance_meters?: number;
  vibe_score: number;
  vibe_breakdown?: VibeBreakdownItem[];
  latest_crowd_status: CrowdStatus | null;
  latest_note: string | null;
  latest_checkin_at: string | null;
  checkin_count_24h: number;
  is_bookmarked?: boolean;
  created_at: string;
}

export interface SpotDetail extends Spot {
  recent_checkins: Checkin[];
}

export interface PulseEvent {
  spotId: string;
  spotName: string;
  crowd_status: CrowdStatus;
  note: string | null;
  username: string;
  created_at: string;
  vibe_score: number;
  vibe_breakdown?: VibeBreakdownItem[];
  checkin_count_24h: number;
  checkin: Checkin;
}

export interface RadarHub {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  zoom: number;
}

export interface ToastNotice {
  id: string;
  title: string;
  message: string;
  accent: 'purple' | 'coral' | 'mint' | 'amber';
  spotId?: string;
}
