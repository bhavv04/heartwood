import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { FiChevronRight } from "react-icons/fi";
import Prose from "@/components/Prose";
import { getPost, getPosts } from "@/lib/blog";

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link
              href="/"
              className="text-muted transition-colors duration-200 hover:text-sky-200"
            >
              Home
            </Link>
          </li>
          <li aria-hidden className="text-muted/60">
            <FiChevronRight size={14} />
          </li>
          <li>
            <Link
              href="/blog"
              className="text-muted transition-colors duration-200 hover:text-sky-200"
            >
              Logbook
            </Link>
          </li>
          <li aria-hidden className="text-muted/60">
            <FiChevronRight size={14} />
          </li>
          <li aria-current="page" className="min-w-0 truncate">
            {post.title}
          </li>
        </ol>
      </nav>

      <h1 className="mt-8 text-2xl font-semibold">{post.title}</h1>
      {post.summary && <p className="my-1 text-muted">{post.summary}</p>}

      <div className="my-4">
        <Prose>
          <MDXRemote
            source={post.content}
            options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
          />
        </Prose>
      </div>
    </>
  );
}
