-- VestiAR Database Schema
-- Run: psql -U vestiar -d vestiar -f database/migrations/001_initial.sql

BEGIN;

-- Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Body scan sessions
CREATE TABLE IF NOT EXISTS body_scan_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    height_cm NUMERIC,
    weight_kg NUMERIC,
    status TEXT DEFAULT 'pending',
    job_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Scan image metadata (source images stored separately from avatar)
CREATE TABLE IF NOT EXISTS scan_image_metadata (
    id UUID PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES body_scan_sessions(id) ON DELETE CASCADE,
    angle TEXT NOT NULL,
    storage_key TEXT,
    captured_at TIMESTAMPTZ DEFAULT NOW()
);

-- Body profiles (avatar + measurements)
CREATE TABLE IF NOT EXISTS body_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scan_session_id UUID REFERENCES body_scan_sessions(id) ON DELETE SET NULL,
    skin_tone TEXT DEFAULT '#c8956c',
    avatar_asset_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Estimated measurements
CREATE TABLE IF NOT EXISTS estimated_measurements (
    id UUID PRIMARY KEY,
    profile_id UUID NOT NULL REFERENCES body_profiles(id) ON DELETE CASCADE,
    measurement_key TEXT NOT NULL,
    value NUMERIC NOT NULL,
    unit TEXT DEFAULT 'cm',
    confidence TEXT DEFAULT 'low',
    source TEXT DEFAULT 'inferred'
);

-- Try-on sessions
CREATE TABLE IF NOT EXISTS tryon_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    selected_size TEXT,
    selected_color TEXT,
    tryon_image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Saved outfits
CREATE TABLE IF NOT EXISTS saved_outfits (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    items JSONB DEFAULT '[]',
    preview_image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Wardrobe items
CREATE TABLE IF NOT EXISTS wardrobe_items (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    purchased_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Product feedback
CREATE TABLE IF NOT EXISTS product_feedback (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id UUID REFERENCES tryon_sessions(id) ON DELETE SET NULL,
    fit_as_expected BOOLEAN,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_body_profiles_user ON body_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_tryon_sessions_user ON tryon_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_wardrobe_user ON wardrobe_items(user_id);
CREATE INDEX IF NOT EXISTS idx_outfits_user ON saved_outfits(user_id);

COMMIT;
