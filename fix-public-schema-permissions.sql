-- Compatibilidad web + mobile: corrige permisos de schema public y garantiza usersessions.
-- Uso: ejecutar en Supabase SQL Editor despues de migraciones Prisma.

BEGIN;

-- Permite que los roles de API accedan al schema public.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Aplica GRANT solo si la tabla existe en este entorno.
DO $$
BEGIN
	IF to_regclass('public."Home"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT ON TABLE public."Home" TO anon, authenticated';
	END IF;

	IF to_regclass('public."Favorite"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT, INSERT, DELETE ON TABLE public."Favorite" TO authenticated';
	END IF;

	IF to_regclass('public."Reservation"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."Reservation" TO authenticated';
	END IF;

	IF to_regclass('public."Payment"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT, INSERT, UPDATE ON TABLE public."Payment" TO authenticated';
	END IF;

	IF to_regclass('public.property_types') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT ON TABLE public.property_types TO anon, authenticated';
	END IF;

	IF to_regclass('public."Banner"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT ON TABLE public."Banner" TO anon, authenticated';
	END IF;

	IF to_regclass('public."User"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT, UPDATE ON TABLE public."User" TO authenticated';
	END IF;

	IF to_regclass('public."PlatformConfig"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT ON TABLE public."PlatformConfig" TO anon, authenticated';
	END IF;

	IF to_regclass('public."BcvRateHistory"') IS NOT NULL THEN
		EXECUTE 'GRANT SELECT ON TABLE public."BcvRateHistory" TO anon, authenticated';
	END IF;
END $$;

-- Si RLS esta activo en tablas publicas, los GRANT no bastan: crear politicas de lectura.
DO $$
BEGIN
	IF to_regclass('public."Home"') IS NOT NULL THEN
		ALTER TABLE public."Home" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Home'
				AND policyname = 'home_public_read'
		) THEN
			CREATE POLICY home_public_read
				ON public."Home"
				FOR SELECT
				TO anon, authenticated
				USING ("publishStatus" = 'APPROVED');
		END IF;
	END IF;

	IF to_regclass('public.property_types') IS NOT NULL THEN
		ALTER TABLE public.property_types ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'property_types'
				AND policyname = 'property_types_public_read'
		) THEN
			CREATE POLICY property_types_public_read
				ON public.property_types
				FOR SELECT
				TO anon, authenticated
				USING (true);
		END IF;
	END IF;

	IF to_regclass('public."Banner"') IS NOT NULL THEN
		ALTER TABLE public."Banner" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Banner'
				AND policyname = 'banner_public_read'
		) THEN
			CREATE POLICY banner_public_read
				ON public."Banner"
				FOR SELECT
				TO anon, authenticated
				USING (true);
		END IF;
	END IF;

	IF to_regclass('public."Favorite"') IS NOT NULL THEN
		ALTER TABLE public."Favorite" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Favorite'
				AND policyname = 'favorite_select_own'
		) THEN
			CREATE POLICY favorite_select_own
				ON public."Favorite"
				FOR SELECT
				TO authenticated
				USING (auth.uid()::text = "userId");
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Favorite'
				AND policyname = 'favorite_insert_own'
		) THEN
			CREATE POLICY favorite_insert_own
				ON public."Favorite"
				FOR INSERT
				TO authenticated
				WITH CHECK (auth.uid()::text = "userId");
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Favorite'
				AND policyname = 'favorite_delete_own'
		) THEN
			CREATE POLICY favorite_delete_own
				ON public."Favorite"
				FOR DELETE
				TO authenticated
				USING (auth.uid()::text = "userId");
		END IF;
	END IF;

	IF to_regclass('public."User"') IS NOT NULL THEN
		ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'User'
				AND policyname = 'user_select_own'
		) THEN
			CREATE POLICY user_select_own
				ON public."User"
				FOR SELECT
				TO authenticated
				USING (auth.uid()::text = id);
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'User'
				AND policyname = 'user_update_own'
		) THEN
			CREATE POLICY user_update_own
				ON public."User"
				FOR UPDATE
				TO authenticated
				USING (auth.uid()::text = id)
				WITH CHECK (auth.uid()::text = id);
		END IF;

		-- Nota: no crear policy "admin all" sobre la misma tabla User porque genera
		-- recursión infinita en RLS (42P17) al auto-consultar User dentro de su policy.
		EXECUTE 'DROP POLICY IF EXISTS user_select_admin_all ON public."User"';
	END IF;

	IF to_regclass('public."PlatformConfig"') IS NOT NULL THEN
		ALTER TABLE public."PlatformConfig" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'PlatformConfig'
				AND policyname = 'platformconfig_public_read'
		) THEN
			CREATE POLICY platformconfig_public_read
				ON public."PlatformConfig"
				FOR SELECT
				TO anon, authenticated
				USING (true);
		END IF;
	END IF;

	IF to_regclass('public."BcvRateHistory"') IS NOT NULL THEN
		ALTER TABLE public."BcvRateHistory" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'BcvRateHistory'
				AND policyname = 'bcvratehistory_public_read'
		) THEN
			CREATE POLICY bcvratehistory_public_read
				ON public."BcvRateHistory"
				FOR SELECT
				TO anon, authenticated
				USING (true);
		END IF;
	END IF;

	IF to_regclass('public."Reservation"') IS NOT NULL THEN
		ALTER TABLE public."Reservation" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Reservation'
				AND policyname = 'reservation_select_own'
		) THEN
			CREATE POLICY reservation_select_own
				ON public."Reservation"
				FOR SELECT
				TO authenticated
				USING (auth.uid()::text = "userId");
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Reservation'
				AND policyname = 'reservation_insert_own'
		) THEN
			CREATE POLICY reservation_insert_own
				ON public."Reservation"
				FOR INSERT
				TO authenticated
				WITH CHECK (auth.uid()::text = "userId");
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Reservation'
				AND policyname = 'reservation_update_own'
		) THEN
			CREATE POLICY reservation_update_own
				ON public."Reservation"
				FOR UPDATE
				TO authenticated
				USING (auth.uid()::text = "userId")
				WITH CHECK (auth.uid()::text = "userId");
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Reservation'
				AND policyname = 'reservation_delete_own'
		) THEN
			CREATE POLICY reservation_delete_own
				ON public."Reservation"
				FOR DELETE
				TO authenticated
				USING (auth.uid()::text = "userId");
		END IF;
	END IF;

	IF to_regclass('public."Payment"') IS NOT NULL THEN
		ALTER TABLE public."Payment" ENABLE ROW LEVEL SECURITY;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Payment'
				AND policyname = 'payment_select_own'
		) THEN
			CREATE POLICY payment_select_own
				ON public."Payment"
				FOR SELECT
				TO authenticated
				USING (
					EXISTS (
						SELECT 1
						FROM public."Reservation" r
						WHERE r.id = "Payment"."reservationId"
							AND r."userId" = auth.uid()::text
					)
				);
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Payment'
				AND policyname = 'payment_insert_own'
		) THEN
			CREATE POLICY payment_insert_own
				ON public."Payment"
				FOR INSERT
				TO authenticated
				WITH CHECK (
					EXISTS (
						SELECT 1
						FROM public."Reservation" r
						WHERE r.id = "Payment"."reservationId"
							AND r."userId" = auth.uid()::text
					)
				);
		END IF;

		IF NOT EXISTS (
			SELECT 1
			FROM pg_policies
			WHERE schemaname = 'public'
				AND tablename = 'Payment'
				AND policyname = 'payment_update_own'
		) THEN
			CREATE POLICY payment_update_own
				ON public."Payment"
				FOR UPDATE
				TO authenticated
				USING (
					EXISTS (
						SELECT 1
						FROM public."Reservation" r
						WHERE r.id = "Payment"."reservationId"
							AND r."userId" = auth.uid()::text
					)
				)
				WITH CHECK (
					EXISTS (
						SELECT 1
						FROM public."Reservation" r
						WHERE r.id = "Payment"."reservationId"
							AND r."userId" = auth.uid()::text
					)
				);
		END IF;
	END IF;
END $$;

-- Crea usersessions para tracking de login (web y mobile) cuando existe public."User".
DO $$
BEGIN
	IF to_regclass('public."User"') IS NULL THEN
		RAISE NOTICE 'No se encontro public."User". Se omite creacion de usersessions.';
		RETURN;
	END IF;

	BEGIN
		CREATE TABLE IF NOT EXISTS public.usersessions (
			id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
			user_id UUID NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE,
			device_id TEXT NOT NULL,
			device_name TEXT,
			os TEXT,
			browser TEXT,
			ip_address TEXT,
			location TEXT,
			last_active TIMESTAMPTZ DEFAULT now(),
			created_at TIMESTAMPTZ DEFAULT now(),
			is_active BOOLEAN DEFAULT true,
			UNIQUE(user_id, device_id)
		);

		IF EXISTS (
			SELECT 1
			FROM information_schema.columns
			WHERE table_schema = 'public'
				AND table_name = 'usersessions'
				AND column_name = 'user_id'
		) THEN
			CREATE INDEX IF NOT EXISTS idx_usersessions_user_id
				ON public.usersessions(user_id);

			CREATE INDEX IF NOT EXISTS idx_usersessions_is_active
				ON public.usersessions(is_active);

			CREATE INDEX IF NOT EXISTS idx_usersessions_created_at
				ON public.usersessions(created_at DESC);

			ALTER TABLE public.usersessions ENABLE ROW LEVEL SECURITY;

			EXECUTE 'GRANT SELECT, INSERT, UPDATE ON TABLE public.usersessions TO authenticated';
		ELSE
			RAISE NOTICE 'public.usersessions existe pero sin columna user_id; se omiten indices/policies legacy.';
		END IF;
	EXCEPTION
		WHEN OTHERS THEN
			RAISE NOTICE 'No se pudo preparar usersessions: %', SQLERRM;
	END;
END $$;

DO $$
DECLARE
	user_id_udt text;
	auth_match_expr text;
BEGIN
	IF to_regclass('public.usersessions') IS NULL THEN
		RETURN;
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public'
			AND table_name = 'usersessions'
			AND column_name = 'user_id'
	) THEN
		RAISE NOTICE 'public.usersessions sin user_id; se omite creacion de politicas RLS esperadas por mobile.';
		RETURN;
	END IF;

	SELECT c.udt_name
	INTO user_id_udt
	FROM information_schema.columns c
	WHERE c.table_schema = 'public'
		AND c.table_name = 'usersessions'
		AND c.column_name = 'user_id';

	IF user_id_udt = 'uuid' THEN
		auth_match_expr := 'auth.uid() = user_id';
	ELSE
		auth_match_expr := 'auth.uid()::text = user_id';
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM pg_policies
		WHERE schemaname = 'public'
			AND tablename = 'usersessions'
			AND policyname = 'usersessions_select_own'
	) THEN
		EXECUTE format(
			'CREATE POLICY usersessions_select_own ON public.usersessions FOR SELECT TO authenticated USING (%s)',
			auth_match_expr
		);
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM pg_policies
		WHERE schemaname = 'public'
			AND tablename = 'usersessions'
			AND policyname = 'usersessions_insert_own'
	) THEN
		EXECUTE format(
			'CREATE POLICY usersessions_insert_own ON public.usersessions FOR INSERT TO authenticated WITH CHECK (%s)',
			auth_match_expr
		);
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM pg_policies
		WHERE schemaname = 'public'
			AND tablename = 'usersessions'
			AND policyname = 'usersessions_update_own'
	) THEN
		EXECUTE format(
			'CREATE POLICY usersessions_update_own ON public.usersessions FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
			auth_match_expr,
			auth_match_expr
		);
	END IF;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Verificacion rapida:
-- SELECT
--   has_schema_privilege('anon', 'public', 'USAGE') AS anon_schema_usage,
--   has_table_privilege('anon', 'public."Home"', 'SELECT') AS anon_home_select,
--   has_table_privilege('anon', 'public.property_types', 'SELECT') AS anon_property_types_select,
--   has_table_privilege('anon', 'public."Banner"', 'SELECT') AS anon_banner_select,
--   has_table_privilege('authenticated', 'public.usersessions', 'INSERT') AS auth_usersessions_insert;
