import { redirect } from "next/navigation";
import { auth } from "@/auth";
import SiteHeader from "@/components/site-header";
import OnHoldList from "@/components/on-hold-list";

export const dynamic = "force-dynamic";

export default async function OnHoldPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fwatchlist%2Fon-hold");
  return <main className="shell"><SiteHeader active="discover" /><OnHoldList /></main>;
}
