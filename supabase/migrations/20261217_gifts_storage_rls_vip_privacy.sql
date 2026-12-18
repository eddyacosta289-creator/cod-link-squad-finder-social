-- ============================================================================
-- COD LINK: Catálogo de Regalos (Storage Real), RLS Storage, Privilegios VIP
-- del Fundador (Eddyboom28), Privacidad de Monedero y Enrutado de Notificaciones
-- Script 100% idempotente y seguro para ejecutar en Supabase SQL Editor.
-- ============================================================================

-- 1. FUNCIÓN Y VÍNCULO PERMANENTE DEL DIRECTOR FUNDADOR
--    Única cuenta con privilegios de Fundador: Eddyboom28 / eddy.acosta289@gmail.com
CREATE OR REPLACE FUNCTION public.is_founder_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND (
      LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'eddy.acosta289@gmail.com'
      OR EXISTS (
        SELECT 1
          FROM public.profiles p
         WHERE p.id = auth.uid()
           AND (
             LOWER(COALESCE(p.email, '')) = 'eddy.acosta289@gmail.com'
             OR (
               p.is_founder = true
               AND (
                 LOWER(COALESCE(p.username, '')) = 'eddyboom28'
                 OR LOWER(COALESCE(p.gamer_tag, '')) = 'eddyboom28'
               )
             )
           )
      )
    );
$$;

GRANT EXECUTE ON FUNCTION public.is_founder_user() TO authenticated, anon;

-- Garantizar vínculo permanente de la cuenta del Fundador en profiles
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name = 'profiles'
  ) THEN
    ALTER TABLE public.profiles
      ADD COLUMN IF NOT EXISTS is_founder boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS is_vip boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS vip_expires_at timestamptz,
      ADD COLUMN IF NOT EXISTS link_coins integer DEFAULT 0;

    UPDATE public.profiles
       SET is_founder = true,
           is_vip = true,
           vip_expires_at = NULL,
           username = 'Eddyboom28',
           gamer_tag = 'Eddyboom28',
           cod_uid = '7452208116296253444',
           rank_level = 12,
           equipped_rank_id = COALESCE(NULLIF(equipped_rank_id, ''), 'rank-12'),
           link_coins = GREATEST(COALESCE(link_coins, 0), 50000),
           updated_at = now()
     WHERE LOWER(COALESCE(email, '')) = 'eddy.acosta289@gmail.com';
  END IF;
END $$;

-- Proteger la identidad del Fundador contra suplantación desde el cliente
CREATE OR REPLACE FUNCTION public.protect_founder_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_founder_email boolean := LOWER(COALESCE(NEW.email, '')) = 'eddy.acosta289@gmail.com';
  v_claims_founder_tag boolean := (
    LOWER(COALESCE(NEW.username, '')) = 'eddyboom28'
    OR LOWER(COALESCE(NEW.gamer_tag, '')) = 'eddyboom28'
  );
BEGIN
  -- Permitir cambios internos del SQL Editor / service_role cuando auth.uid() es NULL
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT v_is_founder_email THEN
    IF NEW.is_founder = true THEN
      RAISE EXCEPTION 'Solo la cuenta oficial del Director Fundador puede tener is_founder = true.';
    END IF;
    IF v_claims_founder_tag THEN
      RAISE EXCEPTION 'El Gamer Tag Eddyboom28 está reservado para el Director Fundador.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_founder_identity ON public.profiles;
CREATE TRIGGER trg_protect_founder_identity
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_founder_identity();


-- ============================================================================
-- 2. CATÁLOGO OFICIAL DE REGALOS (public.gifts) + SEED (20 NORMALES + 15 VIP)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.gifts (
  code text PRIMARY KEY,
  name text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('normal', 'vip')),
  bucket_name text NOT NULL,
  storage_path text NOT NULL,
  public_url text NOT NULL,
  price_coins integer NOT NULL DEFAULT 0 CHECK (price_coins >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  accent_color text,
  icon_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gifts
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS tier text,
  ADD COLUMN IF NOT EXISTS bucket_name text,
  ADD COLUMN IF NOT EXISTS storage_path text,
  ADD COLUMN IF NOT EXISTS public_url text,
  ADD COLUMN IF NOT EXISTS price_coins integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS accent_color text,
  ADD COLUMN IF NOT EXISTS icon_key text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS idx_gifts_code_unique ON public.gifts (code);

ALTER TABLE public.gifts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gifts_select_public" ON public.gifts;
CREATE POLICY "gifts_select_public"
  ON public.gifts
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_founder_user());

DROP POLICY IF EXISTS "gifts_insert_founder_only" ON public.gifts;
CREATE POLICY "gifts_insert_founder_only"
  ON public.gifts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_founder_user());

DROP POLICY IF EXISTS "gifts_update_founder_only" ON public.gifts;
CREATE POLICY "gifts_update_founder_only"
  ON public.gifts
  FOR UPDATE
  TO authenticated
  USING (public.is_founder_user())
  WITH CHECK (public.is_founder_user());

DROP POLICY IF EXISTS "gifts_delete_founder_only" ON public.gifts;
CREATE POLICY "gifts_delete_founder_only"
  ON public.gifts
  FOR DELETE
  TO authenticated
  USING (public.is_founder_user());

-- NOTA IMPORTANTE SOBRE EL ARCHIVO #11 DE REGALOS NORMALES:
-- Verifica en Storage > Bucket "Regalos normales" si el archivo se llama exactamente
-- "11_chaleco_operativo.jpg" o "11_chaleco_operatovo.jpg".
-- Aquí se siembra "11_chaleco_operativo.jpg" (sin faltas ortográficas); si en tu bucket
-- aún tiene "operatovo", renómbralo en Storage o actualiza la fila `gift-11`.

INSERT INTO public.gifts (
  code, name, tier, bucket_name, storage_path, public_url, price_coins, is_active, sort_order, accent_color, icon_key, updated_at
)
VALUES
  -- 20 REGALOS NORMALES (Bucket: "Regalos normales")
  ('gift-02', 'Puños de Alianza', 'normal', 'Regalos normales', '02_punos_alianza.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/02_punos_alianza.jpg', 0, true, 1, '#34D399', 'hand-metal', now()),
  ('gift-01', 'Apretón GG', 'normal', 'Regalos normales', '01_apreton_gg.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/01_apreton_gg.jpg', 25, true, 2, '#60A5FA', 'hand-metal', now()),
  ('gift-03', 'Cargador Táctico', 'normal', 'Regalos normales', '03_cargador_tactico.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/03_cargador_tactico.jpg', 40, true, 3, '#60A5FA', 'box', now()),
  ('gift-04', 'Placa Militar', 'normal', 'Regalos normales', '04_placa_militar.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/04_placa_militar.jpg', 60, true, 4, '#CBD5E1', 'tag', now()),
  ('gift-05', 'Chevrón de Bronce', 'normal', 'Regalos normales', '05_chevron_bronce.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/05_chevron_bronce.jpg', 80, true, 5, '#CD7F32', 'award', now()),
  ('gift-06', 'Galón de Plata', 'normal', 'Regalos normales', '06_galon_plata.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/06_galon_plata.jpg', 100, true, 6, '#E2E8F0', 'award', now()),
  ('gift-07', 'Galón Dorado', 'normal', 'Regalos normales', '07_galon_dorado.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/07_galon_dorado.jpg', 130, true, 7, '#FBBF24', 'award', now()),
  ('gift-08', 'Medalla de Honor', 'normal', 'Regalos normales', '08_medalla_honor.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/08_medalla_honor.jpg', 160, true, 8, '#F59E0B', 'award', now()),
  ('gift-09', 'Dron de Reconocimiento', 'normal', 'Regalos normales', '09_dron_reconocimiento.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/09_dron_reconocimiento.jpg', 200, true, 9, '#38BDF8', 'navigation', now()),
  ('gift-10', 'Radar Estratega', 'normal', 'Regalos normales', '10_radar_estratega.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/10_radar_estratega.jpg', 250, true, 10, '#34D399', 'radar', now()),
  ('gift-11', 'Chaleco Operativo', 'normal', 'Regalos normales', '11_chaleco_operativo.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/11_chaleco_operativo.jpg', 300, true, 11, '#93C5FD', 'hard-hat', now()),
  ('gift-12', 'Espadas Glaciales', 'normal', 'Regalos normales', '12_espadas_glaciales.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/12_espadas_glaciales.jpg', 350, true, 12, '#67E8F9', 'sword', now()),
  ('gift-13', 'Trofeo de Comunidad', 'normal', 'Regalos normales', '13_trofeo_comunidad.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/13_trofeo_comunidad.jpg', 420, true, 13, '#FCD34D', 'trophy', now()),
  ('gift-14', 'Escudo Élite', 'normal', 'Regalos normales', '14_escudo_elite.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/14_escudo_elite.jpg', 500, true, 14, '#60A5FA', 'hard-hat', now()),
  ('gift-15', 'Águila Púrpura', 'normal', 'Regalos normales', '15_aguila_purpura.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/15_aguila_purpura.jpg', 600, true, 15, '#C084FC', 'plane', now()),
  ('gift-16', 'Cofre de Generosidad', 'normal', 'Regalos normales', '16_cofre_generosidad.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/16_cofre_generosidad.jpg', 700, true, 16, '#F59E0B', 'package', now()),
  ('gift-17', 'Llave COD LINK', 'normal', 'Regalos normales', '17_llave_cod_link.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/17_llave_cod_link.jpg', 800, true, 17, '#34D399', 'target', now()),
  ('gift-18', 'Calavera Solar', 'normal', 'Regalos normales', '18_calavera_solar.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/18_calavera_solar.jpg', 900, true, 18, '#FB923C', 'flame', now()),
  ('gift-19', 'Emblema Legendario', 'normal', 'Regalos normales', '19_emblema_legendario.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/19_emblema_legendario.jpg', 1000, true, 19, '#FBBF24', 'crown', now()),
  ('gift-20', 'Suministro Aéreo', 'normal', 'Regalos normales', '20_suministro_aereo.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20normales/20_suministro_aereo.jpg', 1100, true, 20, '#38BDF8', 'package', now()),

  -- 15 REGALOS VIP (Bucket: "Regalos VIP" - nombres exactos)
  ('vip-01', 'Pionero Supremo VIP', 'vip', 'Regalos VIP', '01_vip_pionero_supremo.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/01_vip_pionero_supremo.jpg', 1200, true, 21, '#FBBF24', 'crown', now()),
  ('vip-02', 'Núcleo Neón VIP', 'vip', 'Regalos VIP', '02_vip_nucleo_neon.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/02_vip_nucleo_neon.jpg', 1400, true, 22, '#38BDF8', 'zap', now()),
  ('vip-03', 'Furia Carmesí VIP', 'vip', 'Regalos VIP', '03_vip_furia_carmesi.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/03_vip_furia_carmesi.jpg', 1600, true, 23, '#F87171', 'flame', now()),
  ('vip-04', 'Tormenta Eléctrica VIP', 'vip', 'Regalos VIP', '04_vip_tormenta_electrica.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/04_vip_tormenta_electrica.jpg', 1800, true, 24, '#60A5FA', 'zap', now()),
  ('vip-05', 'Corona de Titanio VIP', 'vip', 'Regalos VIP', '05_vip_corona_de_titanio.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/05_vip_corona_de_titanio.jpg', 2000, true, 25, '#E2E8F0', 'crown', now()),
  ('vip-06', 'Hoja de Plasma VIP', 'vip', 'Regalos VIP', '06_vip_hoja_de_plasma.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/06_vip_hoja_de_plasma.jpg', 2200, true, 26, '#C084FC', 'sword', now()),
  ('vip-07', 'Vórtice Galáctico VIP', 'vip', 'Regalos VIP', '07_vip_vortice_galactico.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/07_vip_vortice_galactico.jpg', 2500, true, 27, '#A78BFA', 'radar', now()),
  ('vip-08', 'Reactor Overdrive VIP', 'vip', 'Regalos VIP', '08_vip_reactor_overdrive.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/08_vip_reactor_overdrive.jpg', 2800, true, 28, '#FB923C', 'radiation', now()),
  ('vip-09', 'Águila de Neón VIP', 'vip', 'Regalos VIP', '09_vip_aguila_de_neon.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/09_vip_aguila_de_neon.jpg', 3100, true, 29, '#22D3EE', 'plane', now()),
  ('vip-10', 'Reliquia Legendaria VIP', 'vip', 'Regalos VIP', '10_vip_reliquia_legendaria.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/10_vip_reliquia_legendaria.jpg', 3400, true, 30, '#FACC15', 'trophy', now()),
  ('vip-11', 'Pistola de Neón VIP', 'vip', 'Regalos VIP', '11_vip_pistola_de_neon.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/11_vip_pistola_de_neon.jpg', 3800, true, 31, '#F472B6', 'crosshair', now()),
  ('vip-12', 'Escopeta Furia VIP', 'vip', 'Regalos VIP', '12_escopeta_furia.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/12_escopeta_furia.jpg', 4200, true, 32, '#EF4444', 'flame', now()),
  ('vip-13', 'Subfusil Tormenta VIP', 'vip', 'Regalos VIP', '13_subfusil_tormenta.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/13_subfusil_tormenta.jpg', 4600, true, 33, '#38BDF8', 'zap', now()),
  ('vip-14', 'Fusil Soberano VIP', 'vip', 'Regalos VIP', '14_fusil_soberano.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/14_fusil_soberano.jpg', 5000, true, 34, '#FBBF24', 'target', now()),
  ('vip-15', 'Arsenal Supremo VIP', 'vip', 'Regalos VIP', '15_arsenal_supremo.jpg', 'https://cqpvwmklbnnjjsatjspp.supabase.co/storage/v1/object/public/Regalos%20VIP/15_arsenal_supremo.jpg', 6000, true, 35, '#FDE047', 'crown', now())
ON CONFLICT (code) DO UPDATE
  SET name = EXCLUDED.name,
      tier = EXCLUDED.tier,
      bucket_name = EXCLUDED.bucket_name,
      storage_path = EXCLUDED.storage_path,
      public_url = EXCLUDED.public_url,
      price_coins = EXCLUDED.price_coins,
      is_active = EXCLUDED.is_active,
      sort_order = EXCLUDED.sort_order,
      accent_color = EXCLUDED.accent_color,
      icon_key = EXCLUDED.icon_key,
      updated_at = now();


-- ============================================================================
-- 3. BUCKETS Y POLÍTICAS RLS EN SUPABASE STORAGE (storage.objects)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('Regalos normales', 'Regalos normales', true),
  ('Regalos VIP', 'Regalos VIP', true)
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name,
      public = true;

DROP POLICY IF EXISTS "codlink_gifts_public_read" ON storage.objects;
CREATE POLICY "codlink_gifts_public_read"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id IN ('Regalos normales', 'Regalos VIP'));

DROP POLICY IF EXISTS "codlink_gifts_founder_insert" ON storage.objects;
CREATE POLICY "codlink_gifts_founder_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('Regalos normales', 'Regalos VIP')
    AND public.is_founder_user()
  );

DROP POLICY IF EXISTS "codlink_gifts_founder_update" ON storage.objects;
CREATE POLICY "codlink_gifts_founder_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('Regalos normales', 'Regalos VIP')
    AND public.is_founder_user()
  )
  WITH CHECK (
    bucket_id IN ('Regalos normales', 'Regalos VIP')
    AND public.is_founder_user()
  );

DROP POLICY IF EXISTS "codlink_gifts_founder_delete" ON storage.objects;
CREATE POLICY "codlink_gifts_founder_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('Regalos normales', 'Regalos VIP')
    AND public.is_founder_user()
  );


-- ============================================================================
-- 4. SUSCRIPCIONES VIP Y PRIVILEGIO EXCLUSIVO DEL FUNDADOR (SIN DESCUENTO)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.vip_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_vip boolean NOT NULL DEFAULT true,
  gifted_by_founder boolean NOT NULL DEFAULT false,
  granted_by_email text,
  expires_at timestamptz,
  vip_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.vip_subscriptions
  ADD COLUMN IF NOT EXISTS is_vip boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS gifted_by_founder boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS granted_by_email text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS vip_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

ALTER TABLE public.vip_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vip_subscriptions_select_owner_or_founder" ON public.vip_subscriptions;
CREATE POLICY "vip_subscriptions_select_owner_or_founder"
  ON public.vip_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_founder_user());

DROP POLICY IF EXISTS "vip_subscriptions_insert_founder_only" ON public.vip_subscriptions;
CREATE POLICY "vip_subscriptions_insert_founder_only"
  ON public.vip_subscriptions
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_founder_user());

DROP POLICY IF EXISTS "vip_subscriptions_update_founder_only" ON public.vip_subscriptions;
CREATE POLICY "vip_subscriptions_update_founder_only"
  ON public.vip_subscriptions
  FOR UPDATE
  TO authenticated
  USING (public.is_founder_user())
  WITH CHECK (public.is_founder_user());

DROP POLICY IF EXISTS "vip_subscriptions_delete_founder_only" ON public.vip_subscriptions;
CREATE POLICY "vip_subscriptions_delete_founder_only"
  ON public.vip_subscriptions
  FOR DELETE
  TO authenticated
  USING (public.is_founder_user());

CREATE OR REPLACE FUNCTION public.grant_founder_vip(
  target_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_founder_id uuid := auth.uid();
  v_target public.profiles%ROWTYPE;
  v_now timestamptz := now();
  v_expiry timestamptz := now() + interval '30 days';
BEGIN
  IF v_founder_id IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Solo el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com) puede regalar membresías VIP.'
    );
  END IF;

  IF target_user_id IS NULL OR target_user_id = v_founder_id THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Selecciona otro operador válido para regalar VIP.'
    );
  END IF;

  SELECT *
    INTO v_target
    FROM public.profiles
   WHERE id = target_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'El operador destinatario no existe en Supabase.'
    );
  END IF;

  -- Si ya tiene VIP activo más allá de hoy, extender 30 días desde su vencimiento actual
  IF v_target.is_vip = true AND v_target.vip_expires_at IS NOT NULL AND v_target.vip_expires_at > v_now THEN
    v_expiry := v_target.vip_expires_at + interval '30 days';
  END IF;

  -- Privilegio exclusivo del Fundador: NO descuenta link_coins ni saldo al Fundador
  INSERT INTO public.vip_subscriptions (
    user_id, is_vip, gifted_by_founder, granted_by_email, expires_at, vip_expires_at, updated_at
  )
  VALUES (
    target_user_id, true, true, 'eddy.acosta289@gmail.com', v_expiry, v_expiry, v_now
  )
  ON CONFLICT (user_id) DO UPDATE
    SET is_vip = true,
        gifted_by_founder = true,
        granted_by_email = 'eddy.acosta289@gmail.com',
        expires_at = v_expiry,
        vip_expires_at = v_expiry,
        updated_at = v_now;

  UPDATE public.profiles
     SET is_vip = true,
         vip_expires_at = v_expiry,
         updated_at = v_now
   WHERE id = target_user_id;

  -- Notificación estrictamente solo para el destinatario
  BEGIN
    INSERT INTO public.notifications (
      user_id, recipient_id, sender_id, type, category, title, message, is_read, created_at
    )
    VALUES (
      target_user_id,
      target_user_id,
      v_founder_id,
      'vip_gift',
      'vip_gift',
      '¡Eddyboom28 te regaló 30 días VIP!',
      'El Director Fundador te obsequió una membresía VIP activa por 30 días sin costo.',
      false,
      v_now
    );
  EXCEPTION
    WHEN undefined_table OR undefined_column THEN
      NULL;
  END;

  RETURN jsonb_build_object(
    'ok', true,
    'vip_expires_at', v_expiry,
    'message', 'Suscripción VIP regalada por el Director Fundador (30 días, sin descuento).'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.grant_founder_vip(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.activate_paid_vip(
  target_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_founder_id uuid := auth.uid();
  v_target public.profiles%ROWTYPE;
  v_now timestamptz := now();
  v_expiry timestamptz := now() + interval '30 days';
BEGIN
  IF v_founder_id IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Solo el Director Fundador puede activar membresías VIP pagadas.'
    );
  END IF;

  IF target_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Operador inválido.');
  END IF;

  SELECT *
    INTO v_target
    FROM public.profiles
   WHERE id = target_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Operador no encontrado.');
  END IF;

  IF v_target.is_vip = true AND v_target.vip_expires_at IS NOT NULL AND v_target.vip_expires_at > v_now THEN
    v_expiry := v_target.vip_expires_at + interval '30 days';
  END IF;

  INSERT INTO public.vip_subscriptions (
    user_id, is_vip, gifted_by_founder, granted_by_email, expires_at, vip_expires_at, updated_at
  )
  VALUES (
    target_user_id, true, false, 'eddy.acosta289@gmail.com', v_expiry, v_expiry, v_now
  )
  ON CONFLICT (user_id) DO UPDATE
    SET is_vip = true,
        gifted_by_founder = false,
        granted_by_email = 'eddy.acosta289@gmail.com',
        expires_at = v_expiry,
        vip_expires_at = v_expiry,
        updated_at = v_now;

  UPDATE public.profiles
     SET is_vip = true,
         vip_expires_at = v_expiry,
         updated_at = v_now
   WHERE id = target_user_id;

  IF target_user_id <> v_founder_id THEN
    BEGIN
      INSERT INTO public.notifications (
        user_id, recipient_id, sender_id, type, category, title, message, is_read, created_at
      )
      VALUES (
        target_user_id,
        target_user_id,
        v_founder_id,
        'vip_paid',
        'vip_paid',
        'Membresía VIP Activada',
        'Tu suscripción VIP de 30 días ha sido activada y verificada.',
        false,
        v_now
      );
    EXCEPTION
      WHEN undefined_table OR undefined_column THEN
        NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'vip_expires_at', v_expiry,
    'message', 'Suscripción VIP pagada activada por 30 días.'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.activate_paid_vip(uuid) TO authenticated;


-- ============================================================================
-- 5. PRIVACIDAD DEL MONEDERO (OCULTAR LINK COINS A OTROS USUARIOS)
-- ============================================================================
-- Vista pública segura: expone rangos, estado VIP, género, redes y presencia,
-- EXCLUYENDO link_coins, email, recovery_email y recovery_phone.
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  id,
  username,
  gamer_tag,
  cod_uid,
  role,
  gender,
  status_text,
  avatar_url,
  xp,
  rank_level,
  equipped_rank_id,
  is_vip,
  vip_expires_at,
  is_founder,
  founder_frame_style,
  is_creator,
  is_verified_creator,
  creator_status,
  creator_platform,
  creator_display_name,
  creator_channel_url,
  creator_bio,
  whatsapp_url,
  tiktok_url,
  facebook_url,
  is_online,
  last_seen,
  created_at,
  contact_visibility,
  privacy_gifts,
  privacy_settings
FROM public.profiles;

GRANT SELECT ON public.public_profiles TO authenticated, anon;

-- RPC privado para consultar únicamente el saldo propio de Link Coins
CREATE OR REPLACE FUNCTION public.get_my_link_coins()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT GREATEST(0, COALESCE(p.link_coins, 0)) FROM public.profiles p WHERE p.id = auth.uid()),
    0
  );
$$;

GRANT EXECUTE ON FUNCTION public.get_my_link_coins() TO authenticated;

-- Endurecer wallet_transactions: nadie puede ver saldos ni movimientos ajenos
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name = 'wallet_transactions'
  ) THEN
    ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "wallet_transactions_select_parties" ON public.wallet_transactions;
    DROP POLICY IF EXISTS "wallet_transactions_select_owner_only" ON public.wallet_transactions;
    CREATE POLICY "wallet_transactions_select_owner_only"
      ON public.wallet_transactions
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;


-- ============================================================================
-- 6. ENRUTADO ESTRICTO DE NOTIFICACIONES (SOLO DESTINATARIO, NUNCA REMITENTE)
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_name = 'notifications'
  ) THEN
    ALTER TABLE public.notifications
      ADD COLUMN IF NOT EXISTS user_id uuid,
      ADD COLUMN IF NOT EXISTS recipient_id uuid,
      ADD COLUMN IF NOT EXISTS sender_id uuid,
      ADD COLUMN IF NOT EXISTS is_read boolean DEFAULT false;

    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "notifications_select_recipient_only" ON public.notifications;
    CREATE POLICY "notifications_select_recipient_only"
      ON public.notifications
      FOR SELECT
      TO authenticated
      USING (
        (auth.uid() = user_id OR auth.uid() = recipient_id)
        AND sender_id IS DISTINCT FROM auth.uid()
      );

    DROP POLICY IF EXISTS "notifications_insert_sender_to_other" ON public.notifications;
    CREATE POLICY "notifications_insert_sender_to_other"
      ON public.notifications
      FOR INSERT
      TO authenticated
      WITH CHECK (
        auth.uid() = sender_id
        AND COALESCE(user_id, recipient_id) IS NOT NULL
        AND COALESCE(user_id, recipient_id) IS DISTINCT FROM auth.uid()
        AND COALESCE(recipient_id, user_id) IS DISTINCT FROM auth.uid()
      );

    DROP POLICY IF EXISTS "notifications_update_recipient_only" ON public.notifications;
    CREATE POLICY "notifications_update_recipient_only"
      ON public.notifications
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id OR auth.uid() = recipient_id)
      WITH CHECK (auth.uid() = user_id OR auth.uid() = recipient_id);

    DROP POLICY IF EXISTS "notifications_delete_recipient_only" ON public.notifications;
    CREATE POLICY "notifications_delete_recipient_only"
      ON public.notifications
      FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id OR auth.uid() = recipient_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_notification_recipient_not_sender()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.recipient_id := COALESCE(NEW.recipient_id, NEW.user_id);
  NEW.user_id := COALESCE(NEW.user_id, NEW.recipient_id);

  IF NEW.user_id IS NULL THEN
    RAISE EXCEPTION 'La notificación requiere un destinatario válido (user_id / recipient_id).';
  END IF;

  IF NEW.sender_id IS NOT NULL AND NEW.user_id = NEW.sender_id THEN
    RAISE EXCEPTION 'No se permite enviar o mostrar una notificación al mismo remitente.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_enforce_recipient ON public.notifications;
CREATE TRIGGER trg_notifications_enforce_recipient
  BEFORE INSERT OR UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_notification_recipient_not_sender();
