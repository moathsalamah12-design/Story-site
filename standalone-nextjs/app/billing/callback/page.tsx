"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { apiPost, useSession } from "@/lib/client";

/** Moyasar يرجّع المستخدم هنا بعد الدفع مع ?id=رقم_العملية */
function CallbackInner() {
  const params = useSearchParams();
  const session = useSession();
  const id = params.get("id") ?? "";
  const [state, setState] = useState<"checking" | "ok" | "fail">("checking");
  const [message, setMessage] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (!session || started.current) return;
    started.current = true;
    if (!id) {
      setState("fail");
      setMessage("ما وصلنا رقم العملية.");
      return;
    }
    // نعيد المحاولة كم مرة لو العملية لسا تتأكد عند البنك
    (async () => {
      for (let i = 0; i < 4; i++) {
        try {
          const r = await apiPost<{ ok: boolean; message?: string }>("/api/billing/verify", { id });
          if (r.ok) return setState("ok");
          setMessage(r.message ?? "");
          if (!r.message?.includes("لسا ما اكتملت")) break;
        } catch (e) {
          setMessage((e as Error).message);
        }
        await new Promise((res) => setTimeout(res, 2500));
      }
      setState("fail");
    })();
  }, [session, id]);

  if (session === null) {
    return <div className="card"><p>سجّل دخولك لعرض نتيجة الدفع. إذا انخصم المبلغ، بيتفعّل اشتراكك تلقائيًا خلال دقائق.</p></div>;
  }

  return (
    <div className="card" style={{ textAlign: "center" }}>
      {state === "checking" && <h2>⏳ جاري التحقق من الدفع...</h2>}
      {state === "ok" && (
        <>
          <h2>✅ تم تفعيل اشتراكك</h2>
          <p>شكرًا لك! صارت مزايا باقتك متاحة الآن.</p>
          <div className="actions" style={{ justifyContent: "center" }}>
            <Link href="/new" className="btn">✦ اكتب قصة</Link>
            <Link href="/billing" className="btn ghost">اشتراكي</Link>
          </div>
        </>
      )}
      {state === "fail" && (
        <>
          <h2>❌ ما اكتمل الدفع</h2>
          <p>{message || "صار خطأ أثناء التحقق."}</p>
          <p className="muted">إذا انخصم المبلغ من حسابك، الاشتراك بيتفعّل تلقائيًا خلال دقائق. تقدر تشيّك صفحة اشتراكي.</p>
          <div className="actions" style={{ justifyContent: "center" }}>
            <Link href="/pricing" className="btn">جرّب مرة ثانية</Link>
            <Link href="/billing" className="btn ghost">اشتراكي</Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function CallbackPage() {
  return (
    <Suspense fallback={<p className="muted">جاري التحميل...</p>}>
      <CallbackInner />
    </Suspense>
  );
}
