import { verifyAndFulfill } from "@/lib/billing";
import { errorResponse, HttpError, requireUser } from "@/lib/server";

/** صفحة الرجوع من الدفع تستدعي هذا للتحقق الفوري (الـ Webhook يغطي لو سكّر المستخدم الصفحة) */
export async function POST(req: Request) {
  try {
    const { user } = await requireUser(req);
    const body = await req.json().catch(() => ({}));
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) throw new HttpError(400, "رقم العملية مفقود");

    const result = await verifyAndFulfill(id);
    if (result.userId && result.userId !== user.id) throw new HttpError(403, "هذي العملية لحساب ثاني");
    if (!result.ok) return Response.json({ ok: false, message: result.reason });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
