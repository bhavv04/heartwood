import { Chess, type Move } from "chess.js";

export type Level = {
  name: string;
  elo: number;
  depth: number;
  blunder: number;
  noise: number;
  timeMs: number;
};
export type BotMove = { from: string; to: string; promotion?: string };

export const BOT: Level = {
  name: "bhavisbadatchess",
  elo: 2200,
  depth: 14, // iterative deepening runs until the time cap
  blunder: 0,
  noise: 0,
  timeMs: 3000,
};
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 } as const;
const MATE = 100000;
const INF = 1e9;

class Timeout extends Error {}
type Ctx = { nodes: number; deadline: number };

const tick = (ctx: Ctx) => {
  if ((++ctx.nodes & 2047) === 0 && Date.now() > ctx.deadline)
    throw new Timeout();
};

// Material + crude positional terms. Replace with real piece-square tables later.
function evaluate(g: Chess): number {
  let s = 0;
  const board = g.board();
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const p = board[row][col];
      if (!p) continue;
      const rank = p.color === "w" ? 7 - row : row; // 0 = own back rank
      const center = 3.5 - Math.max(Math.abs(col - 3.5), Math.abs(rank - 3.5)); // 0..3
      let pos = 0;
      switch (p.type) {
        case "p":
          pos = rank * 6 + (col === 3 || col === 4 ? 10 : 0);
          break;
        case "n":
        case "b":
          pos = center * 10;
          break;
        case "r":
          pos = rank === 6 ? 15 : 0;
          break;
        case "q":
          pos = center * 3;
          break;
        case "k":
          pos = -rank * 15;
          break;
      }
      s += (p.color === "w" ? 1 : -1) * (VAL[p.type] + pos);
    }
  }
  return g.turn() === "w" ? s : -s; // score from side-to-move's perspective
}

// MVV-LVA: take big pieces with small ones first
function order(moves: Move[]): Move[] {
  const score = (m: Move) =>
    (m.captured ? 10 * VAL[m.captured] - VAL[m.piece] : 0) +
    (m.promotion ? 800 : 0);
  return moves.sort((a, b) => score(b) - score(a));
}

const play = (g: Chess, m: Move) =>
  g.move({ from: m.from, to: m.to, promotion: m.promotion });

function quiesce(g: Chess, alpha: number, beta: number, ctx: Ctx): number {
  tick(ctx);
  const stand = evaluate(g);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  const caps = order(
    g.moves({ verbose: true }).filter((m) => m.captured || m.promotion),
  );
  for (const m of caps) {
    play(g, m);
    const s = -quiesce(g, -beta, -alpha, ctx);
    g.undo();
    if (s >= beta) return beta;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

function negamax(
  g: Chess,
  depth: number,
  alpha: number,
  beta: number,
  ctx: Ctx,
  ply: number,
): number {
  tick(ctx);
  const moves = g.moves({ verbose: true });
  if (moves.length === 0) return g.inCheck() ? -MATE + ply : 0; // mate (sooner = worse) or stalemate
  if (depth === 0) return quiesce(g, alpha, beta, ctx);
  for (const m of order(moves)) {
    play(g, m);
    const s = -negamax(g, depth - 1, -beta, -alpha, ctx, ply + 1);
    g.undo();
    if (s >= beta) return beta;
    if (s > alpha) alpha = s;
  }
  return alpha;
}

export function search(fen: string, level: Level): BotMove | null {
  const g = new Chess(fen);
  const root = order(g.moves({ verbose: true }));
  if (root.length === 0) return null;

  const ctx: Ctx = { nodes: 0, deadline: Date.now() + level.timeMs };
  // Blunder/noise levels need exact scores for every root move, so no root pruning there.
  const exact = level.blunder > 0 || level.noise > 0;
  let scored = root.map((m) => ({ m, s: 0 }));

  try {
    for (let d = 1; d <= level.depth; d++) {
      // iterative deepening
      const iter: typeof scored = [];
      let alpha = -INF;
      for (const { m } of scored) {
        play(g, m);
        const s = -negamax(g, d - 1, -INF, exact ? INF : -alpha, ctx, 1);
        g.undo();
        iter.push({ m, s });
        if (s > alpha) alpha = s;
      }
      scored = iter.sort((a, b) => b.s - a.s); // best-first ordering for the next depth
    }
  } catch (e) {
    if (!(e instanceof Timeout)) throw e; // out of time: fall back to last completed depth
  }

  const noisy = scored
    .map((x) => ({ m: x.m, s: x.s + (Math.random() - 0.5) * 2 * level.noise }))
    .sort((a, b) => b.s - a.s);
  const pool =
    Math.random() < level.blunder ? noisy.slice(0, 3) : noisy.slice(0, 1);
  const { m } = pool[Math.floor(Math.random() * pool.length)];
  return { from: m.from, to: m.to, promotion: m.promotion };
}
