"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Chess, type PieceSymbol, type Square } from "chess.js";
import {
  FiFlag,
  FiPlus,
  FiRefreshCw,
  FiRotateCcw,
  FiVolume2,
  FiVolumeX,
} from "react-icons/fi";
import ChessBoard, { type Badge } from "./ChessBoard";
import { BOT } from "@/lib/chess/engine";
import { sfx } from "@/lib/chess/sound";

type Color = "w" | "b";
type Pref = Color | "r";
type Result = { title: string; reason: string; winner: Color | "draw" };
type MoveInput = { from: string; to: string; promotion?: string };

const BOT_AVATAR = "/picture.jpeg";
const VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};
const ORDER: PieceSymbol[] = ["q", "r", "b", "n", "p"];
const src = (c: Color, t: PieceSymbol) => `/pieces/${c}${t.toUpperCase()}.svg`;

// Placeholder bot lines. Rewrite these in your own voice.
const LINES = {
  start: ["Try not to hang your queen."],
  botCapture: ["Thanks for the piece.", "That was free.", "I'll take that."],
  youCapture: ["Okay, that one was fair.", "Lucky.", "Noted."],
  check: ["Check.", "Your king looks nervous."],
  win: ["Checkmate. GG.", "And that's the game."],
  lose: ["...well played.", "Fine. Rematch?"],
  resign: ["I'm just so much better than you"],
};
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];

// Plays the sound for a move and returns the bot's reaction line (or null).
// Works on a throwaway copy of the position, so it never touches game state.
function react(fen: string, m: MoveInput, byBot: boolean): string | null {
  const p = new Chess(fen);
  const r = p.move(m);

  if (p.isGameOver()) {
    sfx.end();
    return p.isCheckmate() ? pick(byBot ? LINES.win : LINES.lose) : null;
  }
  if (p.inCheck()) {
    sfx.check();
    return byBot ? pick(LINES.check) : null;
  }
  if (r.captured) {
    sfx.capture();
    return pick(byBot ? LINES.botCapture : LINES.youCapture);
  }
  if (r.isKingsideCastle() || r.isQueensideCastle()) sfx.castle();
  else sfx.move();
  return null;
}

function PlayerBar(props: {
  name: string;
  rating?: number;
  initial: string;
  avatar?: string;
  caps: PieceSymbol[];
  capColor: Color;
  lead: number;
  status?: string;
}) {
  const { name, rating, initial, avatar, caps, capColor, lead, status } = props;
  return (
    <div className="flex items-center gap-3 py-2">
      {avatar ? (
        <img
          src={avatar}
          alt=""
          className="h-10 w-10 shrink-0 rounded object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-line text-sm font-semibold text-fg">
          {initial}
        </div>
      )}
      <div className="min-w-0 leading-tight">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-sm font-semibold text-fg">{name}</span>
          {rating && <span className="text-xs text-muted">({rating})</span>}
          {status && <span className="text-xs text-muted">{status}</span>}
        </div>
        <div className="mt-1 flex h-4 items-center">
          {caps.map((t, i) => (
            <img
              key={i}
              src={src(capColor, t)}
              alt=""
              className="-mr-1.5 h-4 w-4"
            />
          ))}
          {lead > 0 && <span className="ml-3 text-xs text-muted">+{lead}</span>}
        </div>
      </div>
    </div>
  );
}

function IconBtn(props: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { label, onClick, disabled, className = "", children } = props;
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex select-none items-center justify-center gap-2 rounded-sm bg-line px-4 py-2 text-sm lowercase text-muted transition-colors hover:bg-fg hover:text-line disabled:cursor-not-allowed disabled:opacity-30"
    >
      <span className="text-base">{children}</span>
      {label}
    </button>
  );
}

export default function ChessGame() {
  const worker = useRef<Worker | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const gen = useRef(0);

  // The move list is the single source of truth; the Chess instance is derived from it.
  const [moves, setMoves] = useState<MoveInput[]>([]);
  const g = useMemo(() => {
    const c = new Chess();
    for (const m of moves) c.move(m);
    return c;
  }, [moves]);
  const gRef = useRef(g);

  const [player, setPlayer] = useState<Color>("w");
  const [pref, setPref] = useState<Pref>("w");
  const [flipped, setFlipped] = useState(false);
  const [selected, setSelected] = useState<Square | null>(null);
  const [last, setLast] = useState<{
    from: string;
    to: string;
    anim?: boolean;
  } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [resigned, setResigned] = useState(false);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [say, setSay] = useState(LINES.start[0]);
  const muted = useSyncExternalStore(sfx.subscribe, sfx.isMuted, () => false);

  // Keep the latest position available to the worker callback (must run before the bot effect).
  useEffect(() => {
    gRef.current = g;
  }, [g]);

  useEffect(() => {
    const w = new Worker(
      new URL("../lib/chess/engine.worker.ts", import.meta.url),
    );
    w.onmessage = (e: MessageEvent<{ id: number; move: MoveInput | null }>) => {
      if (e.data.id !== gen.current) return;
      busy.current = false;
      setThinking(false);
      const m = e.data.move;
      if (!m) return;
      const line = react(gRef.current.fen(), m, true);
      setMoves((prev) => [...prev, m]);
      setLast({ from: m.from, to: m.to, anim: true });
      if (line) setSay(line);
    };
    worker.current = w;
    return () => w.terminate();
  }, []);

  useEffect(() => {
    if (resigned || g.isGameOver() || g.turn() === player || busy.current)
      return;
    busy.current = true;
    setThinking(true);
    worker.current?.postMessage({ fen: g.fen(), id: gen.current });
  }, [g, player, resigned]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: 1e6 });
  }, [moves]);

  function newGame(p: Pref) {
    const color: Color = p === "r" ? (Math.random() < 0.5 ? "w" : "b") : p;
    sfx.click();
    gen.current++;
    busy.current = false;
    setThinking(false);
    setMoves([]);
    setSelected(null);
    setLast(null);
    setPromo(null);
    setResigned(false);
    setFlipped(false);
    setSay(pick(LINES.start));
    setPlayer(color);
  }

  function resign() {
    sfx.end();
    gen.current++;
    busy.current = false;
    setThinking(false);
    setResigned(true);
    setSay(pick(LINES.resign));
  }

  function takeback() {
    if (!canTakeback) return;
    sfx.click();
    setMoves((prev) => prev.slice(0, -2));
    setSelected(null);
    setPromo(null);
    setLast(
      moves.length > 2
        ? { from: moves[moves.length - 3].from, to: moves[moves.length - 3].to }
        : null,
    );
  }

  function toggleMute() {
    const next = !muted;
    sfx.setMuted(next);
    if (!next) sfx.click();
  }

  function makeMove(
    from: string,
    to: string,
    promotion?: string,
    animate = false,
  ) {
    const m: MoveInput = { from, to, promotion };
    const line = react(g.fen(), m, false);
    setMoves((prev) => [...prev, m]);
    setPromo(null);
    setSelected(null);
    setLast({ from, to, anim: animate });
    if (line) setSay(line);
  }

  function tryMove(from: Square, to: Square, animate: boolean): boolean {
    if (promo || thinking || resigned || g.isGameOver() || g.turn() !== player)
      return false;
    const mv = g
      .moves({ square: from, verbose: true })
      .find((m) => m.to === to);
    if (!mv) return false;
    if (mv.promotion) {
      setSelected(from);
      setPromo({ from, to });
      return true;
    }
    makeMove(from, to, undefined, animate);
    return true;
  }

  function canDrag(sq: Square) {
    if (promo || thinking || resigned || g.isGameOver() || g.turn() !== player)
      return false;
    return g.get(sq)?.color === player;
  }

  function onSquareClick(sq: Square) {
    if (promo || thinking || resigned || g.isGameOver() || g.turn() !== player)
      return;
    if (selected && tryMove(selected, sq, true)) return;
    const p = g.get(sq);
    setSelected(p && p.color === player ? sq : null);
  }

  const botColor: Color = player === "w" ? "b" : "w";
  const orientation: Color = flipped ? botColor : player;
  const topColor: Color = orientation === "w" ? "b" : "w";

  const targets = selected
    ? g.moves({ square: selected, verbose: true }).map((m) => m.to)
    : [];
  const kingOf = (c: Color) =>
    g
      .board()
      .flat()
      .find((p) => p && p.type === "k" && p.color === c)?.square;
  const checkSquare = g.inCheck() ? (kingOf(g.turn()) ?? null) : null;

  // Captured pieces and material
  const caps: Record<Color, PieceSymbol[]> = { w: [], b: [] }; // captured BY that color
  for (const m of g.history({ verbose: true }))
    if (m.captured) caps[m.color].push(m.captured);
  const sorted = (a: PieceSymbol[]) =>
    [...a].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
  const total = (a: PieceSymbol[]) => a.reduce((s, t) => s + VALUE[t], 0);
  const lead = (c: Color) =>
    total(caps[c]) - total(caps[c === "w" ? "b" : "w"]);

  const bar = (c: Color) => {
    const isYou = c === player;
    return (
      <PlayerBar
        name={isYou ? "You" : BOT.name}
        rating={isYou ? undefined : BOT.elo}
        initial={isYou ? "Y" : "B"}
        avatar={isYou ? undefined : BOT_AVATAR}
        caps={sorted(caps[c])}
        capColor={c === "w" ? "b" : "w"}
        lead={lead(c)}
        status={!isYou && thinking ? "thinking…" : undefined}
      />
    );
  };

  // Result
  let result: Result | null = null;
  if (resigned) {
    result = { title: "Bhav won", reason: "by resignation", winner: botColor };
  } else if (g.isCheckmate()) {
    const winner: Color = g.turn() === "w" ? "b" : "w";
    result = {
      title: winner === player ? "You won" : "Bhav won",
      reason: "by checkmate",
      winner,
    };
  } else if (g.isStalemate())
    result = { title: "Draw", reason: "by stalemate", winner: "draw" };
  else if (g.isInsufficientMaterial())
    result = { title: "Draw", reason: "insufficient material", winner: "draw" };
  else if (g.isThreefoldRepetition())
    result = { title: "Draw", reason: "by repetition", winner: "draw" };
  else if (g.isDraw())
    result = { title: "Draw", reason: "50-move rule", winner: "draw" };

  const canTakeback =
    !thinking &&
    !resigned &&
    !result &&
    g.turn() === player &&
    moves.length >= 2;

  const badges: Record<string, Badge> = {};
  if (result) {
    if (result.winner === "draw") {
      const wk = kingOf("w"),
        bk = kingOf("b");
      if (wk) badges[wk] = "draw";
      if (bk) badges[bk] = "draw";
    } else {
      const loser: Color = result.winner === "w" ? "b" : "w";
      const ws = kingOf(result.winner),
        ls = kingOf(loser);
      if (ws) badges[ws] = "win";
      if (ls) badges[ls] = resigned ? "resign" : "mate";
    }
  }

  // Move list
  const hist = g.history();
  const cur = hist.length - 1;
  const rows: [number, string, string | undefined][] = [];
  for (let i = 0; i < hist.length; i += 2)
    rows.push([i / 2 + 1, hist[i], hist[i + 1]]);
  const mvCls = (idx: number) =>
    `rounded px-2 py-0.5 font-medium ${idx === cur ? "bg-white/15 text-fg" : "text-fg/80"}`;

  const PREFS: { id: Pref; label: string }[] = [
    { id: "w", label: "white" },
    { id: "r", label: "random" },
    { id: "b", label: "black" },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,640px)_minmax(280px,1fr)]">
      <div>
        {bar(topColor)}
        <div className="relative">
          <ChessBoard
            board={g.board()}
            orientation={orientation}
            selected={selected}
            targets={targets}
            last={last}
            checkSquare={checkSquare}
            badges={badges}
            canDrag={canDrag}
            onSquareClick={onSquareClick}
            onMove={(from, to) => {
              tryMove(from, to, false);
            }}
          />

          {promo && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/60"
              onClick={() => setPromo(null)}
            >
              <div
                className="flex gap-2 rounded-lg border border-line bg-bg p-3"
                onClick={(e) => e.stopPropagation()}
              >
                {(["q", "r", "b", "n"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => makeMove(promo.from, promo.to, t)}
                    className="h-16 w-16 rounded bg-[#eeeed2] hover:bg-[#d8d8b8]"
                  >
                    <img
                      src={src(player, t)}
                      alt={t}
                      className="h-full w-full"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {bar(orientation)}
      </div>

      <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-stone-900">
        <div className="flex items-center gap-4 px-6 pt-6">
          <img
            src={BOT_AVATAR}
            alt=""
            className="h-14 w-14 shrink-0 rounded-xl object-cover"
          />
          <div className="min-w-0 leading-none">
            <div className="truncate text-2xl font-semibold text-fg">
              {BOT.name}
            </div>
            <div className="mt-1.5 text-sm text-muted">rapid · {BOT.elo}</div>
          </div>
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? "unmute" : "mute"}
            aria-label={muted ? "Unmute" : "Mute"}
            className="ml-auto rounded-full p-2.5 text-lg text-muted transition-colors hover:bg-line hover:text-fg"
          >
            {muted ? <FiVolumeX /> : <FiVolume2 />}
          </button>
        </div>

        <div className="px-6 py-5">
          <div className="relative inline-block max-w-full rounded-2xl rounded-tl-sm bg-line px-4 py-2.5 text-[15px] text-fg">
            {say}
          </div>
          {result && (
            <div className="mt-3 text-sm lowercase text-muted">
              <span className="font-semibold text-fg">{result.title}</span> ·{" "}
              {result.reason}
            </div>
          )}
        </div>

        <div
          ref={listRef}
          className="min-h-48 flex-[1_1_0px] overflow-y-auto px-4 text-[15px] tabular-nums"
        >
          {rows.length === 0 && (
            <p className="px-2 text-muted">no moves yet…</p>
          )}
          {rows.map(([n, w, b], i) => (
            <div
              key={n}
              className="grid grid-cols-[2.5rem_1fr_1fr] items-center py-0.5"
            >
              <span className="pl-2 text-muted">{n}</span>
              <span>
                <span className={mvCls(i * 2)}>{w}</span>
              </span>
              <span>{b && <span className={mvCls(i * 2 + 1)}>{b}</span>}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-center justify-center gap-2">
            {PREFS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.label}
                aria-label={p.label}
                aria-pressed={pref === p.id}
                onClick={() => setPref(p.id)}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-sm transition-colors ${
                  pref === p.id ? "bg-fg" : "bg-line hover:bg-muted/40"
                }`}
              >
                {p.id === "r" ? (
                  <span
                    className="h-5 w-5 rounded-sm border border-line"
                    style={{
                      background: "linear-gradient(90deg, #fff 50%, #000 50%)",
                    }}
                  />
                ) : (
                  <img src={src(p.id, "k")} alt="" className="h-7 w-7" />
                )}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <IconBtn label="new game" onClick={() => newGame(pref)}>
              <FiPlus />
            </IconBtn>
            <IconBtn
              label="flip"
              onClick={() => {
                sfx.click();
                setFlipped((f) => !f);
              }}
            >
              <FiRefreshCw />
            </IconBtn>
            <IconBtn label="undo" onClick={takeback} disabled={!canTakeback}>
              <FiRotateCcw />
            </IconBtn>
            <IconBtn label="resign" onClick={resign} disabled={!!result}>
              <FiFlag />
            </IconBtn>
          </div>
        </div>
      </aside>
    </div>
  );
}
