import { generate, parseJson } from "@/lib/ai";
import { getEffectivePlan } from "@/lib/billing";
import { errorResponse, HttpError, requireUser, riyadhDayStart } from "@/lib/server";

export const maxDuration = 300;

type Plan = {
  title: string;
  summary: string;
  characters: { name: string; role: string; description: string }[];
  chapters: { title: string; outline: string }[];
};

function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function POST(req: Request) {
  try {
    const { db, user } = await requireUser(req);
    const body = await req.json().catch(() => ({}));

    const idea = clean(body.idea, 2000);
    const genre = clean(body.genre, 60);
    const audience = clean(body.audience, 60);
    const hero = clean(body.hero, 200);
    const setting = clean(body.setting, 300);
    const language = body.language === "en" ? "en" : "ar";
    const LENGTHS: Record<string, { chapters: number; minWords: number; maxWords: number; label: string }> = {
      short: { chapters: 10, minWords: 15000, maxWords: 35000, label: "قصة قصيرة" },
      medium: { chapters: 16, minWords: 35000, maxWords: 55000, label: "رواية متوسطة" },
      long: { chapters: 30, minWords: 55000, maxWords: 150000, label: "رواية كاملة" },
    };
    const lengthKey = typeof body.length === "string" && body.length in LENGTHS ? body.length : "short";
    const length = LENGTHS[lengthKey];
    const chapterCount = length.chapters;
    if (idea.length < 10) throw new HttpError(400, "اكتب فكرة القصة بشكل أوضح (10 أحرف على الأقل)");

    // الحد اليومي حسب الباقة
    const { plan: userPlan } = await getEffectivePlan(db, user.id);
    const limit = userPlan.booksPerDay;
    const { count } = await db
      .from("books")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", riyadhDayStart().toISOString());
    if ((count ?? 0) >= limit) {
      throw new HttpError(429, `وصلت للحد اليومي (${limit} قصص). يتجدد الحد بعد منتصف الليل بتوقيت الرياض، أو رقّ باقتك من صفحة الباقات.`);
    }

    const langName = language === "en" ? "English" : "العربية الفصحى";
    const prompt = `أنت روائي محترف. خطّط لكتاب قصصي كامل باللغة ${langName} بناءً على فكرة المستخدم.

الفكرة: ${idea}
${genre ? `النوع: ${genre}` : ""}
${audience ? `الجمهور: ${audience}` : ""}
${hero ? `أسماء الأبطال: ${hero}` : "اختر أسماء أبطال مناسبة لأجواء القصة."}
${setting ? `المكان والزمان: ${setting}` : ""}
طول الكتاب: ${length.label} بين ${length.minWords} و${length.maxWords} كلمة، موزعة على ${chapterCount} فصلًا بالضبط.

أرجع JSON فقط بهذا الشكل، وكل النصوص باللغة ${langName}:
{
  "title": "عنوان جذاب للكتاب",
  "summary": "ملخص الكتاب في 3-4 جمل دون كشف النهاية",
  "characters": [{"name": "الاسم", "role": "دوره في القصة", "description": "وصف قصير لشخصيته"}],
  "chapters": [{"title": "عنوان الفصل", "outline": "ما يحدث في هذا الفصل بالتفصيل في 3-5 جمل"}]
}
اجعل الفصول مترابطة ولها بداية وعقدة وذروة ونهاية مُرضية في الفصل الأخير.`;

    const plan = parseJson<Plan>(await generate(prompt, { json: true }));
    const chapters = (plan.chapters ?? []).slice(0, chapterCount);
    if (!plan.title || chapters.length === 0) throw new Error("ما قدر الذكاء الاصطناعي يخطط للكتاب، جرّب مرة ثانية");

    const { data: book, error } = await db
      .from("books")
      .insert({
        user_id: user.id,
        title: clean(plan.title, 200),
        summary: clean(plan.summary, 2000),
        idea,
        genre,
        audience,
        setting,
        language,
        characters: (plan.characters ?? []).slice(0, 12),
        chapter_count: chapters.length,
        planned_chapters: chapters.length,
        length: lengthKey,
        min_words: length.minWords,
        max_words: length.maxWords,
        status: "writing",
      })
      .select("id")
      .single();
    if (error || !book) throw new Error("تعذّر حفظ الكتاب");

    const { error: chErr } = await db.from("chapters").insert(
      chapters.map((c, i) => ({
        book_id: book.id,
        idx: i + 1,
        title: clean(c.title, 200),
        outline: clean(c.outline, 2000),
      })),
    );
    if (chErr) throw new Error("تعذّر حفظ مخطط الفصول");

    return Response.json({ id: book.id });
  } catch (e) {
    return errorResponse(e);
  }
}
