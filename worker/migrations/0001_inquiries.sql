-- INBrownTown 2.0 — initial schema (Cloudflare D1 / SQLite)
-- Apply:  npx wrangler d1 migrations apply inbrowntown --local   (or --remote)

-- One row per enquiry. The email "outbox" lives on the same row
-- (email_status / email_attempts / email_next_attempt_at), so saving the
-- enquiry and queuing its notification is a single atomic INSERT.
CREATE TABLE inquiries (
  id                    TEXT PRIMARY KEY,            -- UUID v4
  created_at            TEXT NOT NULL,               -- ISO-8601 UTC
  updated_at            TEXT NOT NULL,
  name                  TEXT NOT NULL,
  business              TEXT NOT NULL,
  city                  TEXT NOT NULL DEFAULT '',
  phone                 TEXT NOT NULL,
  email                 TEXT NOT NULL DEFAULT '',
  service               TEXT NOT NULL,
  budget                TEXT NOT NULL DEFAULT '',
  message               TEXT NOT NULL,
  lang                  TEXT NOT NULL CHECK (lang IN ('mr', 'hi', 'en')),
  consent_at            TEXT NOT NULL,               -- when the visitor ticked the privacy consent
  status                TEXT NOT NULL DEFAULT 'NEW'
                        CHECK (status IN ('NEW', 'CONTACTED', 'IN_PROGRESS', 'CLOSED')),
  notes                 TEXT NOT NULL DEFAULT '',    -- internal, admin-only
  archived_at           TEXT,                        -- NULL = active; set = archived (soft delete)
  email_status          TEXT NOT NULL DEFAULT 'PENDING'
                        CHECK (email_status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED')),
  email_attempts        INTEGER NOT NULL DEFAULT 0,
  email_next_attempt_at TEXT,                        -- NULL when nothing left to do
  email_last_error      TEXT NOT NULL DEFAULT ''     -- short provider status only, never message content
);

-- Dashboard list: active/archived × status, newest first.
CREATE INDEX idx_inquiries_list ON inquiries (archived_at, status, created_at DESC);
-- Dashboard list without a status filter.
CREATE INDEX idx_inquiries_created ON inquiries (created_at DESC);
-- Outbox worker: due notifications only.
CREATE INDEX idx_inquiries_outbox ON inquiries (email_status, email_next_attempt_at)
  WHERE email_status IN ('PENDING', 'FAILED');

-- Fixed-window rate limiting for the public endpoint. Keys are salted
-- SHA-256 hashes of the client IP — raw IP addresses are never stored.
CREATE TABLE rate_limits (
  key          TEXT NOT NULL,
  window_start INTEGER NOT NULL,                     -- epoch ms, start of window
  count        INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX idx_rate_limits_window ON rate_limits (window_start);
