import { isLiveKey, safeEqual, verifyAndFulfill } from "@/lib/billing";

/**
 * إشعارات Moyasar (Webhook). العنوان: https://موقعك/api/billing/webhook
 * - نتحقق من secret_token (نفس القيمة اللي حطيتها في لوحة Moyasar).
 * - ما نصدّق بيانات الإشعار: نجيب العملية من Moyasar بالمفتاح السري ونتحقق منها.
 * - التفعيل ما يتكرر حتى لو وصل الإشعار أكثر من مرة.
 */
export async function POST(req: Request) {
  const secret = process.env.MOYASAR_WEBHOOK_SECRET;
  if (!secret) return new Response("webhook not configured", { status: 503 });

  let event: { type?: string; secret_token?: string; live?: boolean; data?: { id?: string; verification_code?: string } };
  try {
    event = await req.json();
  } catch {
    return new Response("bad json", { status: 400 });
  }

  if (typeof event.secret_token !== "string" || !safeEqual(event.secret_token, secret)) {
    return new Response("unauthorized", { status: 401 });
  }
  // إشعار تجريبي لمفتاح حقيقي (أو العكس) نتجاهله
  if (typeof event.live === "boolean" && event.live !== isLiveKey()) {
    return Response.json({ ignored: "mode mismatch" });
  }

  // تأكيد الـ Webhook: الرمز يظهر في سجلات Vercel (Logs)
  if (event.type === "webhook_verification") {
    console.log("Moyasar webhook verification code:", event.data?.verification_code);
    return Response.json({ ok: true });
  }

  const handled = ["payment_paid", "payment_captured", "payment_refunded", "payment_voided"];
  const paymentId = event.data?.id;
  if (!event.type || !handled.includes(event.type) || !paymentId) {
    return Response.json({ ignored: event.type ?? "unknown" });
  }

  try {
    const result = await verifyAndFulfill(paymentId);
    return Response.json({ ok: result.ok });
  } catch (e) {
    console.error("Webhook processing failed", e);
    // نرجع 500 عشان Moyasar يعيد المحاولة لاحقًا
    return new Response("processing failed", { status: 500 });
  }
}
