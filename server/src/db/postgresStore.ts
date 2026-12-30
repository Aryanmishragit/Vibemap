import pg from 'pg';
import { computeVibeScore } from '../vibeScore.js';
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

const { Pool } = pg;

interface SpotRow {
  id: string;
  created_by: string | null;
  creator_username: string | null;
  name: string;
  description: string | null;
  vibe_tags: string[];
  price_tier: string;
  lat: number;
  lng: number;
  distance_meters: number | null;
  vibe_score: number;
  created_at: Date | string;
  latest_crowd_status: string | null;
  latest_note: string | null;
  latest_checkin_at: Date | string | null;
  checkin_count_24h: string | number | null;
  is_bookmarked: boolean | null;
}

const SPOT_SELECT_FIELDS = `
  s.id,
  s.created_by,
  u.username AS creator_username,
  s.name,
  s.description,
  s.vibe_tags,
  s.price_tier,
  ST_Y(s.location::geometry) AS lat,
  ST_X(s.location::geometry) AS lng,
  s.vibe_score,
  s.created_at,
  lc.crowd_status AS latest_crowd_status,
  lc.note AS latest_note,
  lc.created_at AS latest_checkin_at,
  COALESCE(cnt.total_24h, 0) AS checkin_count_24h
`;

function mapSpotRow(row: SpotRow): SpotDTO {
  const createdAt =
    row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at);
  const latestCheckinAt = row.latest_checkin_at
    ? row.latest_checkin_at instanceof Date
      ? row.latest_checkin_at.toISOString()
      : String(row.latest_checkin_at)
    : null;

  const recentSynthetic: CheckinRecord[] =
    row.latest_crowd_status && latestCheckinAt
      ? [
          {
            id: 'latest',
            spot_id: row.id,
            user_id: null,
            crowd_status: row.latest_crowd_status as CrowdStatus,
            note: row.latest_note,
            created_at: latestCheckinAt,
          },
        ]
      : [];

  const { score, breakdown } = computeVibeScore({
    vibe_tags: row.vibe_tags as VibeTag[],
    price_tier: row.price_tier as PriceTier,
    recentCheckins: recentSynthetic,
  });

  return {
    id: row.id,
    created_by: row.created_by,
    creator_username: row.creator_username ?? 'community',
    name: row.name,
    description: row.description,
    vibe_tags: row.vibe_tags as VibeTag[],
    price_tier: row.price_tier as PriceTier,
    lat: Number(row.lat),
    lng: Number(row.lng),
    distance_meters:
      row.distance_meters !== null && row.distance_meters !== undefined
        ? Math.round(Number(row.distance_meters))
        : undefined,
    vibe_score: score,
    vibe_breakdown: breakdown,
    latest_crowd_status: (row.latest_crowd_status as CrowdStatus) ?? null,
    latest_note: row.latest_note,
    latest_checkin_at: latestCheckinAt,
    checkin_count_24h: Number(row.checkin_count_24h ?? 0),
    is_bookmarked: Boolean(row.is_bookmarked),
    created_at: createdAt,
  };
}

export class PostgresVibeMapStore implements VibeMapStore {
  public readonly mode = 'postgis' as const;
  private pool: pg.Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({ connectionString: databaseUrl });
  }

  async init(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const res = await this.pool.query<UserRecord>(
      `SELECT id, username, email, password_hash, created_at
       FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email.trim()]
    );
    return res.rows[0] ?? null;
  }

  async findUserByUsername(username: string): Promise<UserRecord | null> {
    const res = await this.pool.query<UserRecord>(
      `SELECT id, username, email, password_hash, created_at
       FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username.trim()]
    );
    return res.rows[0] ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const res = await this.pool.query<UserRecord>(
      `SELECT id, username, email, password_hash, created_at
       FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }

  async createUser(username: string, email: string, passwordHash: string): Promise<PublicUser> {
    const res = await this.pool.query<PublicUser>(
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email, created_at`,
      [username.trim(), email.trim().toLowerCase(), passwordHash]
    );
    return res.rows[0];
  }

  async getNearbySpots(query: NearbyQuery): Promise<SpotDTO[]> {
    const params: unknown[] = [];
    const conditions: string[] = [];

    const hasCoords =
      typeof query.lat === 'number' &&
      Number.isFinite(query.lat) &&
      typeof query.lng === 'number' &&
      Number.isFinite(query.lng);

    let distanceExpr = 'NULL::double precision AS distance_meters';
    let orderBy = 's.vibe_score DESC';

    if (hasCoords) {
      params.push(query.lng, query.lat);
      const pointExpr = `ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography`;
      distanceExpr = `ST_Distance(s.location, ${pointExpr}) AS distance_meters`;
      orderBy = 'distance_meters ASC';

      if (typeof query.radiusMeters === 'number' && query.radiusMeters > 0) {
        params.push(query.radiusMeters);
        conditions.push(`ST_DWithin(s.location, ${pointExpr}, $${params.length})`);
      }
    }

    if (query.tag) {
      params.push(query.tag);
      conditions.push(`$${params.length} = ANY(s.vibe_tags)`);
    }

    let bookmarkExpr = 'FALSE AS is_bookmarked';
    if (query.viewerId) {
      params.push(query.viewerId);
      bookmarkExpr = `EXISTS (
        SELECT 1 FROM bookmarks b
        WHERE b.spot_id = s.id AND b.user_id = $${params.length}
      ) AS is_bookmarked`;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT
        ${SPOT_SELECT_FIELDS},
        ${distanceExpr},
        ${bookmarkExpr}
      FROM spots s
      LEFT JOIN users u ON u.id = s.created_by
      LEFT JOIN LATERAL (
        SELECT crowd_status, note, created_at
        FROM checkins c
        WHERE c.spot_id = s.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) lc ON TRUE
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS total_24h
        FROM checkins c
        WHERE c.spot_id = s.id
          AND c.created_at >= NOW() - INTERVAL '24 hours'
      ) cnt ON TRUE
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT 150
    `;

    const res = await this.pool.query<SpotRow>(sql, params);
    return res.rows.map(mapSpotRow);
  }

  async getSpotById(spotId: string, viewerId?: string | null): Promise<SpotDetailDTO | null> {
    const params: unknown[] = [spotId];
    let bookmarkExpr = 'FALSE AS is_bookmarked';
    if (viewerId) {
      params.push(viewerId);
      bookmarkExpr = `EXISTS (
        SELECT 1 FROM bookmarks b
        WHERE b.spot_id = s.id AND b.user_id = $2
      ) AS is_bookmarked`;
    }

    const res = await this.pool.query<SpotRow>(
      `
      SELECT
        ${SPOT_SELECT_FIELDS},
        NULL::double precision AS distance_meters,
        ${bookmarkExpr}
      FROM spots s
      LEFT JOIN users u ON u.id = s.created_by
      LEFT JOIN LATERAL (
        SELECT crowd_status, note, created_at
        FROM checkins c
        WHERE c.spot_id = s.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) lc ON TRUE
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS total_24h
        FROM checkins c
        WHERE c.spot_id = s.id
          AND c.created_at >= NOW() - INTERVAL '24 hours'
      ) cnt ON TRUE
      WHERE s.id = $1
      LIMIT 1
      `,
      params
    );

    if (res.rows.length === 0) return null;
    const base = mapSpotRow(res.rows[0]);
    const recentCheckins = await this.getRecentCheckins(spotId, 20);
    return { ...base, recent_checkins: recentCheckins };
  }

  async createSpot(input: CreateSpotInput): Promise<SpotDTO> {
    const res = await this.pool.query<{ id: string }>(
      `
      INSERT INTO spots (created_by, name, description, vibe_tags, price_tier, location, vibe_score)
      VALUES ($1, $2, $3, $4, $5, ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography, $8)
      RETURNING id
      `,
      [
        input.created_by,
        input.name,
        input.description ?? null,
        input.vibe_tags,
        input.price_tier,
        input.lng,
        input.lat,
        input.vibe_score,
      ]
    );
    const created = await this.getSpotById(res.rows[0].id, input.created_by);
    if (!created) throw new Error('Failed to load created spot');
    return created;
  }

  async deleteSpot(
    spotId: string,
    requesterId: string
  ): Promise<'deleted' | 'not_found' | 'forbidden'> {
    const existing = await this.pool.query<{ created_by: string | null }>(
      'SELECT created_by FROM spots WHERE id = $1 LIMIT 1',
      [spotId]
    );
    if (existing.rows.length === 0) return 'not_found';
    if (existing.rows[0].created_by !== requesterId) return 'forbidden';

    await this.pool.query('DELETE FROM spots WHERE id = $1', [spotId]);
    return 'deleted';
  }

  async addCheckin(
    input: CreateCheckinInput
  ): Promise<{ checkin: CheckinRecord; spot: SpotDTO }> {
    const res = await this.pool.query<CheckinRecord>(
      `
      WITH inserted AS (
        INSERT INTO checkins (spot_id, user_id, crowd_status, note)
        VALUES ($1, $2, $3, $4)
        RETURNING id, spot_id, user_id, crowd_status, note, created_at
      )
      SELECT i.*, u.username
      FROM inserted i
      LEFT JOIN users u ON u.id = i.user_id
      `,
      [input.spot_id, input.user_id, input.crowd_status, input.note?.trim() || null]
    );
    const row = res.rows[0];
    const spot = await this.getSpotById(input.spot_id, input.user_id);
    if (!spot) throw new Error('Spot not found');

    await this.updateSpotScore(input.spot_id, spot.vibe_score);

    return {
      checkin: {
        ...row,
        created_at:
          (row.created_at as unknown) instanceof Date
            ? (row.created_at as unknown as Date).toISOString()
            : String(row.created_at),
      },
      spot,
    };
  }

  async toggleBookmark(
    userId: string,
    spotId: string
  ): Promise<{ bookmarked: boolean } | null> {
    const exists = await this.pool.query('SELECT 1 FROM spots WHERE id = $1 LIMIT 1', [spotId]);
    if (exists.rows.length === 0) return null;

    const deleted = await this.pool.query(
      'DELETE FROM bookmarks WHERE user_id = $1 AND spot_id = $2 RETURNING spot_id',
      [userId, spotId]
    );
    if (deleted.rowCount && deleted.rowCount > 0) {
      return { bookmarked: false };
    }

    await this.pool.query(
      'INSERT INTO bookmarks (user_id, spot_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, spotId]
    );
    return { bookmarked: true };
  }

  async getBookmarkedSpots(userId: string): Promise<SpotDTO[]> {
    const res = await this.pool.query<SpotRow>(
      `
      SELECT
        ${SPOT_SELECT_FIELDS},
        NULL::double precision AS distance_meters,
        TRUE AS is_bookmarked
      FROM bookmarks b
      INNER JOIN spots s ON s.id = b.spot_id
      LEFT JOIN users u ON u.id = s.created_by
      LEFT JOIN LATERAL (
        SELECT crowd_status, note, created_at
        FROM checkins c
        WHERE c.spot_id = s.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) lc ON TRUE
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS total_24h
        FROM checkins c
        WHERE c.spot_id = s.id
          AND c.created_at >= NOW() - INTERVAL '24 hours'
      ) cnt ON TRUE
      WHERE b.user_id = $1
      ORDER BY b.created_at DESC
      `,
      [userId]
    );
    return res.rows.map(mapSpotRow);
  }

  async getUserSpots(userId: string): Promise<SpotDTO[]> {
    const res = await this.pool.query<SpotRow>(
      `
      SELECT
        ${SPOT_SELECT_FIELDS},
        NULL::double precision AS distance_meters,
        EXISTS (
          SELECT 1 FROM bookmarks b
          WHERE b.spot_id = s.id AND b.user_id = $1
        ) AS is_bookmarked
      FROM spots s
      LEFT JOIN users u ON u.id = s.created_by
      LEFT JOIN LATERAL (
        SELECT crowd_status, note, created_at
        FROM checkins c
        WHERE c.spot_id = s.id
        ORDER BY c.created_at DESC
        LIMIT 1
      ) lc ON TRUE
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS total_24h
        FROM checkins c
        WHERE c.spot_id = s.id
          AND c.created_at >= NOW() - INTERVAL '24 hours'
      ) cnt ON TRUE
      WHERE s.created_by = $1
      ORDER BY s.created_at DESC
      `,
      [userId]
    );
    return res.rows.map(mapSpotRow);
  }

  async getRecentCheckins(spotId: string, limit = 20): Promise<CheckinRecord[]> {
    const res = await this.pool.query<CheckinRecord>(
      `
      SELECT c.id, c.spot_id, c.user_id, u.username, c.crowd_status, c.note, c.created_at
      FROM checkins c
      LEFT JOIN users u ON u.id = c.user_id
      WHERE c.spot_id = $1
      ORDER BY c.created_at DESC
      LIMIT $2
      `,
      [spotId, limit]
    );
    return res.rows.map((r) => ({
      ...r,
      username: r.username ?? 'explorer',
      created_at:
        (r.created_at as unknown) instanceof Date
          ? (r.created_at as unknown as Date).toISOString()
          : String(r.created_at),
    }));
  }

  async updateSpotScore(spotId: string, score: number): Promise<void> {
    await this.pool.query('UPDATE spots SET vibe_score = $2 WHERE id = $1', [spotId, score]);
  }
}
