import { redirect } from "next/navigation";
import { HouseholdApp } from "@/components/household-app";
import { loadHouseholdAppData } from "@/lib/data/household";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (!hasSupabaseEnv()) redirect("/login");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  const appData = await loadHouseholdAppData(supabase, userId);
  if (!appData) redirect("/onboarding");
  return <HouseholdApp key={JSON.stringify(appData)} initialData={appData} />;
}
