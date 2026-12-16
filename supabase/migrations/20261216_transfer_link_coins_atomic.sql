-- COD LINK: Transferencia atómica de Link Coins entre usuarios (RPC SECURITY DEFINER)
-- Reglas económicas:
-- 1. Si el remitente NO es el Fundador (Eddyboom28 / eddy.acosta289@gmail.com):
--    - Verifica saldo suficiente (saldo_actual >= monto).
--    - Descuenta exactamente el monto al remitente y lo suma exactamente al destinatario.
-- 2. Si el remitente ES el Fundador:
--    - Entrega los Link Coins al destinatario, pero NO descuenta saldo al Fundador.
-- 3. Si un usuario estándar envía Link Coins AL Fundador:
--    - SÍ descuenta al remitente normal y SÍ acredita al Fundador.
-- 4. Registra el movimiento en el historial (wallet_transactions) de ambos usuarios y envía notificación en tiempo real al destinatario.

ALTER TABLE public.wallet_transactions
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS sender_id uuid,
  ADD COLUMN IF NOT EXISTS receiver_id uuid,
  ADD COLUMN IF NOT EXISTS tx_type text,
  ADD COLUMN IF NOT EXISTS amount integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS gift_name text,
  ADD COLUMN IF NOT EXISTS gift_icon text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wallet_transactions_select_parties" ON public.wallet_transactions;
CREATE POLICY "wallet_transactions_select_parties"
  ON public.wallet_transactions
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR auth.uid() = sender_id
    OR auth.uid() = receiver_id
  );

CREATE OR REPLACE FUNCTION public.transfer_link_coins_atomic(
  p_receiver_id uuid,
  p_amount integer,
  p_note text DEFAULT NULL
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
  v_amount integer := COALESCE(p_amount, 0);
  v_sender_coins integer := 0;
  v_receiver_coins integer := 0;
  v_next_sender_coins integer := 0;
  v_next_receiver_coins integer := 0;
  v_sender_tag text := 'Operador';
  v_receiver_tag text := 'Operador';
  v_clean_note text := NULLIF(TRIM(COALESCE(p_note, '')), '');
  v_now timestamptz := now();
BEGIN
  IF v_sender_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Debes iniciar sesión para enviar Link Coins.'
    );
  END IF;

  IF p_receiver_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Selecciona un operador destinatario válido.'
    );
  END IF;

  IF p_receiver_id = v_sender_id THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'No puedes enviarte Link Coins a ti mismo.'
    );
  END IF;

  IF v_amount <= 0 OR v_amount > 1000000 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Ingresa un monto válido entre 1 y 1,000,000 Link Coins.'
    );
  END IF;

  -- Bloquear ambas filas en orden determinístico por UUID para evitar interbloqueos
  PERFORM 1
    FROM public.profiles
   WHERE id IN (v_sender_id, p_receiver_id)
   ORDER BY id
   FOR UPDATE;

  SELECT *
    INTO v_sender
    FROM public.profiles
   WHERE id = v_sender_id;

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
      'error', 'El operador destinatario no existe en Supabase.'
    );
  END IF;

  -- Privilegio exclusivo del Fundador: aplica ÚNICAMENTE cuando el remitente es el Fundador
  v_is_sender_founder := (
    LOWER(COALESCE(v_sender.email, '')) = 'eddy.acosta289@gmail.com'
    OR LOWER(COALESCE(v_sender.username, '')) = 'eddyboom28'
    OR LOWER(COALESCE(v_sender.gamer_tag, '')) = 'eddyboom28'
  );

  v_sender_coins := GREATEST(0, COALESCE(v_sender.link_coins, 0));
  v_receiver_coins := GREATEST(0, COALESCE(v_receiver.link_coins, 0));

  IF NOT v_is_sender_founder AND v_sender_coins < v_amount THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', format('Saldo insuficiente. Te faltan %s Link Coins.', (v_amount - v_sender_coins)),
      'sender_balance', v_sender_coins
    );
  END IF;

  v_next_sender_coins := CASE
    WHEN v_is_sender_founder THEN v_sender_coins
    ELSE GREATEST(0, v_sender_coins - v_amount)
  END;
  v_next_receiver_coins := v_receiver_coins + v_amount;

  -- 1. Actualizar saldo del remitente (solo descuenta si NO es Fundador)
  IF NOT v_is_sender_founder THEN
    UPDATE public.profiles
       SET link_coins = v_next_sender_coins,
           updated_at = v_now
     WHERE id = v_sender_id;
  END IF;

  -- 2. Acreditar saldo exacto al destinatario (incluyendo si el destinatario es el Fundador)
  UPDATE public.profiles
     SET link_coins = v_next_receiver_coins,
         updated_at = v_now
   WHERE id = p_receiver_id;

  v_sender_tag := COALESCE(
    NULLIF(TRIM(v_sender.gamer_tag), ''),
    NULLIF(TRIM(v_sender.username), ''),
    'Operador'
  );
  v_receiver_tag := COALESCE(
    NULLIF(TRIM(v_receiver.gamer_tag), ''),
    NULLIF(TRIM(v_receiver.username), ''),
    'Operador'
  );

  -- 3. Registrar movimiento en historial del REMITENTE
  INSERT INTO public.wallet_transactions (
    user_id,
    sender_id,
    receiver_id,
    tx_type,
    amount,
    description,
    created_at
  )
  VALUES (
    v_sender_id,
    v_sender_id,
    p_receiver_id,
    CASE WHEN v_is_sender_founder THEN 'founder_grant' ELSE 'sent' END,
    v_amount,
    CASE
      WHEN v_is_sender_founder THEN
        format('Regalaste +%s LC a %s (Fundador · sin descuento)%s', v_amount, v_receiver_tag, COALESCE(' · ' || v_clean_note, ''))
      ELSE
        format('Regalo de %s LC enviado a %s%s', v_amount, v_receiver_tag, COALESCE(' · ' || v_clean_note, ''))
    END,
    v_now
  );

  -- 4. Registrar movimiento en historial del DESTINATARIO
  INSERT INTO public.wallet_transactions (
    user_id,
    sender_id,
    receiver_id,
    tx_type,
    amount,
    description,
    created_at
  )
  VALUES (
    p_receiver_id,
    v_sender_id,
    p_receiver_id,
    'received',
    v_amount,
    format('%s te envió +%s Link Coins%s', v_sender_tag, v_amount, COALESCE(' · ' || v_clean_note, '')),
    v_now
  );

  -- 5. Enviar notificación en tiempo real únicamente al destinatario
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
      'coins',
      format('%s te regaló +%s Link Coins', v_sender_tag, v_amount),
      format('Recibiste +%s Link Coins de %s en tu monedero.%s', v_amount, v_sender_tag, COALESCE(' Nota: ' || v_clean_note, '')),
      false,
      v_now
    );
  EXCEPTION
    WHEN undefined_table OR undefined_column THEN
      NULL;
  END;

  RETURN jsonb_build_object(
    'ok', true,
    'amount', v_amount,
    'sender_balance', v_next_sender_coins,
    'receiver_balance', v_next_receiver_coins,
    'is_founder', v_is_sender_founder
  );
EXCEPTION
  WHEN OTHERS THEN
    RAISE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.transfer_link_coins_atomic(uuid, integer, text) TO authenticated;
