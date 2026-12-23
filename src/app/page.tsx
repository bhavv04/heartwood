import Image from "next/image";
import Link from "next/link";
import { FaTools } from "react-icons/fa";
import { GiPolarBear } from "react-icons/gi";
import { site } from "@/content/site";
import { getEntries } from "@/lib/content";
import { getPosts } from "@/lib/blog";
import Section from "@/components/Section";
import SocialLinks from "@/components/SocialLinks";
import EntryList, { type WorkEntry } from "@/components/EntryList";
import PostList from "@/components/PostList";
import ConstellationDiagram from "@/components/ConstellationDiagram";
import FooterQuote from "@/components/FooterQuote";
import Now from "@/components/Now";

export default function Home() {
  const work: WorkEntry[] = [
    ...getEntries("projects").map((e) => ({ ...e, kind: "projects" as const })),
    ...getEntries("research").map((e) => ({ ...e, kind: "research" as const })),
  ];

  const allPosts = getPosts();
  const latestPosts = allPosts
    .slice(0, 3)
    .map(({ content: _content, ...rest }) => rest);

  return (
    <>
      <header>
        <Image
          src="/picture.jpeg"
          alt={site.name}
          width={96}
          height={96}
          priority
          className="mb-4 h-12 w-12 rounded-lg object-cover"
        />
        <h1 className="text-xl font-semibold">{site.name}</h1>
        <p className="text-muted">{site.tagline}</p>
        <SocialLinks />
      </header>

      <div className="space-y-3 my-3">
        <p>{site.bio}</p>
        <p>{site.interests}</p>
      </div>

      <Now />

      <div className="my-4">
        <ConstellationDiagram />
      </div>

      <Section title="Selected Work" icon={<FaTools size={21} aria-hidden />}>
        <EntryList entries={work} />
      </Section>

      <Section title="Logbook" icon={<GiPolarBear size={21} aria-hidden />}>
        <PostList posts={latestPosts} />

        {allPosts.length > 3 && (
          <Link
            href="/blog"
            className="mt-4 inline-block text-sm text-muted underline decoration-current/30 underline-offset-4 transition-colors hover:text-sky-200"
          >
            see more
          </Link>
        )}
      </Section>

      <FooterQuote />
    </>
  );
}
