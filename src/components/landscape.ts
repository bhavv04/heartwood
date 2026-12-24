/* Dithered night-time footer scene: mountains, mist, pine forest and grass.
   Click a tree and the birds hidden in it burst out. Pure canvas, no React. */

export const P = 4; // cell pitch (css px)
export const DOT = 1.5; // dither dot size (css px)
export const ROWS = 60; // scene height in cells

export type Pointer = { x: number; y: number } | null; // in cells
type Ctx = Pick<
  CanvasRenderingContext2D,
  "fillStyle" | "globalAlpha" | "fillRect" | "clearRect"
>;

/* helpers */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x: number, y: number) =>
  (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const dot = (ctx: Ctx, x: number, y: number) =>
  ctx.fillRect(x * P + (P - DOT) / 2, y * P + (P - DOT) / 2, DOT, DOT);
const rgb = (h: string) =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const palette = (s: string) => s.split(" ").map(rgb);
const mix = (a: number[], b: number[], t: number) =>
  a.map((v, i) => v + (b[i] - v) * t);
const css = (c: number[]) => `rgb(${c.map(Math.round).join(",")})`;

// seeded random numbers, so the scene looks the same on every load
const rng = (s: number) => () =>
  (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;

// 1D value noise
const hash = (n: number, seed: number) => {
  let s = (n * 374761393 + seed * 668265263) | 0;
  s = Math.imul(s ^ (s >>> 13), 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t: number) => t * t * (3 - 2 * t);
const vnoise = (x: number, seed: number) => {
  const i = Math.floor(x);
  return hash(i, seed) + (hash(i + 1, seed) - hash(i, seed)) * smooth(x - i);
};

/* terrain: three mountain ranges (far -> near) over a ground band */
type Layer = {
  base: number; // valley row
  rise: number; // tallest peak height
  gap: number; // average peak spacing
  seed: number;
  dens: number;
  snow?: number; // snow line, as a fraction of rise
  extra?: number[][]; // [x as fraction of width, height, steepness]
};
const LAYERS: Layer[] = [
  {
    base: 47,
    rise: 46,
    gap: 82,
    seed: 3,
    dens: 0.8,
    snow: 0.55,
    extra: [
      [0.27, 43, 0.8],
      [0.74, 45, 0.75],
    ],
  },
  {
    base: 49,
    rise: 28,
    gap: 44,
    seed: 9,
    dens: 0.85,
    snow: 0.72,
    extra: [[0.5, 29, 0.95]],
  },
  { base: 51, rise: 12, gap: 24, seed: 21, dens: 0.9 },
];
const GROUND = 50;
const MIST_H = 11;
// lit/shade for each range (0-5), ridge 6, ground 7, mist 8, snow lit 9, snow shade 10
const TERRAIN = palette(
  "#3c4a6e #283350 #51628a #34425f #3f6b6e #2a4a50 #7f93bf #3d5a45 #3a4766 #cfd9f2 #8e9cc4",
);

// a skyline: triangular peaks with rocky noise on top
function buildRidge(cols: number, L: Layer) {
  const rnd = rng(L.seed);
  const peaks: number[][] = [];
  for (let x = -L.gap; x < cols + L.gap; x += L.gap * (0.6 + 0.8 * rnd()))
    peaks.push([x, L.rise * (0.4 + 0.6 * rnd()), 0.6 + 0.5 * rnd()]);
  for (const [fx, h, sp] of L.extra ?? []) peaks.push([fx * cols, h, sp]);
  return Int16Array.from({ length: cols + 8 }, (_, i) => {
    const x = i - 4;
    let v = Math.max(
      0,
      ...peaks.map(([px, ph, sp]) => ph - Math.abs(x - px) * sp),
    );
    v +=
      (vnoise(x * 0.3, L.seed + 1) - 0.5) * 4 +
      (vnoise(x * 0.09, L.seed + 2) - 0.5) * 5;
    return Math.max(2, Math.round(L.base - Math.max(0, v)));
  });
}

/* trees */
const TREE = palette("#5c8f8a #3f6a68 #2a4a4c #16292f"); // highlight -> shadow
const TREE_DENS = [0.6, 0.78, 0.92, 1];
const FOG = rgb("#3a4766");
const MOONLIGHT = rgb("#96b9d7"); // hover tint
const MIN_EXPOSED = 14; // cells that must show for a tree to be kept

type Cell = { dx: number; dy: number };
type Tree = {
  cx: number;
  by: number;
  h: number;
  fog: number; // 0 = near, 1 = far
  cells: Map<number, number>; // cell key -> tone
  tones: number[][]; // flat [x, y, ...] per tone
  nests: Cell[];
  shake: number;
  glow: number;
};
const keyOf = (x: number, y: number) => (y + 64) * 64 + (x + 32);
const cellOf = (k: number): Cell => ({
  dx: (k % 64) - 32,
  dy: Math.floor(k / 64) - 64,
});

// a pine: stacked ragged tiers, lit from the left
function buildTree(
  cx: number,
  by: number,
  h: number,
  rnd: () => number,
  slim: number,
  fog: number,
): Tree {
  const cells = new Map<number, number>();
  const set = (x: number, y: number, tone: number) =>
    cells.set(keyOf(x, y), tone);
  const tiers = Math.max(4, Math.round(h / 3.6));
  const th = Math.round(h * 0.34 + 2);
  const step = (h - th) / (tiers - 1);

  for (let i = 0; i < tiers; i++) {
    const top = Math.round(-(h + 3) + i * step);
    const hwMax = slim * h * (0.1 + 0.2 * (i / (tiers - 1)) ** 0.85) + 1;
    for (let j = 0; j < th; j++) {
      const y = top + j;
      const hw = Math.max(0.4, (hwMax * (j + 1)) / th);
      let wl = Math.floor(hw + rnd() * 0.9),
        wr = Math.floor(hw + rnd() * 0.9);
      if (j === th - 1) {
        // drooping tips
        wl += rnd() < 0.6 ? 1 : 0;
        wr += rnd() < 0.6 ? 1 : 0;
      }
      for (let x = -wl; x <= wr; x++) {
        let f = (x / Math.max(hw, 1) + 1) * 1.05 + 0.15 + (j / th) * 0.45;
        f += (rnd() - 0.5) * 0.3;
        if (j >= th - 2) f += j === th - 1 ? 1 : 0.5;
        set(
          x,
          y,
          clamp(Math.floor(f) + (bay(x, y) < f - Math.floor(f) ? 1 : 0), 0, 3),
        );
      }
    }
  }
  // trunk and root flare
  for (let y = -3; y <= 0; y++) {
    set(-1, y, 2);
    set(0, y, 3);
  }
  set(-2, 0, 2);
  set(1, 0, 3);

  const tones: number[][] = [[], [], [], []];
  const crown: Cell[] = [];
  cells.forEach((tone, k) => {
    const c = cellOf(k);
    tones[tone].push(c.dx, c.dy);
    if (c.dy < -4) crown.push(c);
  });
  // hiding spots for birds (there is always a crown to pick from)
  const nests = [0, 1, 2].map(() => crown[Math.floor(rnd() * crown.length)]);

  return { cx, by, h, fog, cells, tones, nests, shake: 0, glow: 0 };
}

/* birds */
const BIRD_PX = 2; // css px per sprite pixel
const LEVEL = [".......", "##...##", "..###..", "......."];
const BIRD_FRAMES = [
  ["#.....#", ".#...#.", "..#.#..", "...#..."], // up
  LEVEL,
  ["...#...", "..#.#..", ".#...#.", "#.....#"], // down
  LEVEL,
];
const BIRD = rgb("#c8d2ea");

type Bird = {
  tree: number;
  nest: Cell;
  state: "hidden" | "flee" | "gone";
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  phase: number;
  scareAt: number; // 0 = not startled
};

function drawBird(ctx: Ctx, frame: string[], cx: number, cy: number) {
  const snap = (v: number) => Math.round(v / BIRD_PX) * BIRD_PX;
  const x0 = snap(cx - (7 * BIRD_PX) / 2),
    y0 = snap(cy - (4 * BIRD_PX) / 2);
  frame.forEach((row, j) =>
    [...row].forEach((c, i) => {
      // every frame is symmetric, so no flipping is needed
      if (c === "#")
        ctx.fillRect(x0 + i * BIRD_PX, y0 + j * BIRD_PX, BIRD_PX, BIRD_PX);
    }),
  );
}

/* falling needles */
type Leaf = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  tone: number;
  fog: number;
};

/* grass */
type Blade = {
  x: number;
  h: number;
  lean: number;
  phase: number;
  push: number;
  base: number;
  layer: number;
};
const GRASS_BASE = ROWS - 1;
// rear (haziest) -> front, each [stem, tip]
const GRASS = ["#2a3f35 #456352", "#34503c #587a62", "#456049 #79a083"].map(
  palette,
);
// per layer: [row, skip chance, min height, height span, skew]
const GRASS_ROWS = [
  [GRASS_BASE - 4, 0.55, 3, 9, 1.6],
  [GRASS_BASE - 2, 0.4, 4, 10, 1.6],
  [GRASS_BASE, 0.3, 2, 9, 1.8],
];

export function createLandscape() {
  let buckets: number[][] = [];
  let trees: Tree[] = [];
  let blades: Blade[] = [];
  let birds: Bird[] = [];
  let leaves: Leaf[] = [];
  let lastT = 0;
  let reduced = false;

  /** Build everything for a canvas `cols` cells wide. Call again on resize. */
  function layout(cols: number) {
    /* mountains */
    buckets = TERRAIN.map(() => []);
    const ridges = LAYERS.map((L) => buildRidge(cols, L));
    for (let x = 0; x < cols; x++) {
      const i = x + 4;
      const g = GROUND - 1 + Math.round(2 * vnoise(x * 0.05, 77));
      const rs = ridges.map((a) => a[i]);
      for (let y = Math.min(...rs); y < ROWS; y++) {
        const put = (b: number) => buckets[b].push(x, y);
        if (y >= g) {
          if (bay(x, y) < 0.7 * (0.8 + 0.4 * vnoise((x * 0.5 + y) * 0.2, 41)))
            put(7);
          continue;
        }
        let l = LAYERS.length - 1; // frontmost range covering this cell
        while (l >= 0 && y < rs[l]) l--;
        if (l < 0) continue;
        const L = LAYERS[l],
          rr = rs[l];
        if (y === rr) {
          put(6);
          continue;
        }
        // mist above the next range's valleys
        if (l < LAYERS.length - 1) {
          const top = LAYERS[l + 1].base - MIST_H;
          const md =
            0.55 *
            smooth(clamp((y - top) / MIST_H)) *
            (0.6 + 0.8 * vnoise(x * 0.07 + y * 0.3, 60 + l));
          if (bay(x + 2, y + 1) < md) {
            put(8);
            continue;
          }
        }
        const slope = ridges[l][i - 2] - ridges[l][i + 2];
        const gully =
          vnoise(
            (x - (slope > 0 ? 1 : -1) * (y - rr) * 0.7) * 0.4,
            L.seed + 40,
          ) > 0.66;
        const lit = slope > 0 && !gully; // light from the upper left
        if (L.snow !== undefined) {
          const line =
            L.base - L.rise * L.snow + (vnoise(x * 0.3, L.seed + 70) - 0.5) * 5;
          if (y < line && !(gully && y - rr > 3)) {
            if (bay(x, y) < 0.95) put(slope > 0 ? 9 : 10);
            continue;
          }
        }
        const d =
          L.dens *
          (0.7 + 0.3 * clamp((y - rr) / 10)) *
          (lit ? 1 : 0.92) *
          (0.85 + 0.3 * vnoise((x + y * 0.7) * 0.12, 5 + l));
        if (bay(x, y) < d) put(l * 2 + (lit ? 0 : 1));
      }
    }

    /* forest */
    const rnd = rng(12345);
    const n = clamp(Math.round(cols / 3.2), 40, 180);
    const all = Array.from({ length: n }, (_, i) => {
      const cx = Math.round(
        (i + 0.5) * (cols / n) + (rnd() - 0.5) * (cols / n) * 1.6,
      );
      const depth = Math.floor(rnd() ** 1.3 * 7); // 0 = far, 6 = near
      const h = Math.round(9 + depth * 2.7 + rnd() * 4);
      const slim = 0.75 + rnd() * 0.55;
      return buildTree(cx, GROUND + 2 + depth, h, rnd, slim, 1 - depth / 6);
    }).sort((a, b) => a.by - b.by || a.cx - b.cx); // far first

    // drop trees too hidden to ever be clicked (walk front to back)
    const covered = new Set<number>();
    trees = all
      .reverse()
      .filter((tr) => {
        const ids: number[] = [];
        let free = 0;
        tr.cells.forEach((_, k) => {
          const { dx, dy } = cellOf(k);
          const x = tr.cx + dx,
            y = tr.by + dy;
          const id = (y + 128) * 65536 + x + 1000;
          ids.push(id);
          if (x >= 0 && x < cols && y >= 0 && y < ROWS && !covered.has(id))
            free++;
        });
        if (free < MIN_EXPOSED) return false;
        ids.forEach((id) => covered.add(id));
        return true;
      })
      .reverse();

    /* one or two birds per tree */
    leaves = [];
    birds = trees.flatMap((tr, tree) =>
      tr.nests.slice(0, rnd() < 0.5 ? 1 : 2).map((nest): Bird => ({
        tree,
        nest,
        state: "hidden",
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        dir: 1,
        phase: rnd() * 6.28,
        scareAt: 0,
      })),
    );

    /* grass */
    blades = [];
    GRASS_ROWS.forEach(([base, skip, minH, span, pow], layer) => {
      for (let x = 0; x < cols; x++) {
        if (rnd() < skip) continue;
        const h = minH + Math.floor(rnd() ** pow * span);
        blades.push({
          x,
          h,
          lean: (rnd() - 0.5) * 2,
          phase: rnd() * 6.28,
          push: 0,
          base,
          layer,
        });
      }
    });
  }

  const dots = (ctx: Ctx, color: number[], pts: number[]) => {
    ctx.fillStyle = css(color);
    for (let j = 0; j < pts.length; j += 2) dot(ctx, pts[j], pts[j + 1]);
  };

  /** Static, so the caller can draw it once into an offscreen canvas. */
  function drawTerrain(ctx: Ctx) {
    ctx.globalAlpha = 1;
    buckets.forEach((pts, i) => dots(ctx, TERRAIN[i], pts));
  }

  const sway = (tr: Tree, relY: number, t: number) =>
    Math.round(
      tr.shake ** 2 *
        Math.sin(t * 24 + tr.cx) *
        2.8 *
        clamp(-relY / (tr.h + 3)) ** 1.5,
    );

  /** index of the front-most tree under cell (x, y), or -1 */
  function treeAt(x: number, y: number) {
    for (let i = trees.length - 1; i >= 0; i--) {
      const lx = Math.floor(x) - trees[i].cx,
        ly = Math.floor(y) - trees[i].by;
      // range check first: keys wrap outside 64 columns
      if (
        lx >= -32 &&
        lx < 32 &&
        ly >= -64 &&
        ly < 64 &&
        trees[i].cells.has(keyOf(lx, ly))
      )
        return i;
    }
    return -1;
  }

  /** Trees, birds, needles and grass. Returns true while still animating. */
  function draw(
    ctx: Ctx,
    cols: number,
    t: number,
    dt: number,
    ptr: Pointer,
  ): boolean {
    lastT = t;
    let busy = !reduced; // the wind keeps blowing
    ctx.globalAlpha = 1;

    const hover = ptr ? treeAt(ptr.x, ptr.y) : -1;
    trees.forEach((tr, ti) => {
      const goal = ti === hover ? 1 : 0;
      tr.glow += (goal - tr.glow) * ease(dt, 8);
      tr.shake = Math.max(0, tr.shake - dt * 1.6);
      busy ||= tr.shake > 0.01 || Math.abs(goal - tr.glow) > 0.01;
      tr.tones.forEach((pts, k) => {
        ctx.fillStyle = css(
          mix(mix(TREE[k], FOG, tr.fog * 0.4), MOONLIGHT, tr.glow * 0.18),
        );
        for (let j = 0; j < pts.length; j += 2)
          if (bay(pts[j] + 1, pts[j + 1]) < TREE_DENS[k])
            dot(
              ctx,
              tr.cx + pts[j] + sway(tr, pts[j + 1], t),
              tr.by + pts[j + 1],
            );
      });
    });

    ctx.fillStyle = css(BIRD);
    for (const b of birds) {
      if (b.state === "gone") continue;
      if (b.state === "hidden") {
        if (!b.scareAt || t < b.scareAt) {
          busy ||= b.scareAt > 0;
          continue;
        }
        const tr = trees[b.tree];
        b.state = "flee";
        b.x = tr.cx + b.nest.dx + sway(tr, b.nest.dy, t);
        b.y = tr.by + b.nest.dy;
        b.dir = Math.random() < 0.5 ? -1 : 1;
        b.vx = b.dir * (6 + Math.random() * 14);
        b.vy = -(14 + Math.random() * 12);
      }
      busy = true;
      b.vx = clamp(b.vx + b.dir * 22 * dt, -34, 34);
      b.vy += (-8 - b.vy) * dt * 1.5;
      b.x += b.vx * dt;
      b.y += (b.vy + Math.sin(t * 9 + b.phase) * 7) * dt;
      if (b.y < -6 || b.x < -8 || b.x > cols + 8) b.state = "gone";
      else
        drawBird(
          ctx,
          BIRD_FRAMES[Math.floor(t * 12 + b.phase) & 3],
          b.x * P,
          b.y * P,
        );
    }

    if (leaves.length) busy = true;
    for (let i = leaves.length - 1; i >= 0; i--) {
      const lf = leaves[i];
      lf.life -= dt;
      if (lf.life <= 0) {
        leaves.splice(i, 1);
        continue;
      }
      lf.vy = Math.min(lf.vy + 14 * dt, 9);
      lf.x += (lf.vx + Math.sin(t * 7 + lf.max * 9) * 2.5) * dt;
      lf.y += lf.vy * dt;
      ctx.globalAlpha = clamp(lf.life / (lf.max * 0.5));
      ctx.fillStyle = css(
        mix(mix(TREE[2], TREE[lf.tone], 0.5), FOG, lf.fog * 0.4),
      );
      dot(ctx, Math.round(lf.x), Math.round(lf.y));
    }
    ctx.globalAlpha = 1;

    const tw = reduced ? 0 : t;
    const bend = blades.map((bl) => {
      const wind =
        Math.sin(bl.x * 0.07 - tw * 2) * 0.6 +
        Math.sin(bl.x * 0.19 - tw * 3.1 + bl.phase) * 0.25 +
        Math.sin(bl.x * 0.02 - tw * 0.6) ** 2 * 0.5;
      const u = ptr ? (bl.x - ptr.x) / 10 : 1;
      const near =
        !reduced && ptr && ptr.y > GRASS_BASE - 14 && Math.abs(u) < 1;
      bl.push += ((near ? u * (1 - u * u) * 10 : 0) - bl.push) * ease(dt, 10);
      return (
        bl.lean * 1.2 +
        wind * (0.7 + bl.h * 0.1) * (0.55 + bl.layer * 0.225) +
        bl.push
      );
    });
    GRASS.forEach((colors, layer) =>
      colors.forEach((color, tone) => {
        ctx.fillStyle = css(color);
        blades.forEach((bl, i) => {
          if (bl.layer !== layer) return;
          const tip = Math.ceil(bl.h * 0.6);
          for (let k = tone ? tip : 0; k < (tone ? bl.h : tip); k++)
            dot(
              ctx,
              bl.x + Math.round(bend[i] * (k / Math.max(1, bl.h - 1)) ** 1.6),
              bl.base - k,
            );
        });
      }),
    );
    return busy;
  }

  /** Rustle a tree and send any birds in it flying. */
  function scare(i: number) {
    const tr = trees[i];
    if (!tr) return;
    tr.shake = reduced ? 0 : 1;
    const pool = tr.tones[1].length ? tr.tones[1] : tr.tones[2];
    for (let n = 0; !reduced && n < 10 && pool.length; n++) {
      const j = Math.floor(Math.random() * (pool.length / 2)) * 2;
      const max = 0.9 + Math.random() * 1.1;
      leaves.push({
        x: tr.cx + pool[j],
        y: tr.by + pool[j + 1],
        vx: (Math.random() - 0.5) * 8,
        vy: Math.random() * 2,
        life: max,
        max,
        tone: 1 + Math.floor(Math.random() * 2),
        fog: tr.fog,
      });
    }
    for (const b of birds) {
      if (b.tree !== i || b.state !== "hidden" || b.scareAt) continue;
      if (reduced) b.state = "gone";
      else b.scareAt = lastT + Math.random() * 0.15;
    }
  }

  /** Returns whether the click at cell (x, y) landed on a tree. */
  function click(x: number, y: number) {
    const i = treeAt(x, y);
    scare(i);
    return i >= 0;
  }

  return {
    layout,
    drawTerrain,
    draw,
    treeAt,
    scare,
    click,
    setReducedMotion(v: boolean) {
      reduced = v;
    },
  };
}
