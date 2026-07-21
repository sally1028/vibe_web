import { redirect } from "next/navigation";
import { createHousehold, joinHousehold, saveProfile } from "@/app/onboarding/actions";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!hasSupabaseEnv()) redirect("/login");
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: profile }, { data: membership }] = await Promise.all([
    supabase.from("profiles").select("id, display_name").eq("id", userId).maybeSingle(),
    supabase.from("household_members").select("id").eq("user_id", userId).maybeSingle(),
  ]);
  if (membership) redirect("/");
  const { error } = await searchParams;

  return (
    <main className="auth-stage">
      <section className="auth-card onboarding-card">
        <p className="section-kicker">家庭初始化</p>
        {!profile ? (
          <>
            <h1>你希望怎样被称呼？</h1>
            <form action={saveProfile} className="auth-form">
              <label><span>显示名称</span><input name="displayName" maxLength={30} required autoFocus /></label>
              {error && <p className="form-error">{error}</p>}
              <button className="primary-button" type="submit">继续</button>
            </form>
          </>
        ) : (
          <>
            <h1>创建或加入家庭</h1>
            <p className="auth-intro">你好，{profile.display_name}。一个账号只能加入一个双人家庭。</p>
            {error && <p className="form-error">{error}</p>}
            <div className="onboarding-options">
              <form action={createHousehold} className="auth-form">
                <h2>创建家庭</h2>
                <label><span>家庭名称</span><input name="householdName" maxLength={40} required placeholder="例如：我们的家" /></label>
                <button className="primary-button" type="submit">创建并进入</button>
              </form>
              <form action={joinHousehold} className="auth-form">
                <h2>输入邀请码</h2>
                <label><span>六位邀请码</span><input name="inviteCode" minLength={6} maxLength={6} required autoCapitalize="characters" /></label>
                <button className="secondary-button" type="submit">加入家庭</button>
              </form>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
