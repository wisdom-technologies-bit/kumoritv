import { redirect } from "next/navigation";
import { auth } from "@/auth";
import SiteHeader from "@/components/site-header";
import WatchingList from "@/components/watching-list";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fwatchlist");
  return <main className="shell"><SiteHeader active="discover" /><WatchingList /></main>;
}
