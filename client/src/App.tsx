import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  LocateFixed,
  LogIn,
  Plus,
  Radio,
  Search,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import {
  ALL_VIBE_TAGS,
  CROWD_META,
  RADAR_HUBS,
  RADIUS_OPTIONS,
  VIBE_TAG_META,
} from './constants';
import { VibeMapCanvas } from './components/VibeMapCanvas';
import { SpotFeedDrawer } from './components/SpotFeedDrawer';
import { SpotDetailDrawer } from './components/SpotDetailDrawer';
import { AddSpotPanel } from './components/AddSpotPanel';
import { AuthModal } from './components/AuthModal';
import { ProfileDrawer } from './components/ProfileDrawer';
import type {
  CrowdStatus,
  PriceTier,
  PulseEvent,
  Spot,
  SpotDetail,
  ToastNotice,
  User,
  VibeTag,
} from './types';

function computeZoomForRadius(radiusMeters: number): number {
  if (radiusMeters === 0) return 11;
  if (radiusMeters <= 2000) return 14;
  if (radiusMeters <= 5000) return 13;
  return 12;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [loadingSpots, setLoadingSpots] = useState(true);
  const [storageMode, setStorageMode] = useState<'postgis' | 'local'>('local');

  const [activeHubId, setActiveHubId] = useState<string>(RADAR_HUBS[0].id);
  const [radarCenter, setRadarCenter] = useState({
    lat: RADAR_HUBS[0].lat,
    lng: RADAR_HUBS[0].lng,
  });
  const [radiusMeters, setRadiusMeters] = useState<number>(10000);
  const [activeTag, setActiveTag] = useState<VibeTag | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    nonce: number;
  } | null>(null);

  const [feedOpen, setFeedOpen] = useState(true);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [selectedSpotDetail, setSelectedSpotDetail] = useState<SpotDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [pinMode, setPinMode] = useState(false);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileRefreshNonce, setProfileRefreshNonce] = useState(0);

  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [socketConnected, setSocketConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const selectedSpotIdRef = useRef<string | null>(null);
  selectedSpotIdRef.current = selectedSpotId;

  const activeTagRef = useRef<VibeTag | 'all'>('all');
  activeTagRef.current = activeTag;

  const pushToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ ...notice, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  // Restore user session on mount
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      });
  }, []);

  // Fetch nearby spots whenever radar center, radius, tag, or auth user changes
  const fetchSpots = useCallback(async () => {
    setLoadingSpots(true);
    try {
      const res = await api.getNearbySpots({
        lat: radarCenter.lat,
        lng: radarCenter.lng,
        radius: radiusMeters,
        tag: activeTag,
      });
      setSpots(res.spots);
      setStorageMode(res.meta.storage_mode);
    } catch (err) {
      pushToast({
        title: 'Radar Error',
        message: err instanceof Error ? err.message : 'Could not fetch spots',
        accent: 'coral',
      });
    } finally {
      setLoadingSpots(false);
    }
  }, [radarCenter.lat, radarCenter.lng, radiusMeters, activeTag, pushToast]);

  useEffect(() => {
    fetchSpots();
  }, [fetchSpots, user?.id]);

  // Connect Socket.IO for live spot:created, spot:pulse, spot:deleted
  useEffect(() => {
    const socket: Socket = io('/', {
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('radar:count', (payload: { online: number }) => {
      if (typeof payload?.online === 'number') setOnlineCount(payload.online);
    });

    socket.on('spot:created', (newSpot: Spot) => {
      setSpots((prev) => {
        if (prev.some((s) => s.id === newSpot.id)) return prev;
        if (activeTagRef.current !== 'all' && !newSpot.vibe_tags.includes(activeTagRef.current)) {
          return prev;
        }
        return [newSpot, ...prev];
      });
      pushToast({
        title: 'New Pin Dropped',
        message: `${newSpot.name} just hit the radar`,
        accent: 'coral',
        spotId: newSpot.id,
      });
    });

    socket.on('spot:deleted', ({ id }: { id: string }) => {
      setSpots((prev) => prev.filter((s) => s.id !== id));
      if (selectedSpotIdRef.current === id) {
        setSelectedSpotId(null);
        setSelectedSpotDetail(null);
      }
    });

    socket.on('spot:pulse', (event: PulseEvent) => {
      setSpots((prev) =>
        prev.map((s) =>
          s.id === event.spotId
            ? {
                ...s,
                latest_crowd_status: event.crowd_status,
                latest_note: event.note,
                latest_checkin_at: event.created_at,
                vibe_score: event.vibe_score,
                vibe_breakdown: event.vibe_breakdown ?? s.vibe_breakdown,
                checkin_count_24h: event.checkin_count_24h,
              }
            : s
        )
      );

      setSelectedSpotDetail((prev) => {
        if (!prev || prev.id !== event.spotId) return prev;
        const alreadyExists = prev.recent_checkins.some((c) => c.id === event.checkin.id);
        return {
          ...prev,
          latest_crowd_status: event.crowd_status,
          latest_note: event.note,
          latest_checkin_at: event.created_at,
          vibe_score: event.vibe_score,
          vibe_breakdown: event.vibe_breakdown ?? prev.vibe_breakdown,
          checkin_count_24h: event.checkin_count_24h,
          recent_checkins: alreadyExists
            ? prev.recent_checkins
            : [event.checkin, ...prev.recent_checkins],
        };
      });

      const meta = CROWD_META[event.crowd_status];
      pushToast({
        title: `Live Pulse · ${meta.short}`,
        message: event.note
          ? `${event.spotName}: "${event.note}"`
          : `@${event.username} checked into ${event.spotName}`,
        accent: meta.accent,
        spotId: event.spotId,
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [pushToast]);

  // Client-side instant search filter over nearby spots
  const visibleSpots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return spots;
    return spots.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.description ?? '').toLowerCase().includes(q) ||
        s.vibe_tags.some((t) => t.includes(q))
    );
  }, [spots, searchQuery]);

  const openSpotById = useCallback(async (spotId: string, coords?: { lat: number; lng: number }) => {
    setPinMode(false);
    setDraftCoords(null);
    setSelectedSpotId(spotId);
    setLoadingDetail(true);
    if (coords) {
      setFocusTarget({ lat: coords.lat, lng: coords.lng, zoom: 14, nonce: Date.now() });
    }
    try {
      const res = await api.getSpotById(spotId);
      setSelectedSpotDetail(res.spot);
      if (!coords) {
        setFocusTarget({
          lat: res.spot.lat,
          lng: res.spot.lng,
          zoom: 14,
          nonce: Date.now(),
        });
      }
    } catch (err) {
      pushToast({
        title: 'Spot Unavailable',
        message: err instanceof Error ? err.message : 'Failed to load details',
        accent: 'coral',
      });
      setSelectedSpotId(null);
    } finally {
      setLoadingDetail(false);
    }
  }, [pushToast]);

  const handleSelectHub = (hubId: string) => {
    const hub = RADAR_HUBS.find((h) => h.id === hubId);
    if (!hub) return;
    setActiveHubId(hub.id);
    setRadarCenter({ lat: hub.lat, lng: hub.lng });
    setFocusTarget({
      lat: hub.lat,
      lng: hub.lng,
      zoom: radiusMeters === 0 ? 11 : Math.max(12, hub.zoom),
      nonce: Date.now(),
    });
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      pushToast({
        title: 'Location Unavailable',
        message: 'Your browser does not support GPS geolocation.',
        accent: 'amber',
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setActiveHubId('gps');
        setRadarCenter(coords);
        setFocusTarget({
          lat: coords.lat,
          lng: coords.lng,
          zoom: computeZoomForRadius(radiusMeters),
          nonce: Date.now(),
        });
        pushToast({
          title: 'GPS Locked',
          message: 'Scanning aesthetic spots around your location.',
          accent: 'mint',
        });
      },
      () => {
        pushToast({
          title: 'Location Permission Denied',
          message: 'Pick a campus hub instead (Navi Mumbai, Bandra, South Mumbai).',
          accent: 'amber',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleRadiusChange = (nextRadius: number) => {
    setRadiusMeters(nextRadius);
    setFocusTarget({
      lat: radarCenter.lat,
      lng: radarCenter.lng,
      zoom: computeZoomForRadius(nextRadius),
      nonce: Date.now(),
    });
  };

  const handleTogglePinMode = () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (pinMode) {
      setPinMode(false);
      setDraftCoords(null);
    } else {
      setSelectedSpotId(null);
      setSelectedSpotDetail(null);
      setPinMode(true);
      setDraftCoords(radarCenter);
    }
  };

  const handleCreateSpot = async (payload: {
    name: string;
    description: string;
    vibe_tags: VibeTag[];
    price_tier: PriceTier;
    lat: number;
    lng: number;
  }) => {
    const res = await api.createSpot(payload);
    setPinMode(false);
    setDraftCoords(null);
    setProfileRefreshNonce((n) => n + 1);
    setSpots((prev) => (prev.some((s) => s.id === res.spot.id) ? prev : [res.spot, ...prev]));
    await openSpotById(res.spot.id, { lat: res.spot.lat, lng: res.spot.lng });
  };

  const handleDeleteSpot = async (spotId: string) => {
    await api.deleteSpot(spotId);
    setSpots((prev) => prev.filter((s) => s.id !== spotId));
    if (selectedSpotId === spotId) {
      setSelectedSpotId(null);
      setSelectedSpotDetail(null);
    }
    setProfileRefreshNonce((n) => n + 1);
    pushToast({
      title: 'Pin Removed',
      message: 'Your spot has been deleted from the radar.',
      accent: 'purple',
    });
  };

  const handleToggleBookmark = async (spotId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await api.toggleBookmark(spotId);
      setSpots((prev) =>
        prev.map((s) => (s.id === spotId ? { ...s, is_bookmarked: res.bookmarked } : s))
      );
      setSelectedSpotDetail((prev) =>
        prev && prev.id === spotId ? { ...prev, is_bookmarked: res.bookmarked } : prev
      );
      setProfileRefreshNonce((n) => n + 1);
    } catch (err) {
      pushToast({
        title: 'Bookmark Error',
        message: err instanceof Error ? err.message : 'Could not save bookmark',
        accent: 'coral',
      });
    }
  };

  const handleSubmitCheckin = async (spotId: string, status: CrowdStatus, note: string) => {
    const res = await api.checkin(spotId, { crowd_status: status, note });
    setSelectedSpotDetail((prev) => {
      if (!prev || prev.id !== spotId) return prev;
      const exists = prev.recent_checkins.some((c) => c.id === res.checkin.id);
      return {
        ...prev,
        ...res.spot,
        recent_checkins: exists
          ? prev.recent_checkins
          : [res.checkin, ...prev.recent_checkins],
      };
    });
    setSpots((prev) => prev.map((s) => (s.id === spotId ? { ...s, ...res.spot } : s)));
  };

  const handleAuthSuccess = (token: string, authedUser: User) => {
    setStoredToken(token);
    setUser(authedUser);
    pushToast({
      title: `Hey @${authedUser.username}`,
      message: 'You’re live on the VibeMap radar.',
      accent: 'mint',
    });
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setProfileOpen(false);
    pushToast({
      title: 'Signed Out',
      message: 'Come back when golden hour hits.',
      accent: 'purple',
    });
  };

  const activeRadiusLabel =
    RADIUS_OPTIONS.find((r) => r.value === radiusMeters)?.label ?? 'All City';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0D0D12] text-zinc-100">
      {/* Fullscreen CartoDB Dark Matter Leaflet Map */}
      <VibeMapCanvas
        center={radarCenter}
        zoom={12}
        radiusMeters={radiusMeters}
        spots={visibleSpots}
        selectedSpotId={selectedSpotId}
        pinMode={pinMode}
        draftCoords={draftCoords}
        focusTarget={focusTarget}
        onSelectSpot={(id) => {
          const found = spots.find((s) => s.id === id);
          openSpotById(id, found ? { lat: found.lat, lng: found.lng } : undefined);
        }}
        onPickCoords={(coords) => setDraftCoords(coords)}
      />

      {/* Top Glass HUD */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-[600] flex flex-col gap-2.5 p-3.5 sm:p-4">
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand + live indicator */}
          <div className="glass-panel flex items-center gap-3 rounded-2xl px-3.5 py-2 shadow-xl">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#A855F7] via-[#FB7185] to-[#FBBF24] shadow-glow-purple">
              <Sparkles className="h-4 w-4 text-[#0D0D12]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-tight text-white">
                  VibeMap
                </span>
                <span
                  title={`Storage: ${storageMode.toUpperCase()}`}
                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${
                    socketConnected
                      ? 'border-[#34D399]/40 bg-[#34D399]/15 text-[#34D399]'
                      : 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                  }`}
                >
                  <Radio className="h-2.5 w-2.5" />
                  {onlineCount} Live
                </span>
              </div>
              <p className="hidden text-[10.5px] text-zinc-400 sm:block">
                Discover spots by their vibe, not just stars
              </p>
            </div>
          </div>

          {/* Search + Hub quick switcher */}
          <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
            <div className="glass-panel relative hidden w-full max-w-[260px] items-center rounded-2xl px-3 py-2 shadow-xl lg:flex">
              <Search className="mr-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sunset, chai, lo-fi..."
                className="w-full bg-transparent text-xs text-white placeholder-zinc-500 outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-zinc-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="glass-panel hidden items-center gap-1 rounded-2xl p-1 shadow-xl md:flex">
              {RADAR_HUBS.map((hub) => {
                const active = activeHubId === hub.id;
                return (
                  <button
                    key={hub.id}
                    onClick={() => handleSelectHub(hub.id)}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
                    }`}
                  >
                    {hub.label}
                  </button>
                );
              })}
              <button
                onClick={handleUseMyLocation}
                title="Use my GPS location"
                className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition ${
                  activeHubId === 'gps'
                    ? 'bg-[#34D399]/20 text-[#34D399]'
                    : 'text-zinc-400 hover:bg-white/[0.06] hover:text-[#34D399]'
                }`}
              >
                <LocateFixed className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right CTAs */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleTogglePinMode}
              className={`flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 font-display text-xs font-bold transition shadow-xl ${
                pinMode
                  ? 'border border-[#FB7185] bg-[#FB7185]/25 text-[#FB7185]'
                  : 'bg-gradient-to-r from-[#A855F7] to-[#FB7185] text-white shadow-glow-purple hover:opacity-95'
              }`}
            >
              {pinMode ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{pinMode ? 'Cancel Pin' : 'Pin Spot'}</span>
            </button>

            {user ? (
              <button
                onClick={() => setProfileOpen(true)}
                className="glass-panel flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold text-zinc-100 shadow-xl transition hover:border-[#A855F7]/50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#A855F7]/30 font-display text-[10px] font-bold text-[#E9D5FF]">
                  {user.username.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline">@{user.username}</span>
              </button>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="glass-panel flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-zinc-100 shadow-xl transition hover:border-[#A855F7]/50"
              >
                <LogIn className="h-3.5 w-3.5 text-[#C084FC]" />
                <span>Log In</span>
              </button>
            )}
          </div>
        </div>

        {/* Vibe Tag Filter Strip + Radius Selector */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2">
          <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              onClick={() => setActiveTag('all')}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md transition ${
                activeTag === 'all'
                  ? 'border-white/40 bg-white/15 text-white'
                  : 'border-white/10 bg-[#16161F]/70 text-zinc-400 hover:text-white'
              }`}
            >
              ✨ All Vibes
            </button>
            {ALL_VIBE_TAGS.map((tag) => {
              const meta = VIBE_TAG_META[tag];
              const active = activeTag === tag;
              return (
                <button
                  key={tag}
                  onClick={() => setActiveTag(active ? 'all' : tag)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md transition ${
                    active
                      ? `${meta.bg} ${meta.border} ${meta.text} shadow-md`
                      : 'border-white/10 bg-[#16161F]/70 text-zinc-400 hover:border-white/25 hover:text-zinc-200'
                  }`}
                >
                  <span className="mr-1">{meta.emoji}</span>
                  {meta.short}
                </button>
              );
            })}
          </div>

          <div className="glass-panel flex items-center gap-1 rounded-full p-1 shadow-lg">
            {RADIUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleRadiusChange(opt.value)}
                className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition ${
                  radiusMeters === opt.value
                    ? 'bg-[#A855F7] text-white shadow-glow-purple'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Left Nearby Radar Feed */}
      <SpotFeedDrawer
        open={feedOpen}
        onToggleOpen={() => setFeedOpen((o) => !o)}
        spots={visibleSpots}
        loading={loadingSpots}
        selectedSpotId={selectedSpotId}
        onSelectSpot={(spot) => openSpotById(spot.id, { lat: spot.lat, lng: spot.lng })}
        onToggleBookmark={handleToggleBookmark}
        radiusLabel={activeRadiusLabel}
      />

      {/* Right Spot Detail Drawer OR Pin-Drop Add Panel */}
      {pinMode ? (
        <AddSpotPanel
          draftCoords={draftCoords}
          onUseCurrentCenter={() => setDraftCoords(radarCenter)}
          onCancel={() => {
            setPinMode(false);
            setDraftCoords(null);
          }}
          onSubmit={handleCreateSpot}
        />
      ) : (
        <SpotDetailDrawer
          spot={selectedSpotDetail}
          loading={loadingDetail}
          currentUser={user}
          onClose={() => {
            setSelectedSpotId(null);
            setSelectedSpotDetail(null);
          }}
          onToggleBookmark={handleToggleBookmark}
          onDeleteSpot={handleDeleteSpot}
          onSubmitCheckin={handleSubmitCheckin}
          onRequireAuth={() => setAuthModalOpen(true)}
        />
      )}

      {/* Pin-Mode helper banner */}
      {pinMode && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-[650] -translate-x-1/2">
          <div className="glass-panel flex items-center gap-2 rounded-full border-[#FB7185]/45 px-4 py-2 text-xs font-semibold text-white shadow-glow-coral">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#FB7185]" />
            Click anywhere on the map to drop your aesthetic pin
          </div>
        </div>
      )}

      {/* Compact color legend (bottom-center when not in pin mode) */}
      {!pinMode && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-[450] hidden -translate-x-1/2 xl:block">
          <div className="glass-panel flex items-center gap-4 rounded-full px-4 py-1.5 text-[10.5px] font-medium text-zinc-300 shadow-lg">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
              Chill / Empty
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#A855F7] shadow-[0_0_8px_#A855F7]" />
              Study / Moderate
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FB7185] shadow-[0_0_8px_#FB7185]" />
              Sunset / Photo-Op
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FBBF24] shadow-[0_0_8px_#FBBF24]" />
              Peak Vibe Now
            </span>
          </div>
        </div>
      )}

      {/* Real-time Socket.IO Toast Stack */}
      <div className="pointer-events-none fixed bottom-16 right-4 z-[700] flex w-[300px] max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((t) => {
          const border =
            t.accent === 'mint'
              ? 'border-[#34D399]/45'
              : t.accent === 'amber'
              ? 'border-[#FBBF24]/50'
              : t.accent === 'coral'
              ? 'border-[#FB7185]/45'
              : 'border-[#A855F7]/45';
          const dotColor =
            t.accent === 'mint'
              ? '#34D399'
              : t.accent === 'amber'
              ? '#FBBF24'
              : t.accent === 'coral'
              ? '#FB7185'
              : '#A855F7';

          return (
            <button
              key={t.id}
              onClick={() => {
                if (t.spotId) openSpotById(t.spotId);
                setToasts((prev) => prev.filter((item) => item.id !== t.id));
              }}
              className={`glass-panel pointer-events-auto rounded-2xl border ${border} px-3.5 py-2.5 text-left shadow-2xl transition hover:scale-[1.01]`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: dotColor, boxShadow: `0 0 8px ${dotColor}` }}
                />
                <span className="font-display text-[11px] font-bold text-white">{t.title}</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-300">{t.message}</p>
            </button>
          );
        })}
      </div>

      {/* Auth Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      {/* Profile Drawer */}
      <ProfileDrawer
        open={profileOpen}
        user={user}
        onClose={() => setProfileOpen(false)}
        onLogout={handleLogout}
        onSelectSpot={(spot) => openSpotById(spot.id, { lat: spot.lat, lng: spot.lng })}
        onDeleteSpot={handleDeleteSpot}
        refreshNonce={profileRefreshNonce}
      />

      {/* Hidden accessibility hint icon reference keeps imports tidy */}
      <span className="sr-only">
        <UserIcon />
      </span>
    </div>
  );
}
