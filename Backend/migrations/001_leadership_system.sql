
BEGIN;

CREATE TABLE spiritual_years (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    year_name VARCHAR(20) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'active', 'closed')),
    created_by BIGINT REFERENCES members(id) ON DELETE SET NULL,
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT spiritual_year_dates_valid CHECK (end_date > start_date)
);

CREATE UNIQUE INDEX spiritual_years_one_active_idx
ON spiritual_years (status)
WHERE status = 'active';

CREATE TABLE leadership_positions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    position_key VARCHAR(60) NOT NULL UNIQUE,
    position_name VARCHAR(100) NOT NULL UNIQUE,
    responsibilities TEXT NOT NULL DEFAULT '',
    display_order SMALLINT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE leadership_appointments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spiritual_year_id BIGINT NOT NULL
        REFERENCES spiritual_years(id) ON DELETE RESTRICT,
    position_id BIGINT NOT NULL
        REFERENCES leadership_positions(id) ON DELETE RESTRICT,
    member_id BIGINT NOT NULL
        REFERENCES members(id) ON DELETE RESTRICT,
    responsibilities_snapshot TEXT NOT NULL,
    leadership_photo_data BYTEA,
    leadership_photo_mime_type VARCHAR(50),
    leadership_photo_updated_at TIMESTAMPTZ,
    approval_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    approved_by BIGINT REFERENCES members(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    end_reason TEXT,
    appointed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by BIGINT REFERENCES members(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT leadership_photo_metadata_valid CHECK (
        (leadership_photo_data IS NULL AND leadership_photo_mime_type IS NULL)
        OR
        (leadership_photo_data IS NOT NULL AND leadership_photo_mime_type IN (
            'image/jpeg', 'image/png', 'image/webp'
        ))
    ),
    CONSTRAINT leadership_approval_metadata_valid CHECK (
        (approval_status = 'approved' AND approved_at IS NOT NULL)
        OR
        (approval_status <> 'approved' AND approved_at IS NULL)
    )
);

CREATE UNIQUE INDEX leadership_one_active_position_per_year_idx
ON leadership_appointments (spiritual_year_id, position_id)
WHERE ended_at IS NULL;

CREATE UNIQUE INDEX leadership_one_active_position_per_member_idx
ON leadership_appointments (spiritual_year_id, member_id)
WHERE ended_at IS NULL;

CREATE INDEX leadership_appointments_member_idx
ON leadership_appointments (member_id);

CREATE INDEX leadership_appointments_year_idx
ON leadership_appointments (spiritual_year_id);

CREATE INDEX leadership_appointments_public_idx
ON leadership_appointments (spiritual_year_id, approval_status)
WHERE ended_at IS NULL;

CREATE TABLE leadership_audit_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id BIGINT REFERENCES members(id) ON DELETE SET NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id BIGINT NOT NULL,
    action VARCHAR(50) NOT NULL,
    previous_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX leadership_audit_entity_idx
ON leadership_audit_logs (entity_type, entity_id, created_at DESC);

CREATE INDEX leadership_audit_actor_idx
ON leadership_audit_logs (actor_id, created_at DESC);

INSERT INTO leadership_positions
    (position_key, position_name, display_order)
VALUES
    ('chairperson', 'Chairperson', 1),
    ('deputy_chairperson', 'Deputy Chairperson', 2),
    ('secretary', 'Secretary', 3),
    ('deputy_secretary', 'Deputy Secretary', 4),
    ('treasurer', 'Treasurer', 5),
    ('prayer_director', 'Prayer Director', 6),
    ('music_director', 'Music Director', 7),
    ('mission_director', 'Mission Director', 8),
    ('discipleship_director', 'Discipleship Director', 9),
    ('hospitality_director', 'Hospitality Director', 10),
    ('media_and_art_director', 'Media and Art Director', 11);

INSERT INTO permissions (permission_key, description)
VALUES (
    'leadership.manage',
    'Manage spiritual years, leadership appointments, photographs, approvals and archives.'
)
ON CONFLICT (permission_key) DO NOTHING;

COMMIT;
