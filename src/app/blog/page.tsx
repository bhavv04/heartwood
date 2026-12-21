import Link from "next/link";
import { FiChevronRight } from "react-icons/fi";
import { GiPolarBear } from "react-icons/gi";
import PostList from "@/components/PostList";
import { getPosts } from "@/lib/blog";

export const metadata = {
  title: "Blog",
  description: "Notes on what I'm building and learning.",
};

export default function BlogPage() {
  const posts = getPosts().map(({ content: _content, ...rest }) => rest);

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link
              href="/"
              className="text-muted transition-colors duration-200 hover:text-sky-200"
            >
              home
            </Link>
          </li>
          <li aria-hidden className="text-muted/60">
            <FiChevronRight size={14} />
          </li>
          <li aria-current="page" className="min-w-0 truncate">
            logbook
          </li>
        </ol>
      </nav>

      <h1 className="mt-8 flex items-center gap-2 text-2xl font-semibold">
        <GiPolarBear aria-hidden />
        <span>Logbook</span>
      </h1>
      <p className="mt-1 text-muted">an idiot&apos;s field notes</p>

      <div className="mt-10">
        <PostList posts={posts} />
      </div>
    </>
  );
}
