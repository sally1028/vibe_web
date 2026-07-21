"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function messagePath(message: string) {
  return `/onboarding?error=${encodeURIComponent(message)}`;
}

export async function saveProfile(formData: FormData) {
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!displayName || displayName.length > 30) redirect(messagePath("显示名称需为 1—30 个字符"));
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login?error=session_expired");
  const { error } = await supabase.from("profiles").insert({ id: userId, display_name: displayName });
  if (error) redirect(messagePath("保存名称失败，请重试"));
  redirect("/onboarding");
}

export async function createHousehold(formData: FormData) {
  const householdName = String(formData.get("householdName") ?? "").trim();
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_household", { household_name: householdName });
  if (error) redirect(messagePath("创建家庭失败，请检查名称后重试"));
  redirect("/");
}

export async function joinHousehold(formData: FormData) {
  const inviteCode = String(formData.get("inviteCode") ?? "").trim().toUpperCase();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_household", { invite_code: inviteCode });
  if (error?.message.includes("too_many_attempts")) redirect(messagePath("尝试次数过多，请 15 分钟后再试"));
  if (error || !data) redirect(messagePath("邀请码无效、已过期或家庭已满员"));
  redirect("/");
}
