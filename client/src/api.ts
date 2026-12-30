import type { CrowdStatus, PriceTier, Spot, SpotDetail, User, VibeTag, Checkin } from './types';

const TOKEN_STORAGE_KEY = 'vibemap_jwt_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health() {
    return request<{
      status: string;
      storage_mode: 'postgis' | 'local';
      online_explorers: number;
    }>('/api/health');
  },

  register(payload: { username: string; email: string; password: string }) {
    return request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<{ user: User }>('/api/auth/me');
  },

  getNearbySpots(params: { lat?: number; lng?: number; radius?: number; tag?: VibeTag | 'all' }) {
    const query = new URLSearchParams();
    if (params.lat !== undefined && params.lng !== undefined) {
      query.set('lat', String(params.lat));
      query.set('lng', String(params.lng));
    }
    if (params.radius !== undefined && params.radius > 0) {
      query.set('radius', String(params.radius));
    }
    if (params.tag && params.tag !== 'all') {
      query.set('tag', params.tag);
    }
    const qs = query.toString();
    return request<{ spots: Spot[]; meta: { count: number; storage_mode: 'postgis' | 'local' } }>(
      `/api/spots/nearby${qs ? `?${qs}` : ''}`
    );
  },

  getSpotById(id: string) {
    return request<{ spot: SpotDetail }>(`/api/spots/${id}`);
  },

  createSpot(payload: {
    name: string;
    description?: string;
    vibe_tags: VibeTag[];
    price_tier: PriceTier;
    lat: number;
    lng: number;
  }) {
    return request<{ spot: Spot }>('/api/spots', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteSpot(id: string) {
    return request<{ ok: boolean; id: string }>(`/api/spots/${id}`, {
      method: 'DELETE',
    });
  },

  checkin(spotId: string, payload: { crowd_status: CrowdStatus; note?: string }) {
    return request<{ checkin: Checkin; spot: Spot }>(`/api/spots/${spotId}/checkin`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleBookmark(spotId: string) {
    return request<{ bookmarked: boolean }>(`/api/spots/${spotId}/bookmark`, {
      method: 'POST',
    });
  },

  getBookmarks() {
    return request<{ spots: Spot[] }>('/api/spots/bookmarks');
  },

  getMySpots() {
    return request<{ spots: Spot[] }>('/api/spots/mine');
  },
};
