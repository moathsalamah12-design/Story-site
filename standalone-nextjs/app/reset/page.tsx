"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authError, useSession } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase";

export default function Reset() {
  const router = useRouter();
  const session = useSession();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("كلمة المرور لازم تكون 8 أحرف على الأقل");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(authError(error.message));
    router.push("/library");
  }

  if (session === undefined) return <p className="muted">جاري التحميل...</p>;
  if (session === null) {
    return (
      <div className="card">
        <h2>الرابط غير صالح</h2>
        <p className="muted">الرابط انتهى أو استُخدم من قبل. اطلب رابطًا جديدًا من صفحة "نسيت كلمة المرور".</p>
      </div>
    );
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>كلمة مرور جديدة</h2>
      <label htmlFor="password">كلمة المرور الجديدة (8 أحرف على الأقل)</label>
      <input id="password" className="field" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn" disabled={busy}>{busy ? "جاري الحفظ..." : "✦ احفظ كلمة المرور"}</button>
      </div>
    </form>
  );
}
