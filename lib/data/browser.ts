import type { SupabaseClient } from "@supabase/supabase-js";
import type { Chore, ChoreIcon, ChoreRecord } from "@/lib/domain";
import type { Database } from "@/lib/supabase/database.types";

export type MutationResult = { ok: true } | { ok: false; message: string };

function failure(error: { message: string } | null): MutationResult {
  return { ok: false, message: error?.message ?? "操作失败，请重试" };
}

export async function saveChore(client: SupabaseClient<Database>, householdId: string, chore: Omit<Chore, "householdId">) {
  if (chore.id) {
    const { error } = await client.from("chores").update({ name: chore.name, category: chore.category, icon: chore.icon, points: chore.points }).eq("id", chore.id).eq("household_id", householdId);
    return error ? failure(error) : { ok: true } as const;
  }
  const { error } = await client.from("chores").insert({ household_id: householdId, name: chore.name, category: chore.category, icon: chore.icon, points: chore.points });
  return error ? failure(error) : { ok: true } as const;
}

export async function removeChore(client: SupabaseClient<Database>, householdId: string, choreId: string) {
  const { error } = await client.from("chores").delete().eq("id", choreId).eq("household_id", householdId);
  return error ? failure(error) : { ok: true } as const;
}

export async function createRecord(client: SupabaseClient<Database>, choreId: string, memberIds: string[], completedAt: string) {
  const { error } = await client.rpc("create_chore_record", { chore_id: choreId, member_ids: memberIds, completed_at: completedAt });
  return error ? failure(error) : { ok: true } as const;
}

export async function updateRecord(client: SupabaseClient<Database>, recordId: string, choreId: string, memberIds: string[], completedAt: string) {
  const { error } = await client.rpc("update_chore_record", { record_id: recordId, chore_id: choreId, member_ids: memberIds, completed_at: completedAt });
  return error ? failure(error) : { ok: true } as const;
}

export async function removeRecord(client: SupabaseClient<Database>, recordId: string) {
  const { error } = await client.rpc("delete_chore_record", { record_id: recordId });
  return error ? failure(error) : { ok: true } as const;
}

export async function createInvite(client: SupabaseClient<Database>) {
  const { data, error } = await client.rpc("create_household_invite");
  if (error || !data?.[0]) return { ok: false, message: error?.message ?? "邀请码生成失败" } as const;
  return { ok: true, invite: data[0] } as const;
}

export async function revokeInvite(client: SupabaseClient<Database>) {
  const { error } = await client.rpc("revoke_household_invite");
  return error ? failure(error) : { ok: true } as const;
}

export async function loadMoreRecords(client: SupabaseClient<Database>, householdId: string, cursor: ChoreRecord, limit = 50) {
  const cursorFilter = `and(completed_at.eq.${cursor.completedAt},id.lt.${cursor.id}),completed_at.lt.${cursor.completedAt}`;
  const { data, error } = await client.from("chore_records")
    .select("id, chore_id, chore_name_snapshot, chore_category_snapshot, total_points_snapshot, completed_at")
    .eq("household_id", householdId).or(cursorFilter).order("completed_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
  if (error) return { ok: false, message: error.message } as const;
  const page = data.slice(0, limit);
  const participants = page.length
    ? await client.from("chore_record_members").select("record_id, household_member_id, points_snapshot").in("record_id", page.map((record) => record.id))
    : { data: [], error: null };
  if (participants.error) return { ok: false, message: participants.error.message } as const;
  return {
    ok: true,
    hasMore: data.length > limit,
    records: page.map((record): ChoreRecord => ({
      id: record.id, choreId: record.chore_id, choreName: record.chore_name_snapshot, choreCategory: record.chore_category_snapshot,
      totalPoints: Number(record.total_points_snapshot), completedAt: record.completed_at,
      members: participants.data.filter((item) => item.record_id === record.id).map((item) => ({ memberId: item.household_member_id, points: Number(item.points_snapshot) })),
    })),
  } as const;
}

export function parseChoreIcon(value: string): ChoreIcon {
  return (["kitchen", "clean", "laundry", "trash", "tidy", "water"] as string[]).includes(value) ? value as ChoreIcon : "tidy";
}
