"use client";

import { FormEvent, useMemo, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

const errors: Record<string, string> = {
  invalid_email: "请输入有效邮箱。",
  recovery_link_invalid: "重置链接已失效，或未在发起请求的同一浏览器中打开。请在当前浏览器重新发送邮件，再在同一浏览器打开链接。",
};

export default function ForgotPasswordPage() {
  const client = useMemo(() => createClient(), []);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const search = useSyncExternalStore(
    () => () => undefined,
    () => window.location.search,
    () => "",
  );
  const recoveryError = errors[new URLSearchParams(search).get("error") ?? ""];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (!email.trim()) return setError(errors.invalid_email);
    setPending(true);
    setError(null);
    const { error: resetError } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    setPending(false);
    if (resetError) return setError("发送失败，请稍后重试。");
    setSent(true);
  };

  return <main className="auth-stage"><section className="auth-card"><p className="section-kicker">找回访问权限</p><h1>{sent ? "重置邮件已发送" : "忘记密码"}</h1>{sent ? <div className="auth-message"><p>如果该邮箱已注册，重置链接已发送至 <strong>{email}</strong>。</p><p>请在当前浏览器打开邮件链接，然后设置新密码。</p><a className="secondary-button" href="/login">返回登录</a></div> : <form onSubmit={submit} className="auth-form"><p>输入注册邮箱，我们会发送一次性密码重置链接。</p><label><span>邮箱</span><input type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required placeholder="name@example.com" autoFocus /></label>{(error ?? (submitted ? null : recoveryError)) && <p className="form-error" role="alert">{error ?? recoveryError}</p>}<button className="primary-button" type="submit" disabled={pending}>{pending ? "发送中…" : "发送重置邮件"}</button><a className="text-button" href="/login">返回登录</a></form>}</section></main>;
}
