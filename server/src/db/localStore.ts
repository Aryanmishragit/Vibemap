import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { computeVibeScore, haversineMeters } from '../vibeScore.js';
import type {
  CheckinRecord,
  CreateCheckinInput,
  CreateSpotInput,
  CrowdStatus,
  NearbyQuery,
  PriceTier,
  PublicUser,
  SpotDetailDTO,
  SpotDTO,
  UserRecord,
  VibeMapStore,
  VibeTag,
} from '../types.js';

interface BookmarkRecord {
  user_id: string;
  spot_id: string;
  created_at: string;
}

interface RawSpot {
  id: string;
  created_by: string | null;
  name: string;
  description: string | null;
  vibe_tags: VibeTag[];
  price_tier: PriceTier;
  lat: number;
  lng: number;
  vibe_score: number;
  created_at: string;
}

interface LocalData {
  users: UserRecord[];
  spots: RawSpot[];
  checkins: CheckinRecord[];
  bookmarks: BookmarkRecord[];
}

const DATA_FILE = path.resolve(process.cwd(), 'data', 'vibemap-local.json');

function toPublicUser(u: UserRecord): PublicUser {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    created_at: u.created_at,
  };
}

function buildSeedData(): LocalData {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60 * 1000).toISOString();

  const demoUsers: UserRecord[] = [
    {
      id: '00000000-0000-4000-8000-000000000001',
      username: 'aarav.vibes',
      email: 'aarav@vibemap.demo',
      password_hash: bcrypt.hashSync('vibemap123', 10),
      created_at: minsAgo(60 * 24 * 12),
    },
    {
      id: '00000000-0000-4000-8000-000000000002',
      username: 'meera.lens',
      email: 'meera@vibemap.demo',
      password_hash: bcrypt.hashSync('vibemap123', 10),
      created_at: minsAgo(60 * 24 * 10),
    },
  ];

  const spots: RawSpot[] = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      created_by: demoUsers[0].id,
      name: 'Jewel of Navi Mumbai',
      description:
        'Palm-lined sunset loop with reflection water, cool breeze, and zero entry fee. Peak golden hour magic.',
      vibe_tags: ['sunset', 'photo-op', 'broke-friendly'],
      price_tier: 'Free',
      lat: 19.0181,
      lng: 73.0124,
      vibe_score: 94,
      created_at: minsAgo(60 * 24 * 8),
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      created_by: demoUsers[1].id,
      name: 'Seawoods Lake Promenade',
      description:
        'Quiet benches, calm skyline reflections, and low-key evening walk energy right near Seawoods.',
      vibe_tags: ['sunset', 'broke-friendly', 'photo-op'],
      price_tier: 'Free',
      lat: 19.0209,
      lng: 73.0176,
      vibe_score: 88,
      created_at: minsAgo(60 * 24 * 7),
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      created_by: demoUsers[0].id,
      name: 'Vashi Mini Seashore',
      description:
        'Open waterfront deck facing the distant Mumbai skyline. Ideal for late-night chai runs and deep talks.',
      vibe_tags: ['late-night', 'sunset', 'broke-friendly'],
      price_tier: 'Free',
      lat: 19.0764,
      lng: 72.9896,
      vibe_score: 87,
      created_at: minsAgo(60 * 24 * 6),
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      created_by: demoUsers[1].id,
      name: 'Blue Tokai — Palm Beach Corner',
      description:
        'Dark wood tables, strong Wi-Fi, lo-fi playlists, and cold brew built for late assignment sprints.',
      vibe_tags: ['study', 'cafe', 'photo-op'],
      price_tier: 'Mid',
      lat: 19.0637,
      lng: 73.0152,
      vibe_score: 90,
      created_at: minsAgo(60 * 24 * 6),
    },
    {
      id: '11111111-1111-4111-8111-111111111105',
      created_by: demoUsers[0].id,
      name: 'Parsik Hill Viewpoint',
      description:
        'Elevated ridge overlooking the entire Navi Mumbai grid. Unreal violet-sky frames right after dusk.',
      vibe_tags: ['sunset', 'photo-op', 'late-night'],
      price_tier: 'Free',
      lat: 19.0352,
      lng: 73.0319,
      vibe_score: 92,
      created_at: minsAgo(60 * 24 * 5),
    },
    {
      id: '11111111-1111-4111-8111-111111111106',
      created_by: demoUsers[0].id,
      name: 'Nerul Late-Night Tapri',
      description:
        'Crisp bun maska, cutting chai, and post-lecture squad debates under warm sodium streetlamps.',
      vibe_tags: ['late-night', 'broke-friendly', 'cafe'],
      price_tier: 'Low',
      lat: 19.0338,
      lng: 73.0171,
      vibe_score: 85,
      created_at: minsAgo(60 * 24 * 5),
    },
    {
      id: '11111111-1111-4111-8111-111111111107',
      created_by: demoUsers[1].id,
      name: 'Kharghar Central Park Steps',
      description:
        'Wide amphitheatre stairs, leafy reading corners, and crisp evening wind far from city honking.',
      vibe_tags: ['study', 'sunset', 'broke-friendly'],
      price_tier: 'Free',
      lat: 19.0472,
      lng: 73.0653,
      vibe_score: 86,
      created_at: minsAgo(60 * 24 * 4),
    },
    {
      id: '11111111-1111-4111-8111-111111111108',
      created_by: demoUsers[1].id,
      name: 'Palm Beach Mangrove Deck',
      description:
        'Minimalist boardwalk tucked by the creek—super quiet weekday mornings for journaling or solo coffee.',
      vibe_tags: ['study', 'broke-friendly', 'photo-op'],
      price_tier: 'Free',
      lat: 19.0419,
      lng: 73.0058,
      vibe_score: 84,
      created_at: minsAgo(60 * 24 * 3),
    },
    {
      id: '11111111-1111-4111-8111-111111111109',
      created_by: demoUsers[0].id,
      name: 'DY Patil Campus Brew Spot',
      description:
        'Student hangout pocket for iced lattes, group project slides, and loud Spotify queue battles.',
      vibe_tags: ['study', 'cafe', 'broke-friendly'],
      price_tier: 'Low',
      lat: 19.0436,
      lng: 73.0258,
      vibe_score: 82,
      created_at: minsAgo(60 * 24 * 3),
    },
    {
      id: '11111111-1111-4111-8111-111111111110',
      created_by: demoUsers[1].id,
      name: 'Marine Drive Tetrapods',
      description:
        'The OG Queen’s Necklace horizon. Crashing waves, amber arc reflection, and midnight breeze therapy.',
      vibe_tags: ['sunset', 'late-night', 'broke-friendly', 'photo-op'],
      price_tier: 'Free',
      lat: 18.9432,
      lng: 72.8235,
      vibe_score: 96,
      created_at: minsAgo(60 * 24 * 9),
    },
    {
      id: '11111111-1111-4111-8111-111111111111',
      created_by: demoUsers[0].id,
      name: 'Carter Road Promenade',
      description:
        'Golden-hour Bandra coastal strip with iced coffees, acoustic buskers, and unbeatable street energy.',
      vibe_tags: ['sunset', 'cafe', 'photo-op', 'late-night'],
      price_tier: 'Low',
      lat: 19.0695,
      lng: 72.8221,
      vibe_score: 91,
      created_at: minsAgo(60 * 24 * 8),
    },
    {
      id: '11111111-1111-4111-8111-111111111112',
      created_by: demoUsers[1].id,
      name: 'Kala Ghoda Reading Roost',
      description:
        'Warm amber corners, vintage arches, and calm laptop-friendly energy tucked in South Mumbai.',
      vibe_tags: ['study', 'cafe', 'photo-op'],
      price_tier: 'Mid',
      lat: 18.9281,
      lng: 72.8321,
      vibe_score: 89,
      created_at: minsAgo(60 * 24 * 7),
    },
  ];

  const checkins: CheckinRecord[] = [
    {
      id: '22222222-2222-4222-8222-222222222201',
      spot_id: spots[0].id,
      user_id: demoUsers[1].id,
      crowd_status: 'peak',
      note: 'Pink-gold sky hitting the lake right now — zero filter needed!',
      created_at: minsAgo(18),
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      spot_id: spots[1].id,
      user_id: demoUsers[0].id,
      crowd_status: 'chill',
      note: 'Super breezy, plenty of empty benches near the south edge.',
      created_at: minsAgo(42),
    },
    {
      id: '22222222-2222-4222-8222-222222222203',
      spot_id: spots[3].id,
      user_id: demoUsers[1].id,
      crowd_status: 'moderate',
      note: 'Two window power sockets open and lo-fi playlist is hitting.',
      created_at: minsAgo(35),
    },
    {
      id: '22222222-2222-4222-8222-222222222204',
      spot_id: spots[4].id,
      user_id: demoUsers[0].id,
      crowd_status: 'chill',
      note: 'Cool fog rolling over the ridge. Bring headphones.',
      created_at: minsAgo(90),
    },
    {
      id: '22222222-2222-4222-8222-222222222205',
      spot_id: spots[5].id,
      user_id: demoUsers[0].id,
      crowd_status: 'peak',
      note: 'Fresh batch of ginger chai + bun maska just landed.',
      created_at: minsAgo(24),
    },
    {
      id: '22222222-2222-4222-8222-222222222206',
      spot_id: spots[9].id,
      user_id: demoUsers[1].id,
      crowd_status: 'peak',
      note: 'High tide spray and unreal twilight glow across the arc!',
      created_at: minsAgo(15),
    },
    {
      id: '22222222-2222-4222-8222-222222222207',
      spot_id: spots[10].id,
      user_id: demoUsers[0].id,
      crowd_status: 'moderate',
      note: 'Acoustic duo jamming near the north end.',
      created_at: minsAgo(55),
    },
    {
      id: '22222222-2222-4222-8222-222222222208',
      spot_id: spots[11].id,
      user_id: demoUsers[1].id,
      crowd_status: 'chill',
      note: 'Peaceful afternoon lighting and fresh pour-over.',
      created_at: minsAgo(68),
    },
  ];

  const bookmarks: BookmarkRecord[] = [
    {
      user_id: demoUsers[0].id,
      spot_id: spots[0].id,
      created_at: minsAgo(120),
    },
    {
      user_id: demoUsers[0].id,
      spot_id: spots[9].id,
      created_at: minsAgo(240),
    },
  ];

  return { users: demoUsers, spots, checkins, bookmarks };
}

export class LocalVibeMapStore implements VibeMapStore {
  public readonly mode = 'local' as const;
  private data: LocalData = { users: [], spots: [], checkins: [], bookmarks: [] };
  private persistChain: Promise<void> = Promise.resolve();

  async init(): Promise<void> {
    try {
      const raw = await fs.readFile(DATA_FILE, 'utf-8');
      this.data = JSON.parse(raw) as LocalData;
    } catch {
      this.data = buildSeedData();
      await this.persist();
    }
  }

  private async persist(): Promise<void> {
    this.persistChain = this.persistChain.then(async () => {
      await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
      await fs.writeFile(DATA_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    });
    return this.persistChain;
  }

  private hydrateSpot(spot: RawSpot, viewerId?: string | null, distanceMeters?: number): SpotDTO {
    const spotCheckins = this.data.checkins
      .filter((c) => c.spot_id === spot.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const checkinCount24h = spotCheckins.filter(
      (c) => new Date(c.created_at).getTime() >= dayAgo
    ).length;

    const latest = spotCheckins[0] ?? null;
    const creator = spot.created_by
      ? this.data.users.find((u) => u.id === spot.created_by)
      : undefined;

    const { score, breakdown } = computeVibeScore({
      vibe_tags: spot.vibe_tags,
      price_tier: spot.price_tier,
      recentCheckins: spotCheckins,
    });

    const isBookmarked = viewerId
      ? this.data.bookmarks.some((b) => b.user_id === viewerId && b.spot_id === spot.id)
      : false;

    return {
      id: spot.id,
      created_by: spot.created_by,
      creator_username: creator?.username ?? 'community',
      name: spot.name,
      description: spot.description,
      vibe_tags: spot.vibe_tags,
      price_tier: spot.price_tier,
      lat: spot.lat,
      lng: spot.lng,
      distance_meters: distanceMeters,
      vibe_score: score,
      vibe_breakdown: breakdown,
      latest_crowd_status: (latest?.crowd_status as CrowdStatus) ?? null,
      latest_note: latest?.note ?? null,
      latest_checkin_at: latest?.created_at ?? null,
      checkin_count_24h: checkinCount24h,
      is_bookmarked: isBookmarked,
      created_at: spot.created_at,
    };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async findUserByUsername(username: string): Promise<UserRecord | null> {
    const normalized = username.trim().toLowerCase();
    return this.data.users.find((u) => u.username.toLowerCase() === normalized) ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.data.users.find((u) => u.id === id) ?? null;
  }

  async createUser(username: string, email: string, passwordHash: string): Promise<PublicUser> {
    const user: UserRecord = {
      id: crypto.randomUUID(),
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password_hash: passwordHash,
      created_at: new Date().toISOString(),
    };
    this.data.users.push(user);
    await this.persist();
    return toPublicUser(user);
  }

  async getNearbySpots(query: NearbyQuery): Promise<SpotDTO[]> {
    const hasCoords =
      typeof query.lat === 'number' &&
      Number.isFinite(query.lat) &&
      typeof query.lng === 'number' &&
      Number.isFinite(query.lng);

    const results: SpotDTO[] = [];
    for (const spot of this.data.spots) {
      if (query.tag && !spot.vibe_tags.includes(query.tag)) continue;

      let distanceMeters: number | undefined;
      if (hasCoords) {
        distanceMeters = haversineMeters(query.lat!, query.lng!, spot.lat, spot.lng);
        if (
          typeof query.radiusMeters === 'number' &&
          query.radiusMeters > 0 &&
          distanceMeters > query.radiusMeters
        ) {
          continue;
        }
      }

      results.push(this.hydrateSpot(spot, query.viewerId, distanceMeters));
    }

    if (hasCoords) {
      results.sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0));
    } else {
      results.sort((a, b) => b.vibe_score - a.vibe_score);
    }

    return results;
  }

  async getSpotById(spotId: string, viewerId?: string | null): Promise<SpotDetailDTO | null> {
    const spot = this.data.spots.find((s) => s.id === spotId);
    if (!spot) return null;

    const base = this.hydrateSpot(spot, viewerId);
    const recentCheckins = await this.getRecentCheckins(spotId, 20);
    return { ...base, recent_checkins: recentCheckins };
  }

  async createSpot(input: CreateSpotInput): Promise<SpotDTO> {
    const raw: RawSpot = {
      id: crypto.randomUUID(),
      created_by: input.created_by,
      name: input.name,
      description: input.description ?? null,
      vibe_tags: input.vibe_tags,
      price_tier: input.price_tier,
      lat: input.lat,
      lng: input.lng,
      vibe_score: input.vibe_score,
      created_at: new Date().toISOString(),
    };
    this.data.spots.push(raw);
    await this.persist();
    return this.hydrateSpot(raw, input.created_by);
  }

  async deleteSpot(
    spotId: string,
    requesterId: string
  ): Promise<'deleted' | 'not_found' | 'forbidden'> {
    const idx = this.data.spots.findIndex((s) => s.id === spotId);
    if (idx === -1) return 'not_found';
    if (this.data.spots[idx].created_by !== requesterId) return 'forbidden';

    this.data.spots.splice(idx, 1);
    this.data.checkins = this.data.checkins.filter((c) => c.spot_id !== spotId);
    this.data.bookmarks = this.data.bookmarks.filter((b) => b.spot_id !== spotId);
    await this.persist();
    return 'deleted';
  }

  async addCheckin(
    input: CreateCheckinInput
  ): Promise<{ checkin: CheckinRecord; spot: SpotDTO }> {
    const spot = this.data.spots.find((s) => s.id === input.spot_id);
    if (!spot) {
      throw new Error('Spot not found');
    }

    const user = this.data.users.find((u) => u.id === input.user_id);
    const record: CheckinRecord = {
      id: crypto.randomUUID(),
      spot_id: input.spot_id,
      user_id: input.user_id,
      username: user?.username ?? 'explorer',
      crowd_status: input.crowd_status,
      note: input.note?.trim() || null,
      created_at: new Date().toISOString(),
    };
    this.data.checkins.push(record);

    const hydrated = this.hydrateSpot(spot, input.user_id);
    spot.vibe_score = hydrated.vibe_score;
    await this.persist();

    return { checkin: record, spot: hydrated };
  }

  async toggleBookmark(
    userId: string,
    spotId: string
  ): Promise<{ bookmarked: boolean } | null> {
    const spotExists = this.data.spots.some((s) => s.id === spotId);
    if (!spotExists) return null;

    const idx = this.data.bookmarks.findIndex(
      (b) => b.user_id === userId && b.spot_id === spotId
    );
    if (idx >= 0) {
      this.data.bookmarks.splice(idx, 1);
      await this.persist();
      return { bookmarked: false };
    }

    this.data.bookmarks.push({
      user_id: userId,
      spot_id: spotId,
      created_at: new Date().toISOString(),
    });
    await this.persist();
    return { bookmarked: true };
  }

  async getBookmarkedSpots(userId: string): Promise<SpotDTO[]> {
    const ids = new Set(
      this.data.bookmarks.filter((b) => b.user_id === userId).map((b) => b.spot_id)
    );
    return this.data.spots
      .filter((s) => ids.has(s.id))
      .map((s) => this.hydrateSpot(s, userId))
      .sort((a, b) => b.vibe_score - a.vibe_score);
  }

  async getUserSpots(userId: string): Promise<SpotDTO[]> {
    return this.data.spots
      .filter((s) => s.created_by === userId)
      .map((s) => this.hydrateSpot(s, userId))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async getRecentCheckins(spotId: string, limit = 20): Promise<CheckinRecord[]> {
    return this.data.checkins
      .filter((c) => c.spot_id === spotId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit)
      .map((c) => ({
        ...c,
        username:
          c.username ??
          (c.user_id
            ? this.data.users.find((u) => u.id === c.user_id)?.username ?? 'explorer'
            : 'explorer'),
      }));
  }

  async updateSpotScore(spotId: string, score: number): Promise<void> {
    const spot = this.data.spots.find((s) => s.id === spotId);
    if (!spot) return;
    spot.vibe_score = score;
    await this.persist();
  }
}
