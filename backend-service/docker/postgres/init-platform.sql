-- Runs once on fresh PostgreSQL initialization to prepare PgBouncer auth lookup
CREATE SCHEMA IF NOT EXISTS pgbouncer;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pgbouncer') THEN
    CREATE ROLE pgbouncer WITH LOGIN PASSWORD 'CHANGE_ME_STRONG_PGBOUNCER_PASSWORD';
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION pgbouncer.get_auth(p_usename TEXT)
RETURNS TABLE(usename NAME, passwd TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT u.usename, u.passwd
  FROM pg_shadow u
  WHERE u.usename = p_usename;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

REVOKE ALL ON FUNCTION pgbouncer.get_auth(TEXT) FROM PUBLIC;
GRANT USAGE ON SCHEMA pgbouncer TO pgbouncer;
GRANT EXECUTE ON FUNCTION pgbouncer.get_auth(TEXT) TO pgbouncer;
