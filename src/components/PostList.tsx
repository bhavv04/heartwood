import Link from "next/link";
import type { Post } from "@/lib/blog";

type Item = Omit<Post, "content">;

export default function PostList({ posts }: { posts: Item[] }) {
  if (!posts.length) {
    return <p className="text-sm text-muted">Nothing here yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {posts.map((p) => (
        <li key={p.slug}>
          <Link href={`/blog/${p.slug}`} className="group flex gap-4 text-sm">
            <time dateTime={p.date} className="w-24 shrink-0 text-muted">
              {p.date}
            </time>
            <span className="text-fg transition-colors duration-200 group-hover:text-sky-200">
              {p.title}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
