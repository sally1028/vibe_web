import type { SupabaseClient } from "@supabase/supabase-js";
import { getShanghaiRanges } from "@/lib/date-ranges";
import type { Chore, ChoreIcon, ChoreRecord, HouseholdAppData, HouseholdMember, ScoreReport } from "@/lib/domain";
import type { Database } from "@/lib/supabase/database.types";

const PAGE_SIZE = 50;
const icons = new Set<ChoreIcon>(["kitchen", "clean", "laundry", "trash", "tidy", "water"]);

function toIcon(value: string): ChoreIcon {
  return icons.has(value as ChoreIcon) ? (value as ChoreIcon) : "tidy";
}

export async function loadHouseholdAppData(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<HouseholdAppData | null> {
  const { data: ownMembership, error: ownError } = await supabase
    .from("household_members")
    .select("id, household_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (ownError) throw ownError;
  if (!ownMembership) return null;

  const householdId = ownMembership.household_id;
  const [householdResult, membersResult, choresResult, recordsResult] = await Promise.all([
    supabase.from("households").select("id, name, timezone").eq("id", householdId).single(),
    supabase.from("household_members").select("id, user_id, role, slot").eq("household_id", householdId).order("slot"),
    supabase.from("chores").select("id, household_id, name, category, icon, points").eq("household_id", householdId).order("created_at"),
    supabase.from("chore_records").select("id, chore_id, chore_name_snapshot, chore_category_snapshot, total_points_snapshot, completed_at").eq("household_id", householdId).order("completed_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE_SIZE + 1),
  ]);
  if (householdResult.error) throw householdResult.error;
  if (membersResult.error) throw membersResult.error;
  if (choresResult.error) throw choresResult.error;
  if (recordsResult.error) throw recordsResult.error;

  const rawMembers = membersResult.data;
  const rawRecords = recordsResult.data.slice(0, PAGE_SIZE);
  const [profilesResult, participantsResult] = await Promise.all([
    supabase.from("profiles").select("id, display_name").in("id", rawMembers.map((member) => member.user_id)),
    rawRecords.length
      ? supabase.from("chore_record_members").select("record_id, household_member_id, points_snapshot").in("record_id", rawRecords.map((record) => record.id))
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (participantsResult.error) throw participantsResult.error;

  const profileNames = new Map(profilesResult.data.map((profile) => [profile.id, profile.display_name]));
  const members: HouseholdMember[] = rawMembers.map((member) => {
    const name = profileNames.get(member.user_id) ?? "家庭成员";
    return { id: member.id, userId: member.user_id, name, shortName: name.slice(0, 1), slot: member.slot, role: member.role };
  });
  const participants = participantsResult.data;
  const records: ChoreRecord[] = rawRecords.map((record) => ({
    id: record.id,
    choreId: record.chore_id,
    choreName: record.chore_name_snapshot,
    choreCategory: record.chore_category_snapshot,
    totalPoints: Number(record.total_points_snapshot),
    completedAt: record.completed_at,
    members: participants.filter((participant) => participant.record_id === record.id).map((participant) => ({ memberId: participant.household_member_id, points: Number(participant.points_snapshot) })),
  }));
  const chores: Chore[] = choresResult.data.map((chore) => ({
    id: chore.id, householdId: chore.household_id, name: chore.name, category: chore.category, icon: toIcon(chore.icon), points: Number(chore.points),
  }));

  const ranges = getShanghaiRanges();
  const scoreEntries = await Promise.all((Object.keys(ranges) as Array<keyof typeof ranges>).map(async (period) => {
    const range = ranges[period];
    const { data, error } = await supabase.rpc("get_score_report", { start_at: range.start, end_at: range.end, member_id: null });
    if (error) throw error;
    return [period, data.map((row): ScoreReport => ({ memberId: row.household_member_id, score: Number(row.score) }))] as const;
  }));

  return {
    household: householdResult.data,
    currentMemberId: ownMembership.id,
    members,
    chores,
    records,
    hasMoreRecords: recordsResult.data.length > PAGE_SIZE,
    scores: Object.fromEntries(scoreEntries) as HouseholdAppData["scores"],
  };
}
