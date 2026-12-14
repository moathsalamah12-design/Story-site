"use client";

import Script from "next/script";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { apiPost, useSession } from "@/lib/client";
import { formatSar, isPaidPlan, PLANS } from "@/lib/plans";

// مكتبة نموذج الدفع الرسمية من Moyasar
const MPF_VERSION = "1.15.0";

type Checkout = {
  orderId: string;
  amount: number;
  currency: string;
  description: string;
  publishableKey: string;
  callbackUrl: string;
  metadata: Record<string, string>;
  methods: string[];
  upgrade: boolean;
  renew: boolean;
  currentPeriodEnd: string | null;
};

declare global {
  interface Window {
    Moyasar?: { init: (config: Record<string, unknown>) => void };
  }
}

function CheckoutInner() {
  const router = useRouter();
  const params = useSearchParams();
  const session = useSession();
  const planId = params.get("plan");
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [error, setError] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const mounted = useRef(false);
  const requested = useRef(false);

  useEffect(() => {
    if (session === null) router.push("/login");
    if (!session || !isPaidPlan(planId) || requested.current) return;
    requested.current = true;
    apiPost<Checkout>("/api/billing/checkout", { plan: planId })
      .then(setCheckout)
      .catch((e) => setError((e as Error).message));
  }, [session, planId, router]);

  useEffect(() => {
    if (!checkout || !scriptReady || !window.Moyasar || mounted.current) return;
    mounted.current = true;
    window.Moyasar.init({
      element: ".mysr-form",
      amount: checkout.amount,
      currency: checkout.currency,
      description: checkout.description,
      publishable_api_key: checkout.publishableKey,
      callback_url: checkout.callbackUrl,
      methods: checkout.methods,
      supported_networks: ["mada", "visa", "mastercard"],
      metadata: checkout.metadata,
      language: "ar",
    });
  }, [checkout, scriptReady]);

  if (!isPaidPlan(planId)) {
    return <div className="card"><p>اختر باقة من <Link href="/pricing" style={{ color: "var(--accent)" }}>صفحة الباقات</Link>.</p></div>;
  }
  const plan = PLANS[planId];

  return (
    <div className="card">
      <link rel="stylesheet" href={`https://cdn.moyasar.com/mpf/${MPF_VERSION}/moyasar.css`} />
      <Script src={`https://cdn.moyasar.com/mpf/${MPF_VERSION}/moyasar.js`} onReady={() => setScriptReady(true)} />
      <h2>الدفع — {plan.name}</h2>
      <p>
        المبلغ: <b>{formatSar(plan.priceHalalas)}</b> لمدة {plan.periodDays} يوم.
      </p>
      {checkout?.renew && checkout.currentPeriodEnd && (
        <p className="muted">تجديد: تنضاف 30 يوم بعد نهاية اشتراكك الحالي ({new Date(checkout.currentPeriodEnd).toLocaleDateString("ar-SA")}).</p>
      )}
      {checkout?.upgrade && (
        <p className="muted">ترقية: باقة النجوم تبدأ فورًا لمدة 30 يوم، والأيام المتبقية من باقتك الحالية ما تنضاف لها.</p>
      )}
      {error && <p className="error">{error}</p>}
      {!checkout && !error && <p className="muted">جاري تجهيز الدفع...</p>}
      <div className="mysr-form" dir="ltr" />
      <p className="muted" style={{ fontSize: ".85rem" }}>
        🔒 بيانات بطاقتك تروح مباشرة لبوابة الدفع (Moyasar)، والموقع ما يشوفها ولا يحفظها.
      </p>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p className="muted">جاري التحميل...</p>}>
      <CheckoutInner />
    </Suspense>
  );
}
