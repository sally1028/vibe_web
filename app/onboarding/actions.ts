"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function messagePath(message: string) {
  return `/onboarding?error=${encodeURIComponent(message)}`;
}

function validDisplayName(value: unknown) {
  const displayName = typeof value === "string" ? value.trim() : "";
  return displayName && displayName.length <= 30 ? displayName : null;
}

export async function ensureProfile(): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = await createClient();
  const [{ data: claimsData }, { data: userData }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.auth.getUser(),
  ]);
  const userId = claimsData?.claims?.sub;
  const displayName = validDisplayName(userData.user?.user_metadata.display_name);
  if (!userId) return { ok: false, message: "登录状态已失效，请重新登录。" };
  if (!displayName) return { ok: false, message: "找不到注册时的显示名称，请重新注册。" };
  const { error } = await supabase.from("profiles").insert({ id: userId, display_name: displayName });
  if (error && error.code !== "23505") return { ok: false, message: "创建个人资料失败，请重试。" };
  return { ok: true };
}

export async function saveProfile(formData: FormData) {
  const displayName = validDisplayName(formData.get("displayName"));
  if (!displayName) redirect(messagePath("显示名称需为 1–30 个字符"));
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login?error=session_expired");
  const { error } = await supabase.from("profiles").insert({ id: userId, display_name: displayName });
  if (error && error.code !== "23505") redirect(messagePath("保存名称失败，请重试"));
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
