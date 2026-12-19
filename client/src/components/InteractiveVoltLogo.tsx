import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';

interface InteractiveVoltLogoProps {
  className?: string;
}

type Pt = [number, number];

const BOLT_POLYGONS: Pt[][] = [
  // Left flanking bolt
  [
    [104, 52],
    [52, 134],
    [82, 134],
    [62, 198],
    [122, 114],
    [90, 114],
  ],
  // Right flanking bolt
  [
    [244, 54],
    [194, 136],
    [224, 136],
    [206, 198],
    [264, 114],
    [232, 114],
  ],
  // Center dominant hero bolt
  [
    [184, 16],
    [106, 138],
    [152, 138],
    [128, 244],
    [218, 114],
    [170, 114],
  ],
];

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function pointInPolygon(px: number, py: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function signedDistanceToPolygons(px: number, py: number, polys: Pt[][]): number {
  let minD = Infinity;
  let insideAny = false;
  for (const poly of polys) {
    if (pointInPolygon(px, py, poly)) insideAny = true;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const d = distToSegment(px, py, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
      if (d < minD) minD = d;
    }
  }
  return insideAny ? -minD : minD;
}

function polyToPath(poly: Pt[]): string {
  return poly.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ') + ' Z';
}

const BOLT_PATHS = BOLT_POLYGONS.map(polyToPath);

/**
 * True 3D extruded halftone LED triple-lightning emblem.
 * - Multi-layer Z-depth extrusion (deep royal shadow slab -> bevel slab -> luminous halftone Canvas2D face)
 * - Continuous energetic 3D rocking orbit + floating cast shadow underneath
 * - Live pointer-tracking 3D spring tilt + click/tap 3D flip surge
 */
export const InteractiveVoltLogo: React.FC<InteractiveVoltLogoProps> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.56,
    y: 0.48,
    active: false,
  });
  const rippleRef = useRef<{ start: number; active: boolean }>({ start: 0, active: false });
  const [spinCount, setSpinCount] = useState(0);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const tiltY = useTransform(useSpring(mouseX, { stiffness: 180, damping: 16 }), [-0.5, 0.5], [-26, 26]);
  const tiltX = useTransform(useSpring(mouseY, { stiffness: 180, damping: 16 }), [-0.5, 0.5], [22, -22]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const W = 320;
    const H = 260;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const STEP = 6.0;
    const MAX_R = STEP * 0.45;

    interface DotNode {
      x: number;
      y: number;
      nx: number;
      ny: number;
      edgeMask: number;
      isCenterBolt: boolean;
    }

    const dots: DotNode[] = [];
    for (let y = 10; y <= H - 10; y += STEP) {
      for (let x = 36; x <= W - 36; x += STEP) {
        const sd = signedDistanceToPolygons(x, y, BOLT_POLYGONS);
        if (sd > 2.2) continue;
        const edgeMask = Math.max(0, Math.min(1, (2.2 - sd) / 11.5));
        dots.push({
          x,
          y,
          nx: x / W,
          ny: y / H,
          edgeMask,
          isCenterBolt: pointInPolygon(x, y, BOLT_POLYGONS[2]),
        });
      }
    }

    const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
    const smoothstep = (e0: number, e1: number, x: number) => {
      const u = clamp((x - e0) / (e1 - e0));
      return u * u * (3 - 2 * u);
    };

    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const t = prefersReduced ? 0 : (now - startTime) * 0.001;
      ctx.clearRect(0, 0, W, H);

      // Rich royal-blue -> electric azure glossy front plate backing
      for (let i = 0; i < BOLT_POLYGONS.length; i++) {
        const poly = BOLT_POLYGONS[i];
        ctx.beginPath();
        ctx.moveTo(poly[0][0], poly[0][1]);
        for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k][0], poly[k][1]);
        ctx.closePath();

        const isCenter = i === 2;
        const fillGrad = ctx.createLinearGradient(56, 18, 252, 240);
        if (isCenter) {
          fillGrad.addColorStop(0, 'rgba(13, 46, 184, 0.94)');
          fillGrad.addColorStop(0.52, 'rgba(28, 96, 255, 0.92)');
          fillGrad.addColorStop(1, 'rgba(14, 186, 240, 0.94)');
        } else {
          fillGrad.addColorStop(0, 'rgba(16, 52, 196, 0.88)');
          fillGrad.addColorStop(1, 'rgba(56, 142, 255, 0.84)');
        }
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // Crisp specular rim edge on the 3D front face
        ctx.lineWidth = isCenter ? 1.6 : 1.1;
        ctx.strokeStyle = 'rgba(219, 242, 255, 0.72)';
        ctx.stroke();
      }

      // Luminous animated halftone LED dot field sweeping inside the 3D bolts
      const targetX = pointerRef.current.active ? pointerRef.current.x : 0.56;
      const targetY = pointerRef.current.active ? pointerRef.current.y : 0.46;

      const cyanX = targetX + Math.sin(t * 1.45) * 0.16;
      const cyanY = targetY + Math.cos(t * 1.15) * 0.12;

      const blueX = 0.28 + Math.cos(t * 0.95) * 0.08;
      const blueY = 0.52 + Math.sin(t * 1.1) * 0.08;

      const wavePhase = t * 2.6;

      let surgeX = -1;
      let surgeStrength = 0;
      if (rippleRef.current.active) {
        const dt = (now - rippleRef.current.start) * 0.001;
        if (dt < 0.75) {
          surgeX = 0.08 + (dt / 0.75) * 0.9;
          surgeStrength = Math.pow(1 - dt / 0.75, 1.3);
        } else {
          rippleRef.current.active = false;
        }
      }

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const distCyan = Math.hypot((d.nx - cyanX) * 1.45, (d.ny - cyanY) * 1.35);
        const distBlue = Math.hypot((d.nx - blueX) * 1.5, (d.ny - blueY) * 1.35);

        const cyanGlow = Math.exp(-distCyan * distCyan * 3.4);
        const hotCore = Math.exp(-distCyan * distCyan * 11.0);
        const blueGlow = Math.exp(-distBlue * distBlue * 2.8);
        const wave = 0.76 + 0.24 * Math.sin(d.nx * 10.5 - d.ny * 6.5 - wavePhase);

        const surgeHit =
          surgeStrength > 0
            ? Math.exp(-Math.pow(d.nx - surgeX, 2) / 0.015) * surgeStrength
            : 0;

        const lum = clamp(
          (0.28 + cyanGlow * 0.8 + blueGlow * 0.45 + surgeHit * 1.0) *
            (d.isCenterBolt ? 1.1 : 0.9) *
            wave *
            (0.32 + 0.68 * d.edgeMask)
        );

        const r = clamp(32 + cyanGlow * 96 + hotCore * 130 + surgeHit * 150, 0, 255);
        const g = clamp(128 + cyanGlow * 108 + hotCore * 90 + surgeHit * 110, 0, 255);
        const b = 255;

        const dotR = MAX_R * (0.22 + 0.74 * smoothstep(0.05, 1, d.edgeMask) * (0.45 + 0.55 * lum));
        if (dotR < 0.75) continue;

        const alpha = clamp(0.42 + lum * 0.62) * clamp(0.35 + 0.65 * d.edgeMask);
        ctx.fillStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    mouseX.set(nx - 0.5);
    mouseY.set(ny - 0.5);
    pointerRef.current = { x: nx, y: ny, active: true };
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    pointerRef.current = { x: 0.56, y: 0.48, active: false };
  };

  const handleClick = () => {
    rippleRef.current = { start: performance.now(), active: true };
    setSpinCount((c) => c + 1);
  };

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="3D-логотип ВольтМастер — нажмите, чтобы подать импульс"
      initial={{ opacity: 0, scale: 0.7, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 180, damping: 16 }}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.93 }}
      style={{ perspective: 950 }}
      className={`group relative flex flex-col items-center justify-center cursor-pointer select-none focus:outline-none ${className}`}
    >
      {/* Pointer-interactive + continuous 3D rocking container */}
      <motion.div
        style={{
          rotateX: tiltX,
          rotateY: tiltY,
          transformStyle: 'preserve-3d',
        }}
        className="relative"
      >
        <motion.div
          animate={{
            y: [0, -11, 0],
            rotateY: [
              spinCount * 360 - 11,
              spinCount * 360 + 11,
              spinCount * 360 - 11,
            ],
            rotateX: [6, -5, 6],
          }}
          transition={{
            y: { duration: 3.8, repeat: Infinity, ease: 'easeInOut' },
            rotateY: { duration: 5.8, repeat: Infinity, ease: 'easeInOut' },
            rotateX: { duration: 4.9, repeat: Infinity, ease: 'easeInOut' },
          }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative w-[205px] sm:w-[250px] md:w-[280px] lg:w-[305px]"
        >
          {/* Ambient soft azure 3D orbit glow */}
          <motion.div
            animate={{
              rotateZ: [0, 360],
              scale: [0.92, 1.07, 0.92],
            }}
            transition={{
              rotateZ: { duration: 16, repeat: Infinity, ease: 'linear' },
              scale: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' },
            }}
            style={{
              transform: 'translateZ(-46px)',
              background:
                'radial-gradient(circle, rgba(31, 94, 255, 0.34) 0%, rgba(14, 186, 240, 0.2) 45%, transparent 74%)',
            }}
            className="pointer-events-none absolute -inset-6 rounded-full blur-2xl"
          />

          {/* Extrusion Depth Layer 4 (Deepest Cobalt Rear Slab) */}
          <svg
            viewBox="0 0 320 260"
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{ transform: 'translateZ(-28px) translateY(6px)' }}
            aria-hidden="true"
          >
            {BOLT_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="#061666"
                stroke="#051152"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            ))}
          </svg>

          {/* Extrusion Depth Layer 3 (Deep Royal Thickness) */}
          <svg
            viewBox="0 0 320 260"
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{ transform: 'translateZ(-20px) translateY(4px)' }}
            aria-hidden="true"
          >
            {BOLT_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="#0B2499"
                stroke="#091D7D"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            ))}
          </svg>

          {/* Extrusion Depth Layer 2 (Mid Royal Blue Thickness) */}
          <svg
            viewBox="0 0 320 260"
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{ transform: 'translateZ(-12px) translateY(2.2px)' }}
            aria-hidden="true"
          >
            {BOLT_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="#1440DB"
                stroke="#1E54F0"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            ))}
          </svg>

          {/* Extrusion Depth Layer 1 (Bright Azure Bevel) */}
          <svg
            viewBox="0 0 320 260"
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{ transform: 'translateZ(-5px) translateY(1px)' }}
            aria-hidden="true"
          >
            {BOLT_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="#2970FF"
                stroke="#7CB6FF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            ))}
          </svg>

          {/* Front Animated Halftone LED Dot-Matrix Canvas Face (rigidly locked to extrusion stack) */}
          <div style={{ transform: 'translateZ(6px)' }} className="relative">
            <canvas
              ref={canvasRef}
              className="block w-full h-auto"
              style={{
                aspectRatio: '320 / 260',
                filter: 'drop-shadow(0 16px 26px rgba(13, 46, 184, 0.28))',
              }}
            />
          </div>
        </motion.div>
      </motion.div>

      {/* Soft grounded 3D floating cast shadow beneath the bolts */}
      <motion.span
        aria-hidden="true"
        animate={{ scaleX: [0.92, 0.72, 0.92], opacity: [0.38, 0.2, 0.38] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none -mt-2 h-3.5 w-[125px] sm:w-[155px] rounded-full blur-md"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(16, 56, 198, 0.45) 0%, transparent 72%)',
        }}
      />

      {/* Crisp click surge shockwave ring */}
      {spinCount > 0 && (
        <motion.span
          key={spinCount}
          aria-hidden="true"
          initial={{ scale: 0.65, opacity: 0.85 }}
          animate={{ scale: 1.48, opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="pointer-events-none absolute h-[150px] w-[150px] sm:h-[190px] sm:w-[190px] rounded-full border-2 border-[#2563EB]/70"
        />
      )}
    </motion.button>
  );
};
