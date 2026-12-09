import Link from "next/link";
import { FiFileText, FiGithub, FiLinkedin } from "react-icons/fi";
import { FaChessKnight } from "react-icons/fa";
import { site } from "@/content/site";
import CatToggle from "@/components/CatToggle";
import CopyEmail from "@/components/CopyEmail";
import Tip from "@/components/Tip";

const icons = {
  github: FiGithub,
  linkedin: FiLinkedin,
  resume: FiFileText,
} as const;

const pages = [
  { href: "/chess", label: "Play me at chess", Icon: FaChessKnight },
];

const iconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-sm bg-line text-muted transition-colors hover:bg-fg hover:text-line";

export default function SocialLinks() {
  return (
    <ul className="mt-3 flex items-center gap-2">
      {site.socials.map((s, i) => {
        const Icon = icons[s.icon];
        return (
          <li key={s.label}>
            <Tip text={s.tip} align={i === 0 ? "start" : "center"}>
              <a
                href={s.href}
                aria-label={s.label}
                target="_blank"
                rel="noreferrer"
                className={iconBtn}
              >
                <Icon size={16} />
              </a>
            </Tip>
          </li>
        );
      })}
      <li>
        <CopyEmail email={site.email} className={iconBtn} />
      </li>
      <li>
        <CatToggle className={iconBtn} />
      </li>

      <li aria-hidden className="mx-1 h-5 w-px bg-muted/30" />

      {pages.map(({ href, label, Icon }) => (
        <li key={href}>
          <Tip text={label} align="center">
            <Link href={href} aria-label={label} className={iconBtn}>
              <Icon size={16} />
            </Link>
          </Tip>
        </li>
      ))}
    </ul>
  );
}