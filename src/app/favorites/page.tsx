import { redirect } from "next/navigation";
import { auth } from "@/auth";
import SiteHeader from "@/components/site-header";
import FavoritesList from "@/components/favorites-list";

export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=%2Ffavorites");
  return <main className="shell"><SiteHeader active="discover" /><FavoritesList /></main>;
}
