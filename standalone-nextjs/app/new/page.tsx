"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiPost, useSession } from "@/lib/client";

const GENRES = ["مغامرة", "خيال", "غموض", "رعب", "رومانسي", "خيال علمي", "تاريخي", "أطفال", "دراما", "كوميدي"];
const AUDIENCES = ["أطفال", "يافعين", "كبار", "الجميع"];

export default function NewStory() {
  const router = useRouter();
  const session = useSession();
  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState("");
  const [audience, setAudience] = useState("");
  const [length, setLength] = useState("short");
  const [hero, setHero] = useState("");
  const [setting, setSetting] = useState("");
  const [language, setLanguage] = useState("ar");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session === null) router.push("/login");
  }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { id } = await apiPost<{ id: string }>("/api/books/plan", {
        idea, genre, audience, length, hero, setting, language,
      });
      router.push(`/book/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>✦ قصة جديدة</h2>
      <label htmlFor="idea">فكرة القصة</label>
      <textarea
        id="idea"
        className="field"
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        placeholder="مثال: صبي يكتشف أن البحر خلف بيته يخبئ مدينة كاملة تحت الماء..."
        required
        maxLength={2000}
      />
      <div className="row">
        <div>
          <label htmlFor="genre">النوع</label>
          <select id="genre" className="field" value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">اختر (اختياري)</option>
            {GENRES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="audience">الجمهور</label>
          <select id="audience" className="field" value={audience} onChange={(e) => setAudience(e.target.value)}>
            <option value="">اختر (اختياري)</option>
            {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="length">طول القصة</label>
          <select id="length" className="field" value={length} onChange={(e) => setLength(e.target.value)}>
            <option value="short">قصة قصيرة (15,000 – 35,000 كلمة)</option>
            <option value="medium">رواية متوسطة (35,000 – 55,000 كلمة)</option>
            <option value="long">رواية كاملة (55,000 – 150,000 كلمة)</option>
          </select>
        </div>
        <div>
          <label htmlFor="language">لغة القصة</label>
          <select id="language" className="field" value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>
      <label htmlFor="hero">أسماء الأبطال (اختياري)</label>
      <input id="hero" className="field" value={hero} onChange={(e) => setHero(e.target.value)} placeholder="اتركها فاضية ويختار الموقع أسماء مناسبة" maxLength={200} />
      <label htmlFor="setting">المكان والزمان (اختياري)</label>
      <input id="setting" className="field" value={setting} onChange={(e) => setSetting(e.target.value)} placeholder="مثال: قرية ساحلية في الثمانينات" maxLength={300} />
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn big" disabled={busy}>{busy ? "جاري التخطيط للكتاب..." : "✦ اصنع الكتاب"}</button>
      </div>
    </form>
  );
}
