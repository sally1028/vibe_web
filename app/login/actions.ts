"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function loginPath(params: Record<string, string>) {
  return `/login?${new URLSearchParams(params).toString()}`;
}

async function requestOrigin() {
  const headerStore = await headers();
  return headerStore.get("origin") ?? "http://localhost:3000";
}

export async function signInWithPassword(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) redirect(loginPath({ error: "invalid_credentials" }));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(loginPath({ error: error.message.includes("Email not confirmed") ? "email_unconfirmed" : "invalid_credentials" }));
  redirect("/");
}

export async function signUpWithPassword(formData: FormData) {
  const displayName = String(formData.get("displayName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const passwordConfirmation = String(formData.get("passwordConfirmation") ?? "");
  if (!displayName || displayName.length > 30) redirect(loginPath({ mode: "register", error: "invalid_display_name" }));
  if (!email) redirect(loginPath({ mode: "register", error: "invalid_email" }));
  if (password.length < 8) redirect(loginPath({ mode: "register", error: "weak_password" }));
  if (password !== passwordConfirmation) redirect(loginPath({ mode: "register", error: "password_mismatch" }));

  const origin = await requestOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName },
      emailRedirectTo: `${origin}/auth/confirm-signup`,
    },
  });
  if (error) redirect(loginPath({ mode: "register", error: "registration_failed" }));
  redirect(loginPath({ mode: "register", sent: "confirmation", email }));
}

export async function sendPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/forgot-password?error=invalid_email");

  const origin = await requestOrigin();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/reset-password`,
  });
  redirect(`/forgot-password?sent=1&email=${encodeURIComponent(email)}`);
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const passwordConfirmation = String(formData.get("passwordConfirmation") ?? "");
  if (password.length < 8) redirect("/reset-password?error=weak_password");
  if (password !== passwordConfirmation) redirect("/reset-password?error=password_mismatch");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login?error=session_expired");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/reset-password?error=update_failed");
  await supabase.auth.signOut();
  redirect("/login?reset=1");
}
