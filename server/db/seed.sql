-- Optional seed spots around Navi Mumbai & Mumbai
-- Execute after schema.sql

INSERT INTO spots (id, name, description, vibe_tags, price_tier, location, vibe_score)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Jewel of Navi Mumbai',
    'Palm-lined sunset loop with reflection water, cool breeze, and zero entry fee. Peak golden hour magic.',
    ARRAY['sunset', 'photo-op', 'broke-friendly'],
    'Free',
    ST_SetSRID(ST_MakePoint(73.0124, 19.0181), 4326)::geography,
    92
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Seawoods Lake Promenade',
    'Quiet benches, flamingo sightings in season, and low-key evening walk energy near the station.',
    ARRAY['sunset', 'broke-friendly', 'photo-op'],
    'Free',
    ST_SetSRID(ST_MakePoint(73.0176, 19.0209), 4326)::geography,
    87
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Vashi Mini Seashore',
    'Open waterfront deck facing Mumbai skyline lights. Ideal for late-night chai runs and deep talks.',
    ARRAY['late-night', 'sunset', 'broke-friendly'],
    'Free',
    ST_SetSRID(ST_MakePoint(72.9896, 19.0764), 4326)::geography,
    85
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Blue Tokai — Palm Beach Corner',
    'Minimal dark wood tables, solid Wi-Fi, lo-fi playlists, and cold brew that fuels assignment marathons.',
    ARRAY['study', 'cafe', 'photo-op'],
    'Mid',
    ST_SetSRID(ST_MakePoint(73.0152, 19.0637), 4326)::geography,
    89
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Parsik Hill Viewpoint',
    'Hidden ridge overlooking the city grid. Absolute purple-sky drama right after dusk.',
    ARRAY['sunset', 'photo-op', 'late-night'],
    'Free',
    ST_SetSRID(ST_MakePoint(73.0319, 19.0352), 4326)::geography,
    91
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'Nerul Station Late-Night Tapri',
    'Bun maska, cutting chai, and college squad debates till midnight under sodium streetlamps.',
    ARRAY['late-night', 'broke-friendly', 'cafe'],
    'Low',
    ST_SetSRID(ST_MakePoint(73.0171, 19.0338), 4326)::geography,
    83
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'Kharghar Central Park Amphitheatre',
    'Massive green steps, airy reading corners, and crisp evening breeze away from traffic noise.',
    ARRAY['study', 'sunset', 'broke-friendly'],
    'Free',
    ST_SetSRID(ST_MakePoint(73.0653, 19.0472), 4326)::geography,
    86
  ),
  (
    '11111111-1111-4111-8111-111111111108',
    'Marine Drive Tetrapods',
    'The OG Queen''s Necklace horizon. Waves, neon reflection, and midnight breeze therapy.',
    ARRAY['sunset', 'late-night', 'broke-friendly', 'photo-op'],
    'Free',
    ST_SetSRID(ST_MakePoint(72.8235, 18.9432), 4326)::geography,
    95
  ),
  (
    '11111111-1111-4111-8111-111111111109',
    'Carter Road Promenade',
    'Golden-hour coastal strip packed with iced coffees, guitar buskers, and Bandra street energy.',
    ARRAY['sunset', 'cafe', 'photo-op', 'late-night'],
    'Low',
    ST_SetSRID(ST_MakePoint(72.8221, 19.0695), 4326)::geography,
    90
  ),
  (
    '11111111-1111-4111-8111-111111111110',
    'Kala Ghoda Reading Roost',
    'Warm corner tables, vintage arches, and quiet laptop-friendly ambience tucked in South Bombay.',
    ARRAY['study', 'cafe', 'photo-op'],
    'Mid',
    ST_SetSRID(ST_MakePoint(72.8321, 18.9281), 4326)::geography,
    88
  )
ON CONFLICT (id) DO NOTHING;
