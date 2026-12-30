"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, UserRound, X } from "lucide-react";
import SearchSuggestions from "@/components/search-suggestions";

type SiteHeaderProps = {
  active?: "discover" | "trending" | "seasonal" | "upcoming" | "top" | "updated" | "released" | "genres" | "formats" | "explore";
  query?: string;
};

const links = [
  { label: "Discover", href: "/", key: "discover" },
  { label: "Trending", href: "/trending", key: "trending" },
  { label: "Seasonal", href: "/seasonal", key: "seasonal" },
  { label: "Upcoming", href: "/upcoming", key: "upcoming" },
  { label: "Top anime", href: "/top", key: "top" },
  { label: "Updated", href: "/updated", key: "updated" },
  { label: "Released", href: "/released", key: "released" },
  { label: "Genres", href: "/genres", key: "genres" },
  { label: "Formats", href: "/formats", key: "formats" },
  { label: "Explore", href: "/browse", key: "explore" },
] as const;

export default function SiteHeader({ active = "discover", query = "" }: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="topbar glass site-header">
      <Link className="brand" href="/" aria-label="KumoriTV home" onClick={() => setMenuOpen(false)}>kumori<i>tv.</i></Link>
      <button
        className="mobile-menu-toggle"
        type="button"
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="kumori-primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>
      <nav id="kumori-primary-navigation" className={`nav site-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
        {links.map((link) => (
          <Link key={link.key} href={link.href} className={active === link.key ? "active" : undefined}
            aria-current={active === link.key ? "page" : undefined}
            onClick={() => setMenuOpen(false)}>{link.label}</Link>
        ))}
      </nav>
      <form className="search site-search" action="/browse" role="search">
        <Search size={16} aria-hidden="true" />
        <input name="q" defaultValue={query} placeholder="Find your next anime…" aria-label="Search anime" />
      </form>
      <Link className="icon-btn account-link" href="/login" aria-label="Sign in to KumoriTV" onClick={() => setMenuOpen(false)}>
        <UserRound size={19} aria-hidden="true" />
        <span>Sign in</span>
      </Link>
    </header>
  );
}
