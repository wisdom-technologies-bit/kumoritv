import Link from "next/link";
import { UserRound } from "lucide-react";
import { auth, signOut } from "@/auth";
import MobileNavigation from "@/components/mobile-navigation";
import SearchSuggestions from "@/components/search-suggestions";

type SiteHeaderProps = {
  active?: "discover" | "trending" | "seasonal" | "upcoming" | "top" | "updated" | "released" | "genres" | "formats" | "explore";
  query?: string;
};

export default async function SiteHeader({ active = "discover", query = "" }: SiteHeaderProps) {
  const session = await auth();

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="topbar glass site-header">
      <MobileNavigation active={active} />
      <SearchSuggestions query={query} />
      {session?.user ? (
        <>
          <Link className="icon-btn account-link" href="/history" aria-label="Recently watched history">History</Link>
          <Link className="icon-btn account-link" href="/profile" aria-label="Your profile">Profile</Link>
          <Link className="icon-btn account-link" href="/settings" aria-label="Account settings">Settings</Link>
          <form action={handleSignOut}>
          <button className="icon-btn account-link" type="submit" aria-label="Sign out of KumoriTV">
            <UserRound size={19} aria-hidden="true" />
            <span>Sign out</span>
          </button>
          </form>
        </>
      ) : (
        <Link className="icon-btn account-link" href="/login" aria-label="Sign in to KumoriTV">
          <UserRound size={19} aria-hidden="true" />
          <span>Sign in</span>
        </Link>
      )}
    </header>
  );
}
