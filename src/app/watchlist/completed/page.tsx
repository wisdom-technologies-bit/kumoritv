import { redirect } from "next/navigation";
import { auth } from "@/auth";
import SiteHeader from "@/components/site-header";
import CompletedList from "@/components/completed-list";

export const dynamic = "force-dynamic";

export default async function CompletedPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fwatchlist%2Fcompleted");
  return <main className="shell"><SiteHeader active="discover" /><CompletedList /></main>;
}
