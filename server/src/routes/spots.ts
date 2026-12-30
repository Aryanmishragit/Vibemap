import { Router } from 'express';
import { z } from 'zod';
import type { Server as SocketIOServer } from 'socket.io';
import { optionalAuth, requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { computeVibeScoreWithOptionalML } from '../vibeScore.js';
import {
  ALL_CROWD_STATUSES,
  ALL_PRICE_TIERS,
  ALL_VIBE_TAGS,
  type VibeMapStore,
  type VibeTag,
} from '../types.js';

const createSpotSchema = z.object({
  name: z.string().trim().min(2, 'Give your spot a name').max(120),
  description: z.string().trim().max(280).optional().nullable(),
  vibe_tags: z
    .array(z.enum(ALL_VIBE_TAGS as [VibeTag, ...VibeTag[]]))
    .min(1, 'Pick at least one vibe tag')
    .max(4, 'Pick up to 4 vibe tags'),
  price_tier: z.enum(ALL_PRICE_TIERS as ['Free', 'Low', 'Mid']).default('Free'),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

const checkinSchema = z.object({
  crowd_status: z.enum(ALL_CROWD_STATUSES as ['chill', 'moderate', 'peak']),
  note: z.string().trim().max(140, 'Pulse note must be 140 chars or less').optional().nullable(),
});

export function createSpotsRouter(
  store: VibeMapStore,
  io: SocketIOServer,
  mlServiceUrl?: string
): Router {
  const router = Router();

  // GET /api/spots/nearby?lat=19.07&lng=72.99&radius=5000&tag=sunset
  router.get('/nearby', optionalAuth, async (req: AuthedRequest, res) => {
    try {
      const latRaw = req.query.lat;
      const lngRaw = req.query.lng;
      const radiusRaw = req.query.radius;
      const tagRaw = req.query.tag;

      const lat = typeof latRaw === 'string' && latRaw !== '' ? Number(latRaw) : undefined;
      const lng = typeof lngRaw === 'string' && lngRaw !== '' ? Number(lngRaw) : undefined;
      const radius =
        typeof radiusRaw === 'string' && radiusRaw !== '' ? Number(radiusRaw) : undefined;

      if ((lat !== undefined && !Number.isFinite(lat)) || (lng !== undefined && !Number.isFinite(lng))) {
        res.status(400).json({ error: 'Invalid lat/lng coordinates' });
        return;
      }

      if (radius !== undefined && (!Number.isFinite(radius) || radius < 0)) {
        res.status(400).json({ error: 'Invalid radius value' });
        return;
      }

      let tag: VibeTag | undefined;
      if (typeof tagRaw === 'string' && tagRaw.trim() !== '' && tagRaw !== 'all') {
        const normalized = tagRaw.trim().toLowerCase() as VibeTag;
        if (!ALL_VIBE_TAGS.includes(normalized)) {
          res.status(400).json({ error: `Unknown vibe tag: ${tagRaw}` });
          return;
        }
        tag = normalized;
      }

      const spots = await store.getNearbySpots({
        lat,
        lng,
        radiusMeters: radius,
        tag,
        viewerId: req.user?.userId ?? null,
      });

      res.json({
        spots,
        meta: {
          count: spots.length,
          storage_mode: store.mode,
          radius_meters: radius ?? null,
          tag: tag ?? null,
        },
      });
    } catch (err) {
      console.error('Nearby spots error:', err);
      res.status(500).json({ error: 'Failed to load nearby spots' });
    }
  });

  // GET /api/spots/bookmarks (authenticated user's saved spots)
  router.get('/bookmarks', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const spots = await store.getBookmarkedSpots(req.user!.userId);
      res.json({ spots });
    } catch (err) {
      console.error('Bookmarks error:', err);
      res.status(500).json({ error: 'Failed to load bookmarks' });
    }
  });

  // GET /api/spots/mine (spots pinned by authenticated user)
  router.get('/mine', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const spots = await store.getUserSpots(req.user!.userId);
      res.json({ spots });
    } catch (err) {
      console.error('User spots error:', err);
      res.status(500).json({ error: 'Failed to load your spots' });
    }
  });

  // POST /api/spots
  router.post('/', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = createSpotSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid spot payload',
      });
      return;
    }

    try {
      const { score } = await computeVibeScoreWithOptionalML(
        {
          vibe_tags: parsed.data.vibe_tags,
          price_tier: parsed.data.price_tier,
          recentCheckins: [],
        },
        mlServiceUrl
      );

      const spot = await store.createSpot({
        created_by: req.user!.userId,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        vibe_tags: Array.from(new Set(parsed.data.vibe_tags)),
        price_tier: parsed.data.price_tier,
        lat: parsed.data.lat,
        lng: parsed.data.lng,
        vibe_score: score,
      });

      io.emit('spot:created', { ...spot, is_bookmarked: false });
      res.status(201).json({ spot });
    } catch (err) {
      console.error('Create spot error:', err);
      res.status(500).json({ error: 'Failed to pin new spot' });
    }
  });

  // GET /api/spots/:id
  router.get('/:id', optionalAuth, async (req: AuthedRequest, res) => {
    try {
      const spot = await store.getSpotById(req.params.id, req.user?.userId ?? null);
      if (!spot) {
        res.status(404).json({ error: 'Spot not found' });
        return;
      }
      res.json({ spot });
    } catch (err) {
      console.error('Get spot detail error:', err);
      res.status(500).json({ error: 'Failed to load spot details' });
    }
  });

  // DELETE /api/spots/:id (creator only)
  router.delete('/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const result = await store.deleteSpot(req.params.id, req.user!.userId);
      if (result === 'not_found') {
        res.status(404).json({ error: 'Spot not found' });
        return;
      }
      if (result === 'forbidden') {
        res.status(403).json({ error: 'Only the creator can delete this spot' });
        return;
      }

      io.emit('spot:deleted', { id: req.params.id });
      res.json({ ok: true, id: req.params.id });
    } catch (err) {
      console.error('Delete spot error:', err);
      res.status(500).json({ error: 'Failed to delete spot' });
    }
  });

  // POST /api/spots/:id/checkin (Live crowd pulse)
  router.post('/:id/checkin', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = checkinSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid check-in payload',
      });
      return;
    }

    try {
      const existing = await store.getSpotById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Spot not found' });
        return;
      }

      const { checkin, spot } = await store.addCheckin({
        spot_id: req.params.id,
        user_id: req.user!.userId,
        crowd_status: parsed.data.crowd_status,
        note: parsed.data.note ?? null,
      });

      const recent = await store.getRecentCheckins(req.params.id, 10);
      const { score, breakdown } = await computeVibeScoreWithOptionalML(
        {
          vibe_tags: spot.vibe_tags,
          price_tier: spot.price_tier,
          recentCheckins: recent,
        },
        mlServiceUrl
      );

      if (score !== spot.vibe_score) {
        await store.updateSpotScore(spot.id, score);
      }

      const updatedSpot = { ...spot, vibe_score: score, vibe_breakdown: breakdown };

      io.emit('spot:pulse', {
        spotId: spot.id,
        spotName: spot.name,
        crowd_status: checkin.crowd_status,
        note: checkin.note,
        username: checkin.username ?? req.user!.username,
        created_at: checkin.created_at,
        vibe_score: updatedSpot.vibe_score,
        vibe_breakdown: updatedSpot.vibe_breakdown,
        checkin_count_24h: updatedSpot.checkin_count_24h,
        checkin,
      });

      res.status(201).json({ checkin, spot: updatedSpot });
    } catch (err) {
      console.error('Check-in error:', err);
      res.status(500).json({ error: 'Failed to submit live check-in' });
    }
  });

  // POST /api/spots/:id/bookmark (toggle)
  router.post('/:id/bookmark', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const result = await store.toggleBookmark(req.user!.userId, req.params.id);
      if (!result) {
        res.status(404).json({ error: 'Spot not found' });
        return;
      }
      res.json(result);
    } catch (err) {
      console.error('Bookmark error:', err);
      res.status(500).json({ error: 'Failed to update bookmark' });
    }
  });

  return router;
}
