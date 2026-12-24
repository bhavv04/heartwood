import Image from "next/image";
import { FaGoodreads, FaBrain, FaSpotify } from "react-icons/fa";

const media = [
  {
    verb: "reading",
    title: "Our Mutual Friend",
    by: "Charles Dickens",
    src: "/now/book.jpg",
    width: 50,
    height: 70,
    href: "https://www.goodreads.com/book/show/271283",
    icon: FaGoodreads,
  },
  {
    verb: "listening",
    title: "Wings in All Black",
    by: "Gregory Alan Isakov",
    src: "/now/album.png",
    width: 60,
    height: 60,
    href: "https://open.spotify.com/track/2sn6Gd1vgaw2sYFVdXhLcu",
    icon: FaSpotify,
  },
  {
    verb: "learning",
    title: "AI Engineering",
    by: "Chip Huyen",
    src: "/now/textbook.jpg",
    width: 50,
    height: 70,
    href: "https://www.oreilly.com/library/view/ai-engineering/9781098166298/",
    icon: FaBrain,
  },
];

export default function Now() {
  return (
    <section aria-label="Now" className="my-6 text-sm">
      <ul className="mt-4 grid gap-4 sm:grid-cols-3">
        {media.map((m) => (
          <li key={m.verb}>
            <a
              href={m.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2"
            >
              <Image
                src={m.src}
                alt=""
                width={m.width}
                height={m.height}
                className="shrink-0 rounded-sm object-cover"
                style={{ width: m.width, height: m.height }}
              />
              <div className="min-w-0 leading-snug">
                <p className="flex items-center gap-1 text-xs text-muted">
                  {m.verb}
                  <m.icon aria-hidden className="h-4 w-4" />
                </p>
                <p>
                  <em>{m.title}</em>
                </p>
                <p className="text-xs text-muted">{m.by}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
