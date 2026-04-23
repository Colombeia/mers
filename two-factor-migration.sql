-- ============================================================
-- MIGRACIÓN: Autenticación de Dos Factores (2FA por email)
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- 1. Agregar campo two_factor_enabled a tabla User
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "two_factor_enabled" BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Tabla de códigos temporales 2FA
CREATE TABLE IF NOT EXISTS "two_factor_codes" (
  "id"         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  "code_hash"  TEXT        NOT NULL,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "used"       BOOLEAN     NOT NULL DEFAULT FALSE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_2fa_codes_user_id   ON "two_factor_codes"("user_id");
CREATE INDEX IF NOT EXISTS idx_2fa_codes_expires_at ON "two_factor_codes"("expires_at");

-- 3. RLS para two_factor_codes
ALTER TABLE "two_factor_codes" ENABLE ROW LEVEL SECURITY;

-- Los usuarios solo pueden leer/actualizar sus propios códigos
DROP POLICY IF EXISTS "Users manage own 2FA codes" ON "two_factor_codes";
CREATE POLICY "Users manage own 2FA codes"
  ON "two_factor_codes"
  FOR ALL
  USING (auth.uid() = "user_id")
  WITH CHECK (auth.uid() = "user_id");

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON "two_factor_codes" TO authenticated;

-- 4. Función helper: limpiar códigos expirados (llamada automáticamente al verificar)
CREATE OR REPLACE FUNCTION cleanup_expired_2fa_codes()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  DELETE FROM "two_factor_codes"
  WHERE "expires_at" < now() OR "used" = TRUE;
$$;

-- ============================================================
-- FIN DE MIGRACIÓN
-- ============================================================
