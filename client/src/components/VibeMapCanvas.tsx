import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getPinColor } from '../constants';
import type { Spot } from '../types';

interface VibeMapCanvasProps {
  center: { lat: number; lng: number };
  zoom: number;
  radiusMeters: number;
  spots: Spot[];
  selectedSpotId: string | null;
  pinMode: boolean;
  draftCoords: { lat: number; lng: number } | null;
  focusTarget: { lat: number; lng: number; zoom?: number; nonce: number } | null;
  onSelectSpot: (spotId: string) => void;
  onPickCoords: (coords: { lat: number; lng: number }) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function VibeMapCanvas({
  center,
  zoom,
  radiusMeters,
  spots,
  selectedSpotId,
  pinMode,
  draftCoords,
  focusTarget,
  onSelectSpot,
  onPickCoords,
}: VibeMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const spotsLayerRef = useRef<L.LayerGroup | null>(null);
  const radarLayerRef = useRef<L.LayerGroup | null>(null);
  const draftMarkerRef = useRef<L.Marker | null>(null);
  const onPickCoordsRef = useRef(onPickCoords);
  const pinModeRef = useRef(pinMode);

  onPickCoordsRef.current = onPickCoords;
  pinModeRef.current = pinMode;

  // Initialize Leaflet map with CartoDB Dark Matter tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
      preferCanvas: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    radarLayerRef.current = L.layerGroup().addTo(map);
    spotsLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pinModeRef.current) {
        onPickCoordsRef.current({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      spotsLayerRef.current = null;
      radarLayerRef.current = null;
      draftMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly smoothly to new focus targets (hub switch, GPS, or spot selection)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? map.getZoom(), {
      duration: 0.85,
      easeLinearity: 0.25,
    });
  }, [focusTarget]);

  // Draw radar anchor dot and scan circle
  useEffect(() => {
    const layer = radarLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (radiusMeters > 0) {
      L.circle([center.lat, center.lng], {
        radius: radiusMeters,
        color: '#A855F7',
        weight: 1.5,
        opacity: 0.55,
        fillColor: '#A855F7',
        fillOpacity: 0.055,
        dashArray: '6 8',
        interactive: false,
      }).addTo(layer);

      // Subtle inner ring
      L.circle([center.lat, center.lng], {
        radius: radiusMeters * 0.5,
        color: '#34D399',
        weight: 1,
        opacity: 0.22,
        fillOpacity: 0,
        dashArray: '3 9',
        interactive: false,
      }).addTo(layer);
    }

    const userIcon = L.divIcon({
      className: '',
      html: `<div class="radar-user-dot" title="Your Radar Center"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    L.marker([center.lat, center.lng], { icon: userIcon, interactive: false }).addTo(layer);
  }, [center.lat, center.lng, radiusMeters]);

  // Render glowing vibe pins
  useEffect(() => {
    const layer = spotsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const spot of spots) {
      const pinStyle = getPinColor(spot);
      const isSelected = spot.id === selectedSpotId;
      const safeName = escapeHtml(spot.name);

      const icon = L.divIcon({
        className: '',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        html: `
          <div
            class="vibe-pin-wrapper ${isSelected ? 'selected' : ''}"
            style="--pin-color:${pinStyle.hex};--pin-glow:${pinStyle.glow};--pin-glow-soft:${pinStyle.glowSoft};"
          >
            <div class="vibe-pin-badge">${spot.vibe_score}</div>
            <div class="vibe-pin-ring ${pinStyle.fastPulse ? 'fast' : ''}"></div>
            <div class="vibe-pin-core"></div>
            <div class="vibe-pin-label">${safeName}</div>
          </div>
        `,
      });

      const marker = L.marker([spot.lat, spot.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : spot.latest_crowd_status === 'peak' ? 500 : 100,
      });

      marker.on('click', (e) => {
        if (pinModeRef.current) return;
        L.DomEvent.stopPropagation(e);
        onSelectSpot(spot.id);
      });

      marker.addTo(layer);
    }
  }, [spots, selectedSpotId, onSelectSpot]);

  // Render draft pin preview while pinning a new spot
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pinMode && draftCoords) {
      const icon = L.divIcon({
        className: '',
        html: `<div class="draft-pin-dot"></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      if (!draftMarkerRef.current) {
        draftMarkerRef.current = L.marker([draftCoords.lat, draftCoords.lng], {
          icon,
          zIndexOffset: 1000,
          interactive: false,
        }).addTo(map);
      } else {
        draftMarkerRef.current.setLatLng([draftCoords.lat, draftCoords.lng]);
      }
    } else if (draftMarkerRef.current) {
      draftMarkerRef.current.remove();
      draftMarkerRef.current = null;
    }
  }, [pinMode, draftCoords]);

  return (
    <div className={`relative h-full w-full ${pinMode ? 'pin-mode-cursor' : ''}`}>
      <div ref={containerRef} className="h-full w-full" />
      {/* Subtle top & bottom radial obsidian vignette to frame HUD */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{
          background:
            'linear-gradient(to bottom, rgba(13,13,18,0.72) 0%, rgba(13,13,18,0) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
        style={{
          background:
            'linear-gradient(to top, rgba(13,13,18,0.58) 0%, rgba(13,13,18,0) 100%)',
        }}
      />
    </div>
  );
}
