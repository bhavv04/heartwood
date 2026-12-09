import type { Metadata } from 'next'
import Link from 'next/link'
import { FiArrowLeft } from 'react-icons/fi'
import ChessGame from '@/components/ChessGame'

export const metadata: Metadata = { title: 'Play me at chess' }

export default function ChessPage() {
  return (
    <main className="py-8">
      <div className="chess-wrap">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-2 text-sm text-muted transition hover:text-fg"
        >
          <FiArrowLeft /> Home
        </Link>
        <ChessGame />
      </div>
    </main>
  )
}