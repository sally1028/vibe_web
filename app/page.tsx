import { HouseholdDemo, TabId } from "@/components/household-demo";

const validTabs: TabId[] = ["today", "chores", "records", "reports"];

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initialTab = validTabs.includes(tab as TabId) ? (tab as TabId) : "today";
  return <HouseholdDemo initialTab={initialTab} />;
}
