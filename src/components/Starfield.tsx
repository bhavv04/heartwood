"use client";

import { useEffect, useRef } from "react";

type Star = {
  x: number;
  y: number;
  tier: 0 | 1 | 2;
  base: number;
  speed: number;
  phase: number;
  color: string;
};
type Shooter = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  age: number;
  life: number;
  size: number;
};
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
};

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const COLORS = ["#fff", "#fff", "#fff", "#bcd2ff", "#ffe3bd"];
const DEPTH = [0.05, 0.12, 0.25]; // scroll parallax per star tier
// keeps v inside 0..max, including negatives
const wrap = (v: number, max: number) => ((v % max) + max) % max;

// pts: [x, y, radius] inside a unit box
type Constellation = {
  name: string;
  pts: [number, number, number][];
  edges: [number, number][];
};
// uneven spots across the sky: [x, y] as fractions of the screen
const SLOTS = [
  [0.03, 0.12],
  [0.34, 0.03],
  [0.93, 0.18],
  [0.66, 0.44],
  [0.19, 0.52],
];
const COLUMN = 672; // your max-w-2xl content width
const CONSTELLATIONS: Constellation[] = [
  {
    name: "Ursa Major",
    pts: [
      [0, 0.45, 2.6],
      [0.18, 0.32, 2.4],
      [0.32, 0.34, 2.6],
      [0.5, 0.42, 1.6],
      [0.54, 0.62, 2.2],
      [0.87, 0.66, 2.2],
      [0.93, 0.41, 2.6],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 3],
    ],
  },
  {
    name: "Cassiopeia",
    pts: [
      [0, 0.3, 2],
      [0.25, 0.62, 2.6],
      [0.5, 0.42, 2.5],
      [0.73, 0.7, 2.3],
      [1, 0.38, 1.8],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    name: "Orion",
    pts: [
      [0.22, 0.14, 3.2],
      [0.72, 0.18, 2.4],
      [0.61, 0.5, 2],
      [0.51, 0.54, 2.2],
      [0.41, 0.58, 2.2],
      [0.28, 0.95, 2.1],
      [0.8, 0.88, 3.2],
      [0.48, 0, 1.5],
    ],
    edges: [
      [7, 0],
      [7, 1],
      [0, 1],
      [0, 4],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [2, 6],
      [5, 6],
    ],
  },
  {
    name: "Cygnus",
    pts: [
      [0.5, 0, 3],
      [0.5, 0.36, 2.4],
      [0.5, 1, 1.9],
      [0.1, 0.55, 2.2],
      [0.9, 0.2, 2.1],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [3, 1],
      [1, 4],
    ],
  },
  {
    name: "Lyra",
    pts: [
      [0.25, 0.05, 3.4],
      [0.48, 0, 1.4],
      [0.42, 0.3, 1.6],
      [0.68, 0.38, 1.6],
      [0.6, 0.95, 2],
      [0.35, 0.85, 1.8],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [0, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 2],
    ],
  },
];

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
    let sparks: Spark[] = [];
    // shuffled once per page load, so the sky differs on each visit
    const slots = [...SLOTS].sort(() => Math.random() - 0.5);
    const layout = slots.map(([x, y]) => ({
      x: x + rand(-0.03, 0.03),
      y: y + rand(-0.03, 0.05),
      scale: rand(0.7, 1.15),
      tilt: rand(-0.45, 0.45), // radians
    }));
    let nextShoot = 3;
    let scroll = reduced ? 0 : window.scrollY; // eased scroll position
    let vel = 0; // px per second

    const makeStar = (x: number, y: number, tier: 0 | 1 | 2): Star => ({
      x,
      y,
      tier,
      base:
        tier === 0
          ? rand(0.18, 0.45)
          : tier === 1
            ? rand(0.4, 0.7)
            : rand(0.65, 1),
      speed: rand(0.6, 2.2),
      phase: Math.random() * Math.PI * 2,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    });

    const build = () => {
      const count = Math.round((w * h) / 3800);
      stars = Array.from({ length: count }, () => {
        const r = Math.random();
        const tier = r < 0.77 ? 0 : r < 0.96 ? 1 : 2;
        return makeStar(Math.random() * w, Math.random() * h, tier);
      });
      // milky way: a dense diagonal band of faint stars
      for (let i = 0; i < count * 0.8; i++) {
        const u = Math.random();
        const spread =
          (Math.random() + Math.random() + Math.random() - 1.5) * h * 0.14;
        const s = makeStar(u * w, h * (0.6 - 0.5 * u) + spread, 0);
        s.base *= 0.7;
        stars.push(s);
      }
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

    const drawConstellations = () => {
      const base = Math.max(90, Math.min(180, Math.min(w, h) * 0.2));

      CONSTELLATIONS.forEach((c, i) => {
        const spot = layout[i];
        const size = base * spot.scale;
        const ox = Math.min(w - size - 8, Math.max(8, spot.x * (w - size)));
        const oy =
          wrap(spot.y * h - scroll * 0.15 + size, h + size * 1.3) - size;
        const cx = ox + size / 2,
          cy = oy + size / 2;
        // quieter when it sits behind your text column
        const dim = Math.abs(cx - w / 2) < (COLUMN + size) / 2 ? 0.45 : 1;
        // tilt the shape around its centre
        const cos = Math.cos(spot.tilt),
          sin = Math.sin(spot.tilt);
        const pts = c.pts.map(([px, py, r]) => {
          const dx = px - 0.5,
            dy = py - 0.5;
          return [
            0.5 + dx * cos - dy * sin,
            0.5 + dx * sin + dy * cos,
            r,
          ] as Constellation["pts"][number];
        });
        ctx.strokeStyle = "#bcd2ff";
        ctx.lineWidth = 0.75;
        ctx.globalAlpha = 0.14 * dim;
        ctx.beginPath();
        for (const [a, b] of c.edges) {
          const [ax, ay] = pts[a];
          const [bx, by] = pts[b];
          ctx.moveTo(ox + ax * size, oy + ay * size);
          ctx.lineTo(ox + bx * size, oy + by * size);
        }
        ctx.stroke();

        ctx.fillStyle = "#fff";
        ctx.globalAlpha = 0.7 * dim;
        for (const [px, py, r] of pts) {
          ctx.beginPath();
          ctx.arc(ox + px * size, oy + py * size, r * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    };

    const spawnShooter = () => {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const ang = (rand(18, 38) * Math.PI) / 180;
      const big = Math.random() < 0.15; // the occasional fireball
      const speed = big ? rand(550, 700) : rand(750, 1100);
      shooters.push({
        // start on the side it is flying away from, so it stays on screen
        x: (dir === 1 ? rand(0, 0.55) : rand(0.45, 1)) * w,
        y: rand(0, 0.35) * h,
        vx: Math.cos(ang) * speed * dir,
        vy: Math.sin(ang) * speed,
        speed,
        age: 0,
        life: big ? rand(1.3, 1.7) : rand(0.7, 1.2),
        size: big ? 1.8 : 1,
      });
    };

    const drawShooter = (s: Shooter) => {
      // quick to light up, slow to burn out
      const k = s.age / s.life;
      const env = Math.min(1, k / 0.15) * Math.min(1, (1 - k) / 0.5);
      const ux = s.vx / s.speed,
        uy = s.vy / s.speed;
      const len = Math.min(190 * s.size, s.speed * s.age);
      const tx = s.x - ux * len,
        ty = s.y - uy * len;
      const half = 1.4 * s.size;

      // tapered tail fading from white to blue
      const tail = ctx.createLinearGradient(s.x, s.y, tx, ty);
      tail.addColorStop(0, "rgba(255,255,255,0.95)");
      tail.addColorStop(0.3, "rgba(188,210,255,0.5)");
      tail.addColorStop(1, "rgba(130,160,255,0)");
      ctx.globalAlpha = env;
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(s.x - uy * half, s.y + ux * half);
      ctx.lineTo(tx, ty);
      ctx.lineTo(s.x + uy * half, s.y - ux * half);
      ctx.fill();

      // glowing head
      const r = 9 * s.size;
      const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      glow.addColorStop(0, "rgba(255,255,255,1)");
      glow.addColorStop(0.25, "rgba(200,220,255,0.6)");
      glow.addColorStop(1, "rgba(188,210,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawSpark = (p: Spark) => {
      ctx.globalAlpha = 0.7 * (1 - p.age / p.life);
      ctx.fillStyle = "#dbe6ff";
      ctx.fillRect(p.x - 0.75, p.y - 0.75, 1.5, 1.5);
    };

    function draw() {
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const s of stars) {
        const l = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        // brighter stars drift faster, which reads as depth
        const x = (s.x + t * (s.tier + 1) * 0.8) % w;
        ctx.globalAlpha = s.base * (0.35 + 0.65 * l);
        ctx.fillStyle = s.color;
        let g = ".";
        if (s.tier === 1) g = l < 0.4 ? "." : "+";
        if (s.tier === 2) g = l < 0.35 ? "." : l < 0.7 ? "+" : "*";
        ctx.font = `${[11, 12, 14][s.tier]}px ${MONO}`;
        const y = wrap(s.y - scroll * DEPTH[s.tier], h);
        ctx.fillText(g, x, y);
        // fast scrolling stretches the nearer stars into short streaks
        if (s.tier > 0 && Math.abs(vel) > 300) {
          const len = Math.max(-28, Math.min(28, vel * DEPTH[s.tier] * 0.06));
          ctx.globalAlpha *= 0.5;
          ctx.fillRect(x - 0.5, y, 1, len);
        }
      }

      drawConstellations();
      sparks.forEach(drawSpark);
      shooters.forEach(drawShooter);
      ctx.globalAlpha = 1;
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      const prev = scroll;
      scroll += (window.scrollY - scroll) * Math.min(1, dt * 8);
      vel = dt > 0 ? (scroll - prev) / dt : 0;
      // a hard flick sets off a shooting star
      if (Math.abs(vel) > 2500 && shooters.length === 0) nextShoot = 0;

      nextShoot -= dt;
      if (nextShoot <= 0) {
        spawnShooter();
        nextShoot = rand(4, 10);
      }

      for (const s of shooters) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.age += dt;
        // shed embers that hang back and drift
        if (Math.random() < dt * 35 * s.size) {
          sparks.push({
            x: s.x,
            y: s.y,
            vx: s.vx * 0.08 + rand(-25, 25),
            vy: s.vy * 0.08 + rand(-25, 25),
            age: 0,
            life: rand(0.3, 0.8),
          });
        }
      }
      shooters = shooters.filter((s) => s.age < s.life);
      for (const p of sparks) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.age += dt;
      }
      sparks = sparks.filter((p) => p.age < p.life);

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
