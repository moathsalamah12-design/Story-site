import { getEffectivePlan } from "@/lib/billing";
import { errorResponse, requireUser, riyadhDate } from "@/lib/server";

/** الباقة الحالية + استخدام اليوم + آخر الطلبات */
export async function POST(req: Request) {
  try {
    const { db, user } = await requireUser(req);
    const { plan, periodEnd } = await getEffectivePlan(db, user.id);
    const [{ data: usage }, { data: orders }] = await Promise.all([
      db.from("usage_daily").select("downloads").eq("user_id", user.id).eq("day", riyadhDate()).maybeSingle(),
      db.from("orders")
        .select("id,plan,amount,status,created_at,paid_at")
        .eq("user_id", user.id)
        .neq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    return Response.json({
      plan: plan.id,
      periodEnd,
      downloadsToday: usage?.downloads ?? 0,
      orders: orders ?? [],
    });
  } catch (e) {
    return errorResponse(e);
  }
}
