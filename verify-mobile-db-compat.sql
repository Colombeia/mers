-- Verificacion post-fix para web + mobile (login y sesiones)

SELECT
  to_regclass('public.usersessions') AS usersessions_regclass,
  to_regclass('public."User"') AS user_regclass,
  to_regclass('public."Home"') AS home_regclass,
  to_regclass('public.property_types') AS property_types_regclass,
  to_regclass('public."Banner"') AS banner_regclass,
  to_regtype('public."UserRole"') AS userrole_type;

SELECT
  has_schema_privilege('anon', 'public', 'USAGE') AS anon_schema_usage,
  has_schema_privilege('authenticated', 'public', 'USAGE') AS auth_schema_usage,
  has_table_privilege('anon', 'public."Home"', 'SELECT') AS anon_home_select,
  has_table_privilege('anon', 'public.property_types', 'SELECT') AS anon_property_types_select,
  has_table_privilege('anon', 'public."Banner"', 'SELECT') AS anon_banner_select,
  has_table_privilege('authenticated', 'public."User"', 'SELECT') AS auth_user_select,
  has_table_privilege('authenticated', 'public.usersessions', 'SELECT') AS auth_usersessions_select,
  has_table_privilege('authenticated', 'public.usersessions', 'INSERT') AS auth_usersessions_insert,
  has_table_privilege('authenticated', 'public.usersessions', 'UPDATE') AS auth_usersessions_update;

SELECT
  e.enumlabel AS userrole_value
FROM pg_type t
JOIN pg_enum e ON e.enumtypid = t.oid
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public'
  AND t.typname = 'UserRole'
ORDER BY e.enumsortorder;

SELECT
  column_name,
  data_type,
  udt_name,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND lower(table_name) = 'user'
  AND column_name IN ('id', 'email', 'role', 'createdAt', 'updatedAt')
ORDER BY column_name;

SELECT
  COALESCE((
    SELECT c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'usersessions'
  ), false) AS usersessions_rls_enabled,
  EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_class cls ON cls.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = cls.relnamespace
    WHERE n.nspname = 'public'
      AND cls.relname = 'usersessions'
      AND con.contype = 'u'
      AND pg_get_constraintdef(con.oid) ILIKE '%(user_id, device_id)%'
  ) AS usersessions_unique_user_device;

SELECT
  schemaname,
  tablename,
  policyname,
  cmd,
  roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'usersessions'
ORDER BY policyname;