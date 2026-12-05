-- Apply to a dedicated D1 database. These records contain no questions or responses.
CREATE TABLE IF NOT EXISTS ai_reservations (
  id TEXT PRIMARY KEY,
  day INTEGER NOT NULL,
  started INTEGER NOT NULL,
  lease_until INTEGER NOT NULL,
  session_key TEXT NOT NULL,
  network_key TEXT NOT NULL,
  reserved INTEGER NOT NULL CHECK (reserved > 0),
  outcome TEXT NOT NULL DEFAULT 'running' CHECK (outcome IN ('running','accepted','invalid','unavailable','timeout')),
  input_tokens INTEGER,
  output_tokens INTEGER,
  duration_ms INTEGER,
  citations INTEGER
);
CREATE INDEX IF NOT EXISTS ai_reservations_day ON ai_reservations(day);
CREATE INDEX IF NOT EXISTS ai_reservations_lease ON ai_reservations(lease_until);
CREATE INDEX IF NOT EXISTS ai_reservations_session ON ai_reservations(day,session_key);
CREATE INDEX IF NOT EXISTS ai_reservations_network ON ai_reservations(day,network_key);
