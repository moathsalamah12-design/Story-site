"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabaseBrowser } from "./supabase";

/** الجلسة الحالية: undefined = جاري التحميل، null = غير مسجّل */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const sb = supabaseBrowser();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export async function apiPost<T>(path: string, body: unknown = {}): Promise<T> {
  const { data } = await supabaseBrowser().auth.getSession();
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "حدث خطأ، جرّب مرة ثانية");
  return json as T;
}

/** يحوّل رسائل Supabase الإنجليزية إلى العربية */
export function authError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "الإيميل أو كلمة المرور غير صحيحة";
  if (m.includes("email not confirmed")) return "لازم تفعّل حسابك من الرسالة اللي وصلت إيميلك أولًا";
  if (m.includes("already registered")) return "هذا الإيميل مسجّل من قبل، سجّل دخولك";
  if (m.includes("password should be")) return "كلمة المرور قصيرة، استخدم 8 أحرف على الأقل";
  if (m.includes("rate limit")) return "محاولات كثيرة، انتظر قليلًا ثم جرّب";
  if (m.includes("same password")) return "كلمة المرور الجديدة لازم تختلف عن القديمة";
  return message;
}
