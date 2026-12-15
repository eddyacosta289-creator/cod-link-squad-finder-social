-- Migración idempotente para flujo de estados en creator_events:
-- draft ("Borrador"), pending_review ("En revisión"), approved ("Aprobado"), rejected ("Rechazado")
-- y bandera published_to_feed para visibilidad pública en el Feed Principal (Inicio).

ALTER TABLE IF EXISTS public.creator_events
  ADD COLUMN IF NOT EXISTS published_to_feed boolean NOT NULL DEFAULT true;

DO $$
DECLARE
  constraint_rec record;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'creator_events'
  ) THEN
    FOR constraint_rec IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'creator_events'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%status%'
    LOOP
      EXECUTE format(
        'ALTER TABLE public.creator_events DROP CONSTRAINT IF EXISTS %I',
        constraint_rec.conname
      );
    END LOOP;

    ALTER TABLE public.creator_events
      ADD CONSTRAINT creator_events_status_check
      CHECK (
        status IN (
          'draft',
          'pending_review',
          'approved',
          'rejected',
          'active',
          'pending_payment',
          'closed',
          'pendiente',
          'aprobado',
          'cerrado',
          'rechazado'
        )
      );
  END IF;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;
