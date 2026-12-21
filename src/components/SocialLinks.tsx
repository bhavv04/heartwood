import Link from "next/link";
import type { IconType } from "react-icons";
import { FaGithub, FaLinkedinIn, FaPenNib } from "react-icons/fa6";
import { site } from "@/content/site";
import CatToggle from "@/components/CatToggle";
import CopyEmail from "@/components/CopyEmail";

const iconBtn =
  "inline-flex cursor-pointer items-center rounded-sm py-1 text-sm text-muted transition-colors hover:text-sky-200 focus-visible:text-sky-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-200";

const icons: Record<string, IconType | undefined> = {
  github: FaGithub,
  linkedin: FaLinkedinIn,
};

export default function SocialLinks() {
  return (
    <ul className="my-2 flex flex-wrap items-center gap-x-4 gap-y-1">
      {site.socials.map((s) => {
        const Icon = icons[s.label.toLowerCase()];
        return (
          <li key={s.label} className="flex">
            <a
              href={s.href}
              target="_blank"
              rel="noreferrer"
              aria-label={s.label}
              title={s.label}
              className={iconBtn}
            >
              {Icon ? <Icon aria-hidden="true" className="size-4" /> : s.label}
            </a>
          </li>
        );
      })}
      <li className="flex">
        <Link href="/blog" aria-label="blog" title="blog" className={iconBtn}>
          <FaPenNib aria-hidden="true" className="size-4" />
        </Link>
      </li>
      <li className="flex">
        <CopyEmail email={site.email} className={iconBtn} />
      </li>
      <li className="flex">
        <CatToggle className={iconBtn} />
      </li>
    </ul>
  );
}
