import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Check,
  ChevronRight,
  Download,
  Feather,
  ImagePlus,
  Library,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type BookSummary = ApiResponse<typeof api, "listBooks">["books"][number];
type BookDetail = NonNullable<ApiResponse<typeof api, "getBook">["book"]>;
type NameCast = ApiResponse<typeof api, "suggestNames">["casts"][number];
type ChosenCharacter = { name: string; role?: string };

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

const LENGTHS = [
  { value: "short", label: "قصير · ٣ فصول" },
  { value: "medium", label: "متوسط · ٥ فصول" },
  { value: "long", label: "طويل · ٧ فصول" },
] as const;

const IDEA_SUGGESTIONS = [
  "قطّ صغير يبحث عن القمر الذي اختفى من السماء",
  "ساعة قديمة في سوق عتيق تعيد من يلمسها إلى الماضي",
  "روبوت وحيد يتعلّم زراعة الورد على كوكب مهجور",
  "قرية ساحلية يظهر فيها حوت يغنّي كل فجر",
  "طالب يكتشف بابًا سريًا في مكتبة الجامعة يقود إلى عوالم أخرى",
];

// Fallback cover palettes for books whose generated cover is missing
// (older books, or a drawing that failed) — each genre its own colours.
const COVER_STYLES: Record<string, { bg: string; band: string; ink: string; ornament: string }> = {
  مغامرات: { bg: "#14532d", band: "#dfaf4e", ink: "#f5f0dc", ornament: "✦" },
  خيال: { bg: "#3b1470", band: "#9a8cdb", ink: "#efeaff", ornament: "☾" },
  "رعب وغموض": { bg: "#1c1c22", band: "#8f2d3c", ink: "#e8e4da", ornament: "♱" },
  غموض: { bg: "#1c1c22", band: "#8f2d3c", ink: "#e8e4da", ornament: "♱" },
  رومانسية: { bg: "#6d1f3c", band: "#e8a0b4", ink: "#fdeef2", ornament: "❀" },
  "خيال علمي": { bg: "#0b3550", band: "#4ecdc4", ink: "#e2f5f3", ornament: "✧" },
  أطفال: { bg: "#b4551f", band: "#ffd166", ink: "#fff7e6", ornament: "★" },
  كوميديا: { bg: "#8a6d1a", band: "#ffe066", ink: "#fffbe8", ornament: "☺" },
  دراما: { bg: "#37474f", band: "#b0bec5", ink: "#eceff1", ornament: "❦" },
};
const DEFAULT_COVER = { bg: "#2a2347", band: "#dfaf4e", ink: "#f2edff", ornament: "✦" };

function coverStyle(genre: string) {
  for (const key of Object.keys(COVER_STYLES)) {
    if (genre.includes(key)) return COVER_STYLES[key] ?? DEFAULT_COVER;
  }
  return DEFAULT_COVER;
}

function BookCover({ book, large }: { book: BookSummary | BookDetail; large?: boolean }) {
  const style = coverStyle(book.genre);
  const chapterCount = "chapterCount" in book ? book.chapterCount : book.chapters.length;

  // Generated cover illustration with the title laid over it like a real book.
  if (book.coverUrl) {
    return (
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md shadow-[0_10px_24px_rgba(0,0,0,0.45)]">
        <img
          src={book.coverUrl}
          alt={`غلاف كتاب ${book.title}`}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-y-0 right-0 w-[5%] bg-black/25" aria-hidden="true" />
        <div
          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-[10%] pb-[8%] pt-[26%] text-center text-white"
          aria-hidden="true"
        >
          <div className="text-[10px] tracking-wide text-white/80">{book.genre}</div>
          <div className={`font-book font-bold leading-snug ${large ? "mt-1 text-3xl" : "mt-0.5 text-[17px]"}`}>
            {book.title}
          </div>
          <div className="mt-1 text-[10px] text-white/75">{chapterCount} فصول</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative flex aspect-[2/3] w-full flex-col overflow-hidden rounded-md shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
      style={{ backgroundColor: style.bg, color: style.ink }}
      aria-hidden="true"
    >
      {/* spine strip (on the right in RTL) */}
      <div className="absolute inset-y-0 right-0 w-[7%]" style={{ backgroundColor: style.band, opacity: 0.9 }} />
      <div className="absolute inset-y-0 right-[7%] w-px bg-black/30" />
      <div className="flex flex-1 flex-col items-center justify-between px-[14%] py-[10%] text-center">
        <div className="text-[10px] tracking-wide opacity-80" style={{ color: style.band }}>
          {book.genre}
        </div>
        <div>
          <div style={{ color: style.band }} className={large ? "text-3xl" : "text-xl"}>
            {style.ornament}
          </div>
          <div className={`font-book font-bold leading-snug ${large ? "mt-3 text-3xl" : "mt-2 text-[17px]"}`}>
            {book.title}
          </div>
        </div>
        <div className="text-[10px] opacity-75">{chapterCount} فصول</div>
      </div>
      <div className="h-[6px] w-full" style={{ backgroundColor: style.band }} />
    </div>
  );
}

export function App() {
  const [openBookId, setOpenBookId] = useState<number | null>(null);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]" dir="rtl">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {openBookId === null ? (
        <HomeView onOpenBook={setOpenBookId} />
      ) : (
        <ReaderView bookId={openBookId} onBack={() => setOpenBookId(null)} />
      )}
    </div>
  );
}

function HomeView({ onOpenBook }: { onOpenBook: (id: number) => void }) {
  const queryClient = useQueryClient();
  const books = useQuery({
    queryKey: ["books"],
    queryFn: () => api.listBooks({ limit: 50 }),
  });

  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState<(typeof GENRES)[number]>("تلقائي");
  const [audience, setAudience] = useState<(typeof AUDIENCES)[number]>("الجميع");
  const [length, setLength] = useState<(typeof LENGTHS)[number]["value"]>("short");
  const [heroNamesText, setHeroNamesText] = useState("");
  const [setting, setSetting] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [ideaError, setIdeaError] = useState("");
  const [namesError, setNamesError] = useState("");
  const [formError, setFormError] = useState("");

  // Suggested name casts, shown before any writing happens when the user
  // has not named the heroes themselves.
  const [casts, setCasts] = useState<NameCast[] | null>(null);
  const [selectedCast, setSelectedCast] = useState(0);
  const [castCharacters, setCastCharacters] = useState<
    { name: string; role: string; reason: string }[]
  >([]);
  const castsRef = useRef<HTMLDivElement>(null);

  const manualNames = useMemo(
    () =>
      heroNamesText
        .split(/[،,]/)
        .map((name) => name.trim())
        .filter(Boolean),
    [heroNamesText],
  );

  const clearCasts = () => {
    setCasts(null);
    setCastCharacters([]);
    setNamesError("");
  };

  const pickCast = (castList: NameCast[], index: number) => {
    const cast = castList[index];
    if (!cast) return;
    setSelectedCast(index);
    setCastCharacters(cast.characters.map((c) => ({ ...c })));
    setNamesError("");
  };

  const suggest = useMutation({
    mutationFn: async () =>
      await api.suggestNames({
        idea: idea.trim(),
        genre,
        audience,
        setting: setting.trim() ? setting.trim() : undefined,
      }),
    onSuccess: (result) => {
      setFormError("");
      setCasts(result.casts);
      pickCast(result.casts, 0);
    },
    onError: () => setFormError("تعذّر اقتراح الأسماء الآن. جرّب مرة أخرى بعد قليل."),
  });

  const generate = useMutation({
    mutationFn: async (characters: ChosenCharacter[]) =>
      await api.generateBook({
        idea: idea.trim(),
        genre,
        audience,
        length,
        characters,
        setting: setting.trim() ? setting.trim() : undefined,
      }),
    onSuccess: (result) => {
      setIdea("");
      setHeroNamesText("");
      setSetting("");
      setFormError("");
      clearCasts();
      queryClient.invalidateQueries({ queryKey: ["books"] });
      onOpenBook(result.id);
    },
    onError: () => setFormError("تعذّر إنشاء الكتاب الآن. جرّب مرة أخرى بعد قليل."),
  });

  useEffect(() => {
    if (casts) castsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [casts]);

  const busy = suggest.isPending || generate.isPending;

  const submit = () => {
    if (idea.trim().length < 3) {
      setIdeaError("اكتب فكرة قصتك أولًا — جملة واحدة تكفي للبداية.");
      return;
    }
    setIdeaError("");
    setFormError("");
    if (manualNames.length > 0) {
      // The user named the heroes themselves: write the book directly.
      generate.mutate(manualNames.map((name) => ({ name })));
    } else {
      // No names yet: suggest story-based names first, write nothing yet.
      suggest.mutate();
    }
  };

  const confirmCast = () => {
    const characters = castCharacters
      .map((c) => ({ name: c.name.trim(), role: c.role.trim() ? c.role.trim() : undefined }))
      .filter((c) => c.name.length > 0);
    if (characters.length === 0) {
      setNamesError("اختر مجموعة أسماء أو اكتب اسم بطل واحد على الأقل قبل إنشاء الكتاب.");
      return;
    }
    setNamesError("");
    setFormError("");
    generate.mutate(characters);
  };

  const bookList = books.data?.books ?? [];

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-16">
      {/* Composer */}
      <section className="pt-8">
        <div className="flex items-center gap-2 text-[var(--accent)]">
          <Feather className="h-5 w-5" aria-hidden="true" />
          <span className="text-sm font-semibold">صانع القصص</span>
        </div>
        <h1 className="font-book mt-3 text-4xl font-bold leading-tight">
          اطرح فكرتك…
          <br />
          <span className="text-[var(--accent)]">ونصنع منها كتابًا</span>
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--dim)]">
          اكتب فكرة قصتك، وسمِّ أبطالها بنفسك أو دعنا نقترح لك أسماء مبنية على قصتك تختار منها،
          وسيؤلّف الموقع كتابًا كاملًا بفصول وشخصيات وغلاف مرسوم وصورة لكل فصل.
        </p>

        <div className="mt-6 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_16px_40px_rgba(0,0,0,0.35)] sm:p-5">
          <label htmlFor="idea" className="text-sm font-semibold">
            ما فكرة قصتك؟
          </label>
          <textarea
            {...FIELDS.generateBook.idea}
            id="idea"
            value={idea}
            onChange={(event) => {
              setIdea(event.target.value);
              if (casts) clearCasts();
            }}
            rows={3}
            placeholder="مثال: بحّار عجوز يجد خريطة لكنز يتحرك مكانه كل ليلة…"
            className="mt-2 w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--bg-deep)] px-3 py-3 text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
          />
          {ideaError && (
            <p role="alert" className="mt-2 text-sm text-red-300">
              {ideaError}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {IDEA_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setIdea(suggestion);
                  setIdeaError("");
                  if (casts) clearCasts();
                }}
                className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-[var(--dim)] transition-colors hover:text-[var(--text)]"
              >
                {suggestion}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <label htmlFor="hero-names" className="text-sm font-semibold">
              أسماء الأبطال
            </label>
            <input
              id="hero-names"
              value={heroNamesText}
              onChange={(event) => setHeroNamesText(event.target.value)}
              placeholder="مثال: ليلى، العم سالم، القبطان راشد"
              aria-describedby="hero-names-hint"
              className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-deep)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
            />
            <p id="hero-names-hint" className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
              اكتب أسماء أبطالك مفصولة بفاصلة، أو اتركها فارغة وسنقترح لك أسماء مبنية على قصتك
              تختار منها — لن تُكتب القصة قبل أن تعتمد الأسماء.
            </p>
          </div>

          <div className="mt-5">
            <span className="text-sm font-semibold">نوع القصة</span>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="نوع القصة">
              {GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={genre === g}
                  onClick={() => {
                    setGenre(g);
                    if (casts) clearCasts();
                  }}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    genre === g
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="audience" className="text-sm font-semibold">
                الجمهور
              </label>
              <select
                id="audience"
                value={audience}
                onChange={(event) => {
                  setAudience(event.target.value as (typeof AUDIENCES)[number]);
                  if (casts) clearCasts();
                }}
                className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-deep)] px-3 py-2.5 text-base text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              >
                {AUDIENCES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="length" className="text-sm font-semibold">
                طول الكتاب
              </label>
              <select
                id="length"
                value={length}
                onChange={(event) => setLength(event.target.value as (typeof LENGTHS)[number]["value"])}
                className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-deep)] px-3 py-2.5 text-base text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              >
                {LENGTHS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            aria-expanded={showDetails}
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-[var(--violet)]"
          >
            <Plus className={`h-4 w-4 transition-transform ${showDetails ? "rotate-45" : ""}`} aria-hidden="true" />
            تفاصيل إضافية: مكان وزمان الأحداث
          </button>
          {showDetails && (
            <div className="mt-3">
              <label htmlFor="setting" className="text-sm font-semibold">
                مكان وزمان الأحداث (اختياري)
              </label>
              <input
                {...FIELDS.generateBook.setting}
                id="setting"
                value={setting}
                onChange={(event) => {
                  setSetting(event.target.value);
                  if (casts) clearCasts();
                }}
                placeholder="مثال: مدينة ساحلية قديمة"
                className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-deep)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          )}

          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3.5 text-base font-bold text-[var(--on-accent)] shadow-[0_8px_24px_rgba(223,175,78,0.35)] transition-opacity disabled:opacity-70"
          >
            {suggest.isPending ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                جارٍ اقتراح أسماء تناسب قصتك…
              </>
            ) : generate.isPending ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                جارٍ تأليف كتابك ورسم صوره…
              </>
            ) : manualNames.length > 0 ? (
              <>
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                اصنع كتابي
              </>
            ) : (
              <>
                <Users className="h-5 w-5" aria-hidden="true" />
                اقترح أسماء الأبطال أولًا
              </>
            )}
          </button>
          {generate.isPending && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-sm text-[var(--dim)]" role="status">
              نكتب الفصول ونرسم الغلاف وصورة لكل فصل
              <span className="quill-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              <span className="quill-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              <span className="quill-dot inline-block h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              <span>قد يستغرق الأمر بضع دقائق</span>
            </p>
          )}
          {formError && (
            <p role="alert" className="mt-3 text-center text-sm text-red-300">
              {formError}
            </p>
          )}

          {/* Name suggestions: the story waits until the user approves a cast */}
          {casts && (
            <div ref={castsRef} className="mt-6 scroll-mt-6 border-t border-[var(--border)] pt-5">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="font-book text-xl font-bold">اختر أسماء أبطالك</h2>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                هذه الأسماء مبنية على فكرة قصتك وعالمها. اختر مجموعة، وعدّل أي اسم يعجبك تغييره،
                ثم اعتمدها لتبدأ كتابة الكتاب.
              </p>

              <div className="mt-4 space-y-3" role="group" aria-label="مجموعات الأسماء المقترحة">
                {casts.map((cast, castIndex) => {
                  const isSelected = castIndex === selectedCast;
                  return (
                    <div
                      key={`${cast.label}-${castIndex}`}
                      className={`rounded-[var(--radius)] border p-4 transition-colors ${
                        isSelected
                          ? "border-[var(--accent)] bg-[var(--surface-2)]"
                          : "border-[var(--border)] bg-[var(--bg-deep)]"
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={`اختيار مجموعة ${cast.label}`}
                        onClick={() => pickCast(casts, castIndex)}
                        className="flex w-full items-center gap-2 text-right"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                              : "border-[var(--border)] text-transparent"
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="h-4 w-4" />
                        </span>
                        <span className="font-book text-lg font-bold">{cast.label}</span>
                        {!isSelected && (
                          <span className="truncate text-sm text-[var(--dim)]">
                            {cast.characters.map((c) => c.name).join("، ")}
                          </span>
                        )}
                      </button>

                      {isSelected && (
                        <div className="mt-3 space-y-3">
                          {castCharacters.map((character, index) => (
                            <div key={`${character.role}-${index}`} className="flex gap-3">
                              <div className="w-32 shrink-0 sm:w-40">
                                <label
                                  htmlFor={`cast-name-${index}`}
                                  className="text-xs font-semibold text-[var(--accent)]"
                                >
                                  {character.role}
                                </label>
                                <input
                                  {...FIELDS.generateBook.characters.name}
                                  id={`cast-name-${index}`}
                                  value={character.name}
                                  onChange={(event) =>
                                    setCastCharacters((prev) =>
                                      prev.map((c, i) =>
                                        i === index ? { ...c, name: event.target.value } : c,
                                      ),
                                    )
                                  }
                                  aria-label={`اسم ${character.role}`}
                                  className="font-book mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-deep)] px-3 py-2 text-lg font-bold text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                                />
                              </div>
                              <p className="min-w-0 flex-1 pt-5 text-[13px] leading-relaxed text-[var(--dim)]">
                                {character.reason}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {namesError && (
                <p role="alert" className="mt-3 text-sm text-red-300">
                  {namesError}
                </p>
              )}

              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={confirmCast}
                  disabled={busy}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-bold text-[var(--on-accent)] disabled:opacity-70"
                >
                  {generate.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      جارٍ تأليف كتابك ورسم صوره…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      اعتمد هذه الأسماء واصنع الكتاب
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => suggest.mutate()}
                  disabled={busy}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm font-semibold disabled:opacity-70"
                >
                  {suggest.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  اقترح أسماء أخرى
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Library */}
      <section className="mt-12">
        <div className="flex items-center gap-2">
          <Library className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-book text-2xl font-bold">مكتبتي</h2>
          {bookList.length > 0 && <span className="text-sm text-[var(--dim)]">{bookList.length} كتاب</span>}
        </div>

        {books.isPending && <p className="mt-6 text-sm text-[var(--dim)]">جارٍ فتح المكتبة…</p>}
        {books.isError && (
          <p className="mt-6 text-sm text-red-300" role="alert">
            تعذّر تحميل مكتبتك. أعد فتح الصفحة وحاول مجددًا.
          </p>
        )}
        {books.isSuccess && bookList.length === 0 && (
          <div className="mt-6 rounded-[var(--radius)] border border-dashed border-[var(--border)] px-5 py-10 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-[var(--dim)]" aria-hidden="true" />
            <p className="font-book mt-3 text-xl">رفّك فارغ حتى الآن</p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--dim)]">
              أول كتاب يبدأ من فكرة. اكتب فكرتك في الأعلى، واختر أسماء أبطالك، وسيظهر كتابك هنا
              بغلافه وفصوله المصوّرة جاهزًا للقراءة.
            </p>
          </div>
        )}
        {bookList.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
            {bookList.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onOpenBook(book.id)}
                aria-label={`قراءة كتاب ${book.title}`}
                className="group text-right"
              >
                <BookCover book={book} />
                <div className="mt-2.5 px-0.5">
                  <div className="font-book truncate text-[15px] font-bold leading-snug">{book.title}</div>
                  <div className="mt-0.5 truncate text-xs text-[var(--dim)]">{book.summary}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

/**
 * Novel-style chapter body: separate paragraphs with breathing room,
 * dialogue on its own lines, scene breaks as a centred ornament, and a
 * first-line indent on narrative paragraphs like a printed novel.
 */
function ChapterText({ content, fontScale }: { content: string; fontScale: number }) {
  const paragraphs = content
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <div
      className="font-book mt-5 space-y-4 text-justify leading-[2.1]"
      style={{ fontSize: `${Math.round(19 * fontScale)}px` }}
    >
      {paragraphs.map((paragraph, index) => {
        if (/^(\*\*\*|✦+|• • •)$/.test(paragraph)) {
          return (
            <div key={index} className="py-1 text-center text-[var(--page-dim)]" aria-hidden="true">
              ✦ ✦ ✦
            </div>
          );
        }
        const isDialogue = paragraph.startsWith("«") || paragraph.startsWith("—");
        return (
          <p
            key={index}
            style={{ textIndent: index === 0 || isDialogue ? "0" : "1.4em" }}
          >
            {paragraph}
          </p>
        );
      })}
    </div>
  );
}

function ReaderView({ bookId, onBack }: { bookId: number; onBack: () => void }) {
  const queryClient = useQueryClient();
  const bookQuery = useQuery({
    queryKey: ["book", bookId],
    queryFn: () => api.getBook({ id: bookId }),
  });
  const book = bookQuery.data?.book ?? null;

  const [fontScale, setFontScale] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState("");
  const chapterRefs = useRef<Map<number, HTMLElement>>(new Map());

  const extend = useMutation({
    mutationFn: async () => await api.extendBook({ id: bookId }),
    onSuccess: () => {
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["book", bookId] });
      queryClient.invalidateQueries({ queryKey: ["books"] });
    },
    onError: () => setActionError("تعذّرت كتابة الفصل الجديد الآن. حاول مرة أخرى بعد قليل."),
  });

  const drawImages = useMutation({
    mutationFn: async () => await api.generateBookImages({ id: bookId }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["book", bookId] });
      queryClient.invalidateQueries({ queryKey: ["books"] });
      setActionError(
        result.stillMissing > 0
          ? "رُسمت بعض الصور وتعذّر رسم الباقي الآن. جرّب زر رسم الصور مرة أخرى بعد قليل."
          : "",
      );
    },
    onError: () => setActionError("تعذّر رسم الصور الآن. حاول مرة أخرى بعد قليل."),
  });

  const remove = useMutation({
    mutationFn: async () => await api.deleteBook({ id: bookId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["books"] });
      onBack();
    },
    onError: () => setActionError("تعذّر حذف الكتاب. حاول مرة أخرى."),
  });

  const downloadText = useMemo(() => {
    if (!book) return "";
    const parts = [book.title, "", `النوع: ${book.genre} · الجمهور: ${book.audience}`, "", book.summary, ""];
    for (const chapter of book.chapters) {
      parts.push("", `الفصل ${chapter.position}: ${chapter.title}`, "", chapter.content);
    }
    return parts.join("\n");
  }, [book]);

  const download = () => {
    if (!book) return;
    const blob = new Blob([downloadText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${book.title}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const scrollToChapter = (position: number) => {
    chapterRefs.current.get(position)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const missingImages = book
    ? (book.coverUrl ? 0 : 1) + book.chapters.filter((c) => !c.imageUrl).length
    : 0;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-20">
      <div className="sticky top-0 z-10 -mx-4 border-b border-[var(--border)] bg-[var(--bg)]/95 px-4 pt-safe backdrop-blur">
        <div className="flex items-center gap-2 py-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="رجوع إلى المكتبة"
            className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            المكتبة
          </button>
          <span className="font-book min-w-0 flex-1 truncate text-lg font-bold">
            {book?.title ?? "جارٍ التحميل…"}
          </span>
          <div className="flex items-center gap-1" role="group" aria-label="حجم خط القراءة">
            <button
              type="button"
              aria-label="تصغير خط القراءة"
              onClick={() => setFontScale((s) => Math.max(0.85, +(s - 0.1).toFixed(2)))}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs font-bold"
            >
              أ−
            </button>
            <button
              type="button"
              aria-label="تكبير خط القراءة"
              onClick={() => setFontScale((s) => Math.min(1.4, +(s + 0.1).toFixed(2)))}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-base font-bold"
            >
              أ+
            </button>
          </div>
        </div>
      </div>

      {bookQuery.isPending && <p className="mt-10 text-center text-sm text-[var(--dim)]">جارٍ فتح الكتاب…</p>}
      {bookQuery.isError && (
        <p className="mt-10 text-center text-sm text-red-300" role="alert">
          تعذّر فتح هذا الكتاب. ارجع إلى المكتبة وحاول مجددًا.
        </p>
      )}
      {bookQuery.isSuccess && !book && (
        <p className="mt-10 text-center text-sm text-[var(--dim)]">هذا الكتاب غير موجود في مكتبتك.</p>
      )}

      {book && (
        <>
          {/* Cover + about */}
          <section className="mt-6 grid grid-cols-[110px_1fr] gap-5 sm:grid-cols-[170px_1fr]">
            <BookCover book={book} large />
            <div className="min-w-0">
              <h1 className="font-book text-3xl font-bold leading-tight">{book.title}</h1>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--dim)]">
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">{book.genre}</span>
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
                  الجمهور: {book.audience}
                </span>
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
                  {book.chapters.length} فصول
                </span>
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1">
                  {new Date(book.created_at).toLocaleDateString("ar", { dateStyle: "medium" })}
                </span>
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-[var(--dim)]">{book.summary}</p>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
                <span className="font-semibold text-[var(--text)]">الفكرة الأصلية: </span>
                {book.idea}
              </p>
              {book.heroName && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
                  <span className="font-semibold text-[var(--text)]">الأبطال: </span>
                  {book.heroName}
                </p>
              )}
            </div>
          </section>

          {missingImages > 0 && (
            <section className="mt-6 flex flex-col items-center gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-center sm:flex-row sm:text-right">
              <p className="flex-1 text-sm leading-relaxed text-[var(--dim)]">
                {book.coverUrl
                  ? "بعض صور فصول هذا الكتاب لم تُرسم بعد."
                  : "هذا الكتاب بلا غلاف مرسوم وصور فصول بعد."}{" "}
                ارسمها الآن من أحداث القصة وشخصياتها.
              </p>
              <button
                type="button"
                onClick={() => drawImages.mutate()}
                disabled={drawImages.isPending}
                className="flex shrink-0 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] disabled:opacity-70"
              >
                {drawImages.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    جارٍ رسم الصور…
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    ارسم الغلاف وصور الفصول
                  </>
                )}
              </button>
            </section>
          )}

          {book.characters.length > 0 && (
            <section className="mt-8">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="font-book text-xl font-bold">شخصيات الكتاب</h2>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {book.characters.map((character) => (
                  <div
                    key={character.name}
                    className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-book text-lg font-bold">{character.name}</span>
                      <span className="text-xs text-[var(--accent)]">{character.role}</span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{character.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Table of contents */}
          <nav className="mt-8" aria-label="فصول الكتاب">
            <h2 className="font-book text-xl font-bold">الفصول</h2>
            <ol className="mt-3 space-y-2">
              {book.chapters.map((chapter) => (
                <li key={chapter.id}>
                  <button
                    type="button"
                    onClick={() => scrollToChapter(chapter.position)}
                    className="flex w-full items-center gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-right"
                  >
                    <span className="font-book flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--accent)]">
                      {chapter.position}
                    </span>
                    <span className="font-book text-[17px] font-bold">{chapter.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          {/* Chapters on paper, each followed by its illustration */}
          <div className="mt-8 space-y-6">
            {book.chapters.map((chapter) => (
              <article
                key={chapter.id}
                ref={(el) => {
                  if (el) chapterRefs.current.set(chapter.position, el);
                  else chapterRefs.current.delete(chapter.position);
                }}
                className="scroll-mt-24 rounded-[var(--radius)] bg-[var(--page)] px-5 py-7 text-[var(--page-text)] shadow-[0_18px_44px_rgba(0,0,0,0.4)] sm:px-9 sm:py-9"
              >
                <div className="text-center">
                  <div className="text-xs font-semibold tracking-wide text-[var(--page-dim)]">
                    الفصل {chapter.position}
                  </div>
                  <h3 className="font-book mt-1.5 text-2xl font-bold">{chapter.title}</h3>
                  <div className="mx-auto mt-3 h-px w-16 bg-[var(--page-dim)]/50" />
                </div>
                <ChapterText content={chapter.content} fontScale={fontScale} />
                {chapter.imageUrl ? (
                  <figure className="mt-8">
                    <img
                      src={chapter.imageUrl}
                      alt={`مشهد من الفصل ${chapter.position}: ${chapter.title}`}
                      className="aspect-[16/10] w-full rounded-lg object-cover shadow-[0_10px_28px_rgba(43,33,24,0.35)]"
                      loading="lazy"
                    />
                    <figcaption className="mt-2.5 text-center text-xs text-[var(--page-dim)]">
                      مشهد من الفصل {chapter.position}: {chapter.title}
                    </figcaption>
                  </figure>
                ) : (
                  <div className="mt-8 flex items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--page-dim)]/50 px-4 py-6 text-sm text-[var(--page-dim)]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    صورة هذا الفصل لم تُرسم بعد
                  </div>
                )}
              </article>
            ))}
          </div>

          {/* Actions */}
          <section className="mt-10 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => extend.mutate()}
                disabled={extend.isPending}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-bold text-[var(--on-accent)] disabled:opacity-70"
              >
                {extend.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    جارٍ كتابة فصل جديد ورسم صورته…
                  </>
                ) : (
                  <>
                    <Feather className="h-4 w-4" aria-hidden="true" />
                    أضف فصلًا جديدًا يكمل القصة
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={download}
                className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm font-semibold"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                تنزيل الكتاب نصيًا
              </button>
            </div>
            {actionError && (
              <p role="alert" className="mt-3 text-center text-sm text-red-300">
                {actionError}
              </p>
            )}
            <div className="mt-4 border-t border-[var(--border)] pt-4">
              {confirmDelete ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  <p className="text-sm">حذف «{book.title}» نهائيًا من مكتبتك؟</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => remove.mutate()}
                      disabled={remove.isPending}
                      className="rounded-lg bg-red-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-70"
                    >
                      {remove.isPending ? "جارٍ الحذف…" : "نعم، احذف الكتاب"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-sm font-semibold"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="mx-auto flex items-center gap-1.5 text-sm font-medium text-red-300"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  حذف هذا الكتاب
                </button>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
