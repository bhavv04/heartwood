import { search, BOT } from './engine'

type In = { fen: string; id: number }

self.onmessage = (e: MessageEvent<In>) => {
  const { fen, id } = e.data
  const move = search(fen, BOT)
  ;(self as unknown as Worker).postMessage({ id, move })
}