-- ============================================================
-- Migración: Tabla WithdrawalRequest (Retiros de Anfitrión)
-- Aplicar en Supabase SQL Editor o con psql
-- ============================================================

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE "WithdrawalCurrency" AS ENUM ('USD', 'VES');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "WithdrawalMethod" AS ENUM ('ZELLE', 'TRANSFERENCIA', 'PAGO_MOVIL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Tabla principal
CREATE TABLE IF NOT EXISTS public."WithdrawalRequest" (
  "id"             TEXT        NOT NULL DEFAULT gen_random_uuid()::text,
  "hostId"         TEXT        NOT NULL,
  "amount"         DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
  "currency"       "WithdrawalCurrency" NOT NULL DEFAULT 'USD',
  "status"         "WithdrawalStatus"   NOT NULL DEFAULT 'PENDING',
  "paymentMethod"  "WithdrawalMethod"   NOT NULL,
  "paymentDetails" JSONB       NOT NULL DEFAULT '{}',
  "adminNotes"     TEXT,
  "processedAt"    TIMESTAMPTZ,
  "createdAt"      TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt"      TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT "WithdrawalRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WithdrawalRequest_hostId_fkey"
    FOREIGN KEY ("hostId") REFERENCES public."User"("id") ON DELETE CASCADE
);

-- 3. Índices
CREATE INDEX IF NOT EXISTS "WithdrawalRequest_hostId_createdAt_idx"
  ON public."WithdrawalRequest" ("hostId", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "WithdrawalRequest_status_idx"
  ON public."WithdrawalRequest" ("status");

CREATE INDEX IF NOT EXISTS "WithdrawalRequest_currency_idx"
  ON public."WithdrawalRequest" ("currency");

-- 4. Auto-update updatedAt
CREATE OR REPLACE FUNCTION update_withdrawal_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW."updatedAt" = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS withdrawal_updated_at_trigger ON public."WithdrawalRequest";
CREATE TRIGGER withdrawal_updated_at_trigger
  BEFORE UPDATE ON public."WithdrawalRequest"
  FOR EACH ROW EXECUTE FUNCTION update_withdrawal_updated_at();

-- 5. RLS
ALTER TABLE public."WithdrawalRequest" ENABLE ROW LEVEL SECURITY;

-- Hosts solo ven sus propios retiros
DROP POLICY IF EXISTS "withdrawal_select_own" ON public."WithdrawalRequest";
CREATE POLICY "withdrawal_select_own"
  ON public."WithdrawalRequest"
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = "hostId");

-- Hosts solo crean sus propios retiros
DROP POLICY IF EXISTS "withdrawal_insert_own" ON public."WithdrawalRequest";
CREATE POLICY "withdrawal_insert_own"
  ON public."WithdrawalRequest"
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = "hostId");

-- Admins pueden leer todos los retiros (para panel admin)
DROP POLICY IF EXISTS "withdrawal_select_admin" ON public."WithdrawalRequest";
CREATE POLICY "withdrawal_select_admin"
  ON public."WithdrawalRequest"
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public."User" u
      WHERE u.id = auth.uid()::text
        AND u.role IN ('ADMIN', 'SUPERADMIN')
    )
  );

-- Admins pueden actualizar (aprobar/rechazar)
DROP POLICY IF EXISTS "withdrawal_update_admin" ON public."WithdrawalRequest";
CREATE POLICY "withdrawal_update_admin"
  ON public."WithdrawalRequest"
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public."User" u
      WHERE u.id = auth.uid()::text
        AND u.role IN ('ADMIN', 'SUPERADMIN')
    )
  );

-- 6. Grants
GRANT SELECT, INSERT ON public."WithdrawalRequest" TO authenticated;

-- ============================================================
-- Vista auxiliar de wallets por host y moneda
-- Usada por /api/host/withdrawals para calcular disponible
-- ============================================================
CREATE OR REPLACE VIEW public."HostWalletSummary" AS
SELECT
  r."hostId",
  r."currency",

  -- Ingresos totales de reservas COMPLETADAS de propiedades del host
  COALESCE((
    SELECT SUM(pay.amount)
    FROM public."Payment" pay
    JOIN public."Reservation" res ON res.id = pay."reservationId"
    JOIN public."Home" h ON h.id = res."homeId"
    WHERE h."userId" = r."hostId"
      AND pay.status = 'CONFIRMED'
      AND res.status = 'COMPLETED'
      AND pay.currency::text = r."currency"::text
  ), 0) AS "totalEarned",

  -- Total ya retirado (COMPLETED)
  COALESCE(SUM(
    CASE WHEN r.status = 'COMPLETED' THEN r.amount ELSE 0 END
  ), 0) AS "totalWithdrawn",

  -- En proceso de retiro (PENDING + PROCESSING)
  COALESCE(SUM(
    CASE WHEN r.status IN ('PENDING', 'PROCESSING') THEN r.amount ELSE 0 END
  ), 0) AS "pendingRelease"

FROM public."WithdrawalRequest" r
GROUP BY r."hostId", r."currency";

GRANT SELECT ON public."HostWalletSummary" TO authenticated;
