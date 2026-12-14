"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiPost, useSession } from "@/lib/client";
import { formatSar, PLANS, type PlanId } from "@/lib/plans";

type Status = {
  plan: PlanId;
  periodEnd: string | null;
  downloadsToday: number;
  orders: { id: string; plan: PlanId; amount: number; status: string; created_at: string; paid_at: string | null }[];
};

const ORDER_STATUS: Record<string, string> = { paid: "مدفوع", failed: "فشل", refunded: "مسترد" };

export default function Billing() {
  const router = useRouter();
  const session = useSession();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session === null) router.push("/login");
    if (!session) return;
    apiPost<Status>("/api/billing/status").then(setStatus).catch((e) => setError((e as Error).message));
  }, [session, router]);

  if (error) return <div className="card"><p className="error">{error}</p></div>;
  if (!status) return <p className="muted">جاري التحميل...</p>;
  const plan = PLANS[status.plan];
  const daysLeft = status.periodEnd
    ? Math.max(0, Math.ceil((new Date(status.periodEnd).getTime() - Date.now()) / 86400000))
    : 0;

  return (
    <>
      <div className="card">
        <h2>اشتراكي</h2>
        <p>باقتك الحالية: <b>{plan.name}</b></p>
        {status.periodEnd ? (
          <p>
            تنتهي في {new Date(status.periodEnd).toLocaleDateString("ar-SA")} (باقي {daysLeft} يوم).
            {daysLeft <= 5 && " جدّدها عشان ما تنقطع المزايا."}
          </p>
        ) : (
          <p className="muted">أنت على الباقة المجانية.</p>
        )}
        {plan.downloadsPerDay !== null && (
          <p className="muted">التحميلات اليوم: {status.downloadsToday} من {plan.downloadsPerDay}</p>
        )}
        <div className="actions">
          <Link href="/pricing" className="btn">{status.plan === "free" ? "✦ اشترك" : "✦ جدّد أو رقّ"}</Link>
        </div>
        <p className="muted" style={{ fontSize: ".9rem" }}>
          الاشتراك مدفوع مسبقًا لمدة 30 يوم ولا يتجدد تلقائيًا، فما يحتاج إلغاء: إذا ما جددته ترجع للمجانية بعد نهاية المدة.
        </p>
      </div>

      <div className="card">
        <h3>سجل المدفوعات</h3>
        {status.orders.length === 0 ? (
          <p className="muted">ما فيه مدفوعات.</p>
        ) : (
          <table className="table">
            <thead><tr><th>التاريخ</th><th>الباقة</th><th>المبلغ</th><th>الحالة</th></tr></thead>
            <tbody>
              {status.orders.map((o) => (
                <tr key={o.id}>
                  <td>{new Date(o.paid_at ?? o.created_at).toLocaleDateString("ar-SA")}</td>
                  <td>{PLANS[o.plan]?.name ?? o.plan}</td>
                  <td>{formatSar(o.amount)}</td>
                  <td>{ORDER_STATUS[o.status] ?? o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
