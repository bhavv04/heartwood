'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { FiFlag, FiPlus, FiRefreshCw, FiShuffle, FiX } from 'react-icons/fi'
import ChessBoard, { type Badge } from './ChessBoard'
import { BOT } from '@/lib/chess/engine'

type Color = 'w' | 'b'
type Pref = Color | 'r'
type Result = { title: string; reason: string; winner: Color | 'draw' }

const BOT_AVATAR = '/picture.jpeg'
const GREEN = '#81b64c'
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']
const src = (c: Color, t: PieceSymbol) => `/pieces/${c}${t.toUpperCase()}.svg`

// Placeholder bot lines. Rewrite these in your own voice.
const LINES = {
  start: ['Rapid 2100. Try not to hang your queen.'],
  botCapture: ['Thanks for the piece.', "That was free.", "I'll take that."],
  youCapture: ['Okay, that one was fair.', 'Lucky.', 'Noted.'],
  check: ['Check.', 'Your king looks nervous.'],
  win: ['Checkmate. GG.', "And that's the game."],
  lose: ['...well played.', 'Fine. Rematch?'],
  resign: ['Smart. See you next game.'],
}
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)]

function PlayerBar(props: {
  name: string; rating?: number; initial: string; avatar?: string
  caps: PieceSymbol[]; capColor: Color; lead: number; status?: string
}) {
  const { name, rating, initial, avatar, caps, capColor, lead, status } = props
  return (
    <div className="flex items-center gap-3 py-2">
      {avatar ? (
        <img src={avatar} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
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
            <img key={i} src={src(capColor, t)} alt="" className="-mr-1.5 h-4 w-4" />
          ))}
          {lead > 0 && <span className="ml-3 text-xs text-muted">+{lead}</span>}
        </div>
      </div>
    </div>
  )
}

function IconBtn(props: {
  label: string; onClick: () => void; disabled?: boolean
  variant?: 'primary' | 'danger'; children: ReactNode
}) {
  const { label, onClick, disabled, variant, children } = props
  const tone =
    variant === 'primary' ? 'bg-[#81b64c] text-white hover:bg-[#92c45d]'
    : variant === 'danger' ? 'bg-[#b33a3a] text-white hover:bg-[#c44a4a]'
    : 'bg-line text-fg hover:bg-white/10 disabled:hover:bg-line'
  return (
    <button
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center gap-1 rounded-lg py-2.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-35 ${tone}`}
    >
      <span className="text-xl">{children}</span>
      {label}
    </button>
  )
}

export default function ChessGame() {
  const game = useRef(new Chess())
  const worker = useRef<Worker | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const gen = useRef(0)

  const [fen, setFen] = useState(game.current.fen())
  const [player, setPlayer] = useState<Color>('w')
  const [pref, setPref] = useState<Pref>('w')
  const [flipped, setFlipped] = useState(false)
  const [selected, setSelected] = useState<Square | null>(null)
  const [last, setLast] = useState<{ from: string; to: string; anim?: boolean } | null>(null)
  const [thinking, setThinking] = useState(false)
  const [resigned, setResigned] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null)
  const [say, setSay] = useState(LINES.start[0])

  useEffect(() => {
    const w = new Worker(new URL('../lib/chess/engine.worker.ts', import.meta.url))
    w.onmessage = (e: MessageEvent<{ id: number; move: { from: string; to: string; promotion?: string } | null }>) => {
      if (e.data.id !== gen.current) return
      busy.current = false
      setThinking(false)
      const m = e.data.move
      if (!m) return
      const g = game.current
      const r = g.move(m)
      setLast({ from: m.from, to: m.to, anim: true })
      setFen(g.fen())
      if (g.isCheckmate()) setSay(pick(LINES.win))
      else if (r.captured) setSay(pick(LINES.botCapture))
      else if (g.inCheck()) setSay(pick(LINES.check))
    }
    worker.current = w
    return () => w.terminate()
  }, [])

  useEffect(() => {
    const g = game.current
    if (resigned || g.isGameOver() || g.turn() === player || busy.current) return
    busy.current = true
    setThinking(true)
    worker.current?.postMessage({ fen: g.fen(), id: gen.current })
  }, [fen, player, resigned])

  useEffect(() => {
    listRef.current?.scrollTo({ top: 1e6 })
  }, [fen])

  function newGame(p: Pref) {
    const color: Color = p === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : p
    gen.current++
    busy.current = false
    setThinking(false)
    game.current = new Chess()
    setSelected(null)
    setLast(null)
    setPromo(null)
    setResigned(false)
    setConfirming(false)
    setDismissed(false)
    setFlipped(false)
    setSay(pick(LINES.start))
    setPlayer(color)
    setFen(game.current.fen())
  }

  function resign() {
    gen.current++
    busy.current = false
    setThinking(false)
    setResigned(true)
    setDismissed(false)
    setSay(pick(LINES.resign))
  }

  function onResignClick() {
    if (!confirming) {
      setConfirming(true)
      setTimeout(() => setConfirming(false), 3000)
      return
    }
    setConfirming(false)
    resign()
  }

  function makeMove(from: string, to: string, promotion?: string, animate = false) {
    const g = game.current
    const r = g.move({ from, to, promotion })
    setPromo(null)
    setSelected(null)
    setLast({ from, to, anim: animate })
    setFen(g.fen())
    if (g.isCheckmate()) setSay(pick(LINES.lose))
    else if (r.captured) setSay(pick(LINES.youCapture))
  }

  function tryMove(from: Square, to: Square, animate: boolean): boolean {
    const g = game.current
    if (promo || thinking || resigned || g.isGameOver() || g.turn() !== player) return false
    const mv = g.moves({ square: from, verbose: true }).find(m => m.to === to)
    if (!mv) return false
    if (mv.promotion) {
      setSelected(from)
      setPromo({ from, to })
      return true
    }
    makeMove(from, to, undefined, animate)
    return true
  }

  function canDrag(sq: Square) {
    const g = game.current
    if (promo || thinking || resigned || g.isGameOver() || g.turn() !== player) return false
    return g.get(sq)?.color === player
  }

  function onSquareClick(sq: Square) {
    const g = game.current
    if (promo || thinking || resigned || g.isGameOver() || g.turn() !== player) return
    if (selected && tryMove(selected, sq, true)) return
    const p = g.get(sq)
    setSelected(p && p.color === player ? sq : null)
  }

  const g = game.current
  const botColor: Color = player === 'w' ? 'b' : 'w'
  const orientation: Color = flipped ? botColor : player
  const topColor: Color = orientation === 'w' ? 'b' : 'w'

  const targets = selected ? g.moves({ square: selected, verbose: true }).map(m => m.to) : []
  const kingOf = (c: Color) => g.board().flat().find(p => p && p.type === 'k' && p.color === c)?.square
  const checkSquare = g.inCheck() ? kingOf(g.turn()) ?? null : null

  // Captured pieces and material
  const caps: Record<Color, PieceSymbol[]> = { w: [], b: [] } // captured BY that color
  for (const m of g.history({ verbose: true })) if (m.captured) caps[m.color].push(m.captured)
  const sorted = (a: PieceSymbol[]) => [...a].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y))
  const total = (a: PieceSymbol[]) => a.reduce((s, t) => s + VALUE[t], 0)
  const lead = (c: Color) => total(caps[c]) - total(caps[c === 'w' ? 'b' : 'w'])

  const bar = (c: Color) => {
    const isYou = c === player
    return (
      <PlayerBar
        name={isYou ? 'You' : BOT.name}
        rating={isYou ? undefined : BOT.elo}
        initial={isYou ? 'Y' : 'B'}
        avatar={isYou ? undefined : BOT_AVATAR}
        caps={sorted(caps[c])}
        capColor={c === 'w' ? 'b' : 'w'}
        lead={lead(c)}
        status={!isYou && thinking ? 'thinking…' : undefined}
      />
    )
  }

  // Result
  let result: Result | null = null
  if (resigned) {
    result = { title: 'Bhav won', reason: 'by resignation', winner: botColor }
  } else if (g.isCheckmate()) {
    const winner: Color = g.turn() === 'w' ? 'b' : 'w'
    result = { title: winner === player ? 'You won' : 'Bhav won', reason: 'by checkmate', winner }
  } else if (g.isStalemate()) result = { title: 'Draw', reason: 'by stalemate', winner: 'draw' }
  else if (g.isInsufficientMaterial()) result = { title: 'Draw', reason: 'insufficient material', winner: 'draw' }
  else if (g.isThreefoldRepetition()) result = { title: 'Draw', reason: 'by repetition', winner: 'draw' }
  else if (g.isDraw()) result = { title: 'Draw', reason: '50-move rule', winner: 'draw' }

  const badges: Record<string, Badge> = {}
  if (result) {
    if (result.winner === 'draw') {
      const wk = kingOf('w'), bk = kingOf('b')
      if (wk) badges[wk] = 'draw'
      if (bk) badges[bk] = 'draw'
    } else {
      const loser: Color = result.winner === 'w' ? 'b' : 'w'
      const ws = kingOf(result.winner), ls = kingOf(loser)
      if (ws) badges[ws] = 'win'
      if (ls) badges[ls] = resigned ? 'resign' : 'mate'
    }
  }

  // Move list
  const hist = g.history()
  const cur = hist.length - 1
  const rows: [number, string, string | undefined][] = []
  for (let i = 0; i < hist.length; i += 2) rows.push([i / 2 + 1, hist[i], hist[i + 1]])
  const mvCls = (idx: number) =>
    `rounded px-2 py-0.5 font-medium ${idx === cur ? 'bg-white/15 text-fg' : 'text-fg/80'}`

  const PREFS: { id: Pref; label: string; el: ReactNode }[] = [
    { id: 'w', label: 'White', el: <img src={src('w', 'k')} alt="" className="h-6 w-6" /> },
    { id: 'r', label: 'Random', el: <FiShuffle /> },
    { id: 'b', label: 'Black', el: <img src={src('b', 'k')} alt="" className="h-6 w-6" /> },
  ]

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
            onMove={(from, to) => { tryMove(from, to, false) }}
          />

          {promo && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center bg-black/60"
              onClick={() => setPromo(null)}
            >
              <div
                className="flex gap-2 rounded-lg border border-line bg-bg p-3"
                onClick={e => e.stopPropagation()}
              >
                {(['q', 'r', 'b', 'n'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => makeMove(promo.from, promo.to, t)}
                    className="h-16 w-16 rounded bg-[#eeeed2] hover:bg-[#d8d8b8]"
                  >
                    <img src={src(player, t)} alt={t} className="h-full w-full" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {result && !dismissed && !promo && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55">
              <div className="relative w-64 rounded-xl border border-line bg-bg p-5 text-center shadow-2xl">
                <button
                  onClick={() => setDismissed(true)}
                  aria-label="Close"
                  className="absolute right-2 top-2 p-1 text-muted hover:text-fg"
                >
                  <FiX />
                </button>
                <div className="text-xs uppercase tracking-wide text-muted">{result.reason}</div>
                <div
                  className="mt-1 text-3xl font-semibold"
                  style={{ color: result.winner === player ? GREEN : undefined }}
                >
                  {result.title}
                </div>
                <div className="mt-5 flex flex-col gap-2">
                  <button
                    onClick={() => newGame(player)}
                    className="rounded-lg bg-[#81b64c] py-2.5 text-sm font-semibold text-white transition hover:bg-[#92c45d]"
                  >
                    Rematch
                  </button>
                  <button
                    onClick={() => newGame(pref)}
                    className="rounded-lg bg-line py-2.5 text-sm font-semibold text-fg transition hover:bg-white/10"
                  >
                    New game
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        {bar(orientation)}
      </div>

      <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-white/[0.03]">
        <div className="flex items-center gap-3 border-b border-line p-4">
          <img src={BOT_AVATAR} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0 leading-tight">
            <div className="truncate font-semibold text-fg">{BOT.name}</div>
            <div className="mt-0.5 text-xs text-muted">Rapid · {BOT.elo}</div>
          </div>
        </div>

        <div className="border-b border-line p-4">
          <div className="rounded-lg rounded-tl-none bg-line px-3 py-2 text-sm text-fg">{say}</div>
        </div>

        <div ref={listRef} className="min-h-48 flex-[1_1_0px] overflow-y-auto py-1 text-sm tabular-nums">
          {rows.length === 0 && <p className="p-4 text-muted">No moves yet.</p>}
          {rows.map(([n, w, b], i) => (
            <div
              key={n}
              className={`grid grid-cols-[2.75rem_1fr_1fr] items-center px-2 py-0.5 ${i % 2 === 0 ? 'bg-white/[0.03]' : ''}`}
            >
              <span className="pl-1 text-muted">{n}.</span>
              <span><span className={mvCls(i * 2)}>{w}</span></span>
              <span>{b && <span className={mvCls(i * 2 + 1)}>{b}</span>}</span>
            </div>
          ))}
        </div>

        <div className="border-t border-line p-3">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-muted">Play as</span>
            <div className="flex gap-1 rounded-lg bg-line p-1">
              {PREFS.map(p => (
                <button
                  key={p.id}
                  title={p.label}
                  aria-label={p.label}
                  onClick={() => setPref(p.id)}
                  className={`flex h-8 w-8 items-center justify-center rounded-md text-fg transition ${
                    pref === p.id ? 'bg-[#81b64c]/30 ring-1 ring-[#81b64c]' : 'hover:bg-white/10'
                  }`}
                >
                  {p.el}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <IconBtn label="New game" variant="primary" onClick={() => newGame(pref)}>
              <FiPlus />
            </IconBtn>
            <IconBtn label="Flip" onClick={() => setFlipped(f => !f)}>
              <FiRefreshCw />
            </IconBtn>
            <IconBtn
              label={confirming ? 'Sure?' : 'Resign'}
              variant={confirming ? 'danger' : undefined}
              onClick={onResignClick}
              disabled={!!result}
            >
              <FiFlag />
            </IconBtn>
          </div>
        </div>
      </aside>
    </div>
  )
}