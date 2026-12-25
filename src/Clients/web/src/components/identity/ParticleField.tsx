import { useEffect, useId, useRef } from 'react';
import { useExperience } from '../../experience/experienceStore';
import { effectRegistry, type EffectDefinition } from '../../experience/effectRegistry';
import { motionDirector } from '../../experience/motionDirector';

const MAX_DPR = 1.5;
const MAX_PARTICLES = 18;
const MIN_PARTICLES = 8;
const FALLBACK_PARTICLE_COLOR = 'currentColor';

function mountGoldenDust(host: HTMLElement): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'particle-field-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const context = canvas.getContext('2d');
  if (!context) {
    canvas.remove();
    return () => undefined;
  }

  let width = Math.max(1, host.clientWidth);
  let height = Math.max(1, host.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

  const resize = () => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(host);
  window.addEventListener('resize', resize);

  // Deterministic fixed seed so the composition is stable between mounts.
  let seed = 0x9e3779b9;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  const count = Math.max(
    MIN_PARTICLES,
    Math.min(MAX_PARTICLES, Math.round(width / 60))
  );
  const particles = Array.from({ length: count }, () => ({
    x: random() * width,
    y: random() * height,
    radius: 0.8 + random() * 1.8,
    driftX: (random() - 0.5) * 0.12,
    driftY: -0.05 - random() * 0.14,
    phase: random() * Math.PI * 2
  }));

  const computed = getComputedStyle(host);
  const color = computed.getPropertyValue('--gold').trim() || computed.color || FALLBACK_PARTICLE_COLOR;

  let frame = 0;
  let last = performance.now();
  let elapsed = 0;

  const draw = (now: number) => {
    const delta = Math.min(32, now - last);
    last = now;
    elapsed += delta;
    context.clearRect(0, 0, width, height);
    context.fillStyle = color;

    for (const particle of particles) {
      particle.x += particle.driftX * delta * 0.06;
      particle.y += particle.driftY * delta * 0.06;
      if (particle.y < -4) {
        particle.y = height + 4;
        particle.x = random() * width;
      }
      if (particle.x < -4) particle.x = width + 4;
      if (particle.x > width + 4) particle.x = -4;

      const twinkle = 0.22 + 0.34 * (0.5 + 0.5 * Math.sin(elapsed * 0.001 + particle.phase));
      context.globalAlpha = twinkle;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    resizeObserver?.disconnect();
    window.removeEventListener('resize', resize);
    canvas.remove();
  };
}

/**
 * Golden-dust particle field (F4 capabilities 1/19). It is a single lightweight
 * Canvas confined to one hero area: DPR is capped at 1.5, it is aria-hidden and
 * pointer-transparent, it pauses when hidden or scrolled out of view, releases
 * every resource on unmount, and is mounted only through the Motion Director /
 * Effect Registry policy (so calm, reduced-motion, Save-Data and weak tiers keep
 * it completely off).
 */
export function ParticleField({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { preset, calm, reducedMotion, tier } = useExperience();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const effectId = `ambient-golden-dust-${instanceId}`;
    const effect: EffectDefinition = {
      id: effectId,
      priority: 5,
      cost: 'heavy',
      requires: ['motion', 'visibility'],
      mount: (element) => mountGoldenDust(element)
    };
    const dispose = effectRegistry.register(effect);

    let intersecting = true;
    const sync = () => {
      if (intersecting && !document.hidden) motionDirector.mount(effectId, host);
      else motionDirector.unmount(effectId);
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              intersecting = entries.some((entry) => entry.isIntersecting);
              sync();
            },
            { threshold: 0.05 }
          )
        : null;
    observer?.observe(host);

    const onVisibility = () => sync();
    document.addEventListener('visibilitychange', onVisibility);
    sync();

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motionDirector.unmount(effectId);
      dispose();
    };
  }, [instanceId, preset, calm, reducedMotion, tier]);

  return (
    <div
      ref={hostRef}
      className={['particle-field', className].filter(Boolean).join(' ')}
      aria-hidden="true"
      data-particle-field="true"
    />
  );
}
