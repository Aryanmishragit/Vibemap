-- VibeMap Database Schema (PostgreSQL + PostGIS)
-- Run this against a PostgreSQL database with PostGIS installed.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Spots Table (With PostGIS Geography Point)
CREATE TABLE IF NOT EXISTS spots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    vibe_tags TEXT[] NOT NULL, -- e.g. ARRAY['sunset', 'broke-friendly']
    price_tier VARCHAR(10) DEFAULT 'Free', -- 'Free', 'Low', 'Mid'
    location GEOGRAPHY(Point, 4326) NOT NULL, -- Stores (Longitude, Latitude)
    vibe_score INT DEFAULT 80,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Spatial Index for fast nearby queries
CREATE INDEX IF NOT EXISTS idx_spots_location ON spots USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_spots_vibe_tags ON spots USING GIN(vibe_tags);

-- 3. Live Check-ins / Pulse Table
CREATE TABLE IF NOT EXISTS checkins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    spot_id UUID REFERENCES spots(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    crowd_status VARCHAR(20) NOT NULL CHECK (crowd_status IN ('chill', 'moderate', 'peak')),
    note VARCHAR(140), -- e.g. "Crazy sunset right now!"
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_checkins_spot_created ON checkins (spot_id, created_at DESC);

-- 4. Bookmarks Table
CREATE TABLE IF NOT EXISTS bookmarks (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    spot_id UUID REFERENCES spots(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, spot_id)
);
