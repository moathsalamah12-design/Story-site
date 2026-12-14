// Actions for موقع قصص.
//
// Flow the user asked for:
// 1. If the user has not named the heroes, the story is NOT written yet.
//    `suggestNames` first proposes character-name casts that are derived
//    from the story idea itself (its world, era, place, species, themes),
//    each name with the reason it fits this specific story. The user picks
//    a cast (and may edit the names) or types their own names.
// 2. `generateBook` refuses to run without chosen hero names, writes the
//    book in a novelistic style (paragraphs, dialogue lines, Arabic
//    punctuation, sensory detail), then generates a cover illustration and
//    one illustration per chapter, stored as owned blobs.
// 3. `extendBook` continues a book with a new chapter + its illustration,
//    and `generateBookImages` fills in any missing cover/chapter images
//    (including for books created before illustrations existed).

import {
  defineAction,
  z,
  type ActionsModule,
  type Ctx,
} from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

const GENRES = [
  "تلقائي",
  "مغامرات",
  "خيال",
  "رعب وغموض",
  "رومانسية",
  "خيال علمي",
  "أطفال",
  "كوميديا",
  "دراما",
] as const;

const AUDIENCES = ["الجميع", "أطفال", "ناشئة", "كبار"] as const;

const LENGTH_CHAPTERS: Record<string, number> = {
  short: 3,
  medium: 5,
  long: 7,
};

const characterSchema = z.object({
  name: z.string(),
  role: z.string(),
  description: z.string(),
  // Visual appearance, kept so every illustration draws the same character.
  // Defaulted so books saved before illustrations existed still parse.
  appearance: z.string().default(""),
});

const chapterOutSchema = z.object({
  id: z.number(),
  position: z.number(),
  title: z.string(),
  content: z.string(),
  imageUrl: z.string().nullable(),
});

const bookSummarySchema = z.object({
  id: z.number(),
  title: z.string(),
  idea: z.string(),
  genre: z.string(),
  audience: z.string(),
  summary: z.string(),
  chapterCount: z.number(),
  coverUrl: z.string().nullable(),
  created_at: z.string(),
});

const suggestedCharacterSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  reason: z.string().min(1),
});

const nameCastsSchema = z.object({
  casts: z
    .array(
      z.object({
        label: z.string().min(1),
        characters: z.array(suggestedCharacterSchema).min(1).max(6),
      }),
    )
    .min(2)
    .max(4),
});

const generatedBookSchema = z.object({
  title: z.string().min(1),
  genre: z.string().min(1),
  summary: z.string().min(1),
  characters: z.array(
    characterSchema.extend({ appearance: z.string().min(1) }),
  ),
  // English visual description of the cover scene (image models follow
  // English scene descriptions most reliably); never shown to the reader.
  coverScene: z.string().min(1),
  chapters: z
    .array(
      z.object({
        title: z.string().min(1),
        content: z.string().min(1),
        scene: z.string().min(1),
      }),
    )
    .min(1),
});

const generatedChapterSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  scene: z.string().min(1),
});

const scenePromptsSchema = z.object({
  coverScene: z.string().min(1),
  chapterScenes: z.array(
    z.object({ position: z.number().int().positive(), scene: z.string().min(1) }),
  ),
});

const NOVEL_STYLE = [
  "أنت روائي عربي محترف يكتب كتبًا قصصية كاملة بالعربية الفصحى الجميلة والسلسة، بأسلوب الروايات المنشورة لا بأسلوب الملخصات.",
  "قواعد الأسلوب التي تلتزم بها حرفيًا:",
  "• الفقرات: كل فقرة في سطر مستقل، وبين كل فقرة والتي تليها سطر فارغ تمامًا. لا تكتب الفصل كتلة واحدة متصلة أبدًا.",
  "• الحوار: كلام كل شخصية في فقرة مستقلة بين علامتي « »، مع وصف حركة المتحدث أو نبرة صوته أو تعبير وجهه قبل الحوار أو بعده، مثل: قال وهو يخفض صوته: «...». لا تجمع كلام شخصيتين في فقرة واحدة.",
  "• علامات الترقيم العربية بدقة: الفاصلة (،) والفاصلة المنقوطة (؛) والنقطتان (:) وعلامة الاستفهام (؟) وعلامة التعجب (!) ونقاط الحذف (…) والشرطة (—) للاعتراض أو المقاطعة. مسافة واحدة بعد كل علامة ترقيم، ولا مسافة قبلها أبدًا.",
  "• التفاصيل الصغيرة مهمة: صِف المكان والإضاءة والأصوات والروائح والملمس وتعبيرات الوجوه وحركة الأيدي والأشياء الصغيرة في المشهد، واجعل لكل تفصيلة وظيفة في القصة أو في رسم الشخصية.",
  "• أرِ ولا تخبر: عبّر عن المشاعر بالأفعال والجسد والحوار بدل تسميتها مباشرة.",
  "• إيقاع الجمل متنوع: جمل قصيرة حادة في التوتر والحركة، وجمل أطول متدفقة في الوصف والتأمل.",
  "• عند القفز في الزمان أو المكان داخل الفصل، ضع سطرًا مستقلًا فيه *** فقط، ثم ابدأ المشهد الجديد.",
  "• أحداث متماسكة وشخصيات تتطور من البداية إلى النهاية، ونهاية كل فصل تحمل تشويقًا يدفع لقراءة التالي، إلا الفصل الأخير فيُختم بنهاية مرضية.",
  "محتواك مناسب للجمهور المطلوب وخالٍ من أي محتوى غير لائق.",
].join("\n");

const NAMES_SYSTEM = [
  "أنت خبير في تسمية شخصيات الروايات. مهمتك اقتراح أسماء أبطال مبنية على القصة نفسها، لا أسماء عشوائية جاهزة.",
  "قبل الاقتراح، حلّل فكرة القصة: عالمها وعصرها ومكانها وثقافتها ونوع أبطالها (بشر، حيوانات، روبوتات…) وموضوعها وجوّها العام، ثم اشتق الأسماء من هذه العناصر: من معنى الاسم وعلاقته بموضوع القصة، أو من طبيعة المكان والعصر، أو من صفة البطل ودوره.",
  "ممنوع منعًا باتًا: الأسماء العامة الجاهزة التي تصلح لأي قصة (مثل أحمد وسارة وخالد لمجرد أنها شائعة) ما لم تربطها بعنصر محدد في هذه القصة بعينها. كل اسم تقترحه يجب أن يكون له سبب خاص بهذه القصة لا يصلح لغيرها.",
  "اجعل أسماء الشخصيات داخل المجموعة الواحدة متمايزة صوتيًا حتى لا يلتبس على القارئ، ومنسجمة معًا كأنها من عالم واحد.",
].join("\n");

type Character = z.infer<typeof characterSchema>;

/** Shared illustration style so cover + chapter art look like one book. */
function illustrationPrompt(
  scene: string,
  characters: Character[],
  kind: "cover" | "chapter",
): string {
  const cast = characters
    .filter((c) => c.appearance.trim())
    .map((c) => `${c.name}: ${c.appearance}`)
    .join("; ");
  return [
    kind === "cover"
      ? "Book cover illustration, portrait composition, one striking central scene that captures the whole story."
      : "Storybook chapter illustration, wide cinematic composition, one key moment from the chapter.",
    "Painterly detailed illustration, rich colour, dramatic soft lighting, expressive characters, consistent character designs throughout the book.",
    cast ? `Character designs to keep consistent: ${cast}.` : "",
    `Scene: ${scene}`,
    "Absolutely no text, no letters, no words, no title, no watermark anywhere in the image.",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * Generate one illustration, retrying once. Returns the blob key, or null if
 * generation failed twice — the book is still saved and the reader offers a
 * "generate the missing images" button instead of losing the whole book.
 */
async function generateIllustration(
  ctx: Ctx,
  prompt: string,
  orientation: "portrait" | "landscape",
): Promise<string | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const media = await ctx.tool.generate_media(prompt, { orientation });
      return media.blobKey;
    } catch {
      // fall through to the single retry, then give up gracefully
    }
  }
  return null;
}

function parseCharacters(json: string): Character[] {
  try {
    const parsed: unknown = JSON.parse(json);
    const result = z.array(characterSchema).safeParse(parsed);
    if (result.success) return result.data;
  } catch {
    // corrupted JSON falls back to no characters
  }
  return [];
}

export const Actions = {
  listBooks: defineAction({
    description: "Lists the user's created story books, newest first, with chapter counts and cover images.",
    request: z.object({
      limit: z.number().int().positive().max(100).default(50),
    }),
    response: z.object({ books: z.array(bookSummarySchema) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.books)
        .orderBy(desc(schema.books.id))
        .limit(args.limit);
      const allChapters = await db
        .select({ bookId: schema.chapters.bookId })
        .from(schema.chapters);
      const counts = new Map<number, number>();
      for (const c of allChapters) counts.set(c.bookId, (counts.get(c.bookId) ?? 0) + 1);
      const books = await Promise.all(
        rows.map(async (row) => ({
          id: row.id,
          title: row.title,
          idea: row.idea,
          genre: row.genre,
          audience: row.audience,
          summary: row.summary,
          chapterCount: counts.get(row.id) ?? 0,
          coverUrl: row.coverBlobKey ? await ctx.blobs.getUrl(row.coverBlobKey) : null,
          created_at: row.createdAt.toISOString(),
        })),
      );
      return { books };
    },
  }),

  getBook: defineAction({
    description: "Returns one book with its characters, cover image, and all chapters with their illustrations in reading order.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      book: z
        .object({
          id: z.number(),
          title: z.string(),
          idea: z.string(),
          genre: z.string(),
          audience: z.string(),
          summary: z.string(),
          heroName: z.string().nullable(),
          setting: z.string().nullable(),
          characters: z.array(characterSchema),
          coverUrl: z.string().nullable(),
          created_at: z.string(),
          chapters: z.array(chapterOutSchema),
        })
        .nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [book] = await db.select().from(schema.books).where(eq(schema.books.id, args.id));
      if (!book) return { book: null };
      const chapterRows = await db
        .select()
        .from(schema.chapters)
        .where(eq(schema.chapters.bookId, book.id))
        .orderBy(asc(schema.chapters.position));
      const chapters = await Promise.all(
        chapterRows.map(async (c) => ({
          id: c.id,
          position: c.position,
          title: c.title,
          content: c.content,
          imageUrl: c.imageBlobKey ? await ctx.blobs.getUrl(c.imageBlobKey) : null,
        })),
      );
      return {
        book: {
          id: book.id,
          title: book.title,
          idea: book.idea,
          genre: book.genre,
          audience: book.audience,
          summary: book.summary,
          heroName: book.heroName,
          setting: book.setting,
          characters: parseCharacters(book.charactersJson),
          coverUrl: book.coverBlobKey ? await ctx.blobs.getUrl(book.coverBlobKey) : null,
          created_at: book.createdAt.toISOString(),
          chapters,
        },
      };
    },
  }),

  suggestNames: defineAction({
    description:
      "Proposes hero-name casts derived from the story idea itself, each name with its role and the story-specific reason it fits. Called before writing whenever the user has not named the heroes themselves.",
    request: z.object({
      idea: z.string().trim().min(3, "اكتب فكرة القصة أولًا").max(600),
      genre: z.enum(GENRES).default("تلقائي"),
      audience: z.enum(AUDIENCES).default("الجميع"),
      setting: z.string().trim().max(120).optional(),
    }),
    response: z.object({
      casts: z.array(
        z.object({
          label: z.string(),
          characters: z.array(suggestedCharacterSchema),
        }),
      ),
    }),
    async handler(ctx, args) {
      const prompt = [
        `فكرة القصة: ${args.idea}`,
        args.genre === "تلقائي"
          ? "النوع الأدبي: غير محدد، استنتجه من الفكرة."
          : `النوع الأدبي: ${args.genre}.`,
        `الجمهور المستهدف: ${args.audience}.`,
        args.setting ? `مكان وزمان الأحداث: ${args.setting}.` : "",
        "اقترح ٣ مجموعات أسماء مختلفة الروح (مثلًا: مجموعة واقعية من عالم القصة، ومجموعة رمزية المعنى، ومجموعة مستوحاة من مكان القصة وعصرها — عدّل التسميات بما يناسب هذه القصة).",
        "كل مجموعة فيها البطل الرئيسي والشخصيات المساندة التي تحتاجها هذه الفكرة تحديدًا (من ٣ إلى ٤ شخصيات غالبًا، وأقل إن كانت القصة عن بطل وحيد).",
        "لكل شخصية اذكر: الاسم، ودورها في هذه القصة، وسبب اختيار هذا الاسم مربوطًا بعنصر محدد من الفكرة (معنى الاسم وعلاقته بالموضوع، أو المكان، أو العصر، أو طبيعة البطل) — سبب لا يصلح لأي قصة أخرى.",
        "إذا كان عالم القصة غير عربي أو أبطالها غير بشر، اختر أسماء تناسب ذلك العالم واشرح الرابط.",
      ]
        .filter(Boolean)
        .join("\n");

      try {
        const result = await ctx.inference.complete(prompt, {
          schema: nameCastsSchema,
          system: NAMES_SYSTEM,
          timeout_secs: 300,
        });
        return { casts: result.casts };
      } catch {
        throw new Error("تعذّر اقتراح الأسماء الآن. حاول مرة أخرى بعد قليل.");
      }
    },
  }),

  generateBook: defineAction({
    description:
      "Creates a complete illustrated story book from the user's idea and the hero names they chose (their own or a suggested cast): title, summary, characters, chapters in novelistic style, a generated cover image, and an illustration for every chapter.",
    request: z.object({
      idea: z.string().trim().min(3, "اكتب فكرة القصة أولًا").max(600),
      genre: z.enum(GENRES).default("تلقائي"),
      audience: z.enum(AUDIENCES).default("الجميع"),
      length: z.enum(["short", "medium", "long"]).default("short"),
      // The story is never written before the heroes are named: either the
      // user typed the names or they approved a suggested cast.
      characters: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(60),
            role: z.string().trim().max(80).optional(),
          }),
        )
        .min(1, "اختر أسماء الأبطال أولًا")
        .max(8),
      setting: z.string().trim().max(120).optional(),
    }),
    response: z.object({ id: z.number(), title: z.string() }),
    async handler(ctx, args) {
      const chapterCount = LENGTH_CHAPTERS[args.length] ?? 3;
      const genreLine =
        args.genre === "تلقائي"
          ? "اختر أنت النوع الأدبي الأنسب للفكرة (مغامرات، خيال، غموض…) واذكره في حقل النوع."
          : `النوع الأدبي المطلوب: ${args.genre}.`;
      const castLine = args.characters
        .map((c) => (c.role ? `${c.name} (${c.role})` : c.name))
        .join("، ");
      const prompt = [
        `فكرة القصة من المستخدم: ${args.idea}`,
        genreLine,
        `الجمهور المستهدف: ${args.audience}.`,
        `أسماء الأبطال التي اختارها المستخدم، التزم بها حرفيًا ولا تغيّرها ولا تستبدلها: ${castLine}.`,
        args.setting ? `مكان وزمان الأحداث: ${args.setting}.` : "",
        `اكتب كتابًا قصصيًا كاملًا من ${chapterCount} فصول بالضبط، لكل فصل عنوان، وطول كل فصل بين ٣٢٠ و٤٥٠ كلمة موزعة على فقرات وحوار كما في قواعد الأسلوب.`,
        "اجعل الأحداث متسلسلة ومترابطة عبر الفصول، وطوّر الشخصيات، واختم القصة بنهاية مرضية في الفصل الأخير.",
        "عرّف بالشخصيات الرئيسية بدءًا بالأبطال المختارين بنفس أسمائهم وأدوارهم: الاسم، الدور، وصف قصير لشخصيتها، ووصف دقيق لشكلها الخارجي (العمر التقريبي، الشعر، الملابس المميزة، أي علامة فارقة) يُستخدم لرسمها بنفس الشكل في كل الصور. لا تضف شخصيات رئيسية جديدة إلا إذا احتاجتها القصة فعلًا، وبأسماء تناسب عالمها.",
        "اكتب ملخصًا مشوّقًا للكتاب في سطرين أو ثلاثة.",
        "لأغراض الرسم فقط: اكتب في coverScene وصفًا بصريًا مفصلًا بالإنجليزية لمشهد غلاف الكتاب (الشخصيات بأشكالها، المكان، الإضاءة، الجو العام)، وفي scene لكل فصل وصفًا بصريًا مفصلًا بالإنجليزية لأهم لحظة في ذلك الفصل. هذه الأوصاف للرسم ولا تظهر للقارئ.",
      ]
        .filter(Boolean)
        .join("\n");

      let generated: z.infer<typeof generatedBookSchema>;
      try {
        generated = await ctx.inference.complete(prompt, {
          schema: generatedBookSchema,
          system: NOVEL_STYLE,
          timeout_secs: 600,
        });
      } catch {
        throw new Error("تعذّر إنشاء الكتاب الآن. حاول مرة أخرى بعد قليل.");
      }

      // Cover + one illustration per chapter, generated together.
      const [coverBlobKey, ...chapterBlobKeys] = await Promise.all([
        generateIllustration(
          ctx,
          illustrationPrompt(generated.coverScene, generated.characters, "cover"),
          "portrait",
        ),
        ...generated.chapters.map((chapter) =>
          generateIllustration(
            ctx,
            illustrationPrompt(chapter.scene, generated.characters, "chapter"),
            "landscape",
          ),
        ),
      ]);

      const db = ctx.db<typeof schema>();
      const [book] = await db
        .insert(schema.books)
        .values({
          title: generated.title,
          idea: args.idea,
          genre: generated.genre,
          audience: args.audience,
          summary: generated.summary,
          heroName: args.characters.map((c) => c.name).join("، "),
          setting: args.setting ?? null,
          charactersJson: JSON.stringify(generated.characters),
          coverBlobKey: coverBlobKey ?? null,
          coverPrompt: generated.coverScene,
        })
        .returning();
      if (!book) throw new Error("تعذّر حفظ الكتاب.");

      const statements: BatchItem<"sqlite">[] = generated.chapters.map((chapter, index) =>
        db.insert(schema.chapters).values({
          bookId: book.id,
          position: index + 1,
          title: chapter.title,
          content: chapter.content,
          imageBlobKey: chapterBlobKeys[index] ?? null,
          imagePrompt: chapter.scene,
        }),
      );
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      ctx.invalidateQueries();
      return { id: book.id, title: book.title };
    },
  }),

  extendBook: defineAction({
    description:
      "Writes and appends one new chapter, with its own illustration, continuing an existing book's story from its last chapter.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ position: z.number(), title: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [book] = await db.select().from(schema.books).where(eq(schema.books.id, args.id));
      if (!book) throw new Error("هذا الكتاب غير موجود.");
      const chapters = await db
        .select()
        .from(schema.chapters)
        .where(eq(schema.chapters.bookId, book.id))
        .orderBy(asc(schema.chapters.position));
      const last = chapters[chapters.length - 1];
      if (!last) throw new Error("هذا الكتاب لا يحتوي على فصول بعد.");
      const characters = parseCharacters(book.charactersJson);
      const lastExcerpt = last.content.slice(-2000);
      const prompt = [
        `أنت تكمل كتابًا قصصيًا بعنوان «${book.title}» من نوع ${book.genre}، جمهوره: ${book.audience}.`,
        `فكرة الكتاب الأصلية: ${book.idea}`,
        `ملخص الكتاب: ${book.summary}`,
        characters.length > 0
          ? `شخصيات الكتاب التزم بأسمائها وأدوارها: ${characters.map((c) => `${c.name} (${c.role})`).join("، ")}.`
          : "",
        `عناوين الفصول السابقة: ${chapters.map((c) => c.title).join("، ")}.`,
        `نهاية الفصل الأخير («${last.title}»):\n${lastExcerpt}`,
        "اكتب فصلًا جديدًا واحدًا يكمل القصة من حيث انتهت، بطول ٣٥٠ إلى ٥٠٠ كلمة موزعة على فقرات وحوار كما في قواعد الأسلوب، بنفس الأسلوب والشخصيات، مع عنوان جديد للفصل. لا تختم القصة نهائيًا إلا إذا كانت النهاية الطبيعية قد حانت.",
        "لأغراض الرسم فقط: اكتب في scene وصفًا بصريًا مفصلًا بالإنجليزية لأهم لحظة في هذا الفصل.",
      ]
        .filter(Boolean)
        .join("\n");

      let generated: z.infer<typeof generatedChapterSchema>;
      try {
        generated = await ctx.inference.complete(prompt, {
          schema: generatedChapterSchema,
          system: NOVEL_STYLE,
          timeout_secs: 300,
        });
      } catch {
        throw new Error("تعذّرت كتابة الفصل الجديد الآن. حاول مرة أخرى بعد قليل.");
      }

      const imageBlobKey = await generateIllustration(
        ctx,
        illustrationPrompt(generated.scene, characters, "chapter"),
        "landscape",
      );

      const position = last.position + 1;
      await db.insert(schema.chapters).values({
        bookId: book.id,
        position,
        title: generated.title,
        content: generated.content,
        imageBlobKey,
        imagePrompt: generated.scene,
      });
      ctx.invalidateQueries();
      return { position, title: generated.title };
    },
  }),

  generateBookImages: defineAction({
    description:
      "Generates any missing illustrations for a book — the cover and/or chapter images — deriving scene descriptions from the book when they were never stored (e.g. books created before illustrations existed).",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ generated: z.number(), stillMissing: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [book] = await db.select().from(schema.books).where(eq(schema.books.id, args.id));
      if (!book) throw new Error("هذا الكتاب غير موجود.");
      const chapters = await db
        .select()
        .from(schema.chapters)
        .where(eq(schema.chapters.bookId, book.id))
        .orderBy(asc(schema.chapters.position));
      const characters = parseCharacters(book.charactersJson);

      const needCover = !book.coverBlobKey;
      const chaptersMissing = chapters.filter((c) => !c.imageBlobKey);
      if (!needCover && chaptersMissing.length === 0) {
        return { generated: 0, stillMissing: 0 };
      }

      // Books from before illustrations have no stored scene prompts;
      // derive them from the text once, then draw from them.
      let coverScene = book.coverPrompt;
      const sceneByPosition = new Map<number, string>();
      for (const c of chapters) {
        if (c.imagePrompt) sceneByPosition.set(c.position, c.imagePrompt);
      }
      const needsScenes =
        (needCover && !coverScene) ||
        chaptersMissing.some((c) => !sceneByPosition.has(c.position));
      if (needsScenes) {
        const prompt = [
          `كتاب قصصي بعنوان «${book.title}» من نوع ${book.genre}.`,
          `فكرته: ${book.idea}`,
          `ملخصه: ${book.summary}`,
          characters.length > 0
            ? `شخصياته: ${characters.map((c) => `${c.name} (${c.role})`).join("، ")}.`
            : "",
          "لأغراض الرسم فقط، اكتب أوصافًا بصرية مفصلة بالإنجليزية:",
          "في coverScene: مشهد غلاف يلخص الكتاب كله.",
          "وفي chapterScenes: لكل فصل من الفصول التالية وصف أهم لحظة فيه، مع رقم الفصل في position:",
          ...chapters.map(
            (c) => `الفصل ${c.position} «${c.title}»: ${c.content.slice(0, 700)}`,
          ),
        ]
          .filter(Boolean)
          .join("\n");
        try {
          const scenes = await ctx.inference.complete(prompt, {
            schema: scenePromptsSchema,
            system: NOVEL_STYLE,
            timeout_secs: 300,
          });
          coverScene = coverScene ?? scenes.coverScene;
          for (const s of scenes.chapterScenes) {
            if (!sceneByPosition.has(s.position)) sceneByPosition.set(s.position, s.scene);
          }
        } catch {
          throw new Error("تعذّر تجهيز أوصاف الصور الآن. حاول مرة أخرى بعد قليل.");
        }
      }

      let generatedCount = 0;
      let stillMissing = 0;

      const jobs: Promise<void>[] = [];
      if (needCover) {
        jobs.push(
          (async () => {
            const key = coverScene
              ? await generateIllustration(
                  ctx,
                  illustrationPrompt(coverScene, characters, "cover"),
                  "portrait",
                )
              : null;
            if (key) {
              generatedCount++;
              await db
                .update(schema.books)
                .set({ coverBlobKey: key, coverPrompt: coverScene })
                .where(eq(schema.books.id, book.id));
            } else {
              stillMissing++;
              if (coverScene && !book.coverPrompt) {
                await db
                  .update(schema.books)
                  .set({ coverPrompt: coverScene })
                  .where(eq(schema.books.id, book.id));
              }
            }
          })(),
        );
      }
      for (const chapter of chaptersMissing) {
        const scene = sceneByPosition.get(chapter.position);
        jobs.push(
          (async () => {
            const key = scene
              ? await generateIllustration(
                  ctx,
                  illustrationPrompt(scene, characters, "chapter"),
                  "landscape",
                )
              : null;
            if (key) {
              generatedCount++;
              await db
                .update(schema.chapters)
                .set({ imageBlobKey: key, imagePrompt: scene })
                .where(eq(schema.chapters.id, chapter.id));
            } else {
              stillMissing++;
              if (scene && !chapter.imagePrompt) {
                await db
                  .update(schema.chapters)
                  .set({ imagePrompt: scene })
                  .where(eq(schema.chapters.id, chapter.id));
              }
            }
          })(),
        );
      }
      await Promise.all(jobs);
      ctx.invalidateQueries();
      return { generated: generatedCount, stillMissing };
    },
  }),

  deleteBook: defineAction({
    description: "Deletes one book, all of its chapters, and its generated images from the library.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const [book] = await db.select().from(schema.books).where(eq(schema.books.id, args.id));
      const chapters = await db
        .select({ imageBlobKey: schema.chapters.imageBlobKey })
        .from(schema.chapters)
        .where(eq(schema.chapters.bookId, args.id));
      await db.batch([
        db.delete(schema.chapters).where(eq(schema.chapters.bookId, args.id)),
        db.delete(schema.books).where(eq(schema.books.id, args.id)),
      ]);
      const blobKeys = [
        ...(book?.coverBlobKey ? [book.coverBlobKey] : []),
        ...chapters.flatMap((c) => (c.imageBlobKey ? [c.imageBlobKey] : [])),
      ];
      await Promise.allSettled(blobKeys.map((key) => ctx.blobs.delete(key)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
