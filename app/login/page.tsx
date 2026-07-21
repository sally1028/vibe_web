import { redirect } from "next/navigation";
import { sendMagicLink } from "@/app/login/actions";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/config";

const errorMessages: Record<string, string> = {
  missing_code: "登录链接不完整，请重新发送。",
  expired_link: "登录链接已过期或已使用，请重新发送。",
  invalid_email: "请输入有效邮箱。",
  send_failed: "邮件发送失败，请稍后重试。",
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
  const sent = params.sent === "1";
  const error = typeof params.error === "string" ? errorMessages[params.error] : null;
  const email = typeof params.email === "string" ? params.email : "";

  return (
    <main className="auth-stage">
      <section className="auth-card">
        <p className="section-kicker">一起做家务</p>
        <h1>{sent ? "邮件已发送" : "登录家庭空间"}</h1>
        {sent ? (
          <div className="auth-message">
            <p>登录链接已发送至 <strong>{email}</strong>。</p>
            <p>请在当前浏览器打开邮件链接。链接失效后可在这里重新发送。</p>
            <a className="secondary-button" href="/login">返回登录</a>
          </div>
        ) : (
          <form action={sendMagicLink} className="auth-form">
            <p>输入邮箱，我们会发送一次性登录链接。</p>
            <label><span>邮箱</span><input type="email" name="email" autoComplete="email" required placeholder="name@example.com" /></label>
            {!configured && <p className="config-notice" role="status">请先按 <code>.env.example</code> 创建并填写 <code>.env.local</code>，然后重启开发服务。</p>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-button" type="submit" disabled={!configured}>发送登录链接</button>
          </form>
        )}
      </section>
    </main>
  );
}
