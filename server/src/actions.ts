// Actions for موقع قصص: the user submits a story idea and the site turns it
// into a full, chaptered book using server-side model inference. Books and
// chapters are stored in the artifact database.

import {
defineAction,
z,
type ActionsModule,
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
});

const chapterOutSchema = z.object({
  id: z.number(),
  position: z.number(),
  title: z.string(),
  content: z.string(),
});

const bookSummarySchema = z.object({
  id: z.number(),
  title: z.string(),
  idea: z.string(),
  genre: z.string(),
  audience: z.string(),
  summary: z.string(),
  chapterCount: z.number(),
  created_at: z.string(),
});

const generatedBookSchema = z.object({
  title: z.string().min(1),
  genre: z.string().min(1),
  summary: z.string().min(1),
  characters: z.array(characterSchema),
  chapters: z
    .array(z.object({ title: z.string().min(1), content: z.string().min(1) }))
    .min(1),
});

const generatedChapterSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
});

const SYSTEM_PROMPT =
  "أنت روائي عربي محترف يكتب كتبًا قصصية كاملة بالعربية الفصحى الجميلة والسلسة. تكتب قصصًا متماسكة الأحداث والشخصيات من البداية إلى النهاية، بحوارات حية ووصف حسي، وتلتزم بعدد الفصول المطلوب تمامًا. محتواك مناسب للجمهور المطلوب وخالٍ من أي محتوى غير لائق.";

export const Actions = {
  listBooks: defineAction({
    description: "Lists the user's created story books, newest first, with chapter counts.",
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
      return {
        books: rows.map((row) => ({
          id: row.id,
          title: row.title,
          idea: row.idea,
          genre: row.genre,
          audience: row.audience,
          summary: row.summary,
          chapterCount: counts.get(row.id) ?? 0,
          created_at: row.createdAt.toISOString(),
        })),
      };
    },
  }),

  getBook: defineAction({
    description: "Returns one book with its characters and all chapters in reading order.",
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
          created_at: z.string(),
          chapters: z.array(chapterOutSchema),
        })
        .nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [book] = await db.select().from(schema.books).where(eq(schema.books.id, args.id));
      if (!book) return { book: null };
      const chapters = await db
        .select()
        .from(schema.chapters)
        .where(eq(schema.chapters.bookId, book.id))
        .orderBy(asc(schema.chapters.position));
      let characters: z.infer<typeof characterSchema>[] = [];
      try {
        const parsed: unknown = JSON.parse(book.charactersJson);
        const result = z.array(characterSchema).safeParse(parsed);
        if (result.success) characters = result.data;
      } catch {
        characters = [];
      }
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
          characters,
          created_at: book.createdAt.toISOString(),
          chapters: chapters.map((c) => ({
            id: c.id,
            position: c.position,
            title: c.title,
            content: c.content,
          })),
        },
      };
    },
  }),

  generateBook: defineAction({
    description:
      "Creates a complete story book from the user's idea: title, summary, characters and the requested number of chapters, written by the model and saved to the library.",
    request: z.object({
      idea: z.string().trim().min(3, "اكتب فكرة القصة أولًا").max(600),
      genre: z.enum(GENRES).default("تلقائي"),
      audience: z.enum(AUDIENCES).default("الجميع"),
      length: z.enum(["short", "medium", "long"]).default("short"),
      heroName: z.string().trim().max(60).optional(),
      setting: z.string().trim().max(120).optional(),
    }),
    response: z.object({ id: z.number(), title: z.string() }),
    async handler(ctx, args) {
      const chapterCount = LENGTH_CHAPTERS[args.length] ?? 3;
      const genreLine =
        args.genre === "تلقائي"
          ? "اختر أنت النوع الأدبي الأنسب للفكرة (مغامرات، خيال، غموض…) واذكره في حقل النوع."
          : `النوع الأدبي المطلوب: ${args.genre}.`;
      const heroLine = args.heroName
        ? `اسم البطل الرئيسي: ${args.heroName}.`
        : "اختر اسمًا مناسبًا للبطل الرئيسي.";
      const settingLine = args.setting ? `مكان وزمان الأحداث: ${args.setting}.` : "";
      const prompt = [
        `فكرة القصة من المستخدم: ${args.idea}`,
        genreLine,
        `الجمهور المستهدف: ${args.audience}.`,
        heroLine,
        settingLine,
        `اكتب كتابًا قصصيًا كاملًا من ${chapterCount} فصول بالضبط، لكل فصل عنوان، وطول كل فصل بين 170 و240 كلمة.`,
        "اجعل الأحداث متسلسلة ومترابطة عبر الفصول، وطوّر الشخصيات، واختم القصة بنهاية مرضية في الفصل الأخير.",
        "اكتب ملخصًا مشوّقًا للكتاب في سطرين أو ثلاثة، وعرّف بالشخصيات الرئيسية (الاسم، الدور، وصف قصير).",
      ]
        .filter(Boolean)
        .join("\n");

      let generated: z.infer<typeof generatedBookSchema>;
      try {
        generated = await ctx.inference.complete(prompt, {
          schema: generatedBookSchema,
          system: SYSTEM_PROMPT,
          timeout_secs: 600,
        });
      } catch {
        throw new Error("تعذّر إنشاء الكتاب الآن. حاول مرة أخرى بعد قليل.");
      }

      const db = ctx.db<typeof schema>();
      const [book] = await db
        .insert(schema.books)
        .values({
          title: generated.title,
          idea: args.idea,
          genre: generated.genre,
          audience: args.audience,
          summary: generated.summary,
          heroName: args.heroName ?? null,
          setting: args.setting ?? null,
          charactersJson: JSON.stringify(generated.characters),
        })
        .returning();
      if (!book) throw new Error("تعذّر حفظ الكتاب.");

      const statements: BatchItem<"sqlite">[] = generated.chapters.map((chapter, index) =>
        db.insert(schema.chapters).values({
          bookId: book.id,
          position: index + 1,
          title: chapter.title,
          content: chapter.content,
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
      "Writes and appends one new chapter that continues an existing book's story from its last chapter.",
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
      const lastExcerpt = last.content.slice(-1600);
      const prompt = [
        `أنت تكمل كتابًا قصصيًا بعنوان «${book.title}» من نوع ${book.genre}، جمهوره: ${book.audience}.`,
        `فكرة الكتاب الأصلية: ${book.idea}`,
        `ملخص الكتاب: ${book.summary}`,
        `عناوين الفصول السابقة: ${chapters.map((c) => c.title).join("، ")}.`,
        `نهاية الفصل الأخير («${last.title}»):\n${lastExcerpt}`,
        `اكتب فصلًا جديدًا واحدًا يكمل القصة من حيث انتهت، بطول 200 إلى 280 كلمة، بنفس الأسلوب والشخصيات، مع عنوان جديد للفصل. لا تختم القصة نهائيًا إلا إذا كانت النهاية الطبيعية قد حانت.`,
      ].join("\n");

      let generated: z.infer<typeof generatedChapterSchema>;
      try {
        generated = await ctx.inference.complete(prompt, {
          schema: generatedChapterSchema,
          system: SYSTEM_PROMPT,
          timeout_secs: 300,
        });
      } catch {
        throw new Error("تعذّرت كتابة الفصل الجديد الآن. حاول مرة أخرى بعد قليل.");
      }

      const position = last.position + 1;
      await db.insert(schema.chapters).values({
        bookId: book.id,
        position,
        title: generated.title,
        content: generated.content,
      });
      ctx.invalidateQueries();
      return { position, title: generated.title };
    },
  }),

  deleteBook: defineAction({
    description: "Deletes one book and all of its chapters from the library.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.chapters).where(eq(schema.chapters.bookId, args.id)),
        db.delete(schema.books).where(eq(schema.books.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
