"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ensureProfile } from "@/app/onboarding/actions";

export function ProfileBootstrap() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    void ensureProfile().then((result) => {
      if (!active) return;
      if (result.ok) router.refresh();
      else setError(result.message);
    });
    return () => { active = false; };
  }, [retry, router]);

  return <div className="auth-message"><p>{error ?? "正在创建你的个人资料…"}</p>{error && <button className="secondary-button" type="button" onClick={() => { setError(null); setRetry((value) => value + 1); }}>重试</button>}</div>;
}
