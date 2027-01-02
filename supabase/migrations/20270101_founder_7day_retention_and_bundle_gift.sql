-- ============================================================================
-- COD LINK — Retención automática de 7 días (solo Panel Fundador) +
-- Entrega atómica e idempotente de Lotes regalados por el Fundador
-- ============================================================================
-- IMPORTANTE:
--   * NO modifica ninguna política RLS existente.
--   * NO modifica el bucket privado payment-receipts.
--   * NO altera la privacidad de saldos entre usuarios.
--   * NO altera las reglas de la cuenta fundadora (Eddyboom28 / eddy.acosta289@gmail.com).
--   * NO borra ni altera profiles.link_coins, vitrinas (gift_logs / user_medals)
--     ni el historial personal de los jugadores.
-- ============================================================================

-- 1. Entrega atómica e idempotente de Lote 1 / 2 / 3 regalado por el Fundador (0 LC fundador)
CREATE OR REPLACE FUNCTION public.founder_grant_bundle_rewards(
  p_target_user_id uuid,
  p_bundle_id text,
  p_bundle_label text,
  p_coins integer,
  p_wheel_tickets integer,
  p_tactical_vouchers integer,
  p_vip_vouchers integer,
  p_medal_vouchers integer,
  p_reason text,
  p_grant_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_founder_id uuid := auth.uid();
  v_now timestamptz := now();
  v_today date := v_now::date;
  v_clean_key text := NULLIF(TRIM(COALESCE(p_grant_key, '')), '');
  v_coins integer := GREATEST(0, COALESCE(p_coins, 0));
  v_tickets integer := GREATEST(0, COALESCE(p_wheel_tickets, 0));
  v_tactical integer := GREATEST(0, COALESCE(p_tactical_vouchers, 0));
  v_vip integer := GREATEST(0, COALESCE(p_vip_vouchers, 0));
  v_medals integer := GREATEST(0, COALESCE(p_medal_vouchers, 0));
  v_existing_tx uuid;
  v_current_coins integer := 0;
  v_next_coins integer := 0;
  v_current_tickets integer := 0;
  v_next_tickets integer := 0;
  v_desc text;
BEGIN
  IF v_founder_id IS NULL OR NOT public.is_founder_user() THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Acción exclusiva para el Director Fundador (Eddyboom28 / eddy.acosta289@gmail.com).'
    );
  END IF;

  IF p_target_user_id IS NULL OR v_clean_key IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Parámetros de entrega inválidos.');
  END IF;

  PERFORM set_config('codlink.privileged_op', '1', true);

  -- Guardia idempotente estricta por grant_key en wallet_transactions
  SELECT id
    INTO v_existing_tx
    FROM public.wallet_transactions
   WHERE user_id = p_target_user_id
     AND description ILIKE '%[req:' || v_clean_key || ']%'
   LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_granted', true,
      'message', 'Este lote ya fue entregado anteriormente sin duplicar.'
    );
  END IF;

  SELECT COALESCE(link_coins, 0)
    INTO v_current_coins
    FROM public.profiles
   WHERE id = p_target_user_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No se encontró el perfil del destinatario.');
  END IF;

  -- A) Acreditar Link Coins al receptor (NUNCA descuenta a la cuenta fundadora)
  v_next_coins := GREATEST(0, v_current_coins) + v_coins;
  UPDATE public.profiles
     SET link_coins = v_next_coins,
         updated_at = v_now
   WHERE id = p_target_user_id;

  -- B) Acreditar tickets extra de Ruleta en wheel_user_spins (sin tocar giros gratis)
  IF v_tickets > 0 AND to_regclass('public.wheel_user_spins') IS NOT NULL THEN
    SELECT COALESCE(paid_tickets, 0)
      INTO v_current_tickets
      FROM public.wheel_user_spins
     WHERE user_id = p_target_user_id
     FOR UPDATE;

    IF FOUND THEN
      v_next_tickets := GREATEST(0, v_current_tickets) + v_tickets;
      UPDATE public.wheel_user_spins
         SET paid_tickets = v_next_tickets,
             updated_at = v_now
       WHERE user_id = p_target_user_id;
    ELSE
      v_next_tickets := v_tickets;
      INSERT INTO public.wheel_user_spins (user_id, spin_date, free_used, paid_tickets, updated_at)
      VALUES (p_target_user_id, v_today, 0, v_tickets, v_now)
      ON CONFLICT (user_id) DO UPDATE
        SET paid_tickets = GREATEST(0, COALESCE(public.wheel_user_spins.paid_tickets, 0)) + v_tickets,
            updated_at = v_now;
    END IF;
  END IF;

  -- C) Acreditar vales tácticos, VIP y vales de medallas (0 LC, NUNCA auto-otorgar medallas)
  IF to_regclass('public.user_bundle_vouchers') IS NOT NULL THEN
    INSERT INTO public.user_bundle_vouchers (
      user_id,
      tactical_picks_remaining,
      vip_picks_remaining,
      medals_picks_remaining,
      vouchers_redeemed,
      updated_at
    )
    VALUES (
      p_target_user_id,
      v_tactical,
      v_vip,
      v_medals,
      false,
      v_now
    )
    ON CONFLICT (user_id) DO UPDATE
      SET tactical_picks_remaining = GREATEST(0, COALESCE(public.user_bundle_vouchers.tactical_picks_remaining, 0)) + v_tactical,
          vip_picks_remaining = GREATEST(0, COALESCE(public.user_bundle_vouchers.vip_picks_remaining, 0)) + v_vip,
          medals_picks_remaining = GREATEST(0, COALESCE(public.user_bundle_vouchers.medals_picks_remaining, 0)) + v_medals,
          vouchers_redeemed = false,
          updated_at = v_now;
  END IF;

  -- D) Único asiento contable canónico en wallet_transactions (sin duplicados)
  v_desc := format(
    'Regalo Fundador · %s (%s) · +%s LC, +%s tickets%s, %s vales tácticos, %s vales VIP · 0 LC descontados al fundador [req:%s]',
    COALESCE(NULLIF(TRIM(p_bundle_label), ''), p_bundle_id),
    COALESCE(NULLIF(TRIM(p_reason), ''), 'Regalo especial del fundador'),
    v_coins,
    v_tickets,
    CASE WHEN v_medals > 0 THEN format(', +%s vales de medallas (0 LC)', v_medals) ELSE '' END,
    v_tactical,
    v_vip,
    v_clean_key
  );

  INSERT INTO public.wallet_transactions (
    user_id, sender_id, receiver_id, recipient_id, tx_type, type, amount, description
  )
  VALUES (
    p_target_user_id, v_founder_id, p_target_user_id, p_target_user_id,
    'founder_bundle_gift', 'recharge', v_coins, v_desc
  );

  RETURN jsonb_build_object(
    'ok', true,
    'already_granted', false,
    'coins_credited', v_coins,
    'wheel_tickets_credited', v_tickets,
    'tactical_vouchers_credited', v_tactical,
    'vip_vouchers_credited', v_vip,
    'medal_vouchers_credited', v_medals,
    'vouchers_synced', (to_regclass('public.user_bundle_vouchers') IS NOT NULL),
    'wheel_synced', (to_regclass('public.wheel_user_spins') IS NOT NULL)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.founder_grant_bundle_rewards(
  uuid, text, text, integer, integer, integer, integer, integer, text, text
) TO authenticated;

-- 2. Retención automática de 7 días SOLO para registros operativos resueltos del Panel del Fundador
CREATE OR REPLACE FUNCTION public.founder_cleanup_expired_operational_records()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text := current_setting('request.jwt.claim.role', true);
  v_cutoff timestamptz := now() - interval '7 days';
  v_receipt_urls text[] := ARRAY[]::text[];
  v_deleted_requests integer := 0;
  v_deleted_wheel integer := 0;
  v_deleted_audit integer := 0;
  v_deleted_notifs integer := 0;
  v_founder_id uuid;
BEGIN
  IF COALESCE(v_caller_role, '') <> 'service_role'
     AND (auth.uid() IS NULL OR NOT public.is_founder_user()) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Acción exclusiva para el Director Fundador o tarea programada.'
    );
  END IF;

  PERFORM set_config('codlink.privileged_op', '1', true);

  -- A) Solicitudes resueltas (aprobado / cancelado) con más de 7 días;
  --    recopilar receipt_url para limpiar archivos huérfanos en payment-receipts.
  WITH deleted AS (
    DELETE FROM public.purchase_requests
     WHERE LOWER(COALESCE(status, '')) IN ('aprobado', 'approved', 'cancelado', 'cancelled')
       AND created_at < v_cutoff
    RETURNING receipt_url
  )
  SELECT COALESCE(array_agg(receipt_url) FILTER (WHERE receipt_url IS NOT NULL AND TRIM(receipt_url) <> ''), ARRAY[]::text[]),
         COUNT(*)::integer
    INTO v_receipt_urls, v_deleted_requests
    FROM deleted;

  -- B) Historial operativo de giros de ruleta en Panel Fundador > 7 días
  IF to_regclass('public.wheel_history') IS NOT NULL THEN
    DELETE FROM public.wheel_history
     WHERE created_at < v_cutoff;
    GET DIAGNOSTICS v_deleted_wheel = ROW_COUNT;
  END IF;

  -- C) Auditoría de moderación > 7 días
  IF to_regclass('public.moderation_audit_log') IS NOT NULL THEN
    DELETE FROM public.moderation_audit_log
     WHERE created_at < v_cutoff;
    GET DIAGNOSTICS v_deleted_audit = ROW_COUNT;
  END IF;

  -- D) Notificaciones operativas ya leídas/expiradas de la cuenta fundadora > 7 días
  SELECT id
    INTO v_founder_id
    FROM public.profiles
   WHERE LOWER(COALESCE(email, '')) = 'eddy.acosta289@gmail.com'
   LIMIT 1;

  IF v_founder_id IS NOT NULL AND to_regclass('public.notifications') IS NOT NULL THEN
    DELETE FROM public.notifications
     WHERE user_id = v_founder_id
       AND created_at < v_cutoff
       AND COALESCE(is_read, false) = true;
    GET DIAGNOSTICS v_deleted_notifs = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'cutoff', v_cutoff,
    'deleted_purchase_requests', v_deleted_requests,
    'deleted_wheel_history', v_deleted_wheel,
    'deleted_audit_log', v_deleted_audit,
    'deleted_founder_notifications', v_deleted_notifs,
    'receipt_urls', to_jsonb(v_receipt_urls)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.founder_cleanup_expired_operational_records() TO authenticated;

-- Opcional: si tienes pg_cron habilitado en Supabase, puedes programar la limpieza diaria a las 04:00 UTC:
-- SELECT cron.schedule(
--   'codlink-founder-7d-retention',
--   '0 4 * * *',
--   $$SELECT public.founder_cleanup_expired_operational_records();$$
-- );
