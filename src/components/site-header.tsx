import Link from "next/link";
import { Search, UserRound } from "lucide-react";

type SiteHeaderProps = {
  active?: "discover" | "trending" | "seasonal" | "explore";
  query?: string;
};

const links = [
  { label: "Discover", href: "/", key: "discover" },
  { label: "Trending", href: "/browse?sort=trending", key: "trending" },
  { label: "Seasonal", href: "/browse?season=current", key: "seasonal" },
  { label: "Explore", href: "/browse", key: "explore" },
] as const;

export default function SiteHeader({ active = "discover", query = "" }: SiteHeaderProps) {
  return (
    <header className="topbar glass site-header">
      <Link className="brand" href="/" aria-label="KumoriTV home">kumori<i>tv.</i></Link>
      <nav className="nav site-nav" aria-label="Main navigation">
        {links.map((link) => (
          <Link key={link.key} href={link.href} className={active === link.key ? "active" : undefined}
            aria-current={active === link.key ? "page" : undefined}>{link.label}</Link>
        ))}
      </nav>
      <form className="search site-search" action="/browse" role="search">
        <Search size={16} aria-hidden="true" />
        <input name="q" defaultValue={query} placeholder="Find your next anime…" aria-label="Search anime" />
      </form>
      <Link className="icon-btn account-link" href="/login" aria-label="Sign in to KumoriTV">
        <UserRound size={19} aria-hidden="true" />
        <span>Sign in</span>
      </Link>
    </header>
  );
}
