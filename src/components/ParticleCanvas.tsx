import React, { useEffect, useRef } from 'react';
import type { MoveDef } from '../types/game';

export type VfxKind = MoveDef['vfx'] | 'catch_burst';

export interface VfxBurst {
  id: number;
  kind: VfxKind;
  /** 归一化坐标 0~1 */
  x: number;
  y: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  shape: 'circle' | 'spark' | 'ring';
}

const VFX_PALETTES: Record<VfxKind, string[]> = {
  fire: ['#fb923c', '#f97316', '#fde047', '#ef4444'],
  water: ['#38bdf8', '#0ea5e9', '#bae6fd', '#60a5fa'],
  grass: ['#4ade80', '#22c55e', '#bef264', '#10b981'],
  electric: ['#fde047', '#facc15', '#ffffff', '#38bdf8'],
  ice: ['#67e8f9', '#e0f2fe', '#22d3ee', '#ffffff'],
  psychic: ['#e879f9', '#d946ef', '#f472b6', '#c084fc'],
  dragon: ['#34d399', '#6366f1', '#22d3ee', '#a78bfa'],
  fighting: ['#60a5fa', '#ef4444', '#f97316', '#ffffff'],
  ghost: ['#a855f7', '#7c3aed', '#c084fc', '#312e81'],
  dark: ['#71717a', '#a855f7', '#e4e4e7', '#27272a'],
  flying: ['#67e8f9', '#e0f2fe', '#38bdf8', '#ffffff'],
  rock: ['#d97706', '#a16207', '#fde68a', '#78350f'],
  fairy: ['#f472b6', '#fbcfe8', '#e879f9', '#ffffff'],
  catch_burst: ['#fde047', '#f472b6', '#38bdf8', '#34d399', '#c084fc', '#ffffff'],
};

interface ParticleCanvasProps {
  burst: VfxBurst | null;
}

export const ParticleCanvas: React.FC<ParticleCanvasProps> = ({ burst }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const lightningRef = useRef<{ x: number; y: number; life: number } | null>(null);

  useEffect(() => {
    if (!burst || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const cx = burst.x * w;
    const cy = burst.y * h;
    const palette = VFX_PALETTES[burst.kind] ?? VFX_PALETTES.fire;
    const count = burst.kind === 'catch_burst' ? 68 : 42;

    // 中心冲击环
    particlesRef.current.push({
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      size: 16,
      alpha: 0.95,
      decay: 0.045,
      color: palette[0],
      shape: 'ring',
    });

    if (burst.kind === 'electric') {
      lightningRef.current = { x: cx, y: cy, life: 1 };
    }

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (burst.kind === 'catch_burst' ? 3.5 : 2.5) + Math.random() * 7.5;
      particlesRef.current.push({
        x: cx + (Math.random() - 0.5) * 18,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (burst.kind === 'fire' ? 1.5 : 0),
        size: 3 + Math.random() * 6,
        alpha: 1,
        decay: 0.02 + Math.random() * 0.022,
        color: palette[i % palette.length],
        shape: i % 3 === 0 ? 'spark' : 'circle',
      });
    }
  }, [burst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 闪电折线
      if (lightningRef.current && lightningRef.current.life > 0) {
        const bolt = lightningRef.current;
        ctx.save();
        ctx.strokeStyle = `rgba(254, 240, 138, ${bolt.life})`;
        ctx.lineWidth = 4;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        let lx = bolt.x + (Math.random() - 0.5) * 30;
        let ly = 0;
        ctx.moveTo(lx, ly);
        while (ly < bolt.y) {
          ly += 24;
          lx = bolt.x + (Math.random() - 0.5) * 44;
          ctx.lineTo(lx, Math.min(ly, bolt.y));
        }
        ctx.stroke();
        ctx.restore();
        bolt.life -= 0.08;
      }

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.alpha -= p.decay;
        if (p.shape === 'ring') {
          p.size += 7;
        }
        if (p.alpha <= 0) {
          list.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;

        if (p.shape === 'ring') {
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.shape === 'spark') {
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-30 h-full w-full" />;
};
