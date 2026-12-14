"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/client";

const QUOTES = [
  "كل كتاب عظيم بدأ بفكرة صغيرة تجرأ أحدهم على كتابتها.",
  "في رأسك حكاية تنتظر من يفتح لها الباب.",
  "الكلمات بحر، وأنت اليوم قائد السفينة.",
  "اكتب الفكرة، ودع الحكاية تجد طريقها.",
  "بين السطور عوالم لم يزرها أحد بعد.",
];

export default function Home() {
  const session = useSession();
  const [quote, setQuote] = useState("");
  useEffect(() => setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)]), []);

  return (
    <div className="hero">
      <h1>حوّل فكرتك إلى كتاب كامل</h1>
      <p className="muted">اكتب فكرة قصتك، واختر نوعها وجمهورها، والموقع يكتب لك كتابًا بفصوله وشخصياته.</p>
      <p className="quote">{quote}</p>
      <div className="actions" style={{ justifyContent: "center" }}>
        {session ? (
          <>
            <Link href="/new" className="btn big">✦ ابدأ قصة جديدة</Link>
            <Link href="/library" className="btn ghost big">مكتبتي</Link>
          </>
        ) : (
          <>
            <Link href="/signup" className="btn big">✦ أنشئ حسابك</Link>
            <Link href="/login" className="btn ghost big">عندي حساب</Link>
          </>
        )}
      </div>
    </div>
  );
}
