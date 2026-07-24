import { redirect } from "next/navigation";
import { updatePassword } from "@/app/login/actions";
import { createClient } from "@/lib/supabase/server";

const errors: Record<string, string> = { weak_password: "密码至少需要 8 个字符。", password_mismatch: "两次输入的密码不一致。", update_failed: "更新密码失败，请重新申请重置邮件。" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/forgot-password");
  const params = await searchParams;
  return <main className="auth-stage"><section className="auth-card"><p className="section-kicker">设置新密码</p><h1>重置密码</h1><form action={updatePassword} className="auth-form"><p>设置完成后需要使用新密码重新登录。</p><label><span>新密码</span><input type="password" name="password" autoComplete="new-password" minLength={8} required autoFocus /></label><label><span>确认新密码</span><input type="password" name="passwordConfirmation" autoComplete="new-password" minLength={8} required /></label>{params.error && <p className="form-error" role="alert">{errors[params.error] ?? "更新失败，请重试。"}</p>}<button className="primary-button" type="submit">更新密码</button></form></section></main>;
}
