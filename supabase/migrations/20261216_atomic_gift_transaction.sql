-- COD LINK: Transacción atómica de regalos y Link Coins (RPC SECURITY DEFINER)
-- 1. Exención de costo únicamente cuando el REMITENTE es el Director Fundador (eddy.acosta289@gmail.com / Eddyboom28),
--    NUNCA cuando el Fundador es el destinatario.
-- 2. Soporta tanto regalos a otro operador como compra para vitrina propia ("Para mí": sender_id = receiver_id).
-- 3. Ejecuta verificación de saldo, descuento, entrega en gift_logs, historial en wallet_transactions,
--    XP y notificación en tiempo real dentro de una sola transacción atómica (con rollback automático ante cualquier error).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS privacy_gifts text DEFAULT 'todos',
  ADD COLUMN IF NOT EXISTS privacy_settings jsonb;

ALTER TABLE public.gift_logs
  ADD COLUMN IF NOT EXISTS gift_name text,
  ADD COLUMN IF NOT EXISTS coins_spent integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_free boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS sender_xp integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS receiver_xp integer DEFAULT 0;

ALTER TABLE public.gift_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gift_logs_select_authenticated" ON public.gift_logs;
CREATE POLICY "gift_logs_select_authenticated"
  ON public.gift_logs
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "gift_logs_insert_sender" ON public.gift_logs;
CREATE POLICY "gift_logs_insert_sender"
  ON public.gift_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = sender_id);

CREATE OR REPLACE FUNCTION public.send_gift_atomic(
  p_receiver_id uuid,
  p_gift_id text,
  p_gift_name text,
  p_gift_icon text DEFAULT NULL,
  p_coin_cost integer DEFAULT 0,
  p_sender_xp integer DEFAULT 0,
  p_receiver_xp integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sender_id uuid := auth.uid();
  v_sender public.profiles%ROWTYPE;
  v_receiver public.profiles%ROWTYPE;
  v_is_sender_founder boolean := false;
  v_is_self_purchase boolean := false;
  v_base_cost integer := GREATEST(0, COALESCE(p_coin_cost, 0));
  v_effective_cost integer := 0;
  v_current_coins integer := 0;
  v_next_coins integer := 0;
  v_sender_xp_delta integer := GREATEST(0, COALESCE(p_sender_xp, 0));
  v_receiver_xp_delta integer := 0;
  v_gift_log_id uuid;
  v_sender_tag text := 'Operador';
  v_tx_desc text;
  v_now timestamptz := now();
BEGIN
  IF v_sender_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Debes iniciar sesión para enviar o comprar regalos.'
    );
  END IF;

  IF p_receiver_id IS NULL OR NULLIF(TRIM(COALESCE(p_gift_id, '')), '') IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Datos del regalo o destinatario incompletos.'
    );
  END IF;

  -- Bloquear fila del remitente para garantizar saldo consistente
  SELECT *
    INTO v_sender
    FROM public.profiles
   WHERE id = v_sender_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'No se encontró tu perfil de operador en Supabase.'
    );
  END IF;

  SELECT *
    INTO v_receiver
    FROM public.profiles
   WHERE id = p_receiver_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'El operador destinatario no existe.'
    );
  END IF;

  -- REGLA ESTRICTA: la exención de fundador aplica ÚNICAMENTE al remitente/comprador
  v_is_sender_founder := (
    LOWER(COALESCE(v_sender.email, '')) = 'eddy.acosta289@gmail.com'
    OR LOWER(COALESCE(v_sender.username, '')) = 'eddyboom28'
    OR LOWER(COALESCE(v_sender.gamer_tag, '')) = 'eddyboom28'
  );

  v_is_self_purchase := (p_receiver_id = v_sender_id);
  v_effective_cost := CASE WHEN v_is_sender_founder THEN 0 ELSE v_base_cost END;
  v_current_coins := GREATEST(0, COALESCE(v_sender.link_coins, 0));

  IF NOT v_is_sender_founder AND v_effective_cost > 0 AND v_current_coins < v_effective_cost THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', format('Saldo insuficiente. Te faltan %s Link Coins para completar esta operación.', (v_effective_cost - v_current_coins)),
      'sender_balance', v_current_coins
    );
  END IF;

  v_next_coins := CASE
    WHEN v_is_sender_founder THEN v_current_coins
    ELSE GREATEST(0, v_current_coins - v_effective_cost)
  END;

  v_receiver_xp_delta := CASE
    WHEN v_is_self_purchase THEN 0
    WHEN v_effective_cost = 0 AND NOT v_is_sender_founder THEN 0
    ELSE GREATEST(0, COALESCE(p_receiver_xp, 0))
  END;

  -- 1. Descontar saldo al remitente (si aplica) y sumar XP del remitente
  UPDATE public.profiles
     SET link_coins = v_next_coins,
         xp = GREATEST(0, COALESCE(xp, 0)) + v_sender_xp_delta,
         updated_at = v_now
   WHERE id = v_sender_id;

  -- 2. Entregar regalo en la vitrina del destinatario (gift_logs)
  INSERT INTO public.gift_logs (
    sender_id,
    receiver_id,
    gift_id,
    gift_name,
    coins_spent,
    is_free,
    sender_xp,
    receiver_xp,
    created_at
  )
  VALUES (
    v_sender_id,
    p_receiver_id,
    TRIM(p_gift_id),
    COALESCE(NULLIF(TRIM(p_gift_name), ''), TRIM(p_gift_id)),
    v_effective_cost,
    (v_effective_cost = 0),
    v_sender_xp_delta,
    v_receiver_xp_delta,
    v_now
  )
  RETURNING id INTO v_gift_log_id;

  -- 3. Registrar movimiento en wallet_transactions solo dentro de esta misma transacción
  IF v_effective_cost > 0 THEN
    v_sender_tag := COALESCE(
      NULLIF(TRIM(v_sender.username), ''),
      NULLIF(TRIM(v_sender.gamer_tag), ''),
      'Operador'
    );
    v_tx_desc := CASE
      WHEN v_is_self_purchase THEN
        format('Compra para tu Vitrina: "%s"', COALESCE(NULLIF(TRIM(p_gift_name), ''), p_gift_id))
      ELSE
        format(
          'Regalo "%s" enviado a %s',
          COALESCE(NULLIF(TRIM(p_gift_name), ''), p_gift_id),
          COALESCE(NULLIF(TRIM(v_receiver.username), ''), NULLIF(TRIM(v_receiver.gamer_tag), ''), 'Operador')
        )
    END;

    INSERT INTO public.wallet_transactions (
      user_id,
      sender_id,
      receiver_id,
      tx_type,
      amount,
      gift_name,
      gift_icon,
      description,
      created_at
    )
    VALUES (
      v_sender_id,
      v_sender_id,
      p_receiver_id,
      CASE WHEN v_is_self_purchase THEN 'gift_purchase' ELSE 'gift_sent' END,
      v_effective_cost,
      COALESCE(NULLIF(TRIM(p_gift_name), ''), p_gift_id),
      NULLIF(TRIM(COALESCE(p_gift_icon, '')), ''),
      v_tx_desc,
      v_now
    );
  END IF;

  -- 4. Sumar XP al destinatario (cuando no es autocompra)
  IF NOT v_is_self_purchase AND v_receiver_xp_delta > 0 THEN
    UPDATE public.profiles
       SET xp = GREATEST(0, COALESCE(xp, 0)) + v_receiver_xp_delta,
           updated_at = v_now
     WHERE id = p_receiver_id;
  END IF;

  -- 5. Enviar notificación en tiempo real al destinatario (nunca al remitente)
  IF NOT v_is_self_purchase THEN
    v_sender_tag := COALESCE(
      NULLIF(TRIM(v_sender.username), ''),
      NULLIF(TRIM(v_sender.gamer_tag), ''),
      'Operador'
    );
    BEGIN
      INSERT INTO public.notifications (
        user_id,
        sender_id,
        type,
        title,
        message,
        is_read,
        created_at
      )
      VALUES (
        p_receiver_id,
        v_sender_id,
        'gift',
        format('%s te envió %s', v_sender_tag, COALESCE(NULLIF(TRIM(p_gift_name), ''), 'un regalo')),
        format('Recibiste "%s" de %s en tu Vitrina del Refugio.', COALESCE(NULLIF(TRIM(p_gift_name), ''), p_gift_id), v_sender_tag),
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
    'gift_log_id', v_gift_log_id,
    'sender_balance', v_next_coins,
    'coins_spent', v_effective_cost,
    'is_founder', v_is_sender_founder,
    'is_self_purchase', v_is_self_purchase
  );
EXCEPTION
  WHEN OTHERS THEN
    -- Cualquier excepción revierte automáticamente el descuento, gift_logs y wallet_transactions
    RAISE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.send_gift_atomic(uuid, text, text, text, integer, integer, integer) TO authenticated;
