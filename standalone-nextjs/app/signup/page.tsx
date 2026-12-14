"use client";

import Link from "next/link";
import { useState } from "react";
import { authError } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("كلمة المرور لازم تكون 8 أحرف على الأقل");
    setBusy(true);
    const { data, error } = await supabaseBrowser().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim() },
        emailRedirectTo: `${window.location.origin}/library`,
      },
    });
    setBusy(false);
    if (error) return setError(authError(error.message));
    if (data.user && data.user.identities?.length === 0) return setError("هذا الإيميل مسجّل من قبل، سجّل دخولك");
    setSent(true);
  }

  if (sent) {
    return (
      <div className="card" style={{ textAlign: "center" }}>
        <h2>📩 تحقق من إيميلك</h2>
        <p>أرسلنا رابط تفعيل إلى <b dir="ltr">{email}</b>. افتح الرسالة واضغط الرابط عشان يتفعّل حسابك.</p>
        <p className="muted">ما لقيتها؟ شيّك مجلد الرسائل غير المرغوبة (Spam).</p>
      </div>
    );
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>إنشاء حساب</h2>
      <label htmlFor="name">اسمك</label>
      <input id="name" className="field" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
      <label htmlFor="email">الإيميل</label>
      <input id="email" className="field" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <label htmlFor="password">كلمة المرور (8 أحرف على الأقل)</label>
      <input id="password" className="field" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn" disabled={busy}>{busy ? "جاري الإنشاء..." : "✦ إنشاء الحساب"}</button>
        <Link href="/login" className="btn ghost">عندي حساب</Link>
      </div>
    </form>
  );
}
