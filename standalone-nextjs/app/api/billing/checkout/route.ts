import { supabaseAdmin } from "@/lib/admin";
import { getEffectivePlan } from "@/lib/billing";
import { isPaidPlan, PLAN_RANK, PLANS } from "@/lib/plans";
import { errorResponse, HttpError, requireUser } from "@/lib/server";

/** ينشئ طلب دفع جديد ويرجع بيانات نموذج Moyasar. السعر يُحدد هنا في الخادم فقط. */
export async function POST(req: Request) {
  try {
    const { db, user } = await requireUser(req);
    const body: { plan?: unknown } = await req.json().catch(() => ({}));
    const planId = body.plan;
    if (!isPaidPlan(planId)) throw new HttpError(400, "باقة غير صالحة");
    const plan = PLANS[planId];

    const publishableKey = process.env.NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY;
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
    if (!publishableKey || !process.env.MOYASAR_SECRET_KEY) {
      throw new HttpError(503, "الدفع غير مفعّل بعد في إعدادات الموقع");
    }

    // ما نسمح بالنزول لباقة أقل وهي شغالة (عشان ما يضيع على المستخدم باقي مدته)
    const current = await getEffectivePlan(db, user.id);
    if (PLAN_RANK[current.plan.id] > PLAN_RANK[plan.id]) {
      throw new HttpError(409, `عندك ${current.plan.name} فعّالة لين نهاية مدتها، وتقدر تغيّر بعدها.`);
    }

    const { data: order, error } = await supabaseAdmin()
      .from("orders")
      .insert({
        user_id: user.id,
        plan: plan.id,
        amount: plan.priceHalalas,
        currency: "SAR",
        period_days: plan.periodDays,
      })
      .select("id")
      .single();
    if (error || !order) throw new Error("تعذّر إنشاء طلب الدفع");

    return Response.json({
      orderId: order.id,
      amount: plan.priceHalalas,
      currency: "SAR",
      description: `${plan.name} — ${plan.periodDays} يوم`,
      publishableKey,
      callbackUrl: `${siteUrl}/billing/callback`,
      metadata: { order_id: order.id },
      methods: (process.env.NEXT_PUBLIC_MOYASAR_METHODS || "creditcard").split(",").map((m) => m.trim()),
      upgrade: current.plan.id !== "free" && current.plan.id !== plan.id,
      renew: current.plan.id === plan.id,
      currentPeriodEnd: current.periodEnd,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
