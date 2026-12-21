import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const dir = path.join(process.cwd(), "src/content/blog");

export type Post = {
  slug: string;
  title: string;
  date: string;
  summary?: string;
  content: string;
  readingTime: number;
};

export function getPosts(): Post[] {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => {
      const slug = f.replace(/\.mdx$/, "");
      const { data, content } = matter(
        fs.readFileSync(path.join(dir, f), "utf8"),
      );
      return {
        slug,
        title: data.title,
        date: data.date,
        summary: data.summary,
        content,
        readingTime: Math.max(1, Math.round(content.split(/\s+/).length / 200)),
      };
    })
    .sort((a, b) => +new Date(b.date) - +new Date(a.date));
}

export const getPost = (slug: string) =>
  getPosts().find((p) => p.slug === slug);
