-- KuraSmart Database Schema
-- PostgreSQL 14+

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE gender_enum AS ENUM ('MALE', 'FEMALE');
CREATE TYPE nutritional_status_enum AS ENUM ('NORMAL', 'MAM', 'SAM');
CREATE TYPE notification_type_enum AS ENUM ('MEASUREMENT_REMINDER', 'RISK_ALERT', 'GROWTH_CONCERN', 'RECO_REMINDER');

-- Parents (users)
CREATE TABLE IF NOT EXISTS parents (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name           VARCHAR(150) NOT NULL,
  email               VARCHAR(150) UNIQUE NOT NULL,
  phone_number        VARCHAR(20) UNIQUE,
  password_hash       VARCHAR(255) NOT NULL,
  preferred_language  VARCHAR(10) NOT NULL DEFAULT 'en',
  is_verified         BOOLEAN NOT NULL DEFAULT false,
  is_active           BOOLEAN NOT NULL DEFAULT true,
  failed_login_count  INTEGER NOT NULL DEFAULT 0,
  locked_until        TIMESTAMPTZ,
  otp_code            VARCHAR(6),
  otp_expires_at      TIMESTAMPTZ,
  reset_token         VARCHAR(255),
  reset_token_expires TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at       TIMESTAMPTZ
);

-- Children
CREATE TABLE IF NOT EXISTS children (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id        UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  given_name       VARCHAR(100) NOT NULL,
  date_of_birth    DATE NOT NULL,
  gender           gender_enum NOT NULL,
  birth_weight_kg  DECIMAL(4,2),
  birth_notes      TEXT,
  is_archived      BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Measurements
CREATE TABLE IF NOT EXISTS measurements (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id            UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  parent_id           UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  measurement_date    DATE NOT NULL,
  age_months          INTEGER NOT NULL,
  height_cm           DECIMAL(5,2),
  weight_kg           DECIMAL(5,2),
  muac_cm             DECIMAL(4,2),
  zscore_hfa          DECIMAL(6,3),
  zscore_wfa          DECIMAL(6,3),
  zscore_wfh          DECIMAL(6,3),
  nutritional_status  nutritional_status_enum NOT NULL DEFAULT 'NORMAL',
  growth_faltering    BOOLEAN NOT NULL DEFAULT false,
  parent_notes        TEXT,
  synced              BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Pantry sessions
CREATE TABLE IF NOT EXISTS pantry_sessions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id        UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  child_id         UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  ingredient_names TEXT[] NOT NULL DEFAULT '{}',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- AI Recommendations
CREATE TABLE IF NOT EXISTS recommendations (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id          UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  child_id           UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  measurement_id     UUID REFERENCES measurements(id) ON DELETE SET NULL,
  pantry_session_id  UUID REFERENCES pantry_sessions(id) ON DELETE SET NULL,
  ai_response_json   JSONB NOT NULL,
  is_saved           BOOLEAN NOT NULL DEFAULT false,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  child_id    UUID REFERENCES children(id) ON DELETE CASCADE,
  type        notification_type_enum NOT NULL,
  message_en  TEXT NOT NULL,
  message_rw  TEXT,
  is_read     BOOLEAN NOT NULL DEFAULT false,
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   UUID REFERENCES parents(id) ON DELETE SET NULL,
  event_type  VARCHAR(50) NOT NULL,
  ip_address  INET,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_children_parent_id ON children(parent_id);
CREATE INDEX IF NOT EXISTS idx_measurements_child_id ON measurements(child_id);
CREATE INDEX IF NOT EXISTS idx_measurements_parent_id ON measurements(parent_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_child_id ON recommendations(child_id);
CREATE INDEX IF NOT EXISTS idx_notifications_parent_id ON notifications(parent_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_parent_id ON audit_logs(parent_id);
