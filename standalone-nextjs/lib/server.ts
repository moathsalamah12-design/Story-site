import { supabaseForToken } from "./supabase";

export const PLAN_LIMITS: Record<string, number> = { free: 3, plus: 15, pro: 35 };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** يتحقق من المستخدم من خلال التوكن المرسل في الطلب */
export async function requireUser(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) throw new HttpError(401, "سجّل دخولك أولًا");
  const db = supabaseForToken(token);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "انتهت الجلسة، سجّل دخولك من جديد");
  return { db, user: data.user };
}

/** بداية اليوم بتوقيت الرياض (UTC+3) */
export function riyadhDayStart(): Date {
  const now = Date.now();
  const offset = 3 * 60 * 60 * 1000;
  const local = new Date(now + offset);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - offset);
}

export function errorResponse(e: unknown) {
  const status = e instanceof HttpError ? e.status : 500;
  const message = e instanceof Error ? e.message : "حدث خطأ غير متوقع";
  return Response.json({ error: message }, { status });
}
