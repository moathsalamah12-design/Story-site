"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase";

type Book = { id: string; title: string; summary: string; genre: string; status: string; chapter_count: number; created_at: string };

const PLAN_NAMES: Record<string, string> = { free: "المجانية", plus: "بلس", pro: "برو" };

export default function Library() {
  const router = useRouter();
  const session = useSession();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [profile, setProfile] = useState<{ display_name: string; plan: string } | null>(null);

  useEffect(() => {
    if (session === null) router.push("/login");
    if (!session) return;
    const sb = supabaseBrowser();
    sb.from("books")
      .select("id,title,summary,genre,status,chapter_count,created_at")
      .order("created_at", { ascending: false })
      .then(({ data }) => setBooks((data as Book[]) ?? []));
    sb.from("profiles").select("display_name,plan").single().then(({ data }) => setProfile(data));
  }, [session, router]);

  return (
    <>
      <div className="card">
        <h2>مرحبًا{profile?.display_name ? ` ${profile.display_name}` : ""} 👋</h2>
        <p className="muted" style={{ margin: 0 }}>باقتك: {PLAN_NAMES[profile?.plan ?? "free"]}</p>
      </div>
      {books === null ? (
        <p className="muted">جاري التحميل...</p>
      ) : books.length === 0 ? (
        <div className="card" style={{ textAlign: "center" }}>
          <p>مكتبتك فاضية. ابدأ أول كتاب لك!</p>
          <Link href="/new" className="btn">✦ قصة جديدة</Link>
        </div>
      ) : (
        <div className="list">
          {books.map((b) => (
            <Link key={b.id} href={`/book/${b.id}`} className="card" style={{ display: "block", margin: 0 }}>
              <h3 style={{ marginBottom: 6 }}>{b.title || "بدون عنوان"}</h3>
              <p className="muted" style={{ margin: "0 0 6px" }}>
                {b.genre ? `${b.genre} · ` : ""}{b.chapter_count} فصول · {new Date(b.created_at).toLocaleDateString("ar-SA")}
                {b.status === "writing" ? " · ✍️ لم يكتمل" : ""}
              </p>
              <p style={{ margin: 0 }}>{b.summary}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
