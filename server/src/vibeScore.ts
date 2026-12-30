import type { CheckinRecord, PriceTier, VibeBreakdownItem, VibeTag } from './types.js';

export interface VibeScoreInput {
  vibe_tags: VibeTag[];
  price_tier: PriceTier;
  recentCheckins: CheckinRecord[];
  now?: Date;
}

/**
 * Dynamic Vibe Score calculator (0–100).
 * Combines time-of-day tag synergy, price accessibility, and time-decayed live pulse check-ins.
 */
export function computeVibeScore(input: VibeScoreInput): {
  score: number;
  breakdown: VibeBreakdownItem[];
} {
  const now = input.now ?? new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  let score = 62;
  const breakdown: VibeBreakdownItem[] = [{ label: 'Base aesthetic vibe', delta: 62 }];

  // Time-of-day tag synergy
  if (input.vibe_tags.includes('sunset')) {
    if (hour >= 16.5 && hour <= 19.5) {
      score += 14;
      breakdown.push({ label: 'Golden hour peak', delta: 14 });
    } else if ((hour >= 5.5 && hour <= 7.5) || (hour > 15 && hour < 16.5)) {
      score += 7;
      breakdown.push({ label: 'Soft sky window', delta: 7 });
    }
  }

  if (input.vibe_tags.includes('late-night')) {
    if (hour >= 20.5 || hour <= 3) {
      score += 15;
      breakdown.push({ label: 'Late-night energy', delta: 15 });
    } else if (hour >= 18) {
      score += 6;
      breakdown.push({ label: 'Dusk warm-up', delta: 6 });
    }
  }

  if (input.vibe_tags.includes('study') || input.vibe_tags.includes('cafe')) {
    if (hour >= 9 && hour <= 18) {
      score += 11;
      breakdown.push({ label: 'Focus & cafe hours', delta: 11 });
    } else if (hour > 18 && hour <= 22) {
      score += 6;
      breakdown.push({ label: 'Evening grind vibe', delta: 6 });
    }
  }

  if (input.vibe_tags.includes('photo-op')) {
    score += 5;
    breakdown.push({ label: 'Photogenic framing', delta: 5 });
  }

  if (input.vibe_tags.includes('broke-friendly') || input.price_tier === 'Free') {
    const bonus = input.price_tier === 'Free' ? 6 : 4;
    score += bonus;
    breakdown.push({
      label: input.price_tier === 'Free' ? 'Zero entry fee' : 'Student wallet friendly',
      delta: bonus,
    });
  }

  // Recent live pulse check-ins (decay over 8 hours)
  const freshCheckins = input.recentCheckins.filter((c) => {
    const ageHours = (now.getTime() - new Date(c.created_at).getTime()) / (1000 * 60 * 60);
    return ageHours >= -0.1 && ageHours <= 8;
  });

  if (freshCheckins.length > 0) {
    const sorted = [...freshCheckins].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    const latest = sorted[0];
    const ageHours = Math.max(
      0,
      (now.getTime() - new Date(latest.created_at).getTime()) / (1000 * 60 * 60)
    );
    const recencyWeight = Math.max(0.35, 1 - ageHours / 10);

    const statusBase =
      latest.crowd_status === 'peak' ? 16 : latest.crowd_status === 'chill' ? 12 : 7;
    const pulseDelta = Math.round(statusBase * recencyWeight);
    score += pulseDelta;
    breakdown.push({
      label:
        latest.crowd_status === 'peak'
          ? 'Live pulse: Peak right now'
          : latest.crowd_status === 'chill'
          ? 'Live pulse: Chill & aesthetic'
          : 'Live pulse: Moderate crowd',
      delta: pulseDelta,
    });

    const momentumDelta = Math.min(8, Math.floor(freshCheckins.length * 2));
    if (momentumDelta > 0) {
      score += momentumDelta;
      breakdown.push({ label: 'Active check-in buzz', delta: momentumDelta });
    }
  }

  const clamped = Math.max(35, Math.min(99, Math.round(score)));
  return { score: clamped, breakdown };
}

/**
 * Haversine great-circle distance in meters (WGS84 mean radius).
 * Mirrors PostGIS ST_Distance(GEOGRAPHY) for zero-setup local mode.
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Optional call to Phase 2 Python scikit-learn ML microservice when ML_SERVICE_URL is configured.
 * Silently falls back to computeVibeScore() if unreachable.
 */
export async function computeVibeScoreWithOptionalML(
  input: VibeScoreInput,
  mlServiceUrl?: string
): Promise<{ score: number; breakdown: VibeBreakdownItem[] }> {
  const fallback = computeVibeScore(input);
  if (!mlServiceUrl) return fallback;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 900);
    const now = input.now ?? new Date();
    const latest = input.recentCheckins[0];
    const resp = await fetch(`${mlServiceUrl.replace(/\/$/, '')}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        hour: now.getHours(),
        tags: input.vibe_tags,
        price_tier: input.price_tier,
        recent_checkins: input.recentCheckins.length,
        latest_crowd_status: latest?.crowd_status ?? 'none',
      }),
    });
    clearTimeout(timeout);
    if (!resp.ok) return fallback;
    const data = (await resp.json()) as { vibe_score?: number };
    if (typeof data.vibe_score === 'number' && Number.isFinite(data.vibe_score)) {
      const mlScore = Math.max(0, Math.min(100, Math.round(data.vibe_score)));
      return {
        score: mlScore,
        breakdown: [
          ...fallback.breakdown.slice(0, 3),
          { label: 'ML vibe model adjustment', delta: mlScore - fallback.score },
        ],
      };
    }
  } catch {
    // Graceful fallback when ML service is offline
  }
  return fallback;
}
