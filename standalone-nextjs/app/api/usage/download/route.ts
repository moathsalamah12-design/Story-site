import { supabaseAdmin } from "@/lib/admin";
import { getEffectivePlan } from "@/lib/billing";
import { errorResponse, HttpError, requireUser, riyadhDate } from "@/lib/server";

/** يسجّل تحميل كتاب ويتأكد من حد الباقة */
export async function POST(req: Request) {
  try {
    const { db, user } = await requireUser(req);
    const { plan } = await getEffectivePlan(db, user.id);
    if (plan.downloadsPerDay === null) return Response.json({ ok: true });

    const { data: allowed, error } = await supabaseAdmin().rpc("use_download", {
      p_user: user.id,
      p_day: riyadhDate(),
      p_limit: plan.downloadsPerDay,
    });
    if (error) throw new Error("تعذّر تسجيل التحميل");
    if (!allowed) {
      throw new HttpError(
        429,
        `الباقة المجانية تسمح بـ${plan.downloadsPerDay} تحميل في اليوم. اشترك في باقة النشر للتحميل غير المحدود.`,
      );
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
