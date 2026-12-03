BEGIN;
SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '002_admin_sessions') AS apply_migration
\gset
\if :apply_migration
CREATE TABLE admin_sessions (
  token_hash text PRIMARY KEY,
  username text NOT NULL,
  expires_at timestamptz NOT NULL
);
INSERT INTO schema_migrations (version) VALUES ('002_admin_sessions');
\endif
COMMIT;
