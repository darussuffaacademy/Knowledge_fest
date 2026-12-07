import React, { useEffect, useRef } from 'react';

interface AmbientBackgroundProps {
  forceDark?: boolean;
  className?: string;
}

const LIGHT_COLORS: [number, number, number][] = [
  [140, 122, 108],
  [56, 85, 150],
  [194, 29, 46],
];

const DARK_COLORS: [number, number, number][] = [
  [148, 163, 184],
  [96, 165, 250],
  [244, 63, 94],
];

const AmbientBackground: React.FC<AmbientBackgroundProps> = ({ forceDark = false, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;
    let isDark = forceDark || document.documentElement.classList.contains('dark');

    const observer = new MutationObserver(() => {
      isDark = forceDark || document.documentElement.classList.contains('dark');
    });
    if (!forceDark) {
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    handleResize();

    const pointer = {
      targetX: width * 0.5,
      targetY: height * 0.5,
      smoothX: width * 0.5,
      smoothY: height * 0.5,
      targetStrength: 0,
      smoothStrength: 0,
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.targetStrength = 1;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        pointer.targetX = e.touches[0].clientX;
        pointer.targetY = e.touches[0].clientY;
        pointer.targetStrength = 1;
      }
    };
    const onLeave = () => {
      pointer.targetStrength = 0;
    };
    const onMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', handleResize, { passive: true });
    reducedMotionQuery.addEventListener('change', onMotionChange);

    const waveCount = 18;
    const waves = Array.from({ length: waveCount }, (_, i) => ({
      index: i,
      phase: i * 0.65,
      freq1: 0.0032 + (i % 4) * 0.0007,
      freq2: 0.0068 + (i % 3) * 0.0011,
      speed1: 0.55 + (i % 5) * 0.09,
      speed2: 0.38 + (i % 4) * 0.07,
      amp1: 8 + (i % 3) * 3.5,
      amp2: 4 + (i % 2) * 2.5,
      colorIdx: i % 3,
    }));

    let rafId = 0;
    let startTime = performance.now();

    const render = (now: number) => {
      const t = prefersReduced ? 0 : (now - startTime) * 0.001;
      const posEase = prefersReduced ? 1 : 0.14;
      const strEase = prefersReduced ? 1 : 0.08;

      pointer.smoothX += (pointer.targetX - pointer.smoothX) * posEase;
      pointer.smoothY += (pointer.targetY - pointer.smoothY) * posEase;
      pointer.smoothStrength += (pointer.targetStrength - pointer.smoothStrength) * strEase;

      ctx.clearRect(0, 0, width, height);

      const palette = isDark ? DARK_COLORS : LIGHT_COLORS;
      const sigmaX = Math.max(130, Math.min(240, width * 0.16));
      const sigmaY = Math.max(105, Math.min(200, height * 0.19));
      const inv2SigmaX2 = 1 / (2 * sigmaX * sigmaX);
      const inv2SigmaY2 = 1 / (2 * sigmaY * sigmaY);
      const inv2WideY2 = 1 / (2 * (sigmaY * 2.15) * (sigmaY * 2.15));
      const step = Math.max(12, Math.round(width / 96));
      const maxLift = Math.min(54, Math.max(32, height * 0.065));
      const focusNormX = Math.max(0, Math.min(1, pointer.smoothX / Math.max(1, width)));
      const focusSpan = Math.min(0.45, (sigmaX * 1.8) / Math.max(1, width));

      for (let i = 0; i < waveCount; i++) {
        const w = waves[i];
        const ratio = i / (waveCount - 1);
        const baseY = height * (0.06 + ratio * 0.88);
        const dy = baseY - pointer.smoothY;
        const dy2 = dy * dy;
        const wy1 = Math.exp(-dy2 * inv2SigmaY2);
        const wy2 = Math.exp(-dy2 * inv2WideY2);
        const yInfluence = pointer.smoothStrength * (0.82 * wy1 + 0.18 * wy2);

        const [r, g, b] = palette[w.colorIdx];
        const baseAlpha = isDark ? 0.085 : 0.11;
        const extraAlpha = (isDark ? 0.22 : 0.24) * yInfluence;

        if (pointer.smoothStrength > 0.01 && yInfluence > 0.02) {
          const grad = ctx.createLinearGradient(0, baseY, width, baseY);
          const leftStop = Math.max(0, focusNormX - focusSpan);
          const rightStop = Math.min(1, focusNormX + focusSpan);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${baseAlpha.toFixed(3)})`);
          if (leftStop > 0.001) {
            grad.addColorStop(leftStop, `rgba(${r}, ${g}, ${b}, ${baseAlpha.toFixed(3)})`);
          }
          grad.addColorStop(focusNormX, `rgba(${r}, ${g}, ${b}, ${(baseAlpha + extraAlpha).toFixed(3)})`);
          if (rightStop < 0.999) {
            grad.addColorStop(rightStop, `rgba(${r}, ${g}, ${b}, ${baseAlpha.toFixed(3)})`);
          }
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${baseAlpha.toFixed(3)})`);
          ctx.strokeStyle = grad;
        } else {
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${baseAlpha.toFixed(3)})`;
        }

        ctx.lineWidth = 1.15 + yInfluence * 0.95;
        ctx.beginPath();

        let prevX = 0;
        let prevY = baseY;
        for (let x = 0; x <= width + step; x += step) {
          const cx = Math.min(x, width);
          const ambientWave =
            Math.sin(cx * w.freq1 + t * w.speed1 + w.phase) * w.amp1 +
            Math.cos(cx * w.freq2 - t * w.speed2 + w.phase * 1.4) * w.amp2;

          let lift = 0;
          if (yInfluence > 0.002) {
            const dx = cx - pointer.smoothX;
            const wx = Math.exp(-(dx * dx) * inv2SigmaX2);
            const ripple = 1 + 0.12 * Math.cos(dx * 0.032 - t * 3);
            lift = -maxLift * yInfluence * wx * ripple;
          }

          const y = baseY + ambientWave + lift;
          if (x === 0) {
            ctx.moveTo(cx, y);
          } else {
            const midX = (prevX + cx) * 0.5;
            const midY = (prevY + y) * 0.5;
            ctx.quadraticCurveTo(prevX, prevY, midX, midY);
          }
          prevX = cx;
          prevY = y;
        }
        ctx.lineTo(prevX, prevY);
        ctx.stroke();
      }

      if (!document.hidden) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
      } else {
        window.cancelAnimationFrame(rafId);
        startTime = performance.now();
        rafId = window.requestAnimationFrame(render);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('resize', handleResize);
      reducedMotionQuery.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [forceDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 w-full h-full pointer-events-none z-0 ${className}`}
    />
  );
};

export default AmbientBackground;
