"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/client";
import { supabaseBrowser } from "@/lib/supabase";

export default function Header() {
  const session = useSession();
  const router = useRouter();
  const [theme, setTheme] = useState("night");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme ?? "night");
  }, []);

  function toggleTheme() {
    const next = theme === "night" ? "day" : "night";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
    setTheme(next);
  }

  async function logout() {
    await supabaseBrowser().auth.signOut();
    router.push("/");
  }

  return (
    <header className="header">
      <Link href="/" className="logo">📚 موقع قصص</Link>
      <nav className="nav">
        {session ? (
          <>
            <Link href="/new" className="btn">✦ قصة جديدة</Link>
            <Link href="/library" className="btn ghost">مكتبتي</Link>
            <Link href="/billing" className="btn ghost">اشتراكي</Link>
            <button className="btn ghost" onClick={logout}>خروج</button>
          </>
        ) : session === null ? (
          <>
            <Link href="/pricing" className="btn ghost">الباقات</Link>
            <Link href="/login" className="btn ghost">دخول</Link>
            <Link href="/signup" className="btn">✦ حساب جديد</Link>
          </>
        ) : null}
        <button className="btn ghost icon" onClick={toggleTheme} aria-label="تبديل الوضع">
          {theme === "night" ? "☀️" : "🌙"}
        </button>
      </nav>
    </header>
  );
}
