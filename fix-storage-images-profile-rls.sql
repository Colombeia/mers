-- Fix RLS para subir avatar desde mobile en bucket images/profiles
-- Evita ALTER TABLE storage.objects para no requerir ownership de la tabla.

BEGIN;

-- 1) Crear bucket si no existe
INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO NOTHING;

-- 2) Policies idempotentes en storage.objects
DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM pg_policies
		WHERE schemaname = 'storage'
			AND tablename = 'objects'
			AND policyname = 'images_profiles_insert_authenticated'
	) THEN
		CREATE POLICY images_profiles_insert_authenticated
			ON storage.objects
			FOR INSERT
			TO authenticated
			WITH CHECK (
				bucket_id = 'images'
				AND name LIKE 'profiles/%'
			);
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM pg_policies
		WHERE schemaname = 'storage'
			AND tablename = 'objects'
			AND policyname = 'images_profiles_update_authenticated'
	) THEN
		CREATE POLICY images_profiles_update_authenticated
			ON storage.objects
			FOR UPDATE
			TO authenticated
			USING (
				bucket_id = 'images'
				AND name LIKE 'profiles/%'
			)
			WITH CHECK (
				bucket_id = 'images'
				AND name LIKE 'profiles/%'
			);
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM pg_policies
		WHERE schemaname = 'storage'
			AND tablename = 'objects'
			AND policyname = 'images_profiles_delete_authenticated'
	) THEN
		CREATE POLICY images_profiles_delete_authenticated
			ON storage.objects
			FOR DELETE
			TO authenticated
			USING (
				bucket_id = 'images'
				AND name LIKE 'profiles/%'
			);
	END IF;

	IF NOT EXISTS (
		SELECT 1
		FROM pg_policies
		WHERE schemaname = 'storage'
			AND tablename = 'objects'
			AND policyname = 'images_profiles_select_public'
	) THEN
		CREATE POLICY images_profiles_select_public
			ON storage.objects
			FOR SELECT
			TO anon, authenticated
			USING (
				bucket_id = 'images'
				AND name LIKE 'profiles/%'
			);
	END IF;
END $$;

COMMIT;
