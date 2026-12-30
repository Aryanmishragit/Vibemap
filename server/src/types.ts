export type VibeTag =
  | 'sunset'
  | 'study'
  | 'cafe'
  | 'photo-op'
  | 'broke-friendly'
  | 'late-night';

export const ALL_VIBE_TAGS: VibeTag[] = [
  'sunset',
  'study',
  'cafe',
  'photo-op',
  'broke-friendly',
  'late-night',
];

export type PriceTier = 'Free' | 'Low' | 'Mid';
export const ALL_PRICE_TIERS: PriceTier[] = ['Free', 'Low', 'Mid'];

export type CrowdStatus = 'chill' | 'moderate' | 'peak';
export const ALL_CROWD_STATUSES: CrowdStatus[] = ['chill', 'moderate', 'peak'];

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  created_at: string;
}

export interface CheckinRecord {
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

export interface SpotDTO {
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

export interface SpotDetailDTO extends SpotDTO {
  recent_checkins: CheckinRecord[];
}

export interface CreateSpotInput {
  created_by: string;
  name: string;
  description?: string | null;
  vibe_tags: VibeTag[];
  price_tier: PriceTier;
  lat: number;
  lng: number;
  vibe_score: number;
}

export interface CreateCheckinInput {
  spot_id: string;
  user_id: string;
  crowd_status: CrowdStatus;
  note?: string | null;
}

export interface NearbyQuery {
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  tag?: VibeTag;
  viewerId?: string | null;
}

export interface VibeMapStore {
  mode: 'postgis' | 'local';
  init(): Promise<void>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserByUsername(username: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(username: string, email: string, passwordHash: string): Promise<PublicUser>;
  getNearbySpots(query: NearbyQuery): Promise<SpotDTO[]>;
  getSpotById(spotId: string, viewerId?: string | null): Promise<SpotDetailDTO | null>;
  createSpot(input: CreateSpotInput): Promise<SpotDTO>;
  deleteSpot(spotId: string, requesterId: string): Promise<'deleted' | 'not_found' | 'forbidden'>;
  addCheckin(input: CreateCheckinInput): Promise<{ checkin: CheckinRecord; spot: SpotDTO }>;
  toggleBookmark(userId: string, spotId: string): Promise<{ bookmarked: boolean } | null>;
  getBookmarkedSpots(userId: string): Promise<SpotDTO[]>;
  getUserSpots(userId: string): Promise<SpotDTO[]>;
  getRecentCheckins(spotId: string, limit?: number): Promise<CheckinRecord[]>;
  updateSpotScore(spotId: string, score: number): Promise<void>;
}
