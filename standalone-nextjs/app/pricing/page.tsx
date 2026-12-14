"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiPost, useSession } from "@/lib/client";
import { formatSar, PLAN_RANK, PLANS, type PlanId } from "@/lib/plans";

export default function Pricing() {
  const session = useSession();
  const [current, setCurrent] = useState<PlanId>("free");

  useEffect(() => {
    if (!session) return;
    apiPost<{ plan: PlanId }>("/api/billing/status").then((s) => setCurrent(s.plan)).catch(() => {});
  }, [session]);

  return (
    <>
      <div className="hero" style={{ paddingBottom: 8 }}>
        <h1>الباقات</h1>
        <p className="muted">ادفع بمدى أو فيزا أو ماستركارد. الاشتراك لمدة 30 يوم ولا يتجدد تلقائيًا.</p>
      </div>
      <div className="plans">
        {(Object.keys(PLANS) as PlanId[]).map((id) => {
          const p = PLANS[id];
          const isCurrent = current === id;
          const lower = PLAN_RANK[id] < PLAN_RANK[current];
          return (
            <div key={id} className={`card plan${id === "pro" ? " featured" : ""}`}>
              <h2>{id === "pro" ? "⭐ " : ""}{p.name}</h2>
              <p className="price">
                {p.priceHalalas ? formatSar(p.priceHalalas) : "مجانًا"}
                {p.priceHalalas ? <span className="muted"> / {p.periodDays} يوم</span> : null}
              </p>
              <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              {id === "free" ? (
                isCurrent ? <span className="muted">باقتك الحالية</span> : null
              ) : !session ? (
                <Link href="/signup" className="btn">✦ أنشئ حساب للاشتراك</Link>
              ) : lower ? (
                <span className="muted">عندك باقة أعلى</span>
              ) : (
                <Link href={`/billing/checkout?plan=${id}`} className="btn">
                  {isCurrent ? "✦ جدّد (يضيف 30 يوم)" : current !== "free" ? "✦ ترقية" : "✦ اشترك"}
                </Link>
              )}
            </div>
          );
        })}
      </div>
      <p className="muted" style={{ textAlign: "center", fontSize: ".9rem" }}>
        الأسعار بالريال السعودي. نقاط المشاهدات والنشر وستوري تلر تتفعّل لمشتركي الباقات أول ما تنضاف للموقع.
      </p>
    </>
  );
}
