-- Fix RLS para subir fotos de propiedades desde mobile en bucket images/homes
-- Idempotente: crea policies solo si no existen.

BEGIN;

-- 1) Asegura bucket publico images
INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO NOTHING;

-- 2) Policies para prefijo homes/
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'images_homes_insert_authenticated'
  ) THEN
    CREATE POLICY images_homes_insert_authenticated
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'images'
        AND name LIKE 'homes/%'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'images_homes_update_authenticated'
  ) THEN
    CREATE POLICY images_homes_update_authenticated
      ON storage.objects
      FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'images'
        AND name LIKE 'homes/%'
      )
      WITH CHECK (
        bucket_id = 'images'
        AND name LIKE 'homes/%'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'images_homes_delete_authenticated'
  ) THEN
    CREATE POLICY images_homes_delete_authenticated
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'images'
        AND name LIKE 'homes/%'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'images_homes_select_public'
  ) THEN
    CREATE POLICY images_homes_select_public
      ON storage.objects
      FOR SELECT
      TO anon, authenticated
      USING (
        bucket_id = 'images'
        AND name LIKE 'homes/%'
      );
  END IF;
END $$;

COMMIT;
