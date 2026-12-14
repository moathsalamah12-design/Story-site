import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

let browserClient: SupabaseClient | null = null;

/** عميل المتصفح: يحفظ الجلسة ويتعامل مع روابط التفعيل واستعادة كلمة المرور */
export function supabaseBrowser(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(url, anon, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return browserClient;
}

/** عميل الخادم: يعمل بصلاحيات المستخدم نفسه (التوكن) فتنطبق عليه قواعد الحماية */
export function supabaseForToken(token: string): SupabaseClient {
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export function configMissing(): boolean {
  return !url || !anon;
}
