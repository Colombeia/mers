-- Fix RLS para crear propiedades desde mobile (Home + HomeAmenity)
-- Idempotente y seguro para ejecutar varias veces.

BEGIN;

DO $$
BEGIN
  -- HOME
  IF to_regclass('public."Home"') IS NOT NULL THEN
    ALTER TABLE public."Home" ENABLE ROW LEVEL SECURITY;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'Home'
        AND policyname = 'home_select_own'
    ) THEN
      CREATE POLICY home_select_own
        ON public."Home"
        FOR SELECT
        TO authenticated
        USING (auth.uid()::text = "userId");
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'Home'
        AND policyname = 'home_insert_own'
    ) THEN
      CREATE POLICY home_insert_own
        ON public."Home"
        FOR INSERT
        TO authenticated
        WITH CHECK (auth.uid()::text = "userId");
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'Home'
        AND policyname = 'home_update_own'
    ) THEN
      CREATE POLICY home_update_own
        ON public."Home"
        FOR UPDATE
        TO authenticated
        USING (auth.uid()::text = "userId")
        WITH CHECK (auth.uid()::text = "userId");
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'Home'
        AND policyname = 'home_delete_own'
    ) THEN
      CREATE POLICY home_delete_own
        ON public."Home"
        FOR DELETE
        TO authenticated
        USING (auth.uid()::text = "userId");
    END IF;
  END IF;

  -- HOME AMENITY
  IF to_regclass('public."HomeAmenity"') IS NOT NULL THEN
    ALTER TABLE public."HomeAmenity" ENABLE ROW LEVEL SECURITY;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'HomeAmenity'
        AND policyname = 'homeamenity_insert_owner'
    ) THEN
      CREATE POLICY homeamenity_insert_owner
        ON public."HomeAmenity"
        FOR INSERT
        TO authenticated
        WITH CHECK (
          EXISTS (
            SELECT 1
            FROM public."Home" h
            WHERE h.id = "HomeAmenity"."homeId"
              AND h."userId" = auth.uid()::text
          )
        );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'HomeAmenity'
        AND policyname = 'homeamenity_select_owner'
    ) THEN
      CREATE POLICY homeamenity_select_owner
        ON public."HomeAmenity"
        FOR SELECT
        TO authenticated
        USING (
          EXISTS (
            SELECT 1
            FROM public."Home" h
            WHERE h.id = "HomeAmenity"."homeId"
              AND h."userId" = auth.uid()::text
          )
        );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'HomeAmenity'
        AND policyname = 'homeamenity_delete_owner'
    ) THEN
      CREATE POLICY homeamenity_delete_owner
        ON public."HomeAmenity"
        FOR DELETE
        TO authenticated
        USING (
          EXISTS (
            SELECT 1
            FROM public."Home" h
            WHERE h.id = "HomeAmenity"."homeId"
              AND h."userId" = auth.uid()::text
          )
        );
    END IF;
  END IF;
END $$;

COMMIT;
