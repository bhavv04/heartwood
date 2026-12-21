"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FaGithub } from "react-icons/fa6";
import { FiArrowUpRight, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { RiExternalLinkLine } from "react-icons/ri";
import type { Entry, Kind } from "@/lib/types";

export type WorkEntry = Entry & {
  kind: Kind;
  image?: string;
  links?: { label: string; href: string }[];
};

export default function EntryList({ entries }: { entries: WorkEntry[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [atEnd, setAtEnd] = useState(false);

  const onScroll = () => {
    const el = row.current;
    if (!el) return;
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  };

  useEffect(onScroll, [entries]);

  const scroll = (dir: 1 | -1) =>
    row.current?.scrollBy({
      left: dir * row.current.clientWidth * 0.8,
      behavior: "smooth",
    });

  if (!entries.length) {
    return <p className="text-sm text-muted">Nothing here yet.</p>;
  }

  return (
    <div>
      <ul
        ref={row}
        onScroll={onScroll}
        className={`-mx-6 flex snap-x gap-3 overflow-x-auto px-6 pb-2 scroll-pl-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          atEnd
            ? ""
            : "[mask-image:linear-gradient(to_right,#000_calc(100%-4rem),transparent)]"
        }`}
      >
        {entries.map((e) => (
          <li
            key={`${e.kind}-${e.slug}`}
            className="w-[80%] shrink-0 snap-start sm:w-[26rem]"
          >
            <Link
              href={`/${e.kind}/${e.slug}`}
              className="relative block aspect-[16/10] overflow-hidden rounded-xl border border-line bg-line"
            >
              {e.image ? (
                <Image
                  src={e.image}
                  alt={e.title}
                  fill
                  sizes="(min-width: 640px) 26rem, 80vw"
                  className="object-cover"
                />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-xs text-muted">
                  project image
                </span>
              )}
            </Link>

            <div className="mt-2 flex items-center justify-between gap-3">
              <Link
                href={`/${e.kind}/${e.slug}`}
                className="truncate text-sm hover:text-sky-200"
              >
                {e.title}
              </Link>

              <div className="flex shrink-0 gap-2">
                {e.links?.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${e.title} ${l.label}`}
                    title={l.label}
                    className="rounded-sm py-2 text-muted hover:text-sky-200"
                  >
                    {l.label === "GitHub" ? (
                      <FaGithub aria-hidden />
                    ) : (
                      <RiExternalLinkLine aria-hidden />
                    )}
                  </a>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label="previous"
          className="cursor-pointer rounded-sm bg-line p-2 text-muted hover:text-sky-200"
        >
          <FiChevronLeft aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label="next"
          className="cursor-pointer rounded-sm bg-line p-2 text-muted hover:text-sky-200"
        >
          <FiChevronRight aria-hidden />
        </button>
      </div>
    </div>
  );
}
