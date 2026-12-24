-- ============================================================================
-- COD LINK · Endurecimiento de Seguridad: Autorización Fundador, RLS estricto,
-- Protección de columnas privilegiadas, RPCs financieros y Bucket privado de
-- comprobantes de pago.
-- Script 100% idempotente para revisar y ejecutar en Supabase SQL Editor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. IDENTIDAD AUTORITATIVA DEL DIRECTOR FUNDADOR
--    Usa EXCLUSIVAMENTE el email autenticado del JWT (nunca user_metadata ni
--    handles editables por el usuario).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_founder_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'eddy.acosta289@gmail.com';
$$;

GRANT EXECUTE ON FUNCTION public.is_founder_user() TO authenticated, anon;

-- ----------------------------------------------------------------------------
-- 2. PROTECCIÓN DE COLUMNAS PRIVILEGIADAS EN public.profiles
--    Impide que usuarios normales se auto-asignen is_founder, is_vip,
--    vip_expires_at, is_creator, is_verified_creator, creator_status = 'approved',
--    creator_fee_paid, is_banned, email o aumenten su saldo link_coins.
--    Los RPCs SECURITY DEFINER oficiales habilitan codlink.privileged_op = '1'
--    de forma local a la transacción (true).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_privileged_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_internal boolean := (
    auth.uid() IS NULL
    OR current_setting('codlink.privileged_op', true) = '1'
    OR public.is_founder_user()
  );
BEGIN
  IF v_is_internal THEN
    RETURN NEW;
  END IF;

  -- En INSERT desde cliente normal: forzar valores de mínimo privilegio
  IF TG_OP = 'INSERT' THEN
    NEW.is_founder := false;
    NEW.is_vip := false;
    NEW.vip_expires_at := NULL;
    NEW.is_creator := false;
    NEW.is_verified_creator := false;
    NEW.creator_status := CASE
      WHEN COALESCE(NEW.creator_status, 'none') IN ('none', 'pending') THEN COALESCE(NEW.creator_status, 'none')
      ELSE 'none'
    END;
    NEW.creator_fee_paid := false;
    NEW.creator_activated_at := NULL;
    NEW.is_banned := false;
    NEW.ban_reason := NULL;
    NEW.banned_at := NULL;
    IF LOWER(COALESCE(NEW.username, '')) = 'eddyboom28'
       OR LOWER(COALESCE(NEW.gamer_tag, '')) = 'eddyboom28' THEN
      RAISE EXCEPTION 'El Gamer Tag Eddyboom28 está reservado para el Director Fundador.';
    END IF;
    RETURN NEW;
  END IF;

  -- En UPDATE desde cliente normal: bloquear cambios en columnas privilegiadas
  IF NEW.is_founder IS DISTINCT FROM OLD.is_founder THEN
    RAISE EXCEPTION 'No tienes permisos para modificar is_founder.';
  END IF;

  IF NEW.is_vip IS DISTINCT FROM OLD.is_vip
     OR NEW.vip_expires_at IS DISTINCT FROM OLD.vip_expires_at THEN
    RAISE EXCEPTION 'No tienes permisos para modificar tu estado VIP.';
  END IF;

  IF NEW.is_creator IS DISTINCT FROM OLD.is_creator
     OR NEW.is_verified_creator IS DISTINCT FROM OLD.is_verified_creator
     OR NEW.creator_fee_paid IS DISTINCT FROM OLD.creator_fee_paid
     OR NEW.creator_activated_at IS DISTINCT FROM OLD.creator_activated_at THEN
    RAISE EXCEPTION 'No tienes permisos para modificar el estado de Creador Verificado.';
  END IF;

  -- Solo permitir transición de solicitud propia: none/rejected -> pending
  IF NEW.creator_status IS DISTINCT FROM OLD.creator_status THEN
    IF NOT (
      NEW.creator_status = 'pending'
      AND COALESCE(OLD.creator_status, 'none') IN ('none', 'rejected', 'pending')
    ) THEN
      RAISE EXCEPTION 'Transición de creator_status no autorizada.';
    END IF;
  END IF;

  IF NEW.is_banned IS DISTINCT FROM OLD.is_banned
     OR NEW.ban_reason IS DISTINCT FROM OLD.ban_reason
     OR NEW.banned_at IS DISTINCT FROM OLD.banned_at THEN
    RAISE EXCEPTION 'No tienes permisos para modificar el estado de baneo.';
  END IF;

  IF LOWER(COALESCE(NEW.email, '')) IS DISTINCT FROM LOWER(COALESCE(OLD.email, '')) THEN
    RAISE EXCEPTION 'No puedes cambiar tu correo de cuenta directamente.';
  END IF;

  IF COALESCE(NEW.link_coins, 0) > COALESCE(OLD.link_coins, 0) THEN
    RAISE EXCEPTION 'No puedes incrementar tu saldo de Link Coins directamente.';
  END IF;

  IF COALESCE(NEW.link_coins, 0) < 0 THEN
    RAISE EXCEPTION 'El saldo de Link Coins no puede ser negativo.';
  END IF;

  IF (
    LOWER(COALESCE(NEW.username, '')) = 'eddyboom28'
    OR LOWER(COALESCE(NEW.gamer_tag, '')) = 'eddyboom28'
  ) AND LOWER(COALESCE(OLD.email, '')) <> 'eddy.acosta289@gmail.com' THEN
    RAISE EXCEPTION 'El Gamer Tag Eddyboom28 está reservado para el Director Fundador.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_privileged_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_privileged_profile_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_privileged_profile_columns();

-- ----------------------------------------------------------------------------
-- 3. RLS ESTRICTO EN public.purchase_requests
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'purchase_requests'
  ) THEN
    ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "purchase_requests_select_owner_or_founder" ON public.purchase_requests;
    CREATE POLICY "purchase_requests_select_owner_or_founder"
      ON public.purchase_requests
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id OR public.is_founder_user());

    DROP POLICY IF EXISTS "purchase_requests_insert_owner_pending" ON public.purchase_requests;
    CREATE POLICY "purchase_requests_insert_owner_pending"
      ON public.purchase_requests
      FOR INSERT
      TO authenticated
      WITH CHECK (
        auth.uid() = user_id
        AND COALESCE(LOWER(status), 'pendiente') = 'pendiente'
      );

    DROP POLICY IF EXISTS "purchase_requests_update_founder_only" ON public.purchase_requests;
    CREATE POLICY "purchase_requests_update_founder_only"
      ON public.purchase_requests
      FOR UPDATE
      TO authenticated
      USING (public.is_founder_user())
      WITH CHECK (public.is_founder_user());

    DROP POLICY IF EXISTS "purchase_requests_delete_founder_only" ON public.purchase_requests;
    CREATE POLICY "purchase_requests_delete_founder_only"
      ON public.purchase_requests
      FOR DELETE
      TO authenticated
      USING (public.is_founder_user());
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 4. RPCs ATÓMICOS SECURITY DEFINER PARA EL PANEL DEL FUNDADOR
--    (Mantienen la regla estricta: la cuenta fundadora NUNCA sufre descuentos)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.founder_approve_purchase_request(
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_founder_id uuid := auth.uid();
  v_req public.purchase_requests%ROWTYPE;
  v_now timestamptz := now();
  v_expiry timestamptz := now() + interval '30 days';
  v_target public.profiles%ROWTYPE;
  v_coins integer := 0;
BEGIN
  IF v_founder_id IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).'
    );
  END IF;

  PERFORM set_config('codlink.privileged_op', '1', true);

  SELECT *
    INTO v_req
    FROM public.purchase_requests
   WHERE id = p_request_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solicitud no encontrada.');
  END IF;

  IF LOWER(COALESCE(v_req.status, '')) IN ('aprobado', 'approved') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Esta solicitud ya fue aprobada anteriormente.');
  END IF;

  SELECT *
    INTO v_target
    FROM public.profiles
   WHERE id = v_req.user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No se encontró el perfil del jugador en Supabase.');
  END IF;

  UPDATE public.purchase_requests
     SET status = 'aprobado',
         updated_at = v_now
   WHERE id = p_request_id;

  IF LOWER(COALESCE(v_req.request_type, '')) = 'vip' THEN
    IF v_target.is_vip = true AND v_target.vip_expires_at IS NOT NULL AND v_target.vip_expires_at > v_now THEN
      v_expiry := v_target.vip_expires_at + interval '30 days';
    END IF;

    INSERT INTO public.vip_subscriptions (
      user_id, is_vip, gifted_by_founder, granted_by_email, expires_at, vip_expires_at, updated_at
    )
    VALUES (
      v_req.user_id, true, false, 'eddy.acosta289@gmail.com', v_expiry, v_expiry, v_now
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
     WHERE id = v_req.user_id;

    IF v_req.user_id <> v_founder_id THEN
      BEGIN
        INSERT INTO public.notifications (user_id, recipient_id, sender_id, type, category, title, message, is_read, created_at)
        VALUES (
          v_req.user_id, v_req.user_id, v_founder_id, 'vip_paid', 'vip_paid',
          '¡Compra VIP aprobada!',
          format('Eddyboom28 aprobó tu comprobante por %s. Tu Suscripción VIP de 30 días ya está activa.', COALESCE(v_req.package_name, 'VIP')),
          false, v_now
        );
      EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
      END;
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'request_type', 'vip',
      'vip_expires_at', v_expiry,
      'message', format('Compra VIP aprobada para %s. Membresía activa por 30 días.', COALESCE(v_req.gamer_tag, v_req.username, 'Operador'))
    );
  END IF;

  v_coins := GREATEST(0, COALESCE(v_req.coins_amount, 0));
  IF v_coins <= 0 THEN
    RAISE EXCEPTION 'El paquete seleccionado no tiene una cantidad válida de Link Coins.';
  END IF;

  UPDATE public.profiles
     SET link_coins = GREATEST(0, COALESCE(link_coins, 0)) + v_coins,
         updated_at = v_now
   WHERE id = v_req.user_id;

  BEGIN
    INSERT INTO public.wallet_transactions (
      user_id, sender_id, receiver_id, tx_type, amount, description, created_at
    )
    VALUES (
      v_req.user_id, v_founder_id, v_req.user_id, 'recharge', v_coins,
      format('Compra aprobada: %s (+%s LC)', COALESCE(v_req.package_name, 'Recarga LC'), v_coins),
      v_now
    );
  EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
  END;

  IF v_req.user_id <> v_founder_id THEN
    BEGIN
      INSERT INTO public.notifications (user_id, recipient_id, sender_id, type, category, title, message, is_read, created_at)
      VALUES (
        v_req.user_id, v_req.user_id, v_founder_id, 'coins', 'coins',
        format('¡Compra aprobada! +%s LC', v_coins),
        format('Eddyboom28 aprobó tu pago por %s y acreditó +%s Link Coins en tu monedero.', COALESCE(v_req.package_name, 'Paquete LC'), v_coins),
        false, v_now
      );
    EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'request_type', 'link_coins',
    'coins_credited', v_coins,
    'message', format('Pago aprobado: se acreditaron +%s LC a %s.', v_coins, COALESCE(v_req.gamer_tag, v_req.username, 'Operador'))
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.founder_approve_purchase_request(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.founder_set_purchase_status(
  p_request_id uuid,
  p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_founder_id uuid := auth.uid();
  v_req public.purchase_requests%ROWTYPE;
  v_target_status text := LOWER(TRIM(COALESCE(p_status, '')));
  v_now timestamptz := now();
BEGIN
  IF v_founder_id IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Acción exclusiva para el Director Fundador.');
  END IF;

  IF v_target_status NOT IN ('pendiente', 'cancelado') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Estado inválido. Usa pendiente o cancelado.');
  END IF;

  SELECT *
    INTO v_req
    FROM public.purchase_requests
   WHERE id = p_request_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solicitud no encontrada.');
  END IF;

  IF LOWER(COALESCE(v_req.status, '')) IN ('aprobado', 'approved') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No se puede revertir ni cancelar una solicitud ya aprobada.');
  END IF;

  UPDATE public.purchase_requests
     SET status = v_target_status,
         updated_at = v_now
   WHERE id = p_request_id;

  IF v_target_status = 'cancelado' AND v_req.user_id <> v_founder_id THEN
    BEGIN
      INSERT INTO public.notifications (user_id, recipient_id, sender_id, type, category, title, message, is_read, created_at)
      VALUES (
        v_req.user_id, v_req.user_id, v_founder_id, 'purchase_status', 'purchase_status',
        format('Solicitud cancelada · %s', COALESCE(v_req.package_name, 'Compra')),
        format('Tu solicitud de compra (%s) fue cancelada tras la revisión del comprobante. No se acreditó saldo ni VIP.', COALESCE(v_req.package_name, 'Compra')),
        false, v_now
      );
    EXCEPTION WHEN undefined_table OR undefined_column THEN NULL;
    END;
  END IF;

  RETURN jsonb_build_object('ok', true, 'status', v_target_status);
END;
$$;

GRANT EXECUTE ON FUNCTION public.founder_set_purchase_status(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.founder_delete_purchase_request(
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Acción exclusiva para el Director Fundador.');
  END IF;

  DELETE FROM public.purchase_requests WHERE id = p_request_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solicitud no encontrada.');
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.founder_delete_purchase_request(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.founder_review_creator_request(
  p_target_user_id uuid,
  p_decision text,
  p_fee_paid boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_decision text := LOWER(TRIM(COALESCE(p_decision, '')));
  v_now timestamptz := now();
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Acción exclusiva para el Director Fundador.');
  END IF;

  IF v_decision NOT IN ('approved', 'pending', 'in_review', 'rejected') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Decisión inválida.');
  END IF;

  PERFORM set_config('codlink.privileged_op', '1', true);

  IF v_decision = 'approved' THEN
    UPDATE public.profiles
       SET creator_status = 'approved',
           is_creator = true,
           is_verified_creator = true,
           creator_activated_at = v_now,
           creator_fee_paid = COALESCE(p_fee_paid, false),
           updated_at = v_now
     WHERE id = p_target_user_id;
  ELSIF v_decision = 'pending' THEN
    UPDATE public.profiles
       SET creator_status = 'pending',
           is_creator = false,
           is_verified_creator = false,
           updated_at = v_now
     WHERE id = p_target_user_id;
  ELSIF v_decision = 'in_review' THEN
    UPDATE public.profiles
       SET creator_status = 'in_review',
           updated_at = v_now
     WHERE id = p_target_user_id;
  ELSE
    UPDATE public.profiles
       SET creator_status = 'rejected',
           is_creator = false,
           is_verified_creator = false,
           creator_fee_paid = false,
           updated_at = v_now
     WHERE id = p_target_user_id;
  END IF;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Usuario no encontrado.');
  END IF;

  RETURN jsonb_build_object('ok', true, 'decision', v_decision);
END;
$$;

GRANT EXECUTE ON FUNCTION public.founder_review_creator_request(uuid, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.founder_clear_creator_request(
  p_target_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Acción exclusiva para el Director Fundador.');
  END IF;

  PERFORM set_config('codlink.privileged_op', '1', true);

  UPDATE public.profiles
     SET creator_status = 'none',
         creator_requested_at = NULL,
         creator_fee_paid = false,
         updated_at = now()
   WHERE id = p_target_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Usuario no encontrado.');
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.founder_clear_creator_request(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. BUCKET PRIVADO PARA COMPROBANTES DE PAGO (payment-receipts)
--    public = false · Solo propietario o Director Fundador pueden ver/descargar
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-receipts',
  'payment-receipts',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS "payment_receipts_select_owner_or_founder" ON storage.objects;
CREATE POLICY "payment_receipts_select_owner_or_founder"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'payment-receipts'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_founder_user()
    )
  );

DROP POLICY IF EXISTS "payment_receipts_insert_own_folder" ON storage.objects;
CREATE POLICY "payment_receipts_insert_own_folder"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'payment-receipts'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "payment_receipts_delete_owner_or_founder" ON storage.objects;
CREATE POLICY "payment_receipts_delete_owner_or_founder"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'payment-receipts'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_founder_user()
    )
  );

-- ----------------------------------------------------------------------------
-- 6. RLS ESTRICTO EN MODERACIÓN (user_reports, moderation_audit_log, moderation_feed)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_reports') THEN
    ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "user_reports_insert_own" ON public.user_reports;
    CREATE POLICY "user_reports_insert_own"
      ON public.user_reports FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = reporter_id AND auth.uid() <> reported_user_id);

    DROP POLICY IF EXISTS "user_reports_founder_select" ON public.user_reports;
    CREATE POLICY "user_reports_founder_select"
      ON public.user_reports FOR SELECT TO authenticated
      USING (public.is_founder_user());

    DROP POLICY IF EXISTS "user_reports_founder_update" ON public.user_reports;
    CREATE POLICY "user_reports_founder_update"
      ON public.user_reports FOR UPDATE TO authenticated
      USING (public.is_founder_user())
      WITH CHECK (public.is_founder_user());

    DROP POLICY IF EXISTS "user_reports_founder_delete" ON public.user_reports;
    CREATE POLICY "user_reports_founder_delete"
      ON public.user_reports FOR DELETE TO authenticated
      USING (public.is_founder_user());
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'moderation_audit_log') THEN
    ALTER TABLE public.moderation_audit_log ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "moderation_audit_founder_select" ON public.moderation_audit_log;
    CREATE POLICY "moderation_audit_founder_select"
      ON public.moderation_audit_log FOR SELECT TO authenticated
      USING (public.is_founder_user());

    DROP POLICY IF EXISTS "moderation_audit_founder_insert" ON public.moderation_audit_log;
    CREATE POLICY "moderation_audit_founder_insert"
      ON public.moderation_audit_log FOR INSERT TO authenticated
      WITH CHECK (public.is_founder_user());
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'moderation_feed') THEN
    ALTER TABLE public.moderation_feed ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "moderation_feed_public_select" ON public.moderation_feed;
    CREATE POLICY "moderation_feed_public_select"
      ON public.moderation_feed FOR SELECT TO authenticated, anon
      USING (true);

    DROP POLICY IF EXISTS "moderation_feed_founder_write" ON public.moderation_feed;
    CREATE POLICY "moderation_feed_founder_write"
      ON public.moderation_feed FOR INSERT TO authenticated
      WITH CHECK (public.is_founder_user());
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 7. PRIVACIDAD DEL MONEDERO EN public.profiles Y ACTUALIZACIÓN DE RPCs ATÓMICOS
--    NOTA: Antes de ejecutar la política RESTRICTIVA de SELECT en profiles,
--    confirma que todas las lecturas de terceros usen public.public_profiles.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "profiles_select_owner_or_founder" ON public.profiles;
    CREATE POLICY "profiles_select_owner_or_founder"
      ON public.profiles FOR SELECT TO authenticated
      USING (auth.uid() = id OR public.is_founder_user());
  END IF;
END $$;

-- Nota manual sobre RPCs existentes:
-- En supabase/migrations/20261216_atomic_gift_transaction.sql y
-- 20261216_transfer_link_coins_atomic.sql, reemplaza la verificación
--   v_is_sender_founder := (LOWER(v_sender.email) = ... OR LOWER(v_sender.username) = ...)
-- por:
--   v_is_sender_founder := public.is_founder_user();
-- y añade al principio de ambas funciones:
--   PERFORM set_config('codlink.privileged_op', '1', true);
-- (también en grant_founder_vip, activate_paid_vip, founder_set_vip y founder_set_ban).
