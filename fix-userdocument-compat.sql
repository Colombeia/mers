-- Compatibilidad: evita error 42P01 `relation "UserDocument" does not exist`
-- Uso: ejecutar en Supabase SQL Editor o en tu pipeline de migraciones del backend web.

CREATE TABLE IF NOT EXISTS "UserDocument" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL REFERENCES "User" ("id") ON DELETE CASCADE,
  "document1Image" TEXT,
  "document2Image" TEXT,
  "selfieImage" TEXT,
  "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "moderationReason" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "UserDocument_userId_key"
  ON "UserDocument" ("userId");

CREATE INDEX IF NOT EXISTS "UserDocument_verificationStatus_idx"
  ON "UserDocument" ("verificationStatus");

CREATE OR REPLACE FUNCTION set_user_document_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW."updatedAt" = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_document_updated_at ON "UserDocument";

CREATE TRIGGER trg_user_document_updated_at
BEFORE UPDATE ON "UserDocument"
FOR EACH ROW
EXECUTE FUNCTION set_user_document_updated_at();
