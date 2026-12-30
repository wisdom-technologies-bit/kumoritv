import { redirect } from "next/navigation";
import { auth } from "@/auth";
import SiteHeader from "@/components/site-header";
import PlanningList from "@/components/planning-list";

export const dynamic = "force-dynamic";

export default async function PlanningPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fwatchlist%2Fplanning");
  return <main className="shell"><SiteHeader active="discover" /><PlanningList /></main>;
}
