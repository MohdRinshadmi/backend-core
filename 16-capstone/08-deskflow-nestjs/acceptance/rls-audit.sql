-- Lists every hole in the row-level security. No rows means that nothing was found.
-- Run it with the role of your SERVICE, not with the owner of the tables:
--   psql "$DATABASE_URL" -At -f rls-audit.sql
SELECT 'role ' || rolname || ' ignores row-level security (superuser or BYPASSRLS)' AS problem
FROM pg_roles
WHERE rolname = current_user AND (rolsuper OR rolbypassrls)
UNION ALL
SELECT 'table ' || c.oid::regclass || CASE
    WHEN NOT c.relrowsecurity THEN ': row-level security is off'
    WHEN NOT EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid) THEN ': no policy'
    ELSE ': the service owns it, and FORCE ROW LEVEL SECURITY is missing'
  END
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
WHERE c.relkind IN ('r', 'p')
  AND n.nspname !~ '^(pg_|information_schema)'
  AND (NOT c.relrowsecurity
    OR NOT EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid)
    OR (pg_has_role(current_user, c.relowner, 'USAGE') AND NOT c.relforcerowsecurity))
UNION ALL
SELECT 'view ' || c.oid::regclass || ': runs with the rights of its owner, security_invoker is missing'
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
WHERE c.relkind = 'v'
  AND n.nspname !~ '^(pg_|information_schema)'
  AND NOT COALESCE(c.reloptions::text ~* 'security_invoker=(true|on|1|yes)', false)
UNION ALL
SELECT 'materialized view ' || c.oid::regclass || ': cannot have row-level security'
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
WHERE c.relkind = 'm' AND n.nspname !~ '^(pg_|information_schema)'
ORDER BY 1;
