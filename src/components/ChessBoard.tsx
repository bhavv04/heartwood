'use client'
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { Chess, Square } from 'chess.js'
import { FiAward, FiFlag } from 'react-icons/fi'

export type Badge = 'win' | 'mate' | 'resign' | 'draw'

type Props = {
  board: ReturnType<Chess['board']>
  orientation: 'w' | 'b'
  selected: Square | null
  targets: Square[]
  last: { from: string; to: string; anim?: boolean } | null
  checkSquare: string | null
  badges: Record<string, Badge>
  canDrag: (sq: Square) => boolean
  onSquareClick: (sq: Square) => void
  onMove: (from: Square, to: Square) => void
}

type Drag = { from: Square; x: number; y: number; over: Square | null }

const FILES = 'abcdefgh'
const pieceSrc = (color: string, type: string) => `/pieces/${color}${type.toUpperCase()}.svg`

function toSquare(x: number, y: number, size: number, o: 'w' | 'b'): Square | null {
  if (x < 0 || y < 0 || x >= size || y >= size) return null
  let c = Math.floor((x / size) * 8)
  let r = Math.floor((y / size) * 8)
  if (o === 'b') { c = 7 - c; r = 7 - r }
  return (FILES[c] + (8 - r)) as Square
}

export default function ChessBoard({
  board, orientation, selected, targets, last, checkSquare, badges, canDrag, onSquareClick, onMove,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  function local(e: PointerEvent<HTMLDivElement>) {
    const rect = ref.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, size: rect.width }
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    const { x, y, size } = local(e)
    const sq = toSquare(x, y, size, orientation)
    if (!sq) return
    onSquareClick(sq) // selects, or completes a click-to-move
    if (canDrag(sq)) {
      e.currentTarget.setPointerCapture(e.pointerId)
      setDrag({ from: sq, x, y, over: sq })
    }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag) return
    const { x, y, size } = local(e)
    setDrag({ ...drag, x, y, over: toSquare(x, y, size, orientation) })
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!drag) return
    const { x, y, size } = local(e)
    const to = toSquare(x, y, size, orientation)
    const from = drag.from
    setDrag(null)
    if (to && to !== from) onMove(from, to)
  }

  const disp = (sq: string) => {
    let c = FILES.indexOf(sq[0])
    let r = 8 - Number(sq[1])
    if (orientation === 'b') { c = 7 - c; r = 7 - r }
    return { c, r }
  }

  const cells = []
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const row = orientation === 'w' ? r : 7 - r
      const col = orientation === 'w' ? c : 7 - c
      const sq = ('abcdefgh'[col] + (8 - row)) as Square
      const piece = board[row][col]
      const isTarget = targets.includes(sq)

      let slide: CSSProperties | undefined
      if (last?.anim && sq === last.to) {
        const a = disp(last.from)
        const b = disp(last.to)
        slide = {
          ['--dx' as string]: `${(a.c - b.c) * 100}%`,
          ['--dy' as string]: `${(a.r - b.r) * 100}%`,
        } as CSSProperties
      }

      const cls = [
        'sq',
        (row + col) % 2 === 0 ? 'light' : 'dark',
        sq === selected && 'sel',
        (sq === last?.from || sq === last?.to) && 'last',
        isTarget && (piece ? 'target cap' : 'target'),
        sq === checkSquare && 'check',
        drag?.over === sq && 'over',
        canDrag(sq) && 'own',
      ].filter(Boolean).join(' ')

      const badge = badges[sq]

      cells.push(
        <div key={sq} className={cls}>
          {c === 0 && <span className="coord rank">{8 - row}</span>}
          {r === 7 && <span className="coord file">{FILES[col]}</span>}
          {piece && (
            <img
              key={slide ? `s-${last!.from}${last!.to}` : 'p'}
              src={pieceSrc(piece.color, piece.type)}
              alt=""
              draggable={false}
              className={[slide && 'slide', drag?.from === sq && 'drag-src'].filter(Boolean).join(' ')}
              style={slide}
            />
          )}
          {badge && (
            <span className={`badge ${badge}`}>
              {badge === 'win' && <FiAward size="62%" />}
              {badge === 'resign' && <FiFlag size="58%" />}
              {badge === 'mate' && '#'}
              {badge === 'draw' && '='}
            </span>
          )}
        </div>
      )
    }
  }

  const dragPiece = drag ? board[8 - Number(drag.from[1])][FILES.indexOf(drag.from[0])] : null

  return (
    <div className="relative">
      <div
        ref={ref}
        className={`chess-board${drag ? ' dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        {cells}
      </div>
      {drag && dragPiece && (
        <img
          src={pieceSrc(dragPiece.color, dragPiece.type)}
          alt=""
          draggable={false}
          className="pointer-events-none absolute z-20"
          style={{
            left: drag.x,
            top: drag.y,
            width: '12.5%',
            height: '12.5%',
            transform: 'translate(-50%, -50%) scale(1.15)',
          }}
        />
      )}
    </div>
  )
}