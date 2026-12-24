-- ============================================================================
-- COD LINK · Progreso repetible "Suerte" (30 giros) + RLS de lectura pública
-- Seguro e idempotente · No altera regalos ya otorgados ni saldos Link Coins
-- ============================================================================

-- 1. Asegurar lectura pública del progreso de méritos en la vitrina de medallas
--    (Solo contadores de acciones; NUNCA expone saldos ni movimientos LC).
ALTER TABLE IF EXISTS public.user_merit_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read user merit progress" ON public.user_merit_progress;
CREATE POLICY "Public read user merit progress"
  ON public.user_merit_progress
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 2. RPC repetible track_merit_action compatible con alias ('luck', 'suerte', 'medal-suerte')
--    - Regla de ciclo: al llegar a la meta (ej. 30/30 para Suerte), inserta copia real
--      en public.user_medals, reinicia current_count a 0 (preservando excedentes) y
--      devuelve el multiplicador total_owned (x1, x2, x3...).
--    - No altera regalos ya otorgados ni saldos Link Coins.
CREATE OR REPLACE FUNCTION public.track_merit_action(
  p_medal_id TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_raw TEXT := LOWER(TRIM(COALESCE(p_medal_id, '')));
  v_inc INTEGER := GREATEST(1, COALESCE(p_increment, 1));
  v_medal_slug TEXT;
  v_target INTEGER;
  v_current INTEGER := 0;
  v_new_total INTEGER := 0;
  v_awards INTEGER := 0;
  v_remainder INTEGER := 0;
  v_total_owned INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_authenticated');
  END IF;

  -- Normalización de alias para "Suerte" y demás medallas
  CASE v_raw
    WHEN 'luck', 'suerte', 'medal-suerte' THEN
      v_medal_slug := 'suerte';
      v_target := 30;
    WHEN 'armorer', 'armero', 'medal-armero' THEN
      v_medal_slug := 'armero';
      v_target := 15;
    WHEN 'squad_leader', 'lider-de-escuadra', 'medal-lider-escuadra' THEN
      v_medal_slug := 'lider-de-escuadra';
      v_target := 10;
    WHEN 'victory_wall', 'muro-de-victoria', 'medal-muro-victoria' THEN
      v_medal_slug := 'muro-de-victoria';
      v_target := 20;
    WHEN 'creators', 'creadores', 'medal-creadores' THEN
      v_medal_slug := 'creadores';
      v_target := 20;
    WHEN 'best_friend', 'mejor-amigo', 'medal-mejor-amigo' THEN
      v_medal_slug := 'mejor-amigo';
      v_target := 15;
    WHEN 'top_buyer', 'mejor-comprador', 'medal-mejor-comprador' THEN
      v_medal_slug := 'mejor-comprador';
      v_target := 10;
    WHEN 'mvp', 'mejor-jugador-mvp', 'medal-mejor-jugador-mvp' THEN
      v_medal_slug := 'mejor-jugador-mvp';
      v_target := 15;
    WHEN 'favorite_weapons', 'armas-favoritas', 'medal-armas-favoritas' THEN
      v_medal_slug := 'armas-favoritas';
      v_target := 15;
    WHEN 'respect', 'respeto', 'medal-respeto' THEN
      v_medal_slug := 'respeto';
      v_target := 25;
    ELSE
      v_medal_slug := v_raw;
      v_target := 10;
  END CASE;

  INSERT INTO public.user_merit_progress (user_id, medal_id, current_count, target_count, updated_at)
  VALUES (v_user_id, v_medal_slug, 0, v_target, NOW())
  ON CONFLICT (user_id, medal_id) DO NOTHING;

  SELECT COALESCE(current_count, 0), GREATEST(1, COALESCE(target_count, v_target))
    INTO v_current, v_target
  FROM public.user_merit_progress
  WHERE user_id = v_user_id AND medal_id = v_medal_slug
  FOR UPDATE;

  v_new_total := v_current + v_inc;
  v_awards := v_new_total / v_target;
  v_remainder := v_new_total % v_target;

  UPDATE public.user_merit_progress
     SET current_count = v_remainder,
         target_count = v_target,
         updated_at = NOW()
   WHERE user_id = v_user_id AND medal_id = v_medal_slug;

  IF v_awards > 0 THEN
    INSERT INTO public.user_medals (user_id, medal_slug, unlock_method, unlocked_at)
    SELECT v_user_id, v_medal_slug, 'merit', NOW()
    FROM generate_series(1, v_awards);
  END IF;

  SELECT COUNT(*)::INTEGER
    INTO v_total_owned
  FROM public.user_medals
  WHERE user_id = v_user_id
    AND LOWER(medal_slug) = v_medal_slug;

  RETURN jsonb_build_object(
    'ok', true,
    'medal_id', v_medal_slug,
    'unlocked', (v_awards > 0),
    'awards_granted', v_awards,
    'progress', v_remainder,
    'target', v_target,
    'total_owned', v_total_owned
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_merit_action(TEXT, INTEGER) TO authenticated;

-- 3. (OPCIONAL / COMENTADO) Sincronización histórica segura de giros de Ruleta Táctica
--    Descomenta y ejecuta SOLO si necesitas alinear contadores históricos desde wheel_history
--    sin tocar medallas ni regalos ya otorgados.
/*
INSERT INTO public.user_merit_progress (user_id, medal_id, current_count, target_count, updated_at)
SELECT
  wh.user_id,
  'suerte' AS medal_id,
  (COUNT(*)::INTEGER % 30) AS current_count,
  30 AS target_count,
  NOW() AS updated_at
FROM public.wheel_history wh
WHERE wh.user_id IS NOT NULL
GROUP BY wh.user_id
ON CONFLICT (user_id, medal_id)
DO UPDATE SET
  current_count = GREATEST(public.user_merit_progress.current_count, EXCLUDED.current_count),
  target_count = 30,
  updated_at = NOW();
*/
