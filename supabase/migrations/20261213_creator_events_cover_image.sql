-- Migración idempotente para soportar imagen de portada (flyer) en creator_events
-- y metadatos de eventos oficiales en publicaciones del feed (posts).

ALTER TABLE IF EXISTS public.creator_events
  ADD COLUMN IF NOT EXISTS cover_image_url text;

ALTER TABLE IF EXISTS public.posts
  ADD COLUMN IF NOT EXISTS event_meta jsonb;

-- Política sugerida en Supabase Storage (bucket público: codlink-media)
-- Permite que usuarios autenticados suban portadas dentro de la carpeta events/<uid>/...
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'objects'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'codlink_media_events_insert_own'
    ) THEN
      CREATE POLICY codlink_media_events_insert_own
        ON storage.objects
        FOR INSERT
        TO authenticated
        WITH CHECK (
          bucket_id = 'codlink-media'
          AND (storage.foldername(name))[1] = 'events'
          AND (storage.foldername(name))[2] = auth.uid()::text
        );
    END IF;
  END IF;
EXCEPTION WHEN insufficient_privilege THEN
  -- Ignorar si el rol de ejecución no posee privilegios sobre storage.objects
  NULL;
END $$;
