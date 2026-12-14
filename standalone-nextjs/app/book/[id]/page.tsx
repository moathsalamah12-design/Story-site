"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiPost, useSession } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase";

type Book = {
  id: string; title: string; summary: string; genre: string; language: string; status: string;
  characters: { name: string; role: string; description: string }[];
  min_words?: number; max_words?: number;
};
type Chapter = { idx: number; title: string; content: string };

export default function BookPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const session = useSession();
  const [book, setBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const stopRef = useRef(false);
  const startedRef = useRef(false);

  const load = useCallback(async () => {
    const sb = supabaseBrowser();
    const [{ data: b }, { data: c }] = await Promise.all([
      sb.from("books").select("id,title,summary,genre,language,status,characters,min_words,max_words").eq("id", id).maybeSingle(),
      sb.from("chapters").select("idx,title,content").eq("book_id", id).order("idx"),
    ]);
    if (!b) setNotFound(true);
    setBook(b as Book | null);
    setChapters((c as Chapter[]) ?? []);
    return { book: b as Book | null, chapters: (c as Chapter[]) ?? [] };
  }, [id]);

  const writeAll = useCallback(async () => {
    setError("");
    setWriting(true);
    stopRef.current = false;
    try {
      while (!stopRef.current) {
        const res = await apiPost<{ done: boolean }>(`/api/books/${id}/chapter`);
        await load();
        if (res.done) break;
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setWriting(false);
  }, [id, load]);

  useEffect(() => {
    if (session === null) router.push("/login");
    if (!session) return;
    load().then(({ book }) => {
      // يبدأ الكتابة تلقائيًا أول مرة إذا الكتاب لسا ما اكتمل
      if (book?.status === "writing" && !startedRef.current) {
        startedRef.current = true;
        writeAll();
      }
    });
  }, [session, router, load, writeAll]);

  async function download() {
    if (!book) return;
    setError("");
    try {
      await apiPost("/api/usage/download");
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    const text = [
      book.title, "", book.summary, "",
      ...chapters.filter((c) => c.content).flatMap((c) => [`الفصل ${c.idx}: ${c.title}`, "", c.content, "", ""]),
      "—", "موقع قصص · تطوير: معاذ سلامه",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${book.title || "قصة"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove() {
    if (!confirm("متأكد تبي تحذف الكتاب؟ ما تقدر ترجعه بعدين.")) return;
    stopRef.current = true;
    await supabaseBrowser().from("books").delete().eq("id", id);
    router.push("/library");
  }

  if (notFound) return <div className="card"><h2>الكتاب غير موجود</h2></div>;
  if (!book) return <p className="muted">جاري التحميل...</p>;

  const done = chapters.filter((c) => c.content.trim()).length;
  const total = chapters.length || 1;
  const en = book.language === "en";
  const words = chapters.reduce(
    (sum, c) => sum + c.content.trim().split(/\s+/).filter(Boolean).length, 0);

  return (
    <article dir={en ? "ltr" : "rtl"}>
      <div className="card">
        <h1>{book.title}</h1>
        <p>{book.summary}</p>
        {book.characters?.length > 0 && (
          <>
            <h3>{en ? "Characters" : "الشخصيات"}</h3>
            <ul>
              {book.characters.map((c) => (
                <li key={c.name}><b>{c.name}</b> — {c.role}{c.description ? `: ${c.description}` : ""}</li>
              ))}
            </ul>
          </>
        )}

        <p className="muted" dir="rtl">
          {words.toLocaleString("ar-EG")} كلمة{book.min_words ? ` من هدف ${book.min_words.toLocaleString("ar-EG")} – ${(book.max_words ?? 0).toLocaleString("ar-EG")}` : ""}
        </p>
        {book.status === "writing" && (
          <div dir="rtl">
            <div className="progress"><div style={{ width: `${(done / total) * 100}%` }} /></div>
            <p className="muted">
              {writing ? `✍️ جاري كتابة الفصل ${done + 1} من ${total}... (الفصل الطويل قد ياخذ دقائق، خلّ الصفحة مفتوحة)` : `اكتمل ${done} من ${total} فصول`}
            </p>
          </div>
        )}
        {error && <p className="error" dir="rtl">{error}</p>}

        <div className="actions" dir="rtl">
          {book.status === "writing" &&
            (writing ? (
              <button className="btn ghost" onClick={() => (stopRef.current = true)}>⏸ إيقاف بعد هذا الفصل</button>
            ) : (
              <button className="btn" onClick={writeAll}>▶ أكمل الكتابة</button>
            ))}
          <button className="btn ghost" onClick={download} disabled={done === 0}>⬇ تحميل نص</button>
          <button className="btn danger" onClick={remove}>🗑 حذف</button>
        </div>
      </div>

      {chapters.filter((c) => c.content.trim()).map((c) => (
        <section key={c.idx} className="card">
          <h2 className="chapter-title">{en ? `Chapter ${c.idx}` : `الفصل ${c.idx}`}: {c.title}</h2>
          <div className="chapter">{c.content}</div>
        </section>
      ))}
    </article>
  );
}
