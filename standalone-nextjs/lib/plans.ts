// تعريف الباقات — المصدر الوحيد للأسعار والحدود.
// غيّر الأسعار هنا فقط. السعر بالهللة (100 هللة = 1 ريال).
// الخادم يأخذ السعر من هذا الملف دائمًا، وما يقبل أي سعر يجي من المتصفح.

export type PlanId = "free" | "plus" | "pro";

export type PlanInfo = {
  id: PlanId;
  name: string;
  priceHalalas: number; // 0 = مجانية
  periodDays: number;
  booksPerDay: number;
  downloadsPerDay: number | null; // null = غير محدود
  publishLimit: number | null; // 0 = بدون نشر، null = غير محدود
  points: boolean;
  storyteller: boolean;
  features: string[];
};

export const PLANS: Record<PlanId, PlanInfo> = {
  free: {
    id: "free",
    name: "المجانية",
    priceHalalas: 0,
    periodDays: 0,
    booksPerDay: 3,
    downloadsPerDay: 1,
    publishLimit: 0,
    points: false,
    storyteller: false,
    features: ["3 قصص في اليوم", "تحميل واحد في اليوم", "قراءة القصص المنشورة", "بدون نشر"],
  },
  plus: {
    id: "plus",
    name: "باقة النشر",
    priceHalalas: 1900, // 19 ريال
    periodDays: 30,
    booksPerDay: 15,
    downloadsPerDay: null,
    publishLimit: 10,
    points: false,
    storyteller: false,
    features: ["15 قصة في اليوم", "تحميل غير محدود", "نشر حتى 10 قصص"],
  },
  pro: {
    id: "pro",
    name: "باقة النجوم",
    priceHalalas: 3900, // 39 ريال
    periodDays: 30,
    booksPerDay: 35,
    downloadsPerDay: null,
    publishLimit: null,
    points: true,
    storyteller: true,
    features: ["35 قصة في اليوم", "تحميل غير محدود", "نشر غير محدود", "نقاط من المشاهدات", "ستوري تلر (رواية صوتية)"],
  },
};

export const PLAN_RANK: Record<PlanId, number> = { free: 0, plus: 1, pro: 2 };

export function isPaidPlan(v: unknown): v is "plus" | "pro" {
  return v === "plus" || v === "pro";
}

export function formatSar(halalas: number): string {
  return `${(halalas / 100).toLocaleString("ar-SA")} ر.س`;
}
