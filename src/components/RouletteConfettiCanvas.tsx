import React, { useEffect, useRef } from 'react';

interface RouletteConfettiCanvasProps {
  active: boolean;
  triggerKey: string;
  reducedMotion: boolean;
  accentType?: 'lc' | 'xp' | 'vip_gift' | 'tactical_gift';
}

type ConfettiShape = 'rect' | 'ribbon' | 'diamond';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  highlight: string;
  rotation: number;
  vr: number;
  tilt: number;
  vtilt: number;
  gravity: number;
  drag: number;
  alpha: number;
  life: number;
  maxLife: number;
  shape: ConfettiShape;
  isRain?: boolean;
}

interface SparkParticle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
}

interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  life: number;
  maxLife: number;
  twinklePhase: number;
}

const GOLD_PALETTE: Array<[string, string]> = [
  ['#FACC15', '#FFFBEB'],
  ['#F59E0B', '#FDE68A'],
  ['#E2A43B', '#FEF08A'],
  ['#D97706', '#FCD34D'],
  ['#FDE047', '#FFFFFF'],
  ['#FBBF24', '#FFF7ED'],
];

const XP_ACCENT_PALETTE: Array<[string, string]> = [
  ...GOLD_PALETTE,
  ['#38BDF8', '#E0F2FE'],
  ['#60A5FA', '#DBEAFE'],
];

const TACTICAL_ACCENT_PALETTE: Array<[string, string]> = [
  ...GOLD_PALETTE,
  ['#34D399', '#D1FAE5'],
  ['#38BDF8', '#E0F2FE'],
];

const rand = (min: number, max: number) => min + Math.random() * (max - min);

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  const inner = radius * 0.28;
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : inner;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const RouletteConfettiCanvas: React.FC<RouletteConfettiCanvasProps> = ({
  active,
  triggerKey,
  reducedMotion,
  accentType = 'vip_gift',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [useFallback, setUseFallback] = React.useState(false);

  const fallbackPieces = React.useMemo(() => {
    const colors = ['#FACC15', '#F59E0B', '#FDE68A', '#E2A43B', '#FFFBEB', '#D97706'];
    return Array.from({ length: 42 }, (_, idx) => {
      const spreadX = (Math.sin(idx * 12.9898) * 0.5) * 900;
      const burstY = 180 + (idx % 7) * 65;
      const isSpark = idx % 3 === 0;
      return {
        key: idx,
        left: `${12 + ((idx * 19) % 76)}%`,
        top: isSpark ? `${22 + ((idx * 11) % 34)}%` : '-14px',
        dx: `${Math.round(spreadX)}px`,
        dy: `${isSpark ? Math.round((idx % 2 === 0 ? -1 : 1) * (120 + (idx % 5) * 55)) : burstY}px`,
        rot: `${idx % 2 === 0 ? '' : '-'}${320 + (idx % 6) * 90}deg`,
        dur: `${(1.8 + (idx % 6) * 0.28).toFixed(2)}s`,
        delay: `${((idx % 8) * 0.06).toFixed(2)}s`,
        color: colors[idx % colors.length],
        w: isSpark ? 6 : 8 + (idx % 5),
        h: isSpark ? 6 : 12 + (idx % 6),
        isSpark,
      };
    });
  }, []);

  useEffect(() => {
    if (!active || reducedMotion) return;
    setUseFallback(false);
    const canvas = canvasRef.current;
    if (!canvas) {
      setUseFallback(true);
      return;
    }
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d', { alpha: true });
    } catch {
      ctx = null;
    }
    if (!ctx) {
      setUseFallback(true);
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const palette =
      accentType === 'xp'
        ? XP_ACCENT_PALETTE
        : accentType === 'tactical_gift'
        ? TACTICAL_ACCENT_PALETTE
        : GOLD_PALETTE;

    const isMobile = width < 640;
    const scale = isMobile ? 0.72 : 1;

    const confetti: ConfettiParticle[] = [];
    const sparks: SparkParticle[] = [];
    const stars: StarParticle[] = [];

    const spawnFireworkBurst = (
      cx: number,
      cy: number,
      sparkCount: number,
      starCount: number,
      power: number
    ) => {
      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + rand(-0.18, 0.18);
        const speed = rand(180, 520) * power;
        const [color, highlight] = pick(palette);
        sparks.push({
          x: cx,
          y: cy,
          px: cx,
          py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: Math.random() > 0.45 ? highlight : color,
          size: rand(1.8, 3.6),
          alpha: 1,
          life: 0,
          maxLife: rand(0.55, 1.05),
          gravity: rand(120, 240),
          drag: rand(0.92, 0.96),
        });
      }

      for (let i = 0; i < starCount; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(90, 360) * power;
        const [color, highlight] = pick(palette);
        stars.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - rand(20, 70),
          size: rand(4, 10),
          color: Math.random() > 0.35 ? highlight : color,
          rotation: rand(0, Math.PI),
          vr: rand(-4, 4),
          life: 0,
          maxLife: rand(0.9, 1.9),
          twinklePhase: rand(0, Math.PI * 2),
        });
      }
    };

    const spawnConfettiBurst = (cx: number, cy: number, count: number) => {
      const shapes: ConfettiShape[] = ['rect', 'ribbon', 'diamond'];
      for (let i = 0; i < count; i++) {
        const angle = rand(-Math.PI, Math.PI);
        const speed = rand(140, 640);
        const [color, highlight] = pick(palette);
        const shape = pick(shapes);
        confetti.push({
          x: cx + rand(-18, 18),
          y: cy + rand(-18, 18),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - rand(140, 290),
          w: shape === 'ribbon' ? rand(4, 7) : rand(7, 13),
          h: shape === 'ribbon' ? rand(13, 21) : rand(6, 11),
          color,
          highlight,
          rotation: rand(0, Math.PI * 2),
          vr: rand(-8, 8),
          tilt: rand(0, Math.PI * 2),
          vtilt: rand(6, 13),
          gravity: rand(220, 380),
          drag: rand(0.965, 0.985),
          alpha: 1,
          life: 0,
          maxLife: rand(2.6, 4.6),
          shape,
        });
      }
    };

    const spawnRainPiece = (initialSpreadY = false) => {
      const [color, highlight] = pick(GOLD_PALETTE);
      const shape: ConfettiShape =
        Math.random() > 0.35 ? 'rect' : Math.random() > 0.5 ? 'ribbon' : 'diamond';
      confetti.push({
        x: rand(0, width),
        y: initialSpreadY ? rand(-height * 0.8, -10) : rand(-40, -10),
        vx: rand(-38, 38),
        vy: rand(75, 165),
        w: shape === 'ribbon' ? rand(4, 6) : rand(6, 11),
        h: shape === 'ribbon' ? rand(11, 18) : rand(5, 9),
        color,
        highlight,
        rotation: rand(0, Math.PI * 2),
        vr: rand(-4.5, 4.5),
        tilt: rand(0, Math.PI * 2),
        vtilt: rand(4, 9),
        gravity: rand(12, 32),
        drag: 0.996,
        alpha: rand(0.75, 0.98),
        life: 0,
        maxLife: 12,
        shape,
        isRain: true,
      });
    };

    const centerX = width * 0.5;
    const centerY = height * 0.44;

    // 1. Explosión principal desde el centro en el reveal
    spawnFireworkBurst(centerX, centerY, Math.round(42 * scale), Math.round(18 * scale), isMobile ? 0.85 : 1.05);
    spawnConfettiBurst(centerX, centerY, Math.round(88 * scale));

    // 2. Lluvia continua dorada cubriendo toda la pantalla
    const rainTarget = Math.round(48 * scale);
    for (let i = 0; i < rainTarget; i++) {
      spawnRainPiece(true);
    }

    // 3. Ráfagas secundarias de fuegos artificiales en los flancos
    const timer1 = window.setTimeout(() => {
      spawnFireworkBurst(
        width * 0.22,
        height * 0.26,
        Math.round(24 * scale),
        Math.round(10 * scale),
        isMobile ? 0.65 : 0.8
      );
    }, 300);

    const timer2 = window.setTimeout(() => {
      spawnFireworkBurst(
        width * 0.78,
        height * 0.28,
        Math.round(24 * scale),
        Math.round(10 * scale),
        isMobile ? 0.65 : 0.8
      );
    }, 580);

    const timer3 = window.setTimeout(() => {
      spawnFireworkBurst(
        width * 0.5,
        height * 0.2,
        Math.round(22 * scale),
        Math.round(8 * scale),
        isMobile ? 0.62 : 0.75
      );
    }, 1050);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      // Update & draw sparks (with glowing motion trail)
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.px = s.x;
        s.py = s.y;
        const dragStep = Math.pow(s.drag, dt * 60);
        s.vx *= dragStep;
        s.vy = s.vy * dragStep + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const t = s.life / s.maxLife;
        const alpha = Math.max(0, 1 - t * t);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size * (1 - t * 0.45);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Update & draw metallic confetti (burst + ambient screen rain)
      let activeRainCount = 0;
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.life += dt;
        const dragStep = Math.pow(c.drag, dt * 60);
        c.vx *= dragStep;
        c.vy = c.vy * dragStep + c.gravity * dt;
        c.x += c.vx * dt + (c.isRain ? Math.sin(elapsed * 2.1 + c.tilt) * 28 * dt : 0);
        c.y += c.vy * dt;
        c.rotation += c.vr * dt;
        c.tilt += c.vtilt * dt;

        if (c.isRain) {
          if (c.y > height + 30) {
            c.y = rand(-35, -12);
            c.x = rand(0, width);
            c.vy = rand(75, 165);
          }
          activeRainCount++;
        } else if (c.life >= c.maxLife || c.y > height + 40) {
          confetti.splice(i, 1);
          continue;
        }

        const fadeOut = c.isRain
          ? 1
          : c.life > c.maxLife * 0.72
          ? Math.max(0, 1 - (c.life - c.maxLife * 0.72) / (c.maxLife * 0.28))
          : 1;

        const flip = Math.cos(c.tilt);
        const absFlip = Math.abs(flip);
        const fill = flip > 0.35 ? c.highlight : c.color;

        ctx.save();
        ctx.globalAlpha = c.alpha * fadeOut;
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.fillStyle = fill;

        const drawW = Math.max(1.4, c.w * (0.28 + absFlip * 0.72));
        if (c.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -c.h * 0.55);
          ctx.lineTo(drawW * 0.55, 0);
          ctx.lineTo(0, c.h * 0.55);
          ctx.lineTo(-drawW * 0.55, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-drawW * 0.5, -c.h * 0.5, drawW, c.h);
        }
        ctx.restore();
      }

      if (activeRainCount < rainTarget) {
        spawnRainPiece(false);
      }

      // Update & draw twinkling micro-stars
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        st.vx *= Math.pow(0.955, dt * 60);
        st.vy = st.vy * Math.pow(0.955, dt * 60) + 28 * dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.rotation += st.vr * dt;
        const t = st.life / st.maxLife;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 14 + st.twinklePhase);
        const alpha = Math.max(0, (1 - t) * twinkle);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = st.color;
        drawFourPointStar(ctx, st.x, st.y, st.size * (0.7 + 0.35 * twinkle), st.rotation);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.clearTimeout(timer3);
      window.removeEventListener('resize', resize);
    };
  }, [active, triggerKey, reducedMotion, accentType]);

  if (!active || reducedMotion) return null;

  if (useFallback) {
    return (
      <div
        key={`fb-${triggerKey}`}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
      >
        {fallbackPieces.map((p) => (
          <span
            key={p.key}
            className="codlink-fallback-confetti-piece absolute"
            style={
              {
                left: p.left,
                top: p.top,
                width: `${p.w}px`,
                height: `${p.h}px`,
                backgroundColor: p.color,
                borderRadius: p.isSpark ? '9999px' : '2px',
                boxShadow: p.isSpark ? `0 0 10px ${p.color}` : 'none',
                '--fb-dx': p.dx,
                '--fb-dy': p.dy,
                '--fb-rot': p.rot,
                '--fb-dur': p.dur,
                '--fb-delay': p.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 h-screen w-screen transform-gpu will-change-transform"
    />
  );
};
