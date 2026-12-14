// الاتصال بالذكاء الاصطناعي (Google Gemini — فيه استخدام مجاني)
// المفتاح يُوضع في متغير البيئة GEMINI_API_KEY ولا يظهر للمتصفح أبدًا.

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export async function generate(prompt: string, opts: { json?: boolean } = {}): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير موجود في الإعدادات");

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 32000,
          thinkingConfig: { thinkingBudget: 0 },
          ...(opts.json ? { responseMimeType: "application/json" } : {}),
        },
      }),
    },
  );

  if (!res.ok) {
    const body = await res.text();
    console.error("Gemini error", res.status, body);
    if (res.status === 429) throw new Error("تم تجاوز حد الاستخدام عند مزوّد الذكاء الاصطناعي، جرّب بعد دقيقة");
    throw new Error("تعذّر الاتصال بالذكاء الاصطناعي");
  }

  const data = await res.json();
  if (data?.candidates?.[0]?.finishReason === "MAX_TOKENS") {
    throw new Error("انقطع النص قبل اكتماله، جرّب مرة ثانية");
  }
  const text: string =
    data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  if (!text.trim()) throw new Error("الذكاء الاصطناعي رجّع ردًا فارغًا، جرّب مرة ثانية");
  return text;
}

export function parseJson<T>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}
