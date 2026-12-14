import "server-only";
import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "./admin";
import { PLANS, type PlanId, type PlanInfo } from "./plans";

const MOYASAR_API = process.env.MOYASAR_API_BASE || "https://api.moyasar.com/v1";

export type MoyasarPayment = {
  id: string;
  status: string; // initiated | paid | failed | authorized | captured | refunded | voided | verified
  amount: number;
  currency: string;
  metadata?: Record<string, string> | null;
};

/** يجيب العملية من Moyasar مباشرة بالمفتاح السري — هذا هو المصدر الموثوق الوحيد */
export async function fetchMoyasarPayment(id: string): Promise<MoyasarPayment> {
  const key = process.env.MOYASAR_SECRET_KEY;
  if (!key) throw new Error("MOYASAR_SECRET_KEY غير موجود في الإعدادات");
  if (!/^[A-Za-z0-9_-]{8,100}$/.test(id)) throw new Error("رقم عملية غير صالح");
  const res = await fetch(`${MOYASAR_API}/payments/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`تعذّر التحقق من العملية عند Moyasar (${res.status})`);
  return (await res.json()) as MoyasarPayment;
}

export type VerifyResult =
  | { ok: true; orderId: string; userId: string; activated: boolean }
  | { ok: false; reason: string; userId?: string };

/**
 * يتحقق من عملية دفع ويفعّل الاشتراك. يُستدعى من صفحة الرجوع ومن الـ Webhook،
 * وتكراره آمن (التفعيل يصير مرة وحدة فقط).
 */
export async function verifyAndFulfill(paymentId: string): Promise<VerifyResult> {
  const payment = await fetchMoyasarPayment(paymentId);
  const orderId = payment.metadata?.order_id;
  if (!orderId) return { ok: false, reason: "العملية ما تخص هذا الموقع" };

  const db = supabaseAdmin();
  const { data: order } = await db.from("orders").select("*").eq("id", orderId).maybeSingle();
  if (!order) return { ok: false, reason: "الطلب غير موجود" };

  // نقارن بالقيم المحفوظة عندنا، مو باللي أرسله المتصفح
  if (payment.amount !== order.amount || payment.currency !== order.currency) {
    console.error("Amount mismatch", { paymentId, orderId, paid: payment.amount, expected: order.amount });
    return { ok: false, reason: "المبلغ المدفوع لا يطابق سعر الباقة", userId: order.user_id };
  }
  if (order.status !== "pending" && order.payment_id && order.payment_id !== payment.id) {
    // نفس الطلب انخصم مرتين — يحتاج استرداد يدوي من لوحة Moyasar
    console.error("Order already settled by another payment", { orderId, first: order.payment_id, second: payment.id });
    return { ok: false, reason: "هذا الطلب مدفوع من قبل بعملية ثانية، تواصل معنا للاسترداد", userId: order.user_id };
  }

  if (payment.status === "paid" || payment.status === "captured") {
    const { data: activated, error } = await db.rpc("fulfill_order", { p_order: orderId, p_payment: payment.id });
    if (error) throw new Error("تعذّر تفعيل الاشتراك: " + error.message);
    return { ok: true, orderId, userId: order.user_id, activated: Boolean(activated) };
  }

  // العملية الفاشلة ما تغيّر الطلب، فيقدر المستخدم يعيد المحاولة على نفس الطلب
  if (payment.status === "refunded" || payment.status === "voided") {
    await db.rpc("refund_order", { p_payment: payment.id });
  }
  return { ok: false, reason: paymentStatusMessage(payment.status), userId: order.user_id };
}

function paymentStatusMessage(status: string): string {
  switch (status) {
    case "failed":
      return "فشلت عملية الدفع، ما انخصم منك شي. جرّب مرة ثانية أو استخدم بطاقة ثانية.";
    case "initiated":
      return "العملية لسا ما اكتملت.";
    case "refunded":
    case "voided":
      return "تم استرداد هذي العملية.";
    default:
      return `حالة العملية: ${status}`;
  }
}

/** الباقة الفعلية للمستخدم الآن (المنتهية تُعامل كمجانية) */
export async function getEffectivePlan(
  db: SupabaseClient,
  userId: string,
): Promise<{ plan: PlanInfo; periodEnd: string | null }> {
  const { data } = await db
    .from("subscriptions")
    .select("plan,status,current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (data && data.status === "active" && new Date(data.current_period_end).getTime() > Date.now()) {
    return { plan: PLANS[data.plan as PlanId] ?? PLANS.free, periodEnd: data.current_period_end };
  }
  return { plan: PLANS.free, periodEnd: null };
}

/** مقارنة آمنة للنصوص السرية */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function isLiveKey(): boolean {
  return (process.env.MOYASAR_SECRET_KEY ?? "").startsWith("sk_live_");
}
