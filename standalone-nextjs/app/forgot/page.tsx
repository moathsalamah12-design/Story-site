"use client";

import { useState } from "react";
import { authError } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset`,
    });
    setBusy(false);
    if (error) return setError(authError(error.message));
    setSent(true);
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>استعادة كلمة المرور</h2>
      <p className="muted">اكتب إيميلك، ونرسل لك رابط تعيّن فيه كلمة مرور جديدة.</p>
      <label htmlFor="email">الإيميل</label>
      <input id="email" className="field" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
      {error && <p className="error">{error}</p>}
      {sent && <p className="success">📩 إذا كان الإيميل مسجّل، وصلتك رسالة فيها الرابط. شيّك أيضًا مجلد Spam.</p>}
      <div className="actions">
        <button className="btn" disabled={busy}>{busy ? "جاري الإرسال..." : sent ? "أعد الإرسال" : "📩 أرسل الرابط"}</button>
      </div>
    </form>
  );
}
