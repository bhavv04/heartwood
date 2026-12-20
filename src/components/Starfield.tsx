"use client";

import { useEffect, useRef } from "react";

type Star = {
  x: number;
  y: number;
  tier: 0 | 1 | 2;
  base: number;
  speed: number;
  phase: number;
};
type Shooter = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  age: number;
  life: number;
};

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let w = 0,
      h = 0,
      raf = 0,
      t = 0,
      last = performance.now();
    let stars: Star[] = [];
    let shooters: Shooter[] = [];
    let nextShoot = 3;

    const build = () => {
      stars = Array.from({ length: Math.round((w * h) / 12000) }, () => {
        const r = Math.random();
        const tier: 0 | 1 | 2 = r < 0.75 ? 0 : r < 0.95 ? 1 : 2;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          tier,
          base:
            tier === 0
              ? rand(0.2, 0.45)
              : tier === 1
                ? rand(0.4, 0.7)
                : rand(0.6, 1),
          speed: rand(0.6, 2.2),
          phase: Math.random() * Math.PI * 2,
        };
      });
    };

    let lastW = 0,
      lastH = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // avoid rebuilding when the mobile URL bar nudges the height
      if (w !== lastW || Math.abs(h - lastH) > 150) {
        build();
        lastW = w;
        lastH = h;
      }
      draw();
    };

    const spawnShooter = () => {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const ang = (rand(22, 40) * Math.PI) / 180;
      const speed = rand(700, 950);
      shooters.push({
        x: rand(0.1, 0.9) * w,
        y: rand(0, 0.4) * h,
        vx: Math.cos(ang) * speed * dir,
        vy: Math.sin(ang) * speed,
        speed,
        age: 0,
        life: rand(0.9, 1.3),
      });
    };

    const drawShooter = (s: Shooter) => {
      const env = Math.sin(Math.PI * Math.min(1, s.age / s.life));
      const ux = s.vx / s.speed,
        uy = s.vy / s.speed;
      const body = ux * uy > 0 ? "\\" : "/";
      const len = 12;
      ctx.fillStyle = "#fff";
      for (let i = 0; i < len; i++) {
        const g = i === 0 ? "*" : i < len * 0.5 ? body : ".";
        ctx.font = `${i === 0 ? 15 : 12}px ${MONO}`;
        ctx.globalAlpha = Math.max(0, (1 - i / len) * env);
        ctx.fillText(g, s.x - ux * i * 11, s.y - uy * i * 11);
      }
    };

    function draw() {
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff";

      for (const s of stars) {
        const l = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        ctx.globalAlpha = s.base * (0.35 + 0.65 * l);
        let g = ".";
        if (s.tier === 1) g = l < 0.4 ? "." : "+";
        if (s.tier === 2) g = l < 0.35 ? "." : l < 0.7 ? "+" : "*";
        ctx.font = `${[11, 12, 14][s.tier]}px ${MONO}`;
        ctx.fillText(g, s.x, s.y);
      }

      shooters.forEach(drawShooter);
      ctx.globalAlpha = 1;
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      nextShoot -= dt;
      if (nextShoot <= 0) {
        spawnShooter();
        nextShoot = rand(6, 14);
      }

      for (const s of shooters) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.age += dt;
      }
      shooters = shooters.filter((s) => s.age < s.life);

      draw();
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reduced) raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
      style={{
        WebkitMaskImage:
          "linear-gradient(to bottom, #000 55%, transparent 95%)",
        maskImage: "linear-gradient(to bottom, #000 55%, transparent 95%)",
      }}
    />
  );
}
