"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authError } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) return setError(authError(error.message));
    router.push("/library");
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>تسجيل الدخول</h2>
      <label htmlFor="email">الإيميل</label>
      <input id="email" className="field" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <label htmlFor="password">كلمة المرور</label>
      <input id="password" className="field" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn" disabled={busy}>{busy ? "جاري الدخول..." : "✦ دخول"}</button>
        <Link href="/forgot" className="btn ghost">نسيت كلمة المرور؟</Link>
      </div>
      <p className="muted">ما عندك حساب؟ <Link href="/signup" style={{ color: "var(--accent)" }}>أنشئ حساب</Link></p>
    </form>
  );
}
