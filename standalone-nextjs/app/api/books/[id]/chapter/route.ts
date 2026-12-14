import { generate } from "@/lib/ai";
import { errorResponse, HttpError, requireUser } from "@/lib/server";

export const maxDuration = 60;

type Chapter = { idx: number; title: string; outline: string; content: string };

/** يكتب الفصل التالي الناقص في الكتاب */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { db } = await requireUser(req);

    const { data: book } = await db.from("books").select("*").eq("id", id).single();
    if (!book) throw new HttpError(404, "الكتاب غير موجود");

    const { data: chapters } = await db
      .from("chapters")
      .select("idx,title,outline,content")
      .eq("book_id", id)
      .order("idx");
    const list = (chapters ?? []) as Chapter[];
    const next = list.find((c) => !c.content.trim());
    if (!next) {
      await db.from("books").update({ status: "done" }).eq("id", id);
      return Response.json({ done: true });
    }

    const prev = list.filter((c) => c.idx < next.idx);
    const lastText = prev.length ? prev[prev.length - 1].content.slice(-1500) : "";
    const isLast = next.idx === list.length;
    const en = book.language === "en";
    const chars = (book.characters as { name: string; role: string; description: string }[])
      .map((c) => `- ${c.name}: ${c.role} — ${c.description}`)
      .join("\n");

    const prompt = `أنت روائي محترف. اكتب الفصل رقم ${next.idx} من ${list.length} من كتاب "${book.title}" باللغة ${en ? "English" : "العربية الفصحى"}.

ملخص الكتاب: ${book.summary}
${book.genre ? `النوع: ${book.genre}` : ""}
${book.audience ? `الجمهور: ${book.audience}` : ""}
${book.setting ? `المكان والزمان: ${book.setting}` : ""}
الشخصيات:
${chars}

مخطط الفصول السابقة:
${prev.map((c) => `${c.idx}. ${c.title}: ${c.outline}`).join("\n") || "لا يوجد، هذا أول فصل."}
${lastText ? `\nآخر جزء من الفصل السابق (أكمل منه بسلاسة):\n${lastText}\n` : ""}
الفصل المطلوب الآن: "${next.title}"
ما يحدث فيه: ${next.outline}
${isLast ? "هذا الفصل الأخير: اختم القصة بنهاية مُرضية تحل كل الخيوط." : "لا تنهِ القصة في هذا الفصل."}

التعليمات:
- اكتب بين ${Math.ceil((book.min_words ?? 15000) / list.length)} و ${Math.floor((book.max_words ?? 35000) / list.length)} كلمة، حتى يصل مجموع الكتاب إلى هدفه بين ${book.min_words ?? 15000} و ${book.max_words ?? 35000} كلمة.
- أسلوب روائي غني بالتفاصيل الحسية والمشاعر.
- فقرات قصيرة يفصل بينها سطر فارغ.
- ${en ? 'Put dialogue on its own line in "quotes".' : "ضع الحوار في سطر مستقل بين «» مع علامات الترقيم العربية."}
- اكتب نص الفصل فقط، بدون عنوان وبدون أي تعليق قبله أو بعده.`;

    const content = (await generate(prompt)).trim();
    const { error } = await db
      .from("chapters")
      .update({ content })
      .eq("book_id", id)
      .eq("idx", next.idx);
    if (error) throw new Error("تعذّر حفظ الفصل");

    if (isLast) await db.from("books").update({ status: "done" }).eq("id", id);
    return Response.json({ done: isLast, idx: next.idx });
  } catch (e) {
    return errorResponse(e);
  }
}
