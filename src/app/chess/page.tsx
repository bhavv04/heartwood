import Link from "next/link";
import { FiHome } from "react-icons/fi";
import ChessGame from "@/components/ChessGame";
import CatToggle from "@/components/CatToggle";
import Tip from "@/components/Tip";

const iconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-sm bg-line text-muted transition-colors hover:bg-fg hover:text-line";

export default function ChessPage() {
  return (
    <main className="py-8">
      <div className="chess-wrap">
        <ul className="mb-4 flex items-center gap-2">
          <li>
            <Tip text="go back to home" align="start">
              <Link href="/" aria-label="Home" className={iconBtn}>
                <FiHome size={16} />
              </Link>
            </Tip>
          </li>
          <li>
            <CatToggle className={iconBtn} />
          </li>
        </ul>
        <ChessGame />
      </div>
    </main>
  );
}
