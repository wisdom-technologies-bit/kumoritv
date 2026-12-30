import { redirect } from "next/navigation";
import { auth } from "@/auth";
import SiteHeader from "@/components/site-header";
import DroppedList from "@/components/dropped-list";

export const dynamic = "force-dynamic";

export default async function DroppedPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Fwatchlist%2Fdropped");
  return <main className="shell"><SiteHeader active="discover" /><DroppedList /></main>;
}
