"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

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

type Props = { active: string };

export default function MobileNavigation({ active }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);
  return <>
    <Link className="brand" href="/" aria-label="KumoriTV home" onClick={() => setMenuOpen(false)}>kumori<i>tv.</i></Link>
    <button ref={toggleRef} className="mobile-menu-toggle" type="button"
      aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
      aria-expanded={menuOpen} aria-controls="kumori-primary-navigation"
      onClick={() => setMenuOpen((open) => !open)}>
      {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
    </button>
    <nav id="kumori-primary-navigation" className={`nav site-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
      {links.map((link) => <Link key={link.key} href={link.href}
        className={active === link.key ? "active" : undefined}
        aria-current={active === link.key ? "page" : undefined}
        onClick={() => setMenuOpen(false)}>{link.label}</Link>)}
    </nav>
  </>;
}