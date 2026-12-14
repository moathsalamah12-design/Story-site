// موقع قصص — accounts, AI book generation (chapter by chapter), images, plans.
import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, gt, lt, ne } from "drizzle-orm";
import * as schema from "./schema";

const TIERS = {
  short: { min: 15000, max: 35000 },
  medium: { min: 35000, max: 55000 },
  full: { min: 55000, max: 150000 },
} as const;
type Tier = keyof typeof TIERS;

const characterIn = z.object({
  name: z.string().trim().max(60).default(""),
  description: z.string().trim().max(800).default(""),
});
const characterOut = z.object({
  name: z.string(),
  role: z.string(),
  description: z.string(),
});
type Character = z.infer<typeof characterOut>;

type Plan = "free" | "plus" | "pro";

// The three packages. null = unlimited.
const PLANS: Record<
  Plan,
  {
    dailyLimit: number;
    downloadLimit: number | null;
    publishLimit: number | null;
    earnsPoints: boolean;
  }
> = {
  // Free: 3 stories/day, 1 PDF download/day, reads everyone's published
  // stories, cannot publish, watermark + rights stay.
  free: { dailyLimit: 3, downloadLimit: 1, publishLimit: 0, earnsPoints: false },
  // Plus: 15 stories/day, unlimited downloads, publish up to 10 stories.
  plus: { dailyLimit: 15, downloadLimit: null, publishLimit: 10, earnsPoints: false },
  // Pro: 35 stories/day, unlimited downloads and publishing, earns points
  // from views/reads and spends them to boost a story to the top.
  pro: { dailyLimit: 35, downloadLimit: null, publishLimit: null, earnsPoints: true },
};

const BOOST_COSTS: Record<number, number> = { 3: 30, 7: 60, 30: 200 };
type Lang = "ar" | "en";
const langField = z.enum(["ar", "en"]).default("ar");
// Internal prompts stay Arabic; this line switches every output field's
// language so an English book is fully English (title, prose, dialogue).
function langInstruction(lang: Lang): string {
  return lang === "en"
    ? "IMPORTANT: Write every output field in natural, literary English — title, summary, character roles and descriptions, chapter titles, synopses, place names, and all prose — even if the user's idea is written in Arabic. Keep any character names the user gave exactly as written. Dialogue goes in double quotation marks on its own lines, with correct English punctuation."
    : "";
}

const VIEW_POINTS = 1;
const READ_POINTS = 3;

const userOut = z.object({
  id: z.number(),
  username: z.string(),
  displayName: z.string(),
  plan: z.enum(["free", "plus", "pro"]),
  todayCount: z.number(),
  dailyLimit: z.number(),
  points: z.number(),
  downloadsToday: z.number(),
  downloadLimit: z.number().nullable(),
  publishedCount: z.number(),
  publishLimit: z.number().nullable(),
  totalViews: z.number(),
  totalReads: z.number(),
  inviteCode: z.string(),
  invitedCount: z.number(),
  email: z.string().nullable(),
  emailVerified: z.boolean(),
});

const bookOut = z.object({
  id: z.number(),
  title: z.string(),
  summary: z.string(),
  idea: z.string(),
  genre: z.string(),
  audience: z.string(),
  setting: z.string(),
  lengthTier: z.enum(["short", "medium", "full"]),
  targetWords: z.number(),
  minWords: z.number(),
  maxWords: z.number(),
  buildMode: z.enum(["full", "chapters"]),
  language: z.enum(["ar", "en"]),
  showFaces: z.boolean(),
  characters: z.array(characterOut),
  status: z.enum(["writing", "complete"]),
  wordCount: z.number(),
  plannedChapters: z.number(),
  chapterCount: z.number(),
  published: z.boolean(),
  views: z.number(),
  reads: z.number(),
  boosted: z.boolean(),
  boostUntil: z.string().nullable(),
  authorName: z.string(),
  isOwner: z.boolean(),
  isMember: z.boolean(),
  isGroup: z.boolean(),
  isManual: z.boolean(),
  groupCode: z.string(),
  memberCount: z.number(),
  coverUrl: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
type BookOut = z.infer<typeof bookOut>;

const chapterMeta = z.object({
  id: z.number(),
  idx: z.number(),
  title: z.string(),
  synopsis: z.string(),
  place: z.string(),
  wordCount: z.number(),
  imageUrl: z.string().nullable(),
  authorName: z.string(),
});

type BookRow = typeof schema.books.$inferSelect;
type ChapterRow = typeof schema.chapters.$inferSelect;
type UserRow = typeof schema.users.$inferSelect;

interface OutlineItem {
  title: string;
  synopsis: string;
  place: string;
  placeVisual: string;
}

// ---------- small helpers ----------

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function riyadhDay(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toHex(new Uint8Array(digest));
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex).buffer as ArrayBuffer, iterations: 120000 },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function requireUser(ctx: Ctx, token: string): Promise<UserRow> {
  const db = ctx.db<typeof schema>();
  const tokenHash = await sha256Hex(token);
  const [session] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.tokenHash, tokenHash))
    .limit(1);
  if (!session || session.expiresAt.getTime() < Date.now()) {
    throw new Error("انتهت الجلسة، سجّل دخولك من جديد");
  }
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, session.userId)).limit(1);
  if (!user) throw new Error("انتهت الجلسة، سجّل دخولك من جديد");
  return user;
}

async function startSession(ctx: Ctx, userId: number): Promise<string> {
  const token = randomHex(32);
  await ctx.db<typeof schema>().insert(schema.sessions).values({
    userId,
    tokenHash: await sha256Hex(token),
    expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
  });
  return token;
}

async function userPayload(ctx: Ctx, user: UserRow): Promise<z.infer<typeof userOut>> {
  const db = ctx.db<typeof schema>();
  const plan = PLANS[user.plan as Plan];
  const rows = await db
    .select({ id: schema.books.id })
    .from(schema.books)
    .where(
      and(
        eq(schema.books.userId, user.id),
        eq(schema.books.createdDay, riyadhDay()),
        eq(schema.books.isManual, 0),
      ),
    );
  const downloadRows = await db
    .select({ id: schema.downloads.id })
    .from(schema.downloads)
    .where(and(eq(schema.downloads.userId, user.id), eq(schema.downloads.day, riyadhDay())));
  let inviteCode = user.inviteCode ?? "";
  if (!inviteCode) {
    inviteCode = randomHex(4).toUpperCase();
    await db.update(schema.users).set({ inviteCode }).where(eq(schema.users.id, user.id));
  }
  const invitedRows = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.invitedBy, user.id));
  const myBooks = await db
    .select({
      published: schema.books.published,
      views: schema.books.views,
      reads: schema.books.reads,
    })
    .from(schema.books)
    .where(eq(schema.books.userId, user.id));
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    plan: user.plan,
    todayCount: rows.length,
    dailyLimit: plan.dailyLimit,
    points: user.points,
    downloadsToday: downloadRows.length,
    downloadLimit: plan.downloadLimit,
    publishedCount: myBooks.filter((b) => b.published === 1).length,
    publishLimit: plan.publishLimit,
    totalViews: myBooks.reduce((sum, b) => sum + b.views, 0),
    totalReads: myBooks.reduce((sum, b) => sum + b.reads, 0),
    inviteCode,
    invitedCount: invitedRows.length,
    email: user.email,
    emailVerified: user.emailVerifiedAt !== null,
  };
}

// ---------- email verification & password recovery ----------

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "اكتب إيميلًا صحيحًا");
const emailCodeField = z.string().trim().regex(/^\d{6}$/, "رمز التحقق ٦ أرقام");
const EMAIL_CODE_TTL_MS = 15 * 60 * 1000;
const EMAIL_CODE_RESEND_MS = 60 * 1000;
const EMAIL_CODE_MAX_ATTEMPTS = 5;

function randomDigits(count: number): string {
  const buf = new Uint8Array(count);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => String(b % 10)).join("");
}

type EmailCodePurpose = "register" | "link" | "reset";

// Each emailed code states its reason up front — subject, heading and body
// all say whether it is for creating an account, linking an email, or
// resetting the password — so the recipient knows why the message arrived.
const EMAIL_CODE_COPY: Record<
  EmailCodePurpose,
  { subject: string; heading: string; reason: string; codeLabel: string }
> = {
  register: {
    subject: "رمز التحقق لإنشاء حسابك في موقع قصص",
    heading: "إنشاء حساب جديد 🌊",
    reason:
      "وصلتك هذه الرسالة لأنك طلبت إنشاء حساب جديد في موقع قصص. أدخل رمز التحقق التالي في الموقع لإتمام إنشاء حسابك:",
    codeLabel: "رمز التحقق لإنشاء الحساب",
  },
  link: {
    subject: "رمز التحقق لربط إيميلك في موقع قصص",
    heading: "ربط الإيميل بحسابك 🌊",
    reason:
      "وصلتك هذه الرسالة لأنك طلبت ربط هذا الإيميل بحسابك في موقع قصص. أدخل رمز التحقق التالي في الموقع لإتمام الربط:",
    codeLabel: "رمز التحقق لربط الإيميل",
  },
  reset: {
    subject: "رمز إعادة تعيين كلمة المرور في موقع قصص",
    heading: "إعادة تعيين كلمة المرور 🔑",
    reason:
      "وصلتك هذه الرسالة لأنك طلبت إعادة تعيين كلمة مرور حسابك في موقع قصص بعد نسيانها. أدخل الرمز التالي في الموقع واختر كلمة مرور جديدة:",
    codeLabel: "رمز إعادة تعيين كلمة المرور",
  },
};

// The email mirrors the site's night theme: deep sea blue, stars, a black
// star-dusted code box and the gold accent. Inline styles only, RTL, so it
// renders the same in Gmail and other mail clients.
function emailCodeHtml(purpose: EmailCodePurpose, code: string): string {
  const copy = EMAIL_CODE_COPY[purpose];
  const stars =
    '<span style="color:#ffffff;font-size:13px;letter-spacing:14px;">✦&nbsp;&nbsp;·&nbsp;&nbsp;✧&nbsp;&nbsp;·&nbsp;&nbsp;✦&nbsp;&nbsp;·&nbsp;&nbsp;✧&nbsp;&nbsp;·&nbsp;&nbsp;✦</span>';
  return [
    '<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">',
    `<title>${copy.subject}</title></head>`,
    '<body style="margin:0;padding:0;background-color:#03141f;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(180deg,#03141f 0%,#06283d 55%,#0a3a56 100%);background-color:#06283d;padding:36px 14px;">',
    '<tr><td align="center">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:rgba(8,38,56,0.92);border:1px solid rgba(140,200,235,0.35);border-radius:22px;">',
    `<tr><td align="center" style="padding:26px 28px 0 28px;">${stars}</td></tr>`,
    '<tr><td align="center" style="padding:10px 28px 0 28px;font-family:Georgia,\'Traditional Arabic\',serif;font-size:34px;font-weight:bold;color:#eaf6ff;">موقع قصص</td></tr>',
    '<tr><td align="center" style="padding:6px 28px 0 28px;font-family:Tahoma,Arial,sans-serif;font-size:14px;color:#a8c8dc;">اطرح فكرتك، ودع البحر يحوّلها إلى كتاب كامل</td></tr>',
    `<tr><td align="center" style="padding:22px 28px 0 28px;font-family:Georgia,'Traditional Arabic',serif;font-size:23px;font-weight:bold;color:#e8c476;">${copy.heading}</td></tr>`,
    `<tr><td align="center" style="padding:12px 32px 0 32px;font-family:Tahoma,Arial,sans-serif;font-size:16px;line-height:1.9;color:#eaf6ff;">${copy.reason}</td></tr>`,
    `<tr><td align="center" style="padding:18px 28px 0 28px;font-family:Tahoma,Arial,sans-serif;font-size:13px;color:#a8c8dc;">${copy.codeLabel}</td></tr>`,
    '<tr><td align="center" style="padding:8px 28px 0 28px;">',
    '<table role="presentation" cellpadding="0" cellspacing="0"><tr>',
    '<td align="center" style="background-color:#05070a;border:1px solid rgba(255,255,255,0.35);border-radius:999px;padding:16px 40px;">',
    `<span dir="ltr" style="font-family:'Courier New',monospace;font-size:34px;font-weight:bold;letter-spacing:10px;color:#ffffff;">${code}</span>`,
    "</td></tr></table></td></tr>",
    `<tr><td align="center" style="padding:14px 28px 0 28px;">${stars}</td></tr>`,
    '<tr><td align="center" style="padding:16px 32px 0 32px;font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:1.9;color:#a8c8dc;">الرمز صالح لمدة ١٥ دقيقة فقط، ويُستخدم مرة واحدة.<br>لا تشارك الرمز مع أي شخص — فريق موقع قصص لن يطلبه منك أبدًا.<br>إذا لم تطلب هذه الرسالة، تجاهلها ولن يتغيّر شيء في حسابك.</td></tr>',
    '<tr><td align="center" style="padding:22px 28px 26px 28px;font-family:Tahoma,Arial,sans-serif;font-size:13px;color:#7fa8c4;border-top:1px solid rgba(140,200,235,0.2);">تطوير: معاذ سلامه</td></tr>',
    "</table></td></tr></table></body></html>",
  ].join("\n");
}

// The site has no mail server of its own: the code is delivered by the site
// owner's agent through the owner's connected Gmail. Returns false when the
// delivery task could not even be started (the code stays valid for resend).
async function deliverEmailCode(
  ctx: Ctx,
  purpose: EmailCodePurpose,
  email: string,
  code: string,
): Promise<boolean> {
  // Reserved, undeliverable domains: never start a delivery task for them.
  if (/@(example\.(com|org|net)|[^@]+\.(invalid|test|example))$/i.test(email)) return false;
  const copy = EMAIL_CODE_COPY[purpose];
  const body = [
    "أهلًا بك في موقع قصص 🌊",
    "",
    copy.heading,
    "",
    copy.reason,
    "",
    `${copy.codeLabel}: ${code}`,
    "",
    "الرمز صالح لمدة ١٥ دقيقة فقط، ويُستخدم مرة واحدة. لا تشارك الرمز مع أي شخص.",
    "إذا لم تطلب هذه الرسالة، تجاهلها ولن يتغيّر شيء في حسابك.",
    "",
    "تطوير: معاذ سلامه",
  ].join("\n");
  const html = emailCodeHtml(purpose, code);
  try {
    const result = await ctx.agent.spawnTask(
      [
        "مهمة إرسال إيميل تلقائي من موقع قصص (طلبها المستخدم داخل الموقع).",
        `أرسل إيميلًا واحدًا فقط عبر Gmail المربوط إلى: ${email}`,
        `العنوان حرفيًا: ${copy.subject}`,
        "أرسله كرسالة HTML مصممة: استخدم أمر Gmail ‏+send مع خيار --html (راجع +send --help أولًا لمعرفة صيغته الدقيقة)، وضع كود HTML التالي حرفيًا كجسم HTML للرسالة، والنص العادي التالي حرفيًا كجسم نصي بديل إن قبل الأمر الجسمين معًا. إذا تعذّر إرسال HTML لأي سبب، أرسل النص العادي وحده حرفيًا.",
        "كود HTML حرفيًا:",
        html,
        "النص العادي حرفيًا:",
        body,
        "لا ترسل أي شيء آخر، ولا ترد على أي شخص، ولا تعدّل العنوان أو النص أو التصميم، ولا تضف أي نص من عندك.",
        "إذا لم يكن Gmail مربوطًا أو تعذّر الإرسال، أبلغ أن الإرسال تعذّر واذكر السبب باختصار.",
      ].join("\n"),
      { dedupeKey: `email-code-${purpose}-${email}-${await sha256Hex(code)}` },
    );
    return result.ok;
  } catch {
    return false;
  }
}

// Issues a fresh code (replacing any previous one for the same purpose and
// address), enforcing a resend cooldown and a global hourly cap so the
// owner's mailbox cannot be used to spam arbitrary addresses.
async function issueEmailCode(
  ctx: Ctx,
  purpose: EmailCodePurpose,
  email: string,
  ids: { userId?: number; pendingId?: number },
): Promise<{ sent: boolean }> {
  const db = ctx.db<typeof schema>();
  const [existing] = await db
    .select()
    .from(schema.emailCodes)
    .where(and(eq(schema.emailCodes.purpose, purpose), eq(schema.emailCodes.email, email)))
    .orderBy(desc(schema.emailCodes.id))
    .limit(1);
  if (existing && Date.now() - existing.lastSentAt.getTime() < EMAIL_CODE_RESEND_MS) {
    throw new Error("انتظر دقيقة قبل طلب رمز جديد");
  }
  const recent = await db
    .select({ id: schema.emailCodes.id })
    .from(schema.emailCodes)
    .where(gt(schema.emailCodes.createdAt, new Date(Date.now() - 60 * 60 * 1000)));
  if (recent.length >= 30) {
    throw new Error("كثرت طلبات رموز التحقق، حاول بعد ساعة");
  }
  await db
    .delete(schema.emailCodes)
    .where(and(eq(schema.emailCodes.purpose, purpose), eq(schema.emailCodes.email, email)));
  const code = randomDigits(6);
  await db.insert(schema.emailCodes).values({
    purpose,
    email,
    userId: ids.userId ?? null,
    pendingId: ids.pendingId ?? null,
    codeHash: await sha256Hex(`${purpose}:${email}:${code}`),
    expiresAt: new Date(Date.now() + EMAIL_CODE_TTL_MS),
    lastSentAt: new Date(),
  });
  const sent = await deliverEmailCode(ctx, purpose, email, code);
  return { sent };
}

// Verifies a code, counting failed attempts and burning the code after too
// many. Throws the given message for every failure mode alike.
async function checkEmailCode(
  ctx: Ctx,
  purpose: EmailCodePurpose,
  email: string,
  code: string,
  failMessage: string,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const [row] = await db
    .select()
    .from(schema.emailCodes)
    .where(and(eq(schema.emailCodes.purpose, purpose), eq(schema.emailCodes.email, email)))
    .orderBy(desc(schema.emailCodes.id))
    .limit(1);
  if (!row || row.expiresAt.getTime() < Date.now()) throw new Error(failMessage);
  const hash = await sha256Hex(`${purpose}:${email}:${code}`);
  if (!timingSafeEqual(hash, row.codeHash)) {
    const attempts = row.attempts + 1;
    if (attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      await db.delete(schema.emailCodes).where(eq(schema.emailCodes.id, row.id));
    } else {
      await db
        .update(schema.emailCodes)
        .set({ attempts })
        .where(eq(schema.emailCodes.id, row.id));
    }
    throw new Error(failMessage);
  }
  await db.delete(schema.emailCodes).where(eq(schema.emailCodes.id, row.id));
}

async function verifyCurrentPassword(user: UserRow, password: string): Promise<void> {
  const hash = await hashPassword(password, user.salt);
  if (!timingSafeEqual(hash, user.passwordHash)) {
    throw new Error("كلمة المرور الحالية غير صحيحة");
  }
}

// Sets a new password and signs out every other session (or all sessions
// when keepTokenHash is null, e.g. after a recovery reset).
async function setNewPassword(
  ctx: Ctx,
  user: UserRow,
  newPassword: string,
  keepTokenHash: string | null,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const salt = randomHex(16);
  await db
    .update(schema.users)
    .set({ salt, passwordHash: await hashPassword(newPassword, salt) })
    .where(eq(schema.users.id, user.id));
  if (keepTokenHash) {
    await db
      .delete(schema.sessions)
      .where(
        and(eq(schema.sessions.userId, user.id), ne(schema.sessions.tokenHash, keepTokenHash)),
      );
  } else {
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));
  }
}

async function blobUrl(ctx: Ctx, key: string | null): Promise<string | null> {
  if (!key) return null;
  try {
    return await ctx.blobs.getUrl(key);
  } catch {
    return `./blobs/${key}`;
  }
}

async function bookPayload(
  ctx: Ctx,
  book: BookRow,
  chapterCount: number,
  extra: { authorName?: string; isOwner?: boolean; isMember?: boolean; showGroupCode?: boolean } = {},
): Promise<BookOut> {
  let memberCount = 0;
  if (book.isGroup === 1) {
    const members = await ctx
      .db<typeof schema>()
      .select({ id: schema.bookMembers.id })
      .from(schema.bookMembers)
      .where(eq(schema.bookMembers.bookId, book.id));
    memberCount = members.length;
  }
  return {
    id: book.id,
    title: book.title,
    summary: book.summary,
    idea: book.idea,
    genre: book.genre,
    audience: book.audience,
    setting: book.setting,
    lengthTier: book.lengthTier,
    targetWords: book.targetWords,
    minWords: book.minWords,
    maxWords: book.maxWords,
    buildMode: book.buildMode,
    language: book.language,
    showFaces: book.showFaces === 1,
    characters: parseJson<Character[]>(book.charactersJson, []),
    status: book.status,
    wordCount: book.wordCount,
    plannedChapters: book.plannedChapters,
    chapterCount,
    published: book.published === 1,
    views: book.views,
    reads: book.reads,
    boosted: book.boostUntil !== null && book.boostUntil.getTime() > Date.now(),
    boostUntil: book.boostUntil ? book.boostUntil.toISOString() : null,
    authorName: extra.authorName ?? "",
    isOwner: extra.isOwner ?? true,
    isMember: extra.isMember ?? (extra.isOwner ?? true),
    isGroup: book.isGroup === 1,
    isManual: book.isManual === 1,
    groupCode: extra.showGroupCode ? (book.groupCode ?? "") : "",
    memberCount,
    coverUrl: await blobUrl(ctx, book.coverBlobKey),
    createdAt: book.createdAt.toISOString(),
    updatedAt: book.updatedAt.toISOString(),
  };
}

async function loadOwnedBook(ctx: Ctx, user: UserRow, bookId: number): Promise<BookRow> {
  const [book] = await ctx
    .db<typeof schema>()
    .select()
    .from(schema.books)
    .where(and(eq(schema.books.id, bookId), eq(schema.books.userId, user.id)))
    .limit(1);
  if (!book) throw new Error("الكتاب غير موجود في مكتبتك");
  return book;
}

// A book anyone signed in may read: their own, or a published one.
async function isGroupMember(ctx: Ctx, bookId: number, userId: number): Promise<boolean> {
  const [row] = await ctx
    .db<typeof schema>()
    .select({ id: schema.bookMembers.id })
    .from(schema.bookMembers)
    .where(and(eq(schema.bookMembers.bookId, bookId), eq(schema.bookMembers.userId, userId)))
    .limit(1);
  return Boolean(row);
}

async function loadReadableBook(
  ctx: Ctx,
  user: UserRow,
  bookId: number,
): Promise<{ book: BookRow; isOwner: boolean; isMember: boolean; authorName: string }> {
  const db = ctx.db<typeof schema>();
  const [book] = await db.select().from(schema.books).where(eq(schema.books.id, bookId)).limit(1);
  if (!book) throw new Error("الكتاب غير موجود أو غير منشور");
  const isOwner = book.userId === user.id;
  const isMember = isOwner || (book.isGroup === 1 && (await isGroupMember(ctx, book.id, user.id)));
  if (!isMember && book.published !== 1) {
    throw new Error("الكتاب غير موجود أو غير منشور");
  }
  let authorName = user.displayName;
  if (!isOwner) {
    const [author] = await db
      .select({ displayName: schema.users.displayName })
      .from(schema.users)
      .where(eq(schema.users.id, book.userId))
      .limit(1);
    authorName = author?.displayName ?? "";
  }
  return { book, isOwner, isMember, authorName };
}

// Owner, or a member of a group book: may write/generate chapters and chat.
async function loadWritableBook(
  ctx: Ctx,
  user: UserRow,
  bookId: number,
): Promise<{ book: BookRow; isOwner: boolean }> {
  const { book, isOwner, isMember } = await loadReadableBook(ctx, user, bookId);
  if (!isMember) throw new Error("هذا الكتاب ليس من كتبك ولا من مجموعاتك");
  return { book, isOwner };
}

async function requireGroupReady(ctx: Ctx, book: BookRow): Promise<void> {
  if (book.isGroup !== 1) return;
  const members = await ctx
    .db<typeof schema>()
    .select({ id: schema.bookMembers.id })
    .from(schema.bookMembers)
    .where(eq(schema.bookMembers.bookId, book.id));
  if (members.length < 2) {
    throw new Error("الكتاب الجماعي يحتاج عضوين على الأقل (حتى ٨) قبل بدء الكتابة؛ شارك كود الدعوة مع مجموعتك");
  }
}

// Count a view/read once per reader per day (reads per chapter), never for
// the owner. A pro-plan author earns points for it.
async function recordEngagement(
  ctx: Ctx,
  book: BookRow,
  viewer: UserRow,
  kind: "view" | "read",
  chapterId = 0,
): Promise<boolean> {
  if (viewer.id === book.userId || book.published !== 1) return false;
  const db = ctx.db<typeof schema>();
  try {
    await db.insert(schema.bookViews).values({
      bookId: book.id,
      viewerId: viewer.id,
      chapterId,
      kind,
      day: riyadhDay(),
    });
  } catch {
    return false; // already counted today
  }
  await db
    .update(schema.books)
    .set(
      kind === "view" ? { views: book.views + 1 } : { reads: book.reads + 1 },
    )
    .where(eq(schema.books.id, book.id));
  const [author] = await db.select().from(schema.users).where(eq(schema.users.id, book.userId)).limit(1);
  if (author && PLANS[author.plan as Plan].earnsPoints) {
    const delta = kind === "view" ? VIEW_POINTS : READ_POINTS;
    await db
      .update(schema.users)
      .set({ points: author.points + delta })
      .where(eq(schema.users.id, author.id));
    await db.insert(schema.pointEvents).values({
      userId: author.id,
      bookId: book.id,
      delta,
      reason: kind === "view" ? "مشاهدة قصة منشورة" : "قراءة فصل من قصة منشورة",
    });
  }
  return true;
}

async function loadChapters(ctx: Ctx, bookId: number): Promise<ChapterRow[]> {
  return ctx
    .db<typeof schema>()
    .select()
    .from(schema.chapters)
    .where(eq(schema.chapters.bookId, bookId))
    .orderBy(asc(schema.chapters.idx));
}

async function chapterMetaPayload(ctx: Ctx, ch: ChapterRow): Promise<z.infer<typeof chapterMeta>> {
  return {
    id: ch.id,
    idx: ch.idx,
    title: ch.title,
    synopsis: ch.synopsis,
    place: ch.place,
    wordCount: ch.wordCount,
    imageUrl: await blobUrl(ctx, ch.imageBlobKey),
    authorName: ch.authorName,
  };
}

// ---------- image prompts: place first, faces only on request ----------

function imagePrompt(book: BookRow, sceneVisual: string, isCover: boolean): string {
  const characters = parseJson<Character[]>(book.charactersJson, []);
  const faces = book.showFaces === 1;
  const peopleRule = faces
    ? `Characters may appear with visible faces, consistent with these descriptions: ${characters
        .map((c) => `${c.name}: ${c.description}`)
        .join("; ")}. Keep them secondary to the place.`
    : "Focus entirely on the place and its atmosphere, not on people. No visible faces at all: at most one small distant silhouette, a long shadow, or a figure seen from behind, tiny in the frame. Prefer no figure if the place tells the story alone.";
  return [
    isCover
      ? "Cinematic painterly book cover illustration, portrait composition, no title text."
      : "Cinematic painterly full-page book illustration, portrait composition.",
    `Scene (a real place from the story): ${sceneVisual}`,
    `Consistent art direction for the whole book: ${book.artStyle || "painterly cinematic illustration, deep teal and warm amber light, rich detail"}.`,
    "Craft it carefully: layered depth with a detailed foreground, the place as the midground subject, an atmospheric background, volumetric light, weather, textures and small storytelling objects that hint at the events without showing them literally.",
    peopleRule,
    "No text, no letters, no numbers, no typography, no watermark, no border, no frame.",
    "Keep every important element well inside the frame with generous margins on all sides; nothing important may be cropped at the edges.",
  ].join(" ");
}

async function tryGenerateImage(ctx: Ctx, prompt: string): Promise<string | null> {
  try {
    const img = await ctx.tool.generate_media(prompt, { orientation: "portrait" });
    return img.blobKey;
  } catch {
    return null;
  }
}

// ---------- outline planning in batches ----------

const outlineItemSchema = z.object({
  title: z.string(),
  synopsis: z.string(),
  place: z.string(),
  placeVisual: z.string(),
});

function storyBible(book: BookRow): string {
  const characters = parseJson<Character[]>(book.charactersJson, []);
  return [
    `عنوان الكتاب: ${book.title}`,
    `الفكرة الأصلية: ${book.idea}`,
    book.genre ? `النوع: ${book.genre}` : "",
    book.audience ? `الجمهور: ${book.audience}` : "",
    book.setting ? `المكان/الزمان: ${book.setting}` : "",
    `الملخص: ${book.summary}`,
    "الشخصيات:",
    ...characters.map((c) => `- ${c.name} (${c.role}): ${c.description}`),
  ]
    .filter(Boolean)
    .join("\n");
}

async function planOutlineBatch(
  ctx: Ctx,
  book: BookRow,
  fromIdx: number,
  count: number,
  previous: OutlineItem[],
  lastChapterTail: string,
): Promise<OutlineItem[]> {
  const total = book.plannedChapters;
  const isFinalBatch = fromIdx + count >= total;
  const prompt = [
    "أنت مخطط روايات محترف. خطط فصولا قادمة لكتاب عربي، بحيث تتقدم الحبكة بثبات ولا تتكرر الأحداث.",
    storyBible(book),
    `الكتاب كاملا مخطط له ${total} فصلا تقريبا.`,
    previous.length
      ? `الفصول المخططة حتى الآن:\n${previous.map((o, i) => `${i + 1}. ${o.title}: ${o.synopsis}`).join("\n")}`
      : "هذا أول تخطيط للكتاب.",
    lastChapterTail ? `نهاية آخر فصل مكتوب فعليا:\n${lastChapterTail}` : "",
    `خطط الآن الفصول من ${fromIdx + 1} إلى ${fromIdx + count} فقط (${count} فصول).`,
    isFinalBatch
      ? "هذه الدفعة الأخيرة: يجب أن تصل بالحبكة إلى ذروتها ثم خاتمة مكتملة ومُرضية في الفصل الأخير، وتُغلق الخيوط الرئيسية."
      : "هذه ليست الدفعة الأخيرة: صعّد التوتر وافتح خيوطا تُستكمل لاحقا، ولا تُنهِ القصة.",
    langInstruction(book.language),
    "لكل فصل: عنوان جميل بلغة الكتاب، ملخص أحداث من 3 إلى 5 جمل يوضح ماذا يحدث وماذا يتغير، المكان الرئيسي للفصل بالعربية، ووصف بصري مفصل بالإنجليزية لهذا المكان تحديدا (placeVisual) يصلح لرسم لوحة تركز على المكان وأجوائه والأشياء الصغيرة فيه، لا على وجوه الشخصيات.",
  ]
    .filter(Boolean)
    .join("\n\n");
  const out = await ctx.inference.complete(prompt, {
    schema: z.object({ chapters: z.array(outlineItemSchema).min(1) }),
    timeout_secs: 240,
  });
  return out.chapters.slice(0, count);
}

export const Actions = {
  register: defineAction({
    description:
      "Starts registration with username, display name, email and password: emails a 6-digit verification code and only creates the account once the code is entered (verifyRegistration).",
    request: z.object({
      username: z.string().trim().min(3).max(30),
      displayName: z.string().trim().min(1).max(60),
      email: emailField,
      password: z.string().min(6).max(100),
      inviteCode: z.string().trim().max(20).default(""),
    }),
    response: z.object({ email: z.string(), sent: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const username = args.username.toLowerCase();
      if (username.includes("@")) throw new Error("اسم المستخدم لا يحتوي على @، جرّب اسمًا آخر");
      // Abandoned pending registrations free their username/email after a day.
      await db
        .delete(schema.pendingRegistrations)
        .where(lt(schema.pendingRegistrations.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)));
      const [existingUser] = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.username, username))
        .limit(1);
      if (existingUser) throw new Error("اسم المستخدم هذا مستخدم من قبل، جرّب اسمًا آخر");
      const [existingEmail] = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.email, args.email))
        .limit(1);
      if (existingEmail) throw new Error("هذا الإيميل مسجّل في الموقع من قبل، سجّل دخولك أو استعد كلمة المرور");
      if (args.inviteCode) {
        const [inviter] = await db
          .select({ id: schema.users.id })
          .from(schema.users)
          .where(eq(schema.users.inviteCode, args.inviteCode.toUpperCase()))
          .limit(1);
        if (!inviter) throw new Error("كود الدعوة غير صحيح، تأكد منه أو اتركه فاضيًا");
      }
      const [pendingByUsername] = await db
        .select()
        .from(schema.pendingRegistrations)
        .where(eq(schema.pendingRegistrations.username, username))
        .limit(1);
      const [pendingByEmail] = await db
        .select()
        .from(schema.pendingRegistrations)
        .where(eq(schema.pendingRegistrations.email, args.email))
        .limit(1);
      if (pendingByUsername && pendingByUsername.email !== args.email) {
        throw new Error("اسم المستخدم هذا بانتظار التحقق بإيميل آخر، جرّب اسمًا آخر أو انتظر يومًا");
      }
      if (pendingByEmail && pendingByEmail.username !== username) {
        throw new Error("هذا الإيميل بانتظار التحقق باسم مستخدم آخر، أكمل التحقق أو انتظر يومًا");
      }
      const salt = randomHex(16);
      const values = {
        username,
        displayName: args.displayName,
        email: args.email,
        salt,
        passwordHash: await hashPassword(args.password, salt),
        inviteCode: args.inviteCode.toUpperCase(),
      };
      let pendingId: number;
      if (pendingByEmail) {
        await db
          .update(schema.pendingRegistrations)
          .set(values)
          .where(eq(schema.pendingRegistrations.id, pendingByEmail.id));
        pendingId = pendingByEmail.id;
      } else {
        const [pending] = await db
          .insert(schema.pendingRegistrations)
          .values(values)
          .returning({ id: schema.pendingRegistrations.id });
        if (!pending) throw new Error("تعذّر بدء التسجيل، حاول مرة أخرى");
        pendingId = pending.id;
      }
      const { sent } = await issueEmailCode(ctx, "register", args.email, { pendingId });
      return { email: args.email, sent };
    },
  }),

  verifyRegistration: defineAction({
    description:
      "Completes registration by checking the emailed verification code, creates the account with its verified email, and starts a session.",
    request: z.object({ email: emailField, code: emailCodeField }),
    response: z.object({ token: z.string(), user: userOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [pending] = await db
        .select()
        .from(schema.pendingRegistrations)
        .where(eq(schema.pendingRegistrations.email, args.email))
        .limit(1);
      if (!pending) throw new Error("ما لقينا تسجيلًا بانتظار التحقق بهذا الإيميل، سجّل من جديد");
      await checkEmailCode(
        ctx,
        "register",
        args.email,
        args.code,
        "رمز التحقق غير صحيح أو منتهٍ، تأكد منه أو اطلب رمزًا جديدًا",
      );
      let inviter: UserRow | undefined;
      if (pending.inviteCode) {
        const [found] = await db
          .select()
          .from(schema.users)
          .where(eq(schema.users.inviteCode, pending.inviteCode))
          .limit(1);
        inviter = found;
      }
      const [user] = await db
        .insert(schema.users)
        .values({
          username: pending.username,
          displayName: pending.displayName,
          email: pending.email,
          emailVerifiedAt: new Date(),
          salt: pending.salt,
          passwordHash: pending.passwordHash,
          inviteCode: randomHex(4).toUpperCase(),
          invitedBy: inviter?.id ?? null,
        })
        .returning();
      if (!user) throw new Error("تعذّر إنشاء الحساب، حاول مرة أخرى");
      await db
        .delete(schema.pendingRegistrations)
        .where(eq(schema.pendingRegistrations.id, pending.id));
      if (inviter) {
        await db
          .update(schema.users)
          .set({ points: inviter.points + 20 })
          .where(eq(schema.users.id, inviter.id));
        await db.insert(schema.pointEvents).values({
          userId: inviter.id,
          delta: 20,
          reason: "دعوة صديق سجّل في الموقع",
        });
      }
      const token = await startSession(ctx, user.id);
      return { token, user: await userPayload(ctx, user) };
    },
  }),

  resendRegistrationCode: defineAction({
    description: "Emails a fresh registration verification code (one per minute).",
    request: z.object({ email: emailField }),
    response: z.object({ sent: z.boolean() }),
    async handler(ctx, args) {
      const [pending] = await ctx
        .db<typeof schema>()
        .select({ id: schema.pendingRegistrations.id })
        .from(schema.pendingRegistrations)
        .where(eq(schema.pendingRegistrations.email, args.email))
        .limit(1);
      if (!pending) throw new Error("ما لقينا تسجيلًا بانتظار التحقق بهذا الإيميل، سجّل من جديد");
      return issueEmailCode(ctx, "register", args.email, { pendingId: pending.id });
    },
  }),

  login: defineAction({
    description: "Logs in with username or verified email plus password and starts a session.",
    request: z.object({
      username: z.string().trim().min(1).max(120),
      password: z.string().min(1).max(100),
    }),
    response: z.object({ token: z.string(), user: userOut }),
    async handler(ctx, args) {
      const identifier = args.username.toLowerCase();
      const [user] = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.users)
        .where(
          identifier.includes("@")
            ? eq(schema.users.email, identifier)
            : eq(schema.users.username, identifier),
        )
        .limit(1);
      if (!user) throw new Error("اسم المستخدم أو كلمة المرور غير صحيحة");
      const hash = await hashPassword(args.password, user.salt);
      if (!timingSafeEqual(hash, user.passwordHash)) {
        throw new Error("اسم المستخدم أو كلمة المرور غير صحيحة");
      }
      const token = await startSession(ctx, user.id);
      return { token, user: await userPayload(ctx, user) };
    },
  }),

  requestPasswordReset: defineAction({
    description:
      "Emails a 6-digit password-reset code to the account's verified email when the username or email matches one; always answers the same way so accounts cannot be probed.",
    request: z.object({ identifier: z.string().trim().min(1).max(120) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const identifier = args.identifier.toLowerCase();
      const [user] = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.users)
        .where(
          identifier.includes("@")
            ? eq(schema.users.email, identifier)
            : eq(schema.users.username, identifier),
        )
        .limit(1);
      if (user?.email && user.emailVerifiedAt) {
        try {
          await issueEmailCode(ctx, "reset", user.email, { userId: user.id });
        } catch {
          // Cooldown/cap: stay silent so the answer never reveals the account.
        }
      }
      return { ok: true };
    },
  }),

  resetPasswordWithEmailCode: defineAction({
    description:
      "Sets a new password using the emailed reset code, signs out all other sessions, and starts a fresh session on the same account.",
    request: z.object({
      identifier: z.string().trim().min(1).max(120),
      code: emailCodeField,
      newPassword: z.string().min(6).max(100),
    }),
    response: z.object({ token: z.string(), user: userOut }),
    async handler(ctx, args) {
      const identifier = args.identifier.toLowerCase();
      const [user] = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.users)
        .where(
          identifier.includes("@")
            ? eq(schema.users.email, identifier)
            : eq(schema.users.username, identifier),
        )
        .limit(1);
      if (!user?.email || !user.emailVerifiedAt) {
        throw new Error("رمز الاستعادة غير صحيح أو منتهٍ، تأكد منه أو اطلب رمزًا جديدًا");
      }
      await checkEmailCode(
        ctx,
        "reset",
        user.email,
        args.code,
        "رمز الاستعادة غير صحيح أو منتهٍ، تأكد منه أو اطلب رمزًا جديدًا",
      );
      await setNewPassword(ctx, user, args.newPassword, null);
      await ctx
        .db<typeof schema>()
        .delete(schema.recoveryCodes)
        .where(eq(schema.recoveryCodes.userId, user.id));
      const token = await startSession(ctx, user.id);
      return { token, user: await userPayload(ctx, user) };
    },
  }),

  resetPasswordWithRecoveryCode: defineAction({
    description:
      "Sets a new password using a one-time recovery code (saved by the user or given by the site owner), signs out all other sessions, and starts a fresh session on the same account with its plan and library intact.",
    request: z.object({
      username: z.string().trim().min(1).max(30),
      code: z.string().trim().min(8).max(40),
      newPassword: z.string().min(6).max(100),
    }),
    response: z.object({ token: z.string(), user: userOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const fail = "اسم المستخدم أو رمز الاستعادة غير صحيح أو منتهٍ";
      const [user] = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.username, args.username.toLowerCase()))
        .limit(1);
      if (!user) throw new Error(fail);
      const normalized = args.code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
      const codeHash = await sha256Hex(normalized);
      const [row] = await db
        .select()
        .from(schema.recoveryCodes)
        .where(
          and(
            eq(schema.recoveryCodes.userId, user.id),
            eq(schema.recoveryCodes.codeHash, codeHash),
          ),
        )
        .limit(1);
      if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
        // Count the miss against the account's active codes so guessing is
        // capped; a code burns after 10 failed attempts.
        const active = await db
          .select()
          .from(schema.recoveryCodes)
          .where(eq(schema.recoveryCodes.userId, user.id));
        for (const activeRow of active) {
          if (activeRow.usedAt) continue;
          const attempts = activeRow.attempts + 1;
          if (attempts >= 10) {
            await db
              .delete(schema.recoveryCodes)
              .where(eq(schema.recoveryCodes.id, activeRow.id));
          } else {
            await db
              .update(schema.recoveryCodes)
              .set({ attempts })
              .where(eq(schema.recoveryCodes.id, activeRow.id));
          }
        }
        throw new Error(fail);
      }
      await db
        .update(schema.recoveryCodes)
        .set({ usedAt: new Date() })
        .where(eq(schema.recoveryCodes.id, row.id));
      await setNewPassword(ctx, user, args.newPassword, null);
      const token = await startSession(ctx, user.id);
      return { token, user: await userPayload(ctx, user) };
    },
  }),

  changePassword: defineAction({
    description:
      "Changes the signed-in user's password after checking the current one, and signs out all other sessions.",
    request: z.object({
      token: z.string().min(1),
      currentPassword: z.string().min(1).max(100),
      newPassword: z.string().min(6).max(100),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await verifyCurrentPassword(user, args.currentPassword);
      if (args.newPassword === args.currentPassword) {
        throw new Error("كلمة المرور الجديدة نفس الحالية، اختر واحدة مختلفة");
      }
      await setNewPassword(ctx, user, args.newPassword, await sha256Hex(args.token));
      return { ok: true };
    },
  }),

  createRecoveryCode: defineAction({
    description:
      "Creates a one-time recovery code for the signed-in user (shown once, stored hashed, valid 180 days, replaces any previous code) after checking the current password.",
    request: z.object({
      token: z.string().min(1),
      currentPassword: z.string().min(1).max(100),
    }),
    response: z.object({ code: z.string(), expiresAt: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await verifyCurrentPassword(user, args.currentPassword);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.recoveryCodes).where(eq(schema.recoveryCodes.userId, user.id));
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const buf = new Uint8Array(16);
      crypto.getRandomValues(buf);
      const raw = Array.from(buf, (b) => alphabet[b % alphabet.length]).join("");
      const expiresAt = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000);
      await db.insert(schema.recoveryCodes).values({
        userId: user.id,
        codeHash: await sha256Hex(raw),
        expiresAt,
      });
      const code = [0, 4, 8, 12].map((i) => raw.slice(i, i + 4)).join("-");
      return { code, expiresAt: expiresAt.toISOString() };
    },
  }),

  requestLinkEmail: defineAction({
    description:
      "Emails a verification code to link (or change) the signed-in account's email, after checking the current password. Lets older accounts without an email add one.",
    request: z.object({
      token: z.string().min(1),
      email: emailField,
      currentPassword: z.string().min(1).max(100),
    }),
    response: z.object({ email: z.string(), sent: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      await verifyCurrentPassword(user, args.currentPassword);
      const db = ctx.db<typeof schema>();
      const [other] = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.email, args.email))
        .limit(1);
      if (other && other.id !== user.id) {
        throw new Error("هذا الإيميل مربوط بحساب آخر في الموقع");
      }
      const [pending] = await db
        .select({ id: schema.pendingRegistrations.id })
        .from(schema.pendingRegistrations)
        .where(eq(schema.pendingRegistrations.email, args.email))
        .limit(1);
      if (pending) throw new Error("هذا الإيميل بانتظار التحقق لتسجيل جديد، جرّب إيميلًا آخر");
      const { sent } = await issueEmailCode(ctx, "link", args.email, { userId: user.id });
      return { email: args.email, sent };
    },
  }),

  verifyLinkEmail: defineAction({
    description: "Completes email linking by checking the emailed code and saving the verified email on the account.",
    request: z.object({ token: z.string().min(1), code: emailCodeField }),
    response: z.object({ user: userOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .select()
        .from(schema.emailCodes)
        .where(
          and(eq(schema.emailCodes.purpose, "link"), eq(schema.emailCodes.userId, user.id)),
        )
        .orderBy(desc(schema.emailCodes.id))
        .limit(1);
      if (!row) throw new Error("اطلب رمز تحقق أولًا من خانة ربط الإيميل");
      await checkEmailCode(
        ctx,
        "link",
        row.email,
        args.code,
        "رمز التحقق غير صحيح أو منتهٍ، تأكد منه أو اطلب رمزًا جديدًا",
      );
      const [updated] = await db
        .update(schema.users)
        .set({ email: row.email, emailVerifiedAt: new Date() })
        .where(eq(schema.users.id, user.id))
        .returning();
      if (!updated) throw new Error("تعذّر ربط الإيميل، حاول مرة أخرى");
      ctx.invalidateQueries();
      return { user: await userPayload(ctx, updated) };
    },
  }),

  logout: defineAction({
    description: "Ends the current session.",
    request: z.object({ token: z.string().min(1) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx
        .db<typeof schema>()
        .delete(schema.sessions)
        .where(eq(schema.sessions.tokenHash, await sha256Hex(args.token)));
      return { ok: true };
    },
  }),

  me: defineAction({
    description: "Returns the signed-in user, plan, and today's book-creation usage.",
    request: z.object({ token: z.string().min(1) }),
    response: z.object({ user: userOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      return { user: await userPayload(ctx, user) };
    },
  }),

  setPlan: defineAction({
    description:
      "Switches the account between the three packages in-app: free (3/day, limited downloads, reads published stories), plus (15/day, unlimited downloads, publishing), pro (35/day, unlimited publishing, points and boosts).",
    request: z.object({ token: z.string().min(1), plan: z.enum(["free", "plus", "pro"]) }),
    response: z.object({ user: userOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const [updated] = await ctx
        .db<typeof schema>()
        .update(schema.users)
        .set({ plan: args.plan })
        .where(eq(schema.users.id, user.id))
        .returning();
      if (!updated) throw new Error("تعذّر تحديث الاشتراك");
      ctx.invalidateQueries();
      return { user: await userPayload(ctx, updated) };
    },
  }),

  suggestNames: defineAction({
    description:
      "Suggests 3 sets of character names grounded in the story idea, each name with its role and why it fits; used before creating a book when hero names are blank.",
    request: z.object({
      token: z.string().min(1),
      idea: z.string().trim().min(3).max(2000),
      genre: z.string().trim().max(60).default(""),
      audience: z.string().trim().max(60).default(""),
      setting: z.string().trim().max(300).default(""),
      characters: z.array(characterIn).min(1).max(8),
      language: langField,
    }),
    response: z.object({
      sets: z.array(
        z.object({
          label: z.string(),
          characters: z.array(
            z.object({ name: z.string(), role: z.string(), reason: z.string() }),
          ),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireUser(ctx, args.token);
      const slots = args.characters.map((c, i) => ({
        index: i,
        label: i === 0 ? "البطل/البطلة الرئيسي" : `شخصية ${i + 1}`,
        knownName: c.name,
        description: c.description,
      }));
      const needSupporting = slots.length < 4;
      const totalPerSet = needSupporting ? 4 : slots.length;
      const prompt = [
        "أنت كاتب روايات عربي خبير في بناء الشخصيات. اقترح أسماء شخصيات مبنية بعمق على قصة محددة، لا أسماء عشوائية.",
        `فكرة القصة: ${args.idea}`,
        args.genre ? `النوع: ${args.genre}` : "",
        args.audience ? `الجمهور: ${args.audience}` : "",
        args.setting ? `المكان/الزمان: ${args.setting}` : "",
        "الشخصيات المطلوب تسميتها بالترتيب:",
        ...slots.map(
          (s) =>
            `- ${s.label}${s.knownName ? ` (الاسم الحالي: ${s.knownName} — اقترح بديلا مناسبا أيضا)` : ""}${s.description ? `: وصفها كما كتبه المستخدم: ${s.description}` : ": لم يكتب المستخدم وصفا، استنتج دورها من الفكرة"}`,
        ),
        needSupporting
          ? `أكمل كل مجموعة بشخصيات مساندة مهمة للقصة حتى يصبح عدد كل مجموعة ${totalPerSet} شخصيات بالضبط، الأولى هي البطل.`
          : `كل مجموعة فيها ${totalPerSet} شخصيات بالضبط بنفس ترتيب القائمة أعلاه.`,
        "قدّم 3 مجموعات مختلفة الروح بوضوح (مثلا: أسماء من بيئة القصة نفسها، أسماء ذات معنى رمزي مرتبط بالحبكة، أسماء عصرية بسيطة) مع عنوان قصير لكل مجموعة يصف روحها.",
        "لكل اسم: الدور في القصة، وسبب اختياره مرتبطا تحديدا بفكرة هذه القصة وعالمها وزمانها ومكانها ووصف الشخصية إن وُجد — لا تبريرات عامة تصلح لأي قصة.",
        "راعِ ثقافة عالم القصة وعصرها في الأسماء، وتجنب الأسماء المشهورة جدا لأعمال معروفة.",
        args.language === "en"
          ? "IMPORTANT: Write the set labels, roles and reasons in English. The names themselves must fit the story's world and era; if that world is Arabic, give the names in Latin transliteration."
          : "",
      ]
        .filter(Boolean)
        .join("\n");
      const out = await ctx.inference.complete(prompt, {
        schema: z.object({
          sets: z
            .array(
              z.object({
                label: z.string(),
                characters: z
                  .array(z.object({ name: z.string(), role: z.string(), reason: z.string() }))
                  .min(1),
              }),
            )
            .length(3),
        }),
        timeout_secs: 180,
      });
      return { sets: out.sets };
    },
  }),

  createBook: defineAction({
    description:
      "Creates a book from the user's idea: plans title, summary, characters and chapter outline, generates the cover, and enforces the daily creation limit.",
    request: z.object({
      token: z.string().min(1),
      idea: z.string().trim().min(3).max(2000),
      genre: z.string().trim().max(60).default(""),
      audience: z.string().trim().max(60).default(""),
      setting: z.string().trim().max(300).default(""),
      lengthTier: z.enum(["short", "medium", "full"]),
      targetWords: z.number().int().min(15000).max(150000),
      buildMode: z.enum(["full", "chapters"]),
      language: langField,
      showFaces: z.boolean().default(false),
      group: z.boolean().default(false),
      characters: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(60),
            description: z.string().trim().max(800).default(""),
          }),
        )
        .min(1)
        .max(8),
    }),
    response: z.object({ book: bookOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const tier = TIERS[args.lengthTier as Tier];
      const targetWords = Math.min(tier.max, Math.max(tier.min, args.targetWords));
      const payload = await userPayload(ctx, user);
      if (payload.todayCount >= payload.dailyLimit) {
        throw new Error(
          user.plan === "pro"
            ? "وصلت لحد اليوم في باقتك: 35 قصة. جرّب غدا"
            : user.plan === "plus"
              ? "وصلت لحد اليوم في باقتك: 15 قصة. الباقة الأعلى ترفع الحد إلى 35"
              : "وصلت لحد اليوم في الباقة المجانية: 3 قصص. الباقات الأعلى ترفع الحد إلى 15 ثم 35",
        );
      }
      const plannedChapters = Math.max(6, Math.ceil(targetWords / 2200));
      const firstBatch = Math.min(12, plannedChapters);

      const planPrompt = [
        "أنت روائي عربي محترف ومخطط كتب. ابنِ خطة كتاب كامل من فكرة المستخدم، بأسلوب روائي راقٍ.",
        `فكرة القصة: ${args.idea}`,
        args.genre ? `النوع: ${args.genre}` : "",
        args.audience ? `الجمهور: ${args.audience}` : "",
        args.setting ? `المكان/الزمان: ${args.setting}` : "",
        `حجم الكتاب المستهدف: حوالي ${targetWords} كلمة في ${plannedChapters} فصلا تقريبا.`,
        "الشخصيات كما حددها المستخدم (حافظ على أسمائها حرفيا، وطوّر وصفها بما يناسب القصة دون تغيير جوهر ما كتبه):",
        ...args.characters.map(
          (c, i) => `- ${i === 0 ? "البطل" : `شخصية ${i + 1}`}: ${c.name}${c.description ? ` — ${c.description}` : ""}`,
        ),
        "المطلوب:",
        "1) عنوان أدبي جذاب للكتاب.",
        "2) ملخص مشوّق من 120 إلى 200 كلمة دون حرق النهاية كاملة.",
        "3) لكل شخصية: دورها في القصة ووصف مطوّر (شخصيتها، دافعها، عيبها أو جرحها، علاقتها بالبطل) مبني على وصف المستخدم وفكرة القصة.",
        "4) اتجاه فني بصري واحد بالإنجليزية (artStyle) يوحّد كل صور الكتاب: أسلوب رسم، لوحة ألوان، إضاءة، مزاج.",
        "5) وصف بصري مفصل بالإنجليزية لمشهد الغلاف (coverVisual): مكان محوري من عالم القصة بأجوائه وأشيائه الصغيرة، يركز على المكان لا على الوجوه.",
        `6) مخطط أول ${firstBatch} فصول: لكل فصل عنوان عربي، ملخص أحداث 3-5 جمل، المكان الرئيسي بالعربية، ووصف بصري إنجليزي مفصل لهذا المكان (placeVisual) لرسم لوحة صفحة كاملة قبل الفصل تركز على المكان.`,
        plannedChapters <= firstBatch
          ? "هذه كل فصول الكتاب: أوصل الحبكة إلى ذروة وخاتمة مكتملة في الفصل الأخير."
          : "هذه دفعة أولى فقط من الفصول: ابدأ بقوة وصعّد، ولا تُنهِ القصة.",
        langInstruction(args.language),
      ]
        .filter(Boolean)
        .join("\n");

      const plan = await ctx.inference.complete(planPrompt, {
        schema: z.object({
          title: z.string(),
          summary: z.string(),
          artStyle: z.string(),
          coverVisual: z.string(),
          characters: z.array(characterOut).min(1),
          chapters: z.array(outlineItemSchema).min(1),
        }),
        timeout_secs: 240,
      });

      const characters: Character[] = args.characters.map((c, i) => {
        const refined = plan.characters[i];
        return {
          name: c.name,
          role:
            refined?.role ??
            (args.language === "en"
              ? i === 0
                ? "Protagonist"
                : "Supporting character"
              : i === 0
                ? "البطل"
                : "شخصية مساندة"),
          description: refined?.description || c.description,
        };
      });
      // Keep any extra supporting characters the plan invented beyond the user's list.
      for (let i = args.characters.length; i < plan.characters.length; i++) {
        const extra = plan.characters[i];
        if (extra) characters.push(extra);
      }

      const db = ctx.db<typeof schema>();
      const [book] = await db
        .insert(schema.books)
        .values({
          userId: user.id,
          title: plan.title.trim() || (args.language === "en" ? "Untitled Book" : "كتاب بلا عنوان"),
          summary: plan.summary,
          idea: args.idea,
          genre: args.genre,
          audience: args.audience,
          setting: args.setting,
          lengthTier: args.lengthTier,
          targetWords,
          minWords: tier.min,
          maxWords: tier.max,
          buildMode: args.buildMode,
          language: args.language,
          showFaces: args.showFaces ? 1 : 0,
          charactersJson: JSON.stringify(characters),
          outlineJson: JSON.stringify(plan.chapters.slice(0, firstBatch)),
          artStyle: plan.artStyle,
          coverImagePrompt: plan.coverVisual,
          status: "writing",
          wordCount: 0,
          plannedChapters,
          isGroup: args.group ? 1 : 0,
          groupCode: args.group ? randomHex(4).toUpperCase() : null,
          createdDay: riyadhDay(),
        })
        .returning();
      if (!book) throw new Error("تعذّر إنشاء الكتاب");
      if (args.group) {
        await db.insert(schema.bookMembers).values({
          bookId: book.id,
          userId: user.id,
          role: "owner",
        });
      }

      const coverKey = await tryGenerateImage(ctx, imagePrompt(book, plan.coverVisual, true));
      let finalBook = book;
      if (coverKey) {
        const [updated] = await db
          .update(schema.books)
          .set({ coverBlobKey: coverKey, updatedAt: new Date() })
          .where(eq(schema.books.id, book.id))
          .returning();
        if (updated) finalBook = updated;
      }
      ctx.invalidateQueries();
      return {
        book: await bookPayload(ctx, finalBook, 0, {
          authorName: user.displayName,
          isOwner: true,
          isMember: true,
          showGroupCode: true,
        }),
      };
    },
  }),

  generateNextChapter: defineAction({
    description:
      "Writes the next chapter of a book in novel style with a full-page place illustration, updates the real word count, and marks the book complete at its target.",
    request: z.object({ token: z.string().min(1), bookId: z.number().int().positive() }),
    response: z.object({
      book: bookOut,
      chapter: chapterMeta.nullable(),
      done: z.boolean(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      let { book } = await loadWritableBook(ctx, user, args.bookId);
      await requireGroupReady(ctx, book);
      const existing = await loadChapters(ctx, book.id);
      const nextIdx = existing.length;

      const finish = async (chapter: ChapterRow | null) => ({
        book: await bookPayload(ctx, book, (await loadChapters(ctx, book.id)).length),
        chapter: chapter ? await chapterMetaPayload(ctx, chapter) : null,
        done: book.status === "complete",
      });

      if (book.status === "complete") return finish(existing[existing.length - 1] ?? null);

      if (book.wordCount >= book.targetWords && book.wordCount >= book.minWords) {
        const [updated] = await db
          .update(schema.books)
          .set({ status: "complete", updatedAt: new Date() })
          .where(eq(schema.books.id, book.id))
          .returning();
        if (updated) book = updated;
        ctx.invalidateQueries();
        return finish(existing[existing.length - 1] ?? null);
      }

      // Planned chapters exhausted but still under the tier minimum: extend.
      if (nextIdx >= book.plannedChapters) {
        if (book.wordCount >= book.minWords) {
          const [updated] = await db
            .update(schema.books)
            .set({ status: "complete", updatedAt: new Date() })
            .where(eq(schema.books.id, book.id))
            .returning();
          if (updated) book = updated;
          ctx.invalidateQueries();
          return finish(existing[existing.length - 1] ?? null);
        }
        const extra = Math.max(1, Math.ceil((book.minWords - book.wordCount) / 2000));
        const [updated] = await db
          .update(schema.books)
          .set({ plannedChapters: book.plannedChapters + extra, updatedAt: new Date() })
          .where(eq(schema.books.id, book.id))
          .returning();
        if (updated) book = updated;
      }

      // Make sure the outline covers this chapter.
      let outline = parseJson<OutlineItem[]>(book.outlineJson, []);
      if (outline.length <= nextIdx) {
        const last = existing[existing.length - 1];
        const batchCount = Math.min(12, book.plannedChapters - outline.length);
        const batch = await planOutlineBatch(
          ctx,
          book,
          outline.length,
          Math.max(1, batchCount),
          outline,
          last ? last.content.slice(-1500) : "",
        );
        outline = [...outline, ...batch];
        const [updated] = await db
          .update(schema.books)
          .set({ outlineJson: JSON.stringify(outline), updatedAt: new Date() })
          .where(eq(schema.books.id, book.id))
          .returning();
        if (updated) book = updated;
      }
      const outlineItem = outline[nextIdx];
      if (!outlineItem) throw new Error("تعذّر تخطيط الفصل التالي، حاول مرة أخرى");

      const remainingChapters = Math.max(1, book.plannedChapters - nextIdx);
      const remainingWords = Math.max(600, book.targetWords - book.wordCount);
      const isFinalChapter = remainingChapters === 1 || remainingWords <= 2600;
      let chapterTarget = Math.round(remainingWords / remainingChapters);
      chapterTarget = Math.min(2800, Math.max(1200, chapterTarget));
      if (isFinalChapter) chapterTarget = Math.min(3000, Math.max(900, remainingWords));
      const low = Math.round(chapterTarget * 0.85);
      const high = Math.round(chapterTarget * 1.15);

      const prev = existing[existing.length - 1];
      const nextOutline = outline[nextIdx + 1];
      const prompt = [
        "أنت روائي عربي محترف تكتب فصلا من كتاب. اكتب بأسلوب الروايات الأدبية الراقية، لا بأسلوب الملخصات.",
        storyBible(book),
        `هذا الفصل رقم ${nextIdx + 1} من حوالي ${book.plannedChapters} فصول. كُتب حتى الآن ${book.wordCount} كلمة من هدف ${book.targetWords}.`,
        `عنوان الفصل المخطط: ${outlineItem.title}`,
        `أحداث هذا الفصل: ${outlineItem.synopsis}`,
        `المكان الرئيسي: ${outlineItem.place}`,
        prev
          ? `الفصل السابق بعنوان «${prev.title}» وانتهى بهذا النص (تابع منه بسلاسة دون تكرار):\n${prev.content.slice(-1800)}`
          : "هذا أول فصل في الكتاب: افتتح بمشهد حي يشد القارئ من أول سطر، وقدّم البطل وعالمه عبر الأحداث لا عبر الشرح.",
        nextOutline && !isFinalChapter
          ? `الفصل التالي سيكون عن: ${nextOutline.synopsis} — مهّد له دون أن تسرق أحداثه.`
          : "",
        isFinalChapter
          ? "هذا الفصل الأخير: أوصل الحبكة إلى ذروتها ثم خاتمة مكتملة ومؤثرة تُغلق الخيوط الرئيسية وتترك أثرا."
          : "اختم الفصل بلحظة مشوّقة أو سؤال مفتوح يدفع لقراءة الفصل التالي، دون إنهاء القصة.",
        [
          "قواعد الأسلوب الإلزامية:",
          "- فقرات منفصلة بسطر فارغ بين كل فقرة وأخرى، ومسافات مريحة كالروايات المطبوعة.",
          book.language === "en"
            ? "- Dialogue in double quotation marks, each speaker on their own line, with small gestures and movements around the dialogue."
            : "- الحوار في أسطر مستقلة بين «»، ولكل متكلم سطره، مع إيماءات وحركات صغيرة حول الحوار.",
          book.language === "en"
            ? "- Correct English punctuation throughout."
            : "- علامات ترقيم عربية صحيحة: الفاصلة العربية ، والنقطة . وعلامتا الاستفهام ؟ والتعجب ! ونقاط الحذف … عند الحاجة.",
          "- اهتم بكل تفصيلة صغيرة: الأصوات، الروائح، ملمس الأشياء، الضوء، تعبيرات الوجوه، ما تخفيه الشخصيات وما تظهره.",
          "- أظهر ولا تخبر: حوّل المشاعر إلى أفعال وصور حسية.",
          "- حافظ على أسماء الشخصيات وصفاتها وعلاقاتها كما هي، وعلى تسلسل الأحداث دون تناقض.",
          "- لا عناوين فرعية داخل الفصل، ولا شرح ولا تعليق خارج النص، ولا ذكر أنك ذكاء اصطناعي.",
          `- طول الفصل بين ${low} و${high} كلمة تقريبا. هذا مهم: لا تختصر الأحداث، عِشها مشهدا مشهدا.`,
          langInstruction(book.language),
        ]
          .filter(Boolean)
          .join("\n"),
      ]
        .filter(Boolean)
        .join("\n\n");

      const written = await ctx.inference.complete(prompt, {
        schema: z.object({ title: z.string(), content: z.string() }),
        timeout_secs: 300,
      });
      const content = written.content.trim();
      if (countWords(content) < 200) {
        throw new Error("جاء الفصل قصيرا جدا، حاول توليده مرة أخرى");
      }

      // Full-page illustration BEFORE the chapter: the chapter's place.
      const imageKey = await tryGenerateImage(
        ctx,
        imagePrompt(book, outlineItem.placeVisual || outlineItem.place, false),
      );

      let chapter: ChapterRow | undefined;
      try {
        const [inserted] = await db
          .insert(schema.chapters)
          .values({
            bookId: book.id,
            idx: nextIdx,
            title: written.title.trim() || outlineItem.title,
            synopsis: outlineItem.synopsis,
            place: outlineItem.place,
            content,
            wordCount: countWords(content),
            imageBlobKey: imageKey,
            imagePrompt: outlineItem.placeVisual,
            authorId: user.id,
            authorName: user.displayName,
          })
          .returning();
        chapter = inserted;
      } catch {
        // A parallel call already wrote this chapter; return that one.
        const all = await loadChapters(ctx, book.id);
        chapter = all.find((c) => c.idx === nextIdx);
        if (!chapter) throw new Error("تعذّر حفظ الفصل، حاول مرة أخرى");
        book = (await loadWritableBook(ctx, user, args.bookId)).book;
        return finish(chapter);
      }
      if (!chapter) throw new Error("تعذّر حفظ الفصل، حاول مرة أخرى");

      const newWordCount = book.wordCount + chapter.wordCount;
      const complete =
        newWordCount >= book.targetWords ||
        (nextIdx + 1 >= book.plannedChapters && newWordCount >= book.minWords);
      const [updatedBook] = await db
        .update(schema.books)
        .set({
          wordCount: newWordCount,
          status: complete ? "complete" : "writing",
          updatedAt: new Date(),
        })
        .where(eq(schema.books.id, book.id))
        .returning();
      if (updatedBook) book = updatedBook;
      ctx.invalidateQueries();
      return finish(chapter);
    },
  }),

  listBooks: defineAction({
    description: "Lists the signed-in user's library, newest first.",
    request: z.object({ token: z.string().min(1) }),
    response: z.object({ books: z.array(bookOut), user: userOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const ownRows = await db
        .select()
        .from(schema.books)
        .where(eq(schema.books.userId, user.id))
        .orderBy(desc(schema.books.id));
      const memberships = await db
        .select({ bookId: schema.bookMembers.bookId })
        .from(schema.bookMembers)
        .where(eq(schema.bookMembers.userId, user.id));
      const memberIds = new Set(memberships.map((m) => m.bookId));
      const groupRows =
        memberIds.size === 0
          ? []
          : (await db.select().from(schema.books).where(eq(schema.books.isGroup, 1))).filter((b) =>
              memberIds.has(b.id),
            );
      const byId = new Map<number, BookRow>();
      for (const row of [...ownRows, ...groupRows]) byId.set(row.id, row);
      const rows = [...byId.values()].sort((a, b) => b.id - a.id);
      const authorRows = await db
        .select({ id: schema.users.id, displayName: schema.users.displayName })
        .from(schema.users);
      const authors = new Map(authorRows.map((a) => [a.id, a.displayName]));
      const chapterRows = await db
        .select({ bookId: schema.chapters.bookId })
        .from(schema.chapters);
      const counts = new Map<number, number>();
      for (const r of chapterRows) counts.set(r.bookId, (counts.get(r.bookId) ?? 0) + 1);
      const books: BookOut[] = [];
      for (const row of rows) {
        books.push(
          await bookPayload(ctx, row, counts.get(row.id) ?? 0, {
            authorName: authors.get(row.userId) ?? "",
            isOwner: row.userId === user.id,
            isMember: row.userId === user.id || memberIds.has(row.id),
            showGroupCode: row.userId === user.id || memberIds.has(row.id),
          }),
        );
      }
      return { books, user: await userPayload(ctx, user) };
    },
  }),

  getBook: defineAction({
    description:
      "Returns one book with its chapter list (metadata only). Works for the owner's books and for anyone's published book; a non-owner opening a published book counts as a view.",
    request: z.object({ token: z.string().min(1), bookId: z.number().int().positive() }),
    response: z.object({ book: bookOut, chapters: z.array(chapterMeta) }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book, isOwner, isMember, authorName } = await loadReadableBook(ctx, user, args.bookId);
      const counted = await recordEngagement(ctx, book, user, "view");
      const chapters = await loadChapters(ctx, book.id);
      const metas: z.infer<typeof chapterMeta>[] = [];
      for (const ch of chapters) metas.push(await chapterMetaPayload(ctx, ch));
      return {
        book: await bookPayload(
          ctx,
          counted ? { ...book, views: book.views + 1 } : book,
          chapters.length,
          { authorName, isOwner, isMember, showGroupCode: isMember },
        ),
        chapters: metas,
      };
    },
  }),

  getChapter: defineAction({
    description: "Returns one chapter's full text and its full-page illustration.",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      chapterId: z.number().int().positive(),
    }),
    response: z.object({
      chapter: chapterMeta.extend({ content: z.string() }),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book } = await loadReadableBook(ctx, user, args.bookId);
      const [chapter] = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.chapters)
        .where(and(eq(schema.chapters.id, args.chapterId), eq(schema.chapters.bookId, book.id)))
        .limit(1);
      if (!chapter) throw new Error("الفصل غير موجود");
      await recordEngagement(ctx, book, user, "read", chapter.id);
      return {
        chapter: { ...(await chapterMetaPayload(ctx, chapter)), content: chapter.content },
      };
    },
  }),

  getBookFull: defineAction({
    description:
      "Returns a whole book with all chapter texts and image URLs for PDF export, enforcing the package download limit (free: 1 book/day; plus and pro: unlimited). Re-downloading the same book the same day does not count again.",
    request: z.object({ token: z.string().min(1), bookId: z.number().int().positive() }),
    response: z.object({
      book: bookOut,
      chapters: z.array(chapterMeta.extend({ content: z.string() })),
      downloadsToday: z.number(),
      downloadLimit: z.number().nullable(),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book, isOwner, isMember, authorName } = await loadReadableBook(ctx, user, args.bookId);
      const db = ctx.db<typeof schema>();
      const limit = PLANS[user.plan as Plan].downloadLimit;
      const todayRows = await db
        .select({ bookId: schema.downloads.bookId })
        .from(schema.downloads)
        .where(and(eq(schema.downloads.userId, user.id), eq(schema.downloads.day, riyadhDay())));
      const alreadyToday = todayRows.some((r) => r.bookId === book.id);
      if (limit !== null && !alreadyToday && todayRows.length >= limit) {
        throw new Error(
          "وصلت لحد التحميل اليومي في الباقة المجانية (كتاب واحد في اليوم). الباقات الأعلى تحميلها لا محدود",
        );
      }
      if (!alreadyToday) {
        try {
          await db.insert(schema.downloads).values({
            userId: user.id,
            bookId: book.id,
            day: riyadhDay(),
          });
        } catch {
          /* already recorded */
        }
      }
      const downloadsToday = alreadyToday ? todayRows.length : todayRows.length + 1;
      const chapters = await loadChapters(ctx, book.id);
      const full: (z.infer<typeof chapterMeta> & { content: string })[] = [];
      for (const ch of chapters) {
        full.push({ ...(await chapterMetaPayload(ctx, ch)), content: ch.content });
      }
      ctx.invalidateQueries();
      return {
        book: await bookPayload(ctx, book, chapters.length, {
          authorName,
          isOwner,
          isMember,
          showGroupCode: isMember,
        }),
        chapters: full,
        downloadsToday,
        downloadLimit: limit,
      };
    },
  }),

  listPublicBooks: defineAction({
    description:
      "Lists everyone's published stories for browsing and reading; boosted stories come first, then newest.",
    request: z.object({ token: z.string().min(1) }),
    response: z.object({ books: z.array(bookOut) }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.books)
        .where(eq(schema.books.published, 1))
        .orderBy(desc(schema.books.id));
      const now = Date.now();
      rows.sort((a, b) => {
        const aBoost = a.boostUntil && a.boostUntil.getTime() > now ? 1 : 0;
        const bBoost = b.boostUntil && b.boostUntil.getTime() > now ? 1 : 0;
        if (aBoost !== bBoost) return bBoost - aBoost;
        const aTime = a.publishedAt?.getTime() ?? a.createdAt.getTime();
        const bTime = b.publishedAt?.getTime() ?? b.createdAt.getTime();
        return bTime - aTime;
      });
      const authorRows = await db
        .select({ id: schema.users.id, displayName: schema.users.displayName })
        .from(schema.users);
      const authors = new Map(authorRows.map((a) => [a.id, a.displayName]));
      const chapterRows = await db
        .select({ bookId: schema.chapters.bookId })
        .from(schema.chapters);
      const counts = new Map<number, number>();
      for (const r of chapterRows) counts.set(r.bookId, (counts.get(r.bookId) ?? 0) + 1);
      const books: BookOut[] = [];
      for (const row of rows) {
        books.push(
          await bookPayload(ctx, row, counts.get(row.id) ?? 0, {
            authorName: authors.get(row.userId) ?? "",
            isOwner: row.userId === user.id,
          }),
        );
      }
      return { books };
    },
  }),

  setPublished: defineAction({
    description:
      "Publishes or unpublishes one of the user's books so everyone can read it. Free package cannot publish; plus up to 10 published; pro unlimited.",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      published: z.boolean(),
    }),
    response: z.object({ book: bookOut, user: userOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const book = await loadOwnedBook(ctx, user, args.bookId);
      const db = ctx.db<typeof schema>();
      if (args.published && book.published !== 1) {
        const publishLimit = PLANS[user.plan as Plan].publishLimit;
        if (publishLimit === 0) {
          throw new Error("النشر غير متاح في الباقة المجانية؛ رقِّ باقتك عشان تنشر قصصك للجميع");
        }
        const chapters = await loadChapters(ctx, book.id);
        if (chapters.length === 0) {
          throw new Error("اكتب فصلًا واحدًا على الأقل قبل نشر القصة");
        }
        if (publishLimit !== null) {
          const mine = await db
            .select({ id: schema.books.id })
            .from(schema.books)
            .where(and(eq(schema.books.userId, user.id), eq(schema.books.published, 1)));
          if (mine.length >= publishLimit) {
            throw new Error(
              `وصلت لحد النشر في باقتك (${publishLimit} قصص منشورة). الباقة الأعلى نشرها لا محدود`,
            );
          }
        }
      }
      const [updated] = await db
        .update(schema.books)
        .set({
          published: args.published ? 1 : 0,
          publishedAt: args.published ? new Date() : book.publishedAt,
          updatedAt: new Date(),
        })
        .where(eq(schema.books.id, book.id))
        .returning();
      if (!updated) throw new Error("تعذّر تحديث النشر");
      ctx.invalidateQueries();
      const chapters = await loadChapters(ctx, book.id);
      return {
        book: await bookPayload(ctx, updated, chapters.length, {
          authorName: user.displayName,
          isOwner: true,
          isMember: true,
          showGroupCode: true,
        }),
        user: await userPayload(ctx, user),
      };
    },
  }),

  boostBook: defineAction({
    description:
      "Spends earned points to boost a published story to the top of the public list (pro package): 30 points/3 days, 60/7 days, 200/30 days.",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      days: z.union([z.literal(3), z.literal(7), z.literal(30)]),
    }),
    response: z.object({ book: bookOut, user: userOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      if (!PLANS[user.plan as Plan].earnsPoints) {
        throw new Error("تسريع النشر بالنقاط متاح في الباقة الأعلى");
      }
      const book = await loadOwnedBook(ctx, user, args.bookId);
      if (book.published !== 1) throw new Error("انشر القصة أولًا عشان تسرّع انتشارها");
      const cost = BOOST_COSTS[args.days] ?? 0;
      if (user.points < cost) {
        throw new Error(`نقاطك ${user.points} ولا تكفي؛ تحتاج ${cost} نقطة لهذا التسريع`);
      }
      const db = ctx.db<typeof schema>();
      const base = Math.max(Date.now(), book.boostUntil?.getTime() ?? 0);
      const boostUntil = new Date(base + args.days * 24 * 60 * 60 * 1000);
      const [updatedUser] = await db
        .update(schema.users)
        .set({ points: user.points - cost })
        .where(eq(schema.users.id, user.id))
        .returning();
      const [updatedBook] = await db
        .update(schema.books)
        .set({ boostUntil, updatedAt: new Date() })
        .where(eq(schema.books.id, book.id))
        .returning();
      if (!updatedUser || !updatedBook) throw new Error("تعذّر تسريع النشر");
      await db.insert(schema.pointEvents).values({
        userId: user.id,
        bookId: book.id,
        delta: -cost,
        reason: `تسريع نشر القصة ${args.days} أيام`,
      });
      ctx.invalidateQueries();
      const chapters = await loadChapters(ctx, book.id);
      return {
        book: await bookPayload(ctx, updatedBook, chapters.length, {
          authorName: user.displayName,
          isOwner: true,
          isMember: true,
          showGroupCode: true,
        }),
        user: await userPayload(ctx, updatedUser),
      };
    },
  }),

  regenerateImage: defineAction({
    description:
      "Regenerates the cover image (chapterId omitted) or one chapter's full-page place illustration.",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      chapterId: z.number().int().positive().nullable().default(null),
    }),
    response: z.object({ imageUrl: z.string().nullable() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book } = await loadWritableBook(ctx, user, args.bookId);
      const db = ctx.db<typeof schema>();
      if (args.chapterId === null) {
        const key = await tryGenerateImage(
          ctx,
          imagePrompt(book, book.coverImagePrompt || book.summary, true),
        );
        if (!key) throw new Error("تعذّر رسم الغلاف الآن، حاول بعد قليل");
        await db
          .update(schema.books)
          .set({ coverBlobKey: key, updatedAt: new Date() })
          .where(eq(schema.books.id, book.id));
        ctx.invalidateQueries();
        return { imageUrl: await blobUrl(ctx, key) };
      }
      const [chapter] = await db
        .select()
        .from(schema.chapters)
        .where(and(eq(schema.chapters.id, args.chapterId), eq(schema.chapters.bookId, book.id)))
        .limit(1);
      if (!chapter) throw new Error("الفصل غير موجود");
      const key = await tryGenerateImage(
        ctx,
        imagePrompt(book, chapter.imagePrompt || chapter.place || chapter.synopsis, false),
      );
      if (!key) throw new Error("تعذّر رسم صورة الفصل الآن، حاول بعد قليل");
      await db
        .update(schema.chapters)
        .set({ imageBlobKey: key })
        .where(eq(schema.chapters.id, chapter.id));
      ctx.invalidateQueries();
      return { imageUrl: await blobUrl(ctx, key) };
    },
  }),

  createManualBook: defineAction({
    description:
      "Creates a book the user writes themselves in the writing studio (no AI generation, does not count toward the daily AI story limit).",
    request: z.object({
      token: z.string().min(1),
      title: z.string().trim().min(1).max(120),
      idea: z.string().trim().max(2000).default(""),
      genre: z.string().trim().max(60).default(""),
      audience: z.string().trim().max(60).default(""),
      setting: z.string().trim().max(300).default(""),
      group: z.boolean().default(false),
      language: langField,
    }),
    response: z.object({ book: bookOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [book] = await db
        .insert(schema.books)
        .values({
          userId: user.id,
          title: args.title,
          summary: args.idea,
          idea: args.idea,
          genre: args.genre,
          audience: args.audience,
          setting: args.setting,
          lengthTier: "short",
          targetWords: 0,
          minWords: 0,
          maxWords: 0,
          buildMode: "chapters",
          language: args.language,
          charactersJson: "[]",
          outlineJson: "[]",
          coverImagePrompt: args.idea || args.title,
          status: "writing",
          wordCount: 0,
          plannedChapters: 0,
          isManual: 1,
          isGroup: args.group ? 1 : 0,
          groupCode: args.group ? randomHex(4).toUpperCase() : null,
          createdDay: riyadhDay(),
        })
        .returning();
      if (!book) throw new Error("تعذّر إنشاء الكتاب");
      if (args.group) {
        await db.insert(schema.bookMembers).values({
          bookId: book.id,
          userId: user.id,
          role: "owner",
        });
      }
      ctx.invalidateQueries();
      return {
        book: await bookPayload(ctx, book, 0, {
          authorName: user.displayName,
          isOwner: true,
          isMember: true,
          showGroupCode: true,
        }),
      };
    },
  }),

  addManualChapter: defineAction({
    description:
      "Adds a chapter written by hand by the book owner or a group-book member (group books need at least 2 members, max 8).",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      title: z.string().trim().min(1).max(160),
      content: z.string().trim().min(1).max(60000),
      place: z.string().trim().max(200).default(""),
    }),
    response: z.object({ book: bookOut, chapter: chapterMeta }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book, isOwner } = await loadWritableBook(ctx, user, args.bookId);
      await requireGroupReady(ctx, book);
      const db = ctx.db<typeof schema>();
      const existing = await loadChapters(ctx, book.id);
      const [chapter] = await db
        .insert(schema.chapters)
        .values({
          bookId: book.id,
          idx: existing.length,
          title: args.title,
          place: args.place,
          content: args.content,
          wordCount: countWords(args.content),
          imagePrompt: args.place,
          authorId: user.id,
          authorName: user.displayName,
        })
        .returning();
      if (!chapter) throw new Error("تعذّر حفظ الفصل");
      const total = existing.reduce((sum, c) => sum + c.wordCount, 0) + chapter.wordCount;
      const [updated] = await db
        .update(schema.books)
        .set({ wordCount: total, updatedAt: new Date() })
        .where(eq(schema.books.id, book.id))
        .returning();
      ctx.invalidateQueries();
      return {
        book: await bookPayload(ctx, updated ?? book, existing.length + 1, {
          authorName: isOwner ? user.displayName : "",
          isOwner,
          isMember: true,
          showGroupCode: true,
        }),
        chapter: await chapterMetaPayload(ctx, chapter),
      };
    },
  }),

  updateChapter: defineAction({
    description:
      "Edits a hand-written chapter's title and text (book owner or the chapter's author).",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      chapterId: z.number().int().positive(),
      title: z.string().trim().min(1).max(160),
      content: z.string().trim().min(1).max(60000),
    }),
    response: z.object({ chapter: chapterMeta }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book, isOwner } = await loadWritableBook(ctx, user, args.bookId);
      const db = ctx.db<typeof schema>();
      const [chapter] = await db
        .select()
        .from(schema.chapters)
        .where(and(eq(schema.chapters.id, args.chapterId), eq(schema.chapters.bookId, book.id)))
        .limit(1);
      if (!chapter) throw new Error("الفصل غير موجود");
      if (!isOwner && chapter.authorId !== user.id) {
        throw new Error("تقدر تعدّل فصولك أنت فقط، أو صاحب الكتاب يعدّل أي فصل");
      }
      const [updated] = await db
        .update(schema.chapters)
        .set({ title: args.title, content: args.content, wordCount: countWords(args.content) })
        .where(eq(schema.chapters.id, chapter.id))
        .returning();
      if (!updated) throw new Error("تعذّر حفظ التعديل");
      const all = await loadChapters(ctx, book.id);
      await db
        .update(schema.books)
        .set({
          wordCount: all.reduce((sum, c) => sum + c.wordCount, 0),
          updatedAt: new Date(),
        })
        .where(eq(schema.books.id, book.id));
      ctx.invalidateQueries();
      return { chapter: await chapterMetaPayload(ctx, updated) };
    },
  }),

  updateBookMeta: defineAction({
    description: "Updates a book's title, summary, and genre (owner only).",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      title: z.string().trim().min(1).max(160),
      summary: z.string().trim().max(4000).default(""),
      genre: z.string().trim().max(60).default(""),
    }),
    response: z.object({ book: bookOut }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const book = await loadOwnedBook(ctx, user, args.bookId);
      const [updated] = await ctx
        .db<typeof schema>()
        .update(schema.books)
        .set({
          title: args.title,
          summary: args.summary,
          genre: args.genre,
          updatedAt: new Date(),
        })
        .where(eq(schema.books.id, book.id))
        .returning();
      if (!updated) throw new Error("تعذّر حفظ التعديل");
      ctx.invalidateQueries();
      const chapters = await loadChapters(ctx, book.id);
      return {
        book: await bookPayload(ctx, updated, chapters.length, {
          authorName: user.displayName,
          isOwner: true,
          isMember: true,
          showGroupCode: true,
        }),
      };
    },
  }),

  joinGroup: defineAction({
    description:
      "Joins a group book with its invite code. Groups hold 2 to 8 members.",
    request: z.object({ token: z.string().min(1), code: z.string().trim().min(3).max(20) }),
    response: z.object({ book: bookOut, alreadyMember: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const [book] = await db
        .select()
        .from(schema.books)
        .where(eq(schema.books.groupCode, args.code.toUpperCase()))
        .limit(1);
      if (!book || book.isGroup !== 1) {
        throw new Error("كود المجموعة غير صحيح، تأكد منه من صاحب الكتاب");
      }
      const members = await db
        .select()
        .from(schema.bookMembers)
        .where(eq(schema.bookMembers.bookId, book.id));
      const already = members.some((m) => m.userId === user.id);
      if (!already) {
        if (members.length >= 8) {
          throw new Error("المجموعة ممتلئة: الحد الأعلى ٨ أعضاء");
        }
        await db.insert(schema.bookMembers).values({
          bookId: book.id,
          userId: user.id,
          role: book.userId === user.id ? "owner" : "member",
        });
      }
      ctx.invalidateQueries();
      const chapters = await loadChapters(ctx, book.id);
      const [author] = await db
        .select({ displayName: schema.users.displayName })
        .from(schema.users)
        .where(eq(schema.users.id, book.userId))
        .limit(1);
      return {
        book: await bookPayload(ctx, book, chapters.length, {
          authorName: author?.displayName ?? "",
          isOwner: book.userId === user.id,
          isMember: true,
          showGroupCode: true,
        }),
        alreadyMember: already,
      };
    },
  }),

  leaveGroup: defineAction({
    description: "Leaves a group book (the owner cannot leave; they can delete the book).",
    request: z.object({ token: z.string().min(1), bookId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book, isOwner } = await loadWritableBook(ctx, user, args.bookId);
      if (isOwner) throw new Error("صاحب الكتاب الجماعي ما يقدر يغادر؛ يقدر يحذف الكتاب");
      await ctx
        .db<typeof schema>()
        .delete(schema.bookMembers)
        .where(
          and(eq(schema.bookMembers.bookId, book.id), eq(schema.bookMembers.userId, user.id)),
        );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getGroup: defineAction({
    description:
      "Returns a group book's members (2-8), invite code, and discussion messages for its members.",
    request: z.object({ token: z.string().min(1), bookId: z.number().int().positive() }),
    response: z.object({
      code: z.string(),
      members: z.array(
        z.object({
          displayName: z.string(),
          username: z.string(),
          role: z.enum(["owner", "member"]),
          isYou: z.boolean(),
        }),
      ),
      messages: z.array(
        z.object({
          id: z.number(),
          authorName: z.string(),
          body: z.string(),
          createdAt: z.string(),
          isYou: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book } = await loadWritableBook(ctx, user, args.bookId);
      if (book.isGroup !== 1) throw new Error("هذا ليس كتابًا جماعيًا");
      const db = ctx.db<typeof schema>();
      const memberRows = await db
        .select()
        .from(schema.bookMembers)
        .where(eq(schema.bookMembers.bookId, book.id))
        .orderBy(asc(schema.bookMembers.id));
      const userRows = await db.select().from(schema.users);
      const byId = new Map(userRows.map((u) => [u.id, u]));
      const messageRows = await db
        .select()
        .from(schema.bookMessages)
        .where(eq(schema.bookMessages.bookId, book.id))
        .orderBy(desc(schema.bookMessages.id))
        .limit(100);
      return {
        code: book.groupCode ?? "",
        members: memberRows.map((m) => ({
          displayName: byId.get(m.userId)?.displayName ?? "",
          username: byId.get(m.userId)?.username ?? "",
          role: m.role,
          isYou: m.userId === user.id,
        })),
        messages: messageRows
          .slice()
          .reverse()
          .map((m) => ({
            id: m.id,
            authorName: m.authorName,
            body: m.body,
            createdAt: m.createdAt.toISOString(),
            isYou: m.userId === user.id,
          })),
      };
    },
  }),

  postMessage: defineAction({
    description: "Posts a message in a group book's discussion.",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive(),
      body: z.string().trim().min(1).max(1000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const { book } = await loadWritableBook(ctx, user, args.bookId);
      if (book.isGroup !== 1) throw new Error("هذا ليس كتابًا جماعيًا");
      await ctx.db<typeof schema>().insert(schema.bookMessages).values({
        bookId: book.id,
        userId: user.id,
        authorName: user.displayName,
        body: args.body,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  askAssistant: defineAction({
    description:
      "The site's AI writing assistant: answers questions about the user's story/idea, evaluates whether it needs edits, polishes a draft, continues it, or suggests titles.",
    request: z.object({
      token: z.string().min(1),
      bookId: z.number().int().positive().nullable().default(null),
      title: z.string().trim().max(160).default(""),
      idea: z.string().trim().max(2000).default(""),
      draft: z.string().max(20000).default(""),
      question: z.string().trim().max(1000).default(""),
      mode: z.enum(["ask", "evaluate", "polish", "continue", "titles"]).default("ask"),
      language: langField,
    }),
    response: z.object({ answer: z.string() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      let bookContext = "";
      if (args.bookId !== null) {
        const { book } = await loadReadableBook(ctx, user, args.bookId);
        const chapters = await loadChapters(ctx, book.id);
        bookContext = [
          storyBible(book),
          chapters.length
            ? `الفصول المكتوبة حتى الآن:\n${chapters.map((c) => `${c.idx + 1}. ${c.title}${c.authorName ? ` (بقلم ${c.authorName})` : ""}`).join("\n")}`
            : "لا فصول مكتوبة بعد.",
          chapters.length
            ? `نهاية آخر فصل:\n${(chapters[chapters.length - 1]?.content ?? "").slice(-1500)}`
            : "",
        ]
          .filter(Boolean)
          .join("\n\n");
      }
      const modeInstruction =
        args.mode === "evaluate"
          ? "قيّم الفكرة والنص بصراحة وبلطف: ما نقاط القوة؟ هل تحتاج تعديلًا؟ حدد بالضبط ما يحتاج تعديلًا ولماذا، واقترح تعديلات عملية مرتبة بالأهمية، مع أمثلة قصيرة. لا تعِد كتابة النص كاملًا."
          : args.mode === "polish"
            ? "حسّن صياغة المسودة المرفقة: صحح اللغة وعلامات الترقيم العربية، ورتّب الفقرات والحوار بين «» في أسطر مستقلة، وارفع الأسلوب لأسلوب روائي دون تغيير الأحداث أو المعنى أو صوت الكاتب. أعد النص المحسّن فقط، دون أي شرح قبله أو بعده."
            : args.mode === "continue"
              ? "أكمل القصة من حيث توقفت المسودة بفقرات روائية جديدة بنفس الأسلوب والشخصيات (حوالي ٣٠٠ إلى ٥٠٠ كلمة)، بحوار بين «» وفقرات منفصلة. أعد التكملة فقط دون شرح."
              : args.mode === "titles"
                ? "اقترح ٧ عناوين أدبية بديلة للكتاب، كل عنوان مع سطر قصير يشرح لماذا يناسب القصة."
                : "أجب عن سؤال الكاتب عن قصته وفكرتها إجابة عملية محددة مبنية على نصه هو، لا نصائح عامة. إذا سأل هل تحتاج قصته تعديلًا، كن صريحًا وحدد مواضع التعديل.";
      const prompt = [
        "أنت مساعد كتابة روائية عربي خبير داخل موقع قصص، تساعد كاتبًا يبني قصته بنفسه.",
        bookContext,
        args.title ? `عنوان الكتاب كما كتبه المستخدم: ${args.title}` : "",
        args.idea ? `فكرة القصة كما كتبها المستخدم: ${args.idea}` : "",
        args.draft.trim() ? `مسودة المستخدم الحالية:\n${args.draft.slice(-8000)}` : "لا مسودة مرفقة بعد.",
        args.question ? `سؤال المستخدم: ${args.question}` : "",
        modeInstruction,
        args.language === "en"
          ? "Write your whole answer in English, specific and encouraging without empty flattery. If you polish or continue the draft, use correct English punctuation and dialogue in double quotation marks on its own lines."
          : "اكتب بالعربية الفصيحة القريبة من القارئ، وكن محددًا ومشجعًا دون مجاملة فارغة.",
      ]
        .filter(Boolean)
        .join("\n\n");
      const answer = await ctx.inference.complete(prompt, {
        schema: z.string(),
        timeout_secs: 240,
      });
      return { answer: answer.trim() };
    },
  }),

  deleteBook: defineAction({
    description: "Deletes a book and all its chapters from the user's library.",
    request: z.object({ token: z.string().min(1), bookId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const user = await requireUser(ctx, args.token);
      const book = await loadOwnedBook(ctx, user, args.bookId);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.bookViews).where(eq(schema.bookViews.bookId, book.id));
      await db.delete(schema.bookMembers).where(eq(schema.bookMembers.bookId, book.id));
      await db.delete(schema.bookMessages).where(eq(schema.bookMessages.bookId, book.id));
      await db.delete(schema.chapters).where(eq(schema.chapters.bookId, book.id));
      await db.delete(schema.books).where(eq(schema.books.id, book.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
