import Link from "next/link";
import { site } from "@/content/site";
import CatToggle from "@/components/CatToggle";
import CopyEmail from "@/components/CopyEmail";

const textBtn =
  "inline-flex cursor-pointer items-center justify-center text-sm text-muted transition-colors hover:text-sky-200";

function Sep() {
  return (
    <span aria-hidden="true" className="text-sm text-muted">
      /
    </span>
  );
}

export default function SocialLinks() {
  return (
    <ul className="my-2 flex items-center gap-2">
      {site.socials.map((s, i) => (
        <li key={s.label} className="flex items-center gap-2">
          {i > 0 && <Sep />}
          <a href={s.href} target="_blank" rel="noreferrer" className={textBtn}>
            {s.label}
          </a>
        </li>
      ))}
      <li className="flex items-center gap-2">
        <Sep />
        <Link href="/blog" className={textBtn}>
          blog
        </Link>
      </li>
      <li className="flex items-center gap-2">
        <Sep />
        <CopyEmail email={site.email} className={textBtn} />
      </li>
      <li className="flex items-center gap-2">
        <Sep />
        <CatToggle className={textBtn} />
      </li>
    </ul>
  );
}
