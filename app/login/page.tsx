import { redirect } from "next/navigation";
import { signInWithPassword, signUpWithPassword } from "@/app/login/actions";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/config";

const errorMessages: Record<string, string> = {
  invalid_credentials: "邮箱或密码不正确。",
  email_unconfirmed: "请先在邮箱中确认注册，再使用密码登录。",
  invalid_email: "请输入有效邮箱。",
  invalid_display_name: "显示名称需为 1–30 个字符。",
  weak_password: "密码至少需要 8 个字符。",
  password_mismatch: "两次输入的密码不一致。",
  registration_failed: "注册失败，请检查邮箱后重试。",
  session_expired: "登录状态已失效，请重新登录。",
};

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const configured = hasSupabaseEnv();
  if (configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) redirect("/");
  }

  const params = await searchParams;
  const register = params.mode === "register";
  const error = typeof params.error === "string" ? errorMessages[params.error] : null;
  const email = typeof params.email === "string" ? params.email : "";
  const sent = params.sent === "confirmation";
  const reset = params.reset === "1";

  return (
    <main className="auth-stage">
      <section className="auth-card">
        <p className="section-kicker">一起做家务</p>
        <h1>{sent ? "确认邮件已发送" : register ? "创建账号" : "登录家庭空间"}</h1>
        {sent ? (
          <div className="auth-message">
            <p>确认链接已发送至 <strong>{email}</strong>。</p>
            <p>首次确认后，即可使用邮箱和密码登录；以后日常登录不再需要邮箱链接。</p>
            <a className="secondary-button" href="/login">返回登录</a>
          </div>
        ) : register ? (
          <form action={signUpWithPassword} className="auth-form">
            <p>注册后确认一次邮箱，即可创建或加入家庭。</p>
            <label><span>显示名称</span><input name="displayName" maxLength={30} autoComplete="nickname" required autoFocus /></label>
            <label><span>邮箱</span><input type="email" name="email" autoComplete="email" required placeholder="name@example.com" /></label>
            <label><span>密码</span><input type="password" name="password" autoComplete="new-password" minLength={8} required /></label>
            <label><span>确认密码</span><input type="password" name="passwordConfirmation" autoComplete="new-password" minLength={8} required /></label>
            {!configured && <p className="config-notice" role="status">请先按 <code>.env.example</code> 创建并填写 <code>.env.local</code>，然后重启开发服务。</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={!configured}>注册并发送确认邮件</button>
            <a className="text-button" href="/login">已有账号？去登录</a>
          </form>
        ) : (
          <form action={signInWithPassword} className="auth-form">
            <p>使用邮箱和密码登录你的家庭空间。</p>
            <label><span>邮箱</span><input type="email" name="email" autoComplete="email" required placeholder="name@example.com" autoFocus /></label>
            <label><span>密码</span><input type="password" name="password" autoComplete="current-password" required /></label>
            {!configured && <p className="config-notice" role="status">请先按 <code>.env.example</code> 创建并填写 <code>.env.local</code>，然后重启开发服务。</p>}
            {reset && <p className="auth-intro" role="status">密码已更新，请使用新密码登录。</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={!configured}>登录</button>
            <a className="text-button" href="/forgot-password">忘记密码？</a>
            <a className="text-button" href="/login?mode=register">没有账号？去注册</a>
          </form>
        )}
      </section>
    </main>
  );
}
