import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { buildBookPdf } from "./pdf";
import { getCurrentLang, useInterfaceTranslation, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type User = ApiResponse<typeof api, "me">["user"];
type Book = ApiResponse<typeof api, "listBooks">["books"][number];
type ChapterMeta = ApiResponse<typeof api, "getBook">["chapters"][number];
type NameSet = ApiResponse<typeof api, "suggestNames">["sets"][number];

const fmt = (n: number) => n.toLocaleString(getCurrentLang() === "en" ? "en-US" : "ar-EG");

type Plan = User["plan"];
const PLAN_INFO: Record<Plan, { name: string }> = {
  free: { name: "الباقة المجانية" },
  plus: { name: "باقة النشر" },
  pro: { name: "باقة النجوم ⭐" },
};
async function copyText(text: string, notify: (msg: string) => void, doneMsg: string) {
  try {
    await navigator.clipboard.writeText(text);
    notify(doneMsg);
  } catch {
    notify(`انسخ هذا يدويًا: ${text}`);
  }
}

const BOOST_OPTIONS = [
  { days: 3 as const, cost: 30 },
  { days: 7 as const, cost: 60 },
  { days: 30 as const, cost: 200 },
];

const QUOTES = [
  "كل كتابٍ بحرٌ صغير، وكل قارئٍ غوّاصٌ يبحث عن لؤلؤته.",
  "حين تغرق الكتب، تطفو الحكايات.",
  "اكتب قصتك كما لو أن البحر يقرأها أولًا.",
  "في أعماق كل فكرةٍ صغيرة، روايةٌ تنتظر من يوقظها.",
  "النجوم لا تُضيء الطريق فحسب، بل تذكّرك أن الحكاية أكبر منك.",
  "بعض الكتب لا تُقرأ، بل يُغاص فيها.",
  "الفصل الأول موجة، وما بعده محيط.",
  "من يملك فكرةً واحدة صادقة، يملك بداية مكتبة كاملة.",
  "الحبر ماءٌ آخر، والصفحة شاطئه الأول.",
  "لا تخف من الغرق في قصتك؛ الغرق هنا بداية الطفو.",
  "كل بطلٍ كان يومًا سطرًا خائفًا في دفتر أحدهم.",
  "الشمس تشرق على القصص التي تجرؤ أن تُروى.",
  "بين أول كلمة وآخر كلمة، عمرٌ كامل يعيشه آخرون.",
  "المكتبة بحرٌ من ورق، وأنت قبطانها الوحيد.",
];

const QUOTES_EN = [
  "Every book is a small sea, and every reader a diver searching for a pearl.",
  "When books sink, stories float.",
  "Write your story as if the sea reads it first.",
  "In the depths of every small idea, a novel waits for someone to wake it.",
  "The stars do not only light the way; they remind you the story is bigger than you.",
  "Some books are not read; they are dived into.",
  "The first chapter is a wave; what follows is an ocean.",
  "Whoever holds one honest idea holds the beginning of a whole library.",
  "Ink is another kind of water, and the page is its first shore.",
  "Do not fear sinking into your story; here, sinking is the beginning of floating.",
  "Every hero was once a frightened line in someone's notebook.",
  "The sun rises on the stories that dare to be told.",
  "Between the first word and the last, a whole lifetime is lived by others.",
  "A library is a sea of paper, and you are its only captain.",
];

function pickQuote(lang: Lang): string {
  const quotes = lang === "en" ? QUOTES_EN : QUOTES;
  const key = `qss-last-quote-${lang}`;
  const last = localStorage.getItem(key);
  let idx = Math.floor(Math.random() * quotes.length);
  if (quotes[idx] === last) idx = (idx + 1) % quotes.length;
  const quote = quotes[idx] ?? quotes[0] ?? "";
  localStorage.setItem(key, quote);
  return quote;
}

const TIERS = [
  { key: "short", label: "قصة قصيرة", min: 15000, max: 35000, def: 17000 },
  { key: "medium", label: "رواية متوسطة", min: 35000, max: 55000, def: 38000 },
  { key: "full", label: "رواية كاملة", min: 55000, max: 150000, def: 60000 },
] as const;
type TierKey = (typeof TIERS)[number]["key"];

const GENRES = [
  "",
  "فانتازيا",
  "خيال علمي",
  "غموض وتشويق",
  "رعب",
  "رومانسي",
  "تاريخي",
  "مغامرات",
  "دراما",
  "كوميدي",
  "أطفال",
];
const AUDIENCES = ["", "أطفال", "يافعون", "شباب", "بالغون", "الجميع"];
const GENRE_EN: Record<string, string> = {
  "فانتازيا": "Fantasy",
  "خيال علمي": "Science fiction",
  "غموض وتشويق": "Mystery & suspense",
  "رعب": "Horror",
  "رومانسي": "Romance",
  "تاريخي": "Historical",
  "مغامرات": "Adventure",
  "دراما": "Drama",
  "كوميدي": "Comedy",
  "أطفال": "Children",
};
const AUDIENCE_EN: Record<string, string> = {
  "أطفال": "Children",
  "يافعون": "Teens",
  "شباب": "Young adults",
  "بالغون": "Adults",
  "الجميع": "Everyone",
};

/* ---------------- cinematic scene: sinking books ---------------- */

const BOOK_SHAPES = [
  { left: "4%", size: 54, dur: 38, delay: -6, tilt: -10, sway: 22, color: "#0e4d73", opacity: 0.5 },
  { left: "14%", size: 34, dur: 30, delay: -19, tilt: 8, sway: -16, color: "#c9a24b", opacity: 0.42 },
  { left: "24%", size: 72, dur: 46, delay: -28, tilt: -6, sway: 26, color: "#123f5e", opacity: 0.4 },
  { left: "38%", size: 28, dur: 26, delay: -11, tilt: 12, sway: 14, color: "#7fb8d8", opacity: 0.45 },
  { left: "52%", size: 60, dur: 42, delay: -33, tilt: -12, sway: -22, color: "#0a3552", opacity: 0.46 },
  { left: "66%", size: 36, dur: 32, delay: -4, tilt: 7, sway: 18, color: "#b5654a", opacity: 0.4 },
  { left: "78%", size: 80, dur: 50, delay: -22, tilt: -8, sway: -26, color: "#0e4d73", opacity: 0.36 },
  { left: "89%", size: 42, dur: 34, delay: -15, tilt: 10, sway: 16, color: "#e8c476", opacity: 0.4 },
  { left: "95%", size: 26, dur: 24, delay: -8, tilt: -14, sway: -12, color: "#9fd3ef", opacity: 0.5 },
];

const BUBBLES = [
  { left: "8%", size: 10, dur: 17, delay: -3, sway: 14 },
  { left: "19%", size: 6, dur: 13, delay: -8, sway: -10 },
  { left: "33%", size: 13, dur: 21, delay: -14, sway: 18 },
  { left: "47%", size: 7, dur: 15, delay: -5, sway: -14 },
  { left: "59%", size: 11, dur: 19, delay: -11, sway: 12 },
  { left: "72%", size: 6, dur: 12, delay: -2, sway: -8 },
  { left: "84%", size: 14, dur: 23, delay: -17, sway: 20 },
  { left: "93%", size: 8, dur: 16, delay: -7, sway: -12 },
];

const STARS = [
  { left: "6%", top: "9%", size: 3, delay: 0 },
  { left: "18%", top: "16%", size: 2, delay: 0.7 },
  { left: "31%", top: "7%", size: 3, delay: 1.3 },
  { left: "46%", top: "13%", size: 2, delay: 0.4 },
  { left: "58%", top: "6%", size: 3, delay: 1.8 },
  { left: "70%", top: "15%", size: 2, delay: 1.1 },
  { left: "82%", top: "8%", size: 3, delay: 0.2 },
  { left: "92%", top: "18%", size: 2, delay: 1.5 },
];

function BookGlyph({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size * 1.35} viewBox="0 0 60 81" aria-hidden="true">
      <rect x="4" y="3" width="52" height="75" rx="4" fill={color} />
      <rect x="10" y="3" width="4" height="75" fill="rgba(0,0,0,0.35)" />
      <rect x="20" y="14" width="28" height="3" rx="1.5" fill="rgba(255,255,255,0.55)" />
      <rect x="20" y="22" width="22" height="3" rx="1.5" fill="rgba(255,255,255,0.35)" />
      <rect x="20" y="58" width="28" height="10" rx="2" fill="none" stroke="rgba(255,255,255,0.4)" />
      <path d="M4 74 Q30 68 56 74 L56 78 Q30 72 4 78 Z" fill="rgba(255,250,235,0.85)" />
    </svg>
  );
}

function Scene({ theme }: { theme: "night" | "day" }) {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            theme === "night"
              ? "linear-gradient(180deg, #0a3a56 0%, #06283d 34%, #03141f 78%, #020c13 100%)"
              : "linear-gradient(180deg, #8fd0f5 0%, #bfe6fb 38%, #dff3fe 78%, #eef9ff 100%)",
        }}
      />
      {theme === "night" ? (
        <>
          {STARS.map((s, i) => (
            <span
              key={i}
              className="star-dot"
              style={{
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                animationDelay: `${s.delay}s`,
              }}
            />
          ))}
          <div
            className="absolute rounded-full"
            style={{
              left: "7%",
              top: "5%",
              width: 54,
              height: 54,
              background: "radial-gradient(circle at 38% 36%, #ffffff, #cfe6f5 62%, #9fc6de)",
              boxShadow: "0 0 44px 14px rgba(210,235,255,0.4)",
            }}
          />
        </>
      ) : (
        <div
          className="sun-disc absolute rounded-full"
          style={{ left: "6%", top: "4.5%", width: 74, height: 74 }}
        />
      )}
      <div className="light-ray" style={{ left: "16%", width: 130 }} />
      <div className="light-ray" style={{ left: "46%", width: 190, animationDelay: "-4s" }} />
      <div className="light-ray" style={{ left: "74%", width: 110, animationDelay: "-7s" }} />
      {BOOK_SHAPES.map((b, i) => (
        <div
          key={i}
          className="sinking-book"
          style={
            {
              left: b.left,
              animationDuration: `${b.dur}s`,
              animationDelay: `${b.delay}s`,
              "--tilt": `${b.tilt}deg`,
              "--sway": `${b.sway}px`,
              "--book-opacity": theme === "day" ? b.opacity + 0.18 : b.opacity,
            } as React.CSSProperties
          }
        >
          <BookGlyph size={b.size} color={b.color} />
        </div>
      ))}
      {theme === "night" &&
        BUBBLES.map((b, i) => (
          <span
            key={i}
            className="bubble"
            style={
              {
                left: b.left,
                width: b.size,
                height: b.size,
                animationDuration: `${b.dur}s`,
                animationDelay: `${b.delay}s`,
                "--sway": `${b.sway}px`,
              } as React.CSSProperties
            }
          />
        ))}
      <div
        className="absolute inset-x-0 bottom-0 h-40"
        style={{
          background:
            theme === "night"
              ? "linear-gradient(180deg, transparent, rgba(1,8,13,0.85))"
              : "linear-gradient(180deg, transparent, rgba(255,255,255,0.55))",
        }}
      />
    </div>
  );
}

function QuoteBanner({ quote }: { quote: string }) {
  return (
    <figure className="fade-rise mx-auto max-w-2xl px-4 pt-8 text-center">
      <div className="mb-2 text-lg" style={{ color: "var(--accent)" }} aria-hidden="true">
        ❦
      </div>
      <blockquote
        className="text-2xl leading-relaxed font-bold sm:text-3xl"
        style={{ fontFamily: "var(--font-serif)", color: "var(--text)" }}
      >
        {/[\u0600-\u06FF]/.test(quote) ? `«${quote}»` : `“${quote}”`}
      </blockquote>
    </figure>
  );
}

function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm" style={{ color: "var(--dim)" }}>
        <span>{label}</span>
        <span>
          {fmt(value)} / {fmt(max)} كلمة ({fmt(pct)}٪)
        </span>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full"
        style={{ background: "color-mix(in srgb, var(--sea) 25%, transparent)" }}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: `${pct}%`,
            background: "linear-gradient(90deg, var(--sea), var(--accent))",
          }}
        />
      </div>
    </div>
  );
}

function FullPageImage({
  url,
  alt,
  caption,
  watermark,
}: {
  url: string | null;
  alt: string;
  caption?: string;
  watermark?: boolean;
}) {
  return (
    <div
      className="relative w-full overflow-hidden rounded-[22px]"
      style={{ aspectRatio: "3 / 4", background: "#06283d", boxShadow: "var(--shadow)" }}
    >
      {url ? (
        <>
          <img
            src={url}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-110 object-cover"
            style={{ filter: "blur(26px) brightness(0.72)" }}
          />
          <img src={url} alt={alt} className="absolute inset-0 h-full w-full object-contain" />
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-[#a8c8dc]">
          <BookGlyph size={54} color="#0e4d73" />
          <p>الصورة لم تُرسم بعد</p>
        </div>
      )}
      {watermark && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          aria-hidden="true"
        >
          <span
            className="text-4xl font-bold whitespace-nowrap"
            style={{
              fontFamily: "var(--font-serif)",
              color: "rgba(255,255,255,0.28)",
              transform: "rotate(-24deg)",
              textShadow: "0 2px 14px rgba(0,0,0,0.45)",
            }}
          >
            موقع قصص
          </span>
        </div>
      )}
      {caption && (
        <div
          className="absolute inset-x-0 bottom-0 px-5 pt-16 pb-5 text-center"
          style={{ background: "linear-gradient(180deg, transparent, rgba(3,20,31,0.88))" }}
        >
          <p
            className="text-2xl font-bold text-white"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {caption}
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------------- auth ---------------- */

function AuthScreen({
  quote,
  onAuthed,
}: {
  quote: string;
  onAuthed: (token: string) => void;
}) {
  const [mode, setMode] = useState<"login" | "register" | "verify" | "recover">("login");
  const [recoverBy, setRecoverBy] = useState<"email" | "code">("email");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [sent, setSent] = useState(true);
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "حدث خطأ، حاول مرة أخرى");

  const login = useMutation({
    mutationFn: () => api.login({ username: username.trim(), password }),
    onSuccess: (data) => onAuthed(data.token),
    onError: fail,
  });
  const register = useMutation({
    mutationFn: () =>
      api.register({
        username: username.trim(),
        displayName: displayName.trim(),
        email: email.trim(),
        password,
        inviteCode: inviteCode.trim(),
      }),
    onSuccess: (data) => {
      setSent(data.sent);
      setCode("");
      setResendIn(60);
      setMode("verify");
    },
    onError: fail,
  });
  const verify = useMutation({
    mutationFn: () => api.verifyRegistration({ email: email.trim(), code: code.trim() }),
    onSuccess: (data) => onAuthed(data.token),
    onError: fail,
  });
  const resend = useMutation({
    mutationFn: () => api.resendRegistrationCode({ email: email.trim() }),
    onSuccess: (data) => {
      setSent(data.sent);
      setResendIn(60);
      setInfo(
        data.sent
          ? "أرسلنا رمزًا جديدًا إلى إيميلك"
          : "تعذّر بدء إرسال الإيميل حاليًا، جرّب بعد دقيقة أو تواصل مع مالك الموقع",
      );
    },
    onError: fail,
  });
  const requestReset = useMutation({
    mutationFn: () => api.requestPasswordReset({ identifier: username.trim() }),
    onSuccess: () => {
      setResetSent(true);
      setResendIn(60);
      setInfo(
        "إذا كان حسابك مربوطًا بإيميل موثّق، فستصلك رسالة فيها رمز إعادة تعيين كلمة المرور خلال دقائق — شيّك على البريد الوارد والمزعج. وإذا ما ربطت إيميلًا موثّقًا بحسابك فلن تصل رسالة؛ استخدم «برمز الاستعادة» بدلًا من ذلك",
      );
    },
    onError: fail,
  });
  const resetByEmail = useMutation({
    mutationFn: () =>
      api.resetPasswordWithEmailCode({
        identifier: username.trim(),
        code: code.trim(),
        newPassword,
      }),
    onSuccess: (data) => onAuthed(data.token),
    onError: fail,
  });
  const resetByCode = useMutation({
    mutationFn: () =>
      api.resetPasswordWithRecoveryCode({
        username: username.trim(),
        code: code.trim(),
        newPassword,
      }),
    onSuccess: (data) => onAuthed(data.token),
    onError: fail,
  });

  const busy =
    login.isPending ||
    register.isPending ||
    verify.isPending ||
    resend.isPending ||
    requestReset.isPending ||
    resetByEmail.isPending ||
    resetByCode.isPending;

  const checkNewPassword = () => {
    if (newPassword.length < 6) return setError("كلمة المرور الجديدة ٦ أحرف على الأقل"), false;
    if (newPassword !== confirmPassword) return setError("كلمتا المرور غير متطابقتين"), false;
    return true;
  };

  const submit = () => {
    setError("");
    setInfo("");
    if (mode === "login") {
      if (!username.trim()) return setError("اكتب اسم المستخدم أو الإيميل");
      if (!password) return setError("اكتب كلمة المرور");
      login.mutate();
    } else if (mode === "register") {
      if (username.trim().length < 3) return setError("اسم المستخدم ٣ أحرف على الأقل");
      if (!displayName.trim()) return setError("اكتب اسمك اللي بيظهر في الموقع");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError("اكتب إيميلًا صحيحًا، بيوصلك عليه رمز التحقق");
      if (password.length < 6) return setError("كلمة المرور ٦ أحرف على الأقل");
      register.mutate();
    } else if (mode === "verify") {
      if (!/^\d{6}$/.test(code.trim())) return setError("رمز التحقق ٦ أرقام");
      verify.mutate();
    } else if (recoverBy === "email") {
      if (!username.trim()) return setError("اكتب اسم المستخدم أو الإيميل");
      if (!resetSent) return requestReset.mutate();
      if (!/^\d{6}$/.test(code.trim())) return setError("رمز الاستعادة ٦ أرقام");
      if (checkNewPassword()) resetByEmail.mutate();
    } else {
      if (!username.trim()) return setError("اكتب اسم المستخدم");
      if (code.trim().length < 8) return setError("اكتب رمز الاستعادة كاملًا");
      if (checkNewPassword()) resetByCode.mutate();
    }
  };

  const switchMode = (next: typeof mode) => {
    setMode(next);
    setError("");
    setInfo("");
    setCode("");
  };

  return (
    <main className="relative z-10 mx-auto w-full max-w-xl px-4 pb-16">
      <QuoteBanner quote={quote} />
      <div className="fade-rise mt-8 text-center" style={{ animationDelay: "0.12s" }}>
        <h1
          className="text-5xl font-bold"
          style={{ fontFamily: "var(--font-serif)", color: "var(--text)" }}
        >
          موقع قصص
        </h1>
        <p className="mt-3 text-lg" style={{ color: "var(--dim)" }}>
          اطرح فكرتك، ودع البحر يحوّلها إلى كتاب كامل بغلافه وفصوله وصوره.
        </p>
        <p className="mt-2 text-base" style={{ color: "var(--dim)" }}>
          الباقة المجانية: ٣ قصص كل يوم، وتقدر تقرأ قصص الجميع المنشورة.
        </p>
      </div>

      <section className="panel fade-rise mt-8 p-6" style={{ animationDelay: "0.22s" }}>
        {(mode === "login" || mode === "register") && (
          <div className="mb-5 grid grid-cols-2 gap-2" role="tablist" aria-label="تسجيل الدخول أو إنشاء حساب">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? "btn-cine px-4 py-2.5" : "btn-ghost px-4 py-2.5"}
              onClick={() => switchMode("login")}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? "btn-cine px-4 py-2.5" : "btn-ghost px-4 py-2.5"}
              onClick={() => switchMode("register")}
            >
              حساب جديد
            </button>
          </div>
        )}

        {mode === "verify" && (
          <div className="mb-5">
            <h2 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
              تحقق من إيميلك 📩
            </h2>
            {sent ? (
              <p className="mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
                أرسلنا رمز تحقق من ٦ أرقام إلى <strong dir="ltr">{email.trim()}</strong>. الرمز صالح
                ١٥ دقيقة، وقد يصل خلال دقائق — شيّك على البريد الوارد والمزعج.
              </p>
            ) : (
              <p className="mt-2 leading-relaxed" style={{ color: "#e0655a" }}>
                تعذّر بدء إرسال رمز التحقق إلى <strong dir="ltr">{email.trim()}</strong> حاليًا،
                فالرمز لم يصلك بعد. جرّب إعادة الإرسال بعد دقيقة، وإذا استمرت المشكلة تواصل مع
                مالك الموقع عشان يربط إيميل الإرسال.
              </p>
            )}
          </div>
        )}

        {mode === "recover" && (
          <div className="mb-5">
            <h2 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
              نسيت كلمة المرور؟ 🔑
            </h2>
            <p className="mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
              استعد حسابك نفسه — باقتك ومكتبتك وقصصك تبقى مثل ما هي.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="طريقة استعادة كلمة المرور">
              <button
                type="button"
                role="tab"
                aria-selected={recoverBy === "email"}
                className={recoverBy === "email" ? "btn-cine px-4 py-2.5" : "btn-ghost px-4 py-2.5"}
                onClick={() => {
                  setRecoverBy("email");
                  setError("");
                }}
              >
                بالإيميل
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={recoverBy === "code"}
                className={recoverBy === "code" ? "btn-cine px-4 py-2.5" : "btn-ghost px-4 py-2.5"}
                onClick={() => {
                  setRecoverBy("code");
                  setError("");
                }}
              >
                برمز الاستعادة
              </button>
            </div>
            {recoverBy === "email" && (
              <p className="mt-3 leading-relaxed" style={{ color: "var(--dim)" }}>
                اكتب اسم المستخدم أو الإيميل المربوط بحسابك، واضغط زر «أرسل رسالة إلى إيميلي» —
                بيوصلك إيميل بتصميم الموقع فيه رمز إعادة تعيين كلمة المرور، صالح ١٥ دقيقة.
              </p>
            )}
            {recoverBy === "code" && (
              <p className="mt-3 leading-relaxed" style={{ color: "var(--dim)" }}>
                رمز الاستعادة هو الرمز اللي حفظته من حسابك، أو اللي أعطاك إياه مالك الموقع. يُستخدم
                مرة واحدة فقط.
              </p>
            )}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4"
        >
          {mode === "register" && (
            <div>
              <label htmlFor="displayName" className="mb-1 block font-semibold">
                اسمك
              </label>
              <input
                id="displayName"
                {...FIELDS.register.displayName}
                className="field"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="مثال: معاذ"
                autoComplete="name"
              />
            </div>
          )}

          {(mode === "login" || mode === "register" || mode === "recover") && (
            <div>
              <label htmlFor="username" className="mb-1 block font-semibold">
                {mode === "recover" && recoverBy === "code"
                  ? "اسم المستخدم"
                  : mode === "register"
                    ? "اسم المستخدم"
                    : "اسم المستخدم أو الإيميل"}
              </label>
              <input
                id="username"
                {...FIELDS.login.username}
                className="field"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="مثال: moath"
                autoComplete="username"
                dir="ltr"
                style={{ textAlign: "left" }}
              />
              {mode === "recover" && recoverBy === "email" && (
                <button
                  type="button"
                  className="btn-cine mt-3 w-full px-6 py-3 text-base"
                  disabled={busy || (resetSent && resendIn > 0)}
                  onClick={() => {
                    setError("");
                    setInfo("");
                    if (!username.trim()) return setError("اكتب اسم المستخدم أو الإيميل");
                    requestReset.mutate();
                  }}
                >
                  {requestReset.isPending
                    ? "جارٍ إرسال الرسالة…"
                    : !resetSent
                      ? "📩 أرسل رسالة إلى إيميلي"
                      : resendIn > 0
                        ? `إعادة إرسال الرسالة بعد ${fmt(resendIn)} ثانية`
                        : "📩 إعادة إرسال الرسالة إلى إيميلي"}
                </button>
              )}
            </div>
          )}

          {mode === "register" && (
            <div>
              <label htmlFor="email" className="mb-1 block font-semibold">
                الإيميل
              </label>
              <input
                id="email"
                {...FIELDS.register.email}
                type="email"
                className="field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@mail.com"
                autoComplete="email"
                dir="ltr"
                style={{ textAlign: "left" }}
              />
              <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
                بيوصلك رمز تحقق على الإيميل لإتمام التسجيل، وتقدر تستعيد به كلمة المرور إذا نسيتها.
              </p>
            </div>
          )}

          {(mode === "login" || mode === "register") && (
            <div>
              <label htmlFor="password" className="mb-1 block font-semibold">
                كلمة المرور
              </label>
              <input
                id="password"
                {...FIELDS.login.password}
                type="password"
                className="field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="٦ أحرف على الأقل"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
              />
            </div>
          )}

          {mode === "register" && (
            <div>
              <label htmlFor="inviteCode" className="mb-1 block font-semibold">
                كود دعوة صديق (اختياري)
              </label>
              <input
                id="inviteCode"
                {...FIELDS.register.inviteCode}
                className="field"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="إذا دعاك أحد، حط كوده هنا ويكسب نقاطًا"
                dir="ltr"
                style={{ textAlign: "left" }}
              />
            </div>
          )}

          {(mode === "verify" || (mode === "recover" && (recoverBy === "code" || resetSent))) && (
            <div>
              <label htmlFor="code" className="mb-1 block font-semibold">
                {mode === "verify"
                  ? "رمز التحقق"
                  : recoverBy === "code"
                    ? "رمز الاستعادة"
                    : "رمز الاستعادة من الإيميل"}
              </label>
              {mode === "recover" && recoverBy === "code" ? (
                <input
                  id="code"
                  {...FIELDS.resetPasswordWithRecoveryCode.code}
                  className="field text-center text-xl font-bold tracking-[0.3em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  autoComplete="one-time-code"
                  dir="ltr"
                />
              ) : (
                <input
                  id="code"
                  {...FIELDS.verifyRegistration.code}
                  className="field text-center text-xl font-bold tracking-[0.3em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="٦ أرقام"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  dir="ltr"
                />
              )}
            </div>
          )}

          {mode === "recover" && (recoverBy === "code" || resetSent) && (
            <>
              <div>
                <label htmlFor="newPassword" className="mb-1 block font-semibold">
                  كلمة المرور الجديدة
                </label>
                <input
                  id="newPassword"
                  {...FIELDS.resetPasswordWithEmailCode.newPassword}
                  type="password"
                  className="field"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="٦ أحرف على الأقل"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label htmlFor="confirmPassword" className="mb-1 block font-semibold">
                  تأكيد كلمة المرور الجديدة
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  className="field"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="اكتبها مرة ثانية"
                  autoComplete="new-password"
                />
              </div>
            </>
          )}

          {info && (
            <p role="status" className="rounded-xl px-4 py-2.5" style={{ background: "var(--input-bg)", color: "var(--text)" }}>
              {info}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-2.5" style={{ color: "#e0655a" }}>
              {error}
            </p>
          )}

          {!(mode === "recover" && recoverBy === "email" && !resetSent) && (
            <button type="submit" className="btn-cine w-full px-6 py-3.5 text-lg" disabled={busy}>
              {busy
                ? "لحظة…"
                : mode === "register"
                  ? "أرسل رمز التحقق إلى إيميلي"
                  : mode === "verify"
                    ? "تحقق وأنشئ حسابي"
                    : mode === "recover"
                      ? "غيّر كلمة المرور وادخل"
                      : "ادخل إلى مكتبتك"}
            </button>
          )}

          {mode === "login" && (
            <p className="text-center">
              <button
                type="button"
                className="font-semibold underline"
                style={{ color: "var(--accent)" }}
                onClick={() => switchMode("recover")}
              >
                نسيت كلمة المرور؟
              </button>
            </p>
          )}
          {mode === "verify" && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                className="btn-ghost px-5 py-2.5"
                disabled={busy || resendIn > 0}
                onClick={() => {
                  setError("");
                  setInfo("");
                  resend.mutate();
                }}
              >
                {resendIn > 0 ? `إعادة إرسال الرمز بعد ${fmt(resendIn)} ثانية` : "إعادة إرسال الرمز"}
              </button>
              <button
                type="button"
                className="font-semibold underline"
                style={{ color: "var(--accent)" }}
                onClick={() => switchMode("register")}
              >
                غيّر الإيميل أو البيانات
              </button>
            </div>
          )}
          {mode === "recover" && (
            <p className="text-center">
              <button
                type="button"
                className="font-semibold underline"
                style={{ color: "var(--accent)" }}
                onClick={() => {
                  setResetSent(false);
                  switchMode("login");
                }}
              >
                رجوع لتسجيل الدخول
              </button>
            </p>
          )}
        </form>
      </section>
    </main>
  );
}

/* ---------------- create studio ---------------- */

interface CharacterDraft {
  name: string;
  description: string;
}

export interface CreatePayload {
  idea: string;
  genre: string;
  audience: string;
  setting: string;
  lengthTier: TierKey;
  targetWords: number;
  buildMode: "full" | "chapters";
  showFaces: boolean;
  group: boolean;
  language: Lang;
  characters: CharacterDraft[];
}

function CreateStudio({
  token,
  user,
  lang,
  busy,
  onCreate,
  onNeedNames,
}: {
  token: string;
  user: User;
  lang: Lang;
  busy: boolean;
  onCreate: (payload: CreatePayload) => void;
  onNeedNames: (payload: CreatePayload) => void;
}) {
  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState("");
  const [audience, setAudience] = useState("");
  const [setting, setSetting] = useState("");
  const [tier, setTier] = useState<TierKey>("short");
  const [targetWords, setTargetWords] = useState(17000);
  const [buildMode, setBuildMode] = useState<"full" | "chapters">("full");
  const [showFaces, setShowFaces] = useState(false);
  const [group, setGroup] = useState(false);
  const [storyLang, setStoryLang] = useState<Lang>(lang);
  useEffect(() => setStoryLang(lang), [lang]);
  const [hero, setHero] = useState<CharacterDraft>({ name: "", description: "" });
  const [extras, setExtras] = useState<CharacterDraft[]>([]);
  const [error, setError] = useState("");

  const tierInfo = TIERS.find((t) => t.key === tier) ?? TIERS[0];
  const limitReached = user.todayCount >= user.dailyLimit;

  const chooseTier = (key: TierKey) => {
    setTier(key);
    const info = TIERS.find((t) => t.key === key);
    if (info) setTargetWords(info.def);
  };

  const submit = () => {
    if (idea.trim().length < 3) {
      setError("اكتب فكرة قصتك أولًا، حتى لو سطر واحد");
      return;
    }
    setError("");
    const keptExtras = extras.filter((c) => c.name.trim() || c.description.trim());
    const payload: CreatePayload = {
      idea: idea.trim(),
      genre: storyLang === "en" ? (GENRE_EN[genre] ?? genre) : genre,
      audience: storyLang === "en" ? (AUDIENCE_EN[audience] ?? audience) : audience,
      setting: setting.trim(),
      lengthTier: tier,
      targetWords,
      buildMode,
      showFaces,
      group,
      language: storyLang,
      characters: [hero, ...keptExtras],
    };
    const missingName = payload.characters.some((c) => !c.name.trim());
    if (missingName) onNeedNames(payload);
    else onCreate(payload);
  };

  return (
    <section className="panel fade-rise p-5 sm:p-7">
      <h2 className="text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        اصنع كتابك من فكرة
      </h2>
      <p className="mt-1" style={{ color: "var(--dim)" }}>
        قصص اليوم: {fmt(user.todayCount)} من {fmt(user.dailyLimit)} ({PLAN_INFO[user.plan].name})
      </p>

      <div className="mt-6">
        <label htmlFor="idea" className="mb-1 block text-lg font-bold">
          فكرة القصة
        </label>
        <textarea
          id="idea"
          {...FIELDS.createBook.idea}
          className="field text-lg leading-relaxed"
          style={{ fontFamily: "var(--font-serif)", minHeight: 130 }}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="مثال: حارس منارة في جزيرة منسية يستلم كل ليلة رسالة من سفينة غرقت قبل مئة عام…"
        />
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="genre" className="mb-1 block font-semibold">
            النوع
          </label>
          <select id="genre" className="field" value={genre} onChange={(e) => setGenre(e.target.value)}>
            {GENRES.map((g) => (
              <option key={g || "none"} value={g}>
                {g || "بدون تحديد"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="audience" className="mb-1 block font-semibold">
            الجمهور
          </label>
          <select
            id="audience"
            className="field"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
          >
            {AUDIENCES.map((a) => (
              <option key={a || "none"} value={a}>
                {a || "بدون تحديد"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="setting" className="mb-1 block font-semibold">
            المكان / الزمان
          </label>
          <input
            id="setting"
            {...FIELDS.createBook.setting}
            className="field"
            value={setting}
            onChange={(e) => setSetting(e.target.value)}
            placeholder="اختياري: مدينة ساحلية، عام ١٩٥٠…"
          />
        </div>
      </div>

      <fieldset className="mt-7" data-no-translate>
        <legend className="text-lg font-bold">{lang === "en" ? "Story language" : "لغة القصة"}</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {(
            [
              { key: "ar" as Lang, label: "العربية", hint: lang === "en" ? "The book is written in Arabic" : "يُكتب الكتاب بالعربية" },
              { key: "en" as Lang, label: "English", hint: lang === "en" ? "The book is written in English" : "يُكتب الكتاب بالإنجليزية" },
            ]
          ).map((o) => (
            <button
              key={o.key}
              type="button"
              aria-pressed={storyLang === o.key}
              aria-label={`${lang === "en" ? "Story language" : "لغة القصة"}: ${o.label}`}
              onClick={() => setStoryLang(o.key)}
              className="rounded-2xl border p-4 text-start"
              style={{
                borderColor: storyLang === o.key ? "var(--accent)" : "var(--border)",
                background:
                  storyLang === o.key
                    ? "color-mix(in srgb, var(--sea) 26%, transparent)"
                    : "var(--input-bg)",
                boxShadow: storyLang === o.key ? "0 0 0 2px var(--accent) inset" : undefined,
              }}
            >
              <span className="block text-xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                {o.label}
              </span>
              <span className="mt-1 block text-sm" style={{ color: "var(--dim)" }}>
                {o.hint}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-7">
        <legend className="text-lg font-bold">حجم الكتاب</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {TIERS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={tier === t.key}
              onClick={() => chooseTier(t.key)}
              className="rounded-2xl border p-4 text-right transition"
              style={{
                borderColor: tier === t.key ? "var(--accent)" : "var(--border)",
                background:
                  tier === t.key
                    ? "color-mix(in srgb, var(--sea) 26%, transparent)"
                    : "var(--input-bg)",
                boxShadow: tier === t.key ? "0 0 0 2px var(--accent) inset" : undefined,
              }}
            >
              <span className="block text-xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                {t.label}
              </span>
              <span className="mt-1 block text-sm" style={{ color: "var(--dim)" }}>
                {`من ${fmt(t.min)} إلى ${fmt(t.max)} كلمة`}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-4">
          <label htmlFor="targetWords" className="mb-1 flex items-center justify-between font-semibold">
            <span>الهدف التقريبي</span>
            <span style={{ color: "var(--accent)" }}>{fmt(targetWords)} كلمة</span>
          </label>
          <input
            id="targetWords"
            type="range"
            className="w-full accent-[#0b6fa4]"
            min={tierInfo.min}
            max={tierInfo.max}
            step={1000}
            value={targetWords}
            onChange={(e) => setTargetWords(Number(e.target.value))}
          />
          <p className="text-sm" style={{ color: "var(--dim)" }}>
            الكتابة تتم فصلًا فصلًا وتُحفظ أولًا بأول؛ الكتب الطويلة تأخذ وقتًا، وتقدر توقف وتكمل
            متى شئت.
          </p>
        </div>
      </fieldset>

      <fieldset className="mt-7">
        <legend className="text-lg font-bold">طريقة بناء الكتاب</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={buildMode === "full"}
            onClick={() => setBuildMode("full")}
            className="rounded-2xl border p-4 text-right"
            style={{
              borderColor: buildMode === "full" ? "var(--accent)" : "var(--border)",
              background:
                buildMode === "full"
                  ? "color-mix(in srgb, var(--sea) 26%, transparent)"
                  : "var(--input-bg)",
            }}
          >
            <span className="block font-bold">الكتاب كامل دفعة واحدة</span>
            <span className="mt-1 block text-sm" style={{ color: "var(--dim)" }}>
              يبني الفصول وراء بعضها حتى يكتمل، مع شريط تقدم وزر إيقاف.
            </span>
          </button>
          <button
            type="button"
            aria-pressed={buildMode === "chapters"}
            onClick={() => setBuildMode("chapters")}
            className="rounded-2xl border p-4 text-right"
            style={{
              borderColor: buildMode === "chapters" ? "var(--accent)" : "var(--border)",
              background:
                buildMode === "chapters"
                  ? "color-mix(in srgb, var(--sea) 26%, transparent)"
                  : "var(--input-bg)",
            }}
          >
            <span className="block font-bold">شابتر شابتر</span>
            <span className="mt-1 block text-sm" style={{ color: "var(--dim)" }}>
              يكتب فصلًا وينتظرك تقرأه، ثم تطلب الفصل التالي لين يخلص الكتاب.
            </span>
          </button>
        </div>
      </fieldset>

      <div className="mt-7">
        <h3 className="text-lg font-bold">الشخصيات</h3>
        <p className="text-sm" style={{ color: "var(--dim)" }}>
          اترك الأسماء فاضية إذا تبغى الموقع يقترح لك أسماء مبنية على قصتك قبل ما يبدأ.
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="heroName" className="mb-1 block font-semibold">
              اسم البطل
            </label>
            <input
              id="heroName"
              {...FIELDS.createBook.characters.name}
              className="field"
              value={hero.name}
              onChange={(e) => setHero({ ...hero, name: e.target.value })}
              placeholder="اتركه فاضي للاقتراحات"
            />
          </div>
          <div>
            <label htmlFor="heroDesc" className="mb-1 block font-semibold">
              وصف شخصية البطل
            </label>
            <input
              id="heroDesc"
              {...FIELDS.createBook.characters.description}
              className="field"
              value={hero.description}
              onChange={(e) => setHero({ ...hero, description: e.target.value })}
              placeholder="شكله، طبعه، خوفه، حلمه…"
            />
          </div>
        </div>

        {extras.map((c, i) => (
          <div key={i} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <label htmlFor={`extraName${i}`} className="mb-1 block font-semibold">
                اسم شخصية {fmt(i + 2)}
              </label>
              <input
                id={`extraName${i}`}
                {...FIELDS.createBook.characters.name}
                className="field"
                value={c.name}
                onChange={(e) =>
                  setExtras(extras.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
                }
                placeholder="اتركه فاضي للاقتراحات"
              />
            </div>
            <div>
              <label htmlFor={`extraDesc${i}`} className="mb-1 block font-semibold">
                وصفها
              </label>
              <input
                id={`extraDesc${i}`}
                {...FIELDS.createBook.characters.description}
                className="field"
                value={c.description}
                onChange={(e) =>
                  setExtras(
                    extras.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)),
                  )
                }
                placeholder="دورها وطبعها وعلاقتها بالبطل…"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                className="btn-ghost px-4 py-2.5"
                aria-label={`حذف شخصية ${i + 2}`}
                onClick={() => setExtras(extras.filter((_, j) => j !== i))}
              >
                حذف
              </button>
            </div>
          </div>
        ))}

        {extras.length < 7 && (
          <button
            type="button"
            className="btn-ghost mt-4 px-5 py-2.5"
            aria-label="إضافة شخصية أخرى"
            onClick={() => setExtras([...extras, { name: "", description: "" }])}
          >
            <span aria-hidden="true" className="text-xl leading-none">+</span> إضافة شخصية
          </button>
        )}
      </div>

      <label className="mt-7 flex cursor-pointer items-start gap-3 rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}>
        <input
          type="checkbox"
          aria-label="إظهار وجوه الشخصيات في الصور"
          className="mt-1 h-5 w-5 accent-[#0b6fa4]"
          checked={showFaces}
          onChange={(e) => setShowFaces(e.target.checked)}
        />
        <span>
          <span className="block font-bold">إظهار وجوه الشخصيات في الصور</span>
          <span className="block text-sm" style={{ color: "var(--dim)" }}>
            بدون هذا الخيار تركز الصور على أماكن الفصل وأجوائها، ولا يظهر من الشخصية إلا ظلها أو
            ظهرها من بعيد.
          </span>
        </span>
      </label>

      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}>
        <input
          type="checkbox"
          aria-label="كتاب جماعي مع مجموعة"
          className="mt-1 h-5 w-5 accent-[#0b6fa4]"
          checked={group}
          onChange={(e) => setGroup(e.target.checked)}
        />
        <span>
          <span className="block font-bold">👥 كتاب جماعي</span>
          <span className="block text-sm" style={{ color: "var(--dim)" }}>
            قروب من ٢ إلى ٨ أشخاص يصنعون الكتاب معًا: يجيك كود دعوة تشاركه معهم، وكل عضو يقدر
            يكتب فصولًا بنفسه أو يولّدها بالذكاء، وتتناقشون داخل صفحة الكتاب. الكتابة تبدأ بعد
            انضمام عضو ثانٍ على الأقل.
          </span>
        </span>
      </label>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/15 px-4 py-2.5" style={{ color: "#e0655a" }}>
          {error}
        </p>
      )}
      {limitReached && (
        <p className="mt-4 rounded-xl px-4 py-2.5" style={{ background: "color-mix(in srgb, var(--accent) 18%, transparent)" }}>
          وصلت لحد قصص اليوم ({fmt(user.dailyLimit)}).
          {user.plan === "free"
            ? " باقة النشر ترفع الحد إلى ١٥ قصة يوميًا، وباقة النجوم إلى ٣٥."
            : user.plan === "plus"
              ? " باقة النجوم ترفع الحد إلى ٣٥ قصة يوميًا."
              : " جرّب غدًا."}
        </p>
      )}

      <button
        type="button"
        className="btn-cine mt-6 w-full px-6 py-4 text-xl"
        disabled={busy || limitReached}
        onClick={submit}
      >
        {busy ? "جارٍ بناء كتابك…" : "اصنع الكتاب"}
      </button>
      <span className="hidden">{token ? "" : ""}</span>
    </section>
  );
}

/* ---------------- name suggestions ---------------- */

function NameSuggestions({
  sets,
  busy,
  onApprove,
  onClose,
}: {
  sets: NameSet[];
  busy: boolean;
  onApprove: (characters: CharacterDraft[]) => void;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState(0);
  const [edited, setEdited] = useState<string[][]>(() =>
    sets.map((s) => s.characters.map((c) => c.name)),
  );
  const set = sets[chosen];
  if (!set) return null;

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto p-4"
      style={{ background: "rgba(2,12,19,0.72)", backdropFilter: "blur(6px)" }}
      role="dialog"
      aria-modal="true"
      aria-label="اقتراحات أسماء الأبطال"
    >
      <div className="panel mx-auto my-8 w-full max-w-2xl p-5 sm:p-7">
        <h2 className="text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
          أسماء مبنية على قصتك
        </h2>
        <p className="mt-1" style={{ color: "var(--dim)" }}>
          ما بدأنا الكتابة بعد. اختر مجموعة، وعدّل أي اسم يعجبك، ثم اعتمدها.
        </p>

        <div className="mt-5 grid gap-2 sm:grid-cols-3" role="tablist" aria-label="مجموعات الأسماء">
          {sets.map((s, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={chosen === i}
              className={chosen === i ? "btn-cine px-4 py-2.5" : "btn-ghost px-4 py-2.5"}
              onClick={() => setChosen(i)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <ul className="mt-5 space-y-4">
          {set.characters.map((c, i) => (
            <li
              key={i}
              className="rounded-2xl border p-4"
              style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
            >
              <label htmlFor={`suggestedName${i}`} className="mb-1 block text-sm font-semibold" style={{ color: "var(--dim)" }}>
                {i === 0 ? "البطل" : `شخصية ${fmt(i + 1)}`} — {c.role}
              </label>
              <input
                id={`suggestedName${i}`}
                {...FIELDS.createBook.characters.name}
                className="field text-xl font-bold"
                style={{ fontFamily: "var(--font-serif)" }}
                value={edited[chosen]?.[i] ?? c.name}
                onChange={(e) =>
                  setEdited(
                    edited.map((names, si) =>
                      si === chosen ? names.map((n, ni) => (ni === i ? e.target.value : n)) : names,
                    ),
                  )
                }
              />
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
                {c.reason}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            className="btn-cine flex-1 px-6 py-3.5 text-lg"
            disabled={busy || (edited[chosen] ?? []).some((n) => !n.trim())}
            onClick={() =>
              onApprove(
                set.characters.map((c, i) => ({
                  name: (edited[chosen]?.[i] ?? c.name).trim(),
                  description: "",
                })),
              )
            }
          >
            {busy ? "جارٍ بناء الكتاب…" : "اعتمد الأسماء واصنع الكتاب"}
          </button>
          <button type="button" className="btn-ghost px-6 py-3.5" onClick={onClose} disabled={busy}>
            رجوع
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- library ---------------- */

function tierLabel(book: Book): string {
  return TIERS.find((t) => t.key === book.lengthTier)?.label ?? "";
}

function Library({
  books,
  generatingBookId,
  onOpen,
  onContinue,
  onCreateTab,
  onJoinGroup,
  joining,
}: {
  books: Book[];
  generatingBookId: number | null;
  onOpen: (id: number) => void;
  onContinue: (book: Book) => void;
  onCreateTab: () => void;
  onJoinGroup: (code: string) => void;
  joining: boolean;
}) {
  const [joinCode, setJoinCode] = useState("");
  const joinBox = (
    <div className="panel mb-5 flex flex-wrap items-end gap-3 p-4">
      <div className="min-w-52 flex-1">
        <label htmlFor="joinGroupCode" className="mb-1 block font-bold">
          👥 انضم إلى كتاب جماعي
        </label>
        <input
          id="joinGroupCode"
          className="field"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          placeholder="حط كود دعوة المجموعة هنا"
          dir="ltr"
          style={{ textAlign: "left" }}
          maxLength={20}
        />
      </div>
      <button
        type="button"
        className="btn-cine px-6 py-3"
        disabled={joining || joinCode.trim().length < 3}
        onClick={() => onJoinGroup(joinCode.trim())}
      >
        {joining ? "لحظة…" : "انضم للمجموعة"}
      </button>
      <p className="w-full text-sm" style={{ color: "var(--dim)" }}>
        الكتاب الجماعي قروب من ٢ إلى ٨ أشخاص يكتبون كتابًا واحدًا معًا.
      </p>
    </div>
  );
  if (books.length === 0) {
    return (
      <section className="fade-rise">
        {joinBox}
        <div className="panel p-8 text-center">
        <div className="flex justify-center">
          <BookGlyph size={64} color="#0e4d73" />
        </div>
        <h2 className="mt-4 text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
          مكتبتك تنتظر أول كتاب
        </h2>
        <p className="mx-auto mt-2 max-w-md" style={{ color: "var(--dim)" }}>
          اكتب فكرة واحدة، وسيتحول البحر هنا إلى رفوف مليئة بحكاياتك.
        </p>
        <button type="button" className="btn-cine mt-6 px-7 py-3.5 text-lg" onClick={onCreateTab}>
          اصنع أول كتاب
        </button>
        </div>
      </section>
    );
  }
  return (
    <section className="fade-rise">
      <h2 className="mb-4 text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        مكتبتي
      </h2>
      {joinBox}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {books.map((book) => (
          <article key={book.id} className="panel overflow-hidden">
            <button
              type="button"
              className="block w-full text-right"
              onClick={() => onOpen(book.id)}
              aria-label={`فتح كتاب ${book.title}`}
            >
              <div className="relative w-full" style={{ aspectRatio: "4 / 3", background: "#06283d" }}>
                {book.coverUrl ? (
                  <>
                    <img
                      src={book.coverUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-110 object-cover"
                      style={{ filter: "blur(22px) brightness(0.72)" }}
                    />
                    <img
                      src={book.coverUrl}
                      alt={`غلاف كتاب ${book.title}`}
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  </>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <BookGlyph size={52} color="#0e4d73" />
                  </div>
                )}
              </div>
              <div className="p-4">
                <h3 className="text-2xl leading-snug font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                  {book.title}
                </h3>
                <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
                  {book.isGroup ? "👥 كتاب جماعي · " : ""}
                  {book.isManual ? "✍️ كتابة يدوية · " : ""}
                  {tierLabel(book)} · {fmt(book.chapterCount)} فصل · {fmt(book.wordCount)} كلمة
                </p>
                <p className="mt-1 text-sm font-semibold" style={{ color: "var(--accent)" }}>
                  {book.status === "complete"
                    ? "مكتمل"
                    : generatingBookId === book.id
                      ? "يُكتب الآن…"
                      : "قيد الكتابة"}
                </p>
                {book.published && (
                  <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
                    منشورة للجميع{book.boosted ? " · مروّجة ⭐" : ""} · 👁 {fmt(book.views)} · 📖{" "}
                    {fmt(book.reads)}
                  </p>
                )}
                {(book.isGroup || book.isManual) && (
                  <p className="mt-1 text-sm font-semibold" style={{ color: "var(--dim)" }}>
                    {book.isGroup ? `👥 كتاب جماعي · ${fmt(book.memberCount)} من ٨ أعضاء` : ""}
                    {book.isGroup && book.isManual ? " · " : ""}
                    {book.isManual ? "✍️ كتابة يدوية" : ""}
                    {!book.isOwner && book.authorName ? ` · صاحب الكتاب ${book.authorName}` : ""}
                  </p>
                )}
              </div>
            </button>
            <div className="px-4 pb-4">
              {book.isManual ? (
                <p className="text-sm" style={{ color: "var(--dim)" }}>
                  {fmt(book.wordCount)} كلمة مكتوبة يدويًا
                </p>
              ) : (
                <ProgressBar value={book.wordCount} max={book.targetWords} label="تقدم الكتاب" />
              )}
              {book.isManual ? (
                <button
                  type="button"
                  className="btn-cine mt-3 w-full px-5 py-2.5"
                  onClick={() => onOpen(book.id)}
                >
                  افتح واكتب فصلًا
                </button>
              ) : (
                book.status !== "complete" &&
                generatingBookId !== book.id && (
                  <button
                    type="button"
                    className="btn-cine mt-3 w-full px-5 py-2.5"
                    onClick={() => onContinue(book)}
                  >
                    {book.buildMode === "full" ? "أكمل بناء الكتاب" : "اكتب الفصل التالي"}
                  </button>
                )
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------------- discover published stories ---------------- */

function Discover({
  books,
  onOpen,
  onCreateTab,
}: {
  books: Book[];
  onOpen: (id: number) => void;
  onCreateTab: () => void;
}) {
  if (books.length === 0) {
    return (
      <section className="panel fade-rise p-8 text-center">
        <div className="flex justify-center">
          <BookGlyph size={64} color="#0e4d73" />
        </div>
        <h2 className="mt-4 text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
          لا قصص منشورة بعد
        </h2>
        <p className="mx-auto mt-2 max-w-md" style={{ color: "var(--dim)" }}>
          أول قصة تُنشر بتظهر هنا للجميع. اصنع قصتك وانشرها من باقتك عشان تكون الأولى.
        </p>
        <button type="button" className="btn-cine mt-6 px-7 py-3.5 text-lg" onClick={onCreateTab}>
          اصنع قصة
        </button>
      </section>
    );
  }
  return (
    <section className="fade-rise">
      <h2 className="mb-1 text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        قصص منشورة من الجميع
      </h2>
      <p className="mb-4" style={{ color: "var(--dim)" }}>
        اقرأ قصص غيرك مهما كانت باقتك؛ القصص المروّجة ⭐ تتصدر القائمة.
      </p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {books.map((book) => (
          <article key={book.id} className="panel overflow-hidden">
            <button
              type="button"
              className="block w-full text-right"
              onClick={() => onOpen(book.id)}
              aria-label={`قراءة قصة ${book.title} بقلم ${book.authorName}`}
            >
              <div className="relative w-full" style={{ aspectRatio: "4 / 3", background: "#06283d" }}>
                {book.coverUrl ? (
                  <>
                    <img
                      src={book.coverUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-110 object-cover"
                      style={{ filter: "blur(22px) brightness(0.72)" }}
                    />
                    <img
                      src={book.coverUrl}
                      alt={`غلاف قصة ${book.title}`}
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  </>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <BookGlyph size={52} color="#0e4d73" />
                  </div>
                )}
                {book.boosted && (
                  <span
                    className="absolute top-3 right-3 rounded-full px-3 py-1 text-sm font-bold"
                    style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                  >
                    مروّجة ⭐
                  </span>
                )}
              </div>
              <div className="p-4">
                <h3 className="text-2xl leading-snug font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                  {book.title}
                </h3>
                <p className="mt-1 text-sm font-semibold" style={{ color: "var(--accent)" }}>
                  بقلم {book.authorName}
                  {book.isOwner ? " (قصتك)" : ""}
                </p>
                <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
                  {tierLabel(book)} · {fmt(book.chapterCount)} فصل
                  {book.genre ? ` · ${book.genre}` : ""} · 👁 {fmt(book.views)} مشاهدة · 📖{" "}
                  {fmt(book.reads)} قراءة
                </p>
                <p
                  className="mt-2 line-clamp-3 leading-relaxed"
                  style={{ color: "var(--dim)", fontFamily: "var(--font-serif)" }}
                >
                  {book.summary}
                </p>
              </div>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------------- packages ---------------- */

const PACKAGE_CARDS: {
  plan: Plan;
  name: string;
  tagline: string;
  features: string[];
}[] = [
  {
    plan: "free",
    name: "المجانية",
    tagline: "ابدأ واقرأ قصص الجميع",
    features: [
      "٣ قصص جديدة كل يوم",
      "تحميل محدود: كتاب PDF واحد في اليوم",
      "تشوف قصص الثانيين المنشورة وتقرأها",
      "غلاف وصورة صفحة كاملة قبل كل فصل",
      "علامة مائية وحقوق الموقع، وبدون نشر",
    ],
  },
  {
    plan: "plus",
    name: "باقة النشر",
    tagline: "انشر قصصك للجميع",
    features: [
      "١٥ قصة جديدة كل يوم",
      "تحميل PDF لا محدود",
      "نشر قصصك للجميع (حتى ١٠ قصص منشورة)",
      "قراءة قصص الجميع المنشورة",
      "بدون علامة مائية وبدون حقوق الموقع",
    ],
  },
  {
    plan: "pro",
    name: "باقة النجوم ⭐",
    tagline: "انشر بلا حدود واكسب نقاطًا",
    features: [
      "٣٥ قصة جديدة كل يوم",
      "تحميل PDF لا محدود",
      "نشر لا محدود لقصصك",
      "تكسب نقاطًا على مشاهدات وقراءات قصصك",
      "تسرّع نشر قصتك بالنقاط عشان تتصدر القائمة",
      "🎧 ستوري تلر: سرد صوتي للقصص",
      "بدون علامة مائية وبدون حقوق الموقع",
    ],
  },
];

function AccountSecurity({
  token,
  user,
  notify,
}: {
  token: string;
  user: User;
  notify: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [linkEmail, setLinkEmail] = useState("");
  const [linkPassword, setLinkPassword] = useState("");
  const [linkCode, setLinkCode] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "حدث خطأ، حاول مرة أخرى");
  const clear = () => {
    setError("");
    setInfo("");
  };

  const changePassword = useMutation({
    mutationFn: () => api.changePassword({ token, currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setInfo("تم تغيير كلمة المرور ✅ وسجّلنا خروج حسابك من كل الأجهزة الثانية");
    },
    onError: fail,
  });
  const requestLink = useMutation({
    mutationFn: () =>
      api.requestLinkEmail({ token, email: linkEmail.trim(), currentPassword: linkPassword }),
    onSuccess: (data) => {
      setLinkSent(true);
      setInfo(
        data.sent
          ? "أرسلنا رمز تحقق إلى إيميلك، قد يصل خلال دقائق — شيّك على البريد الوارد والمزعج"
          : "تعذّر بدء إرسال الإيميل حاليًا، جرّب إعادة الطلب بعد دقيقة أو تواصل مع مالك الموقع",
      );
    },
    onError: fail,
  });
  const verifyLink = useMutation({
    mutationFn: () => api.verifyLinkEmail({ token, code: linkCode.trim() }),
    onSuccess: () => {
      setLinkCode("");
      setLinkPassword("");
      setLinkSent(false);
      setInfo("تم ربط إيميلك وتوثيقه ✅ تقدر الحين تستعيد كلمة المرور بالإيميل إذا نسيتها");
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      void queryClient.invalidateQueries({ queryKey: ["public", token] });
    },
    onError: fail,
  });
  const createRecovery = useMutation({
    mutationFn: () => api.createRecoveryCode({ token, currentPassword: recoveryPassword }),
    onSuccess: (data) => {
      setRecoveryCode(data.code);
      setRecoveryPassword("");
      setInfo("هذا رمز الاستعادة الجديد. احفظه في مكان آمن — يظهر مرة واحدة فقط، وصالح ١٨٠ يومًا، وإنشاء رمز جديد يلغي القديم");
    },
    onError: fail,
  });

  const busy =
    changePassword.isPending || requestLink.isPending || verifyLink.isPending || createRecovery.isPending;

  return (
    <article className="panel mt-5 p-6">
      <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        حسابي وأمانه 🔐
      </h3>
      <p className="mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
        اسم المستخدم: <strong dir="ltr">{user.username}</strong>
        {user.email ? (
          <>
            {" "}· الإيميل: <strong dir="ltr">{user.email}</strong>
            {user.emailVerified ? " (موثّق ✅)" : " (غير موثّق)"}
          </>
        ) : (
          <> · ما ربطت إيميلًا بعد — اربط إيميلك عشان تقدر تستعيد كلمة المرور إذا نسيتها</>
        )}
      </p>

      {info && (
        <p role="status" className="mt-4 rounded-xl px-4 py-2.5" style={{ background: "var(--input-bg)" }}>
          {info}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-500/15 px-4 py-2.5" style={{ color: "#e0655a" }}>
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            clear();
            if (newPassword.length < 6) return setError("كلمة المرور الجديدة ٦ أحرف على الأقل");
            if (newPassword !== confirmPassword) return setError("كلمتا المرور غير متطابقتين");
            changePassword.mutate();
          }}
          className="space-y-3"
        >
          <h4 className="text-lg font-bold">تغيير كلمة المرور</h4>
          <div>
            <label htmlFor="currentPassword" className="mb-1 block font-semibold">
              كلمة المرور الحالية
            </label>
            <input
              id="currentPassword"
              {...FIELDS.changePassword.currentPassword}
              type="password"
              className="field"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <div>
            <label htmlFor="accountNewPassword" className="mb-1 block font-semibold">
              كلمة المرور الجديدة
            </label>
            <input
              id="accountNewPassword"
              {...FIELDS.changePassword.newPassword}
              type="password"
              className="field"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="٦ أحرف على الأقل"
              autoComplete="new-password"
            />
          </div>
          <div>
            <label htmlFor="accountConfirmPassword" className="mb-1 block font-semibold">
              تأكيد كلمة المرور الجديدة
            </label>
            <input
              id="accountConfirmPassword"
              type="password"
              className="field"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="اكتبها مرة ثانية"
              autoComplete="new-password"
            />
          </div>
          <button type="submit" className="btn-cine px-6 py-3" disabled={busy}>
            غيّر كلمة المرور
          </button>
        </form>

        <div className="space-y-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              clear();
              if (!linkSent) {
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(linkEmail.trim()))
                  return setError("اكتب إيميلًا صحيحًا");
                if (!linkPassword) return setError("اكتب كلمة مرورك الحالية لتأكيد الربط");
                requestLink.mutate();
              } else {
                if (!/^\d{6}$/.test(linkCode.trim())) return setError("رمز التحقق ٦ أرقام");
                verifyLink.mutate();
              }
            }}
            className="space-y-3"
          >
            <h4 className="text-lg font-bold">{user.email ? "تغيير الإيميل" : "ربط الإيميل"}</h4>
            <div>
              <label htmlFor="linkEmail" className="mb-1 block font-semibold">
                الإيميل
              </label>
              <input
                id="linkEmail"
                {...FIELDS.requestLinkEmail.email}
                type="email"
                className="field"
                value={linkEmail}
                onChange={(e) => setLinkEmail(e.target.value)}
                placeholder="example@mail.com"
                autoComplete="email"
                dir="ltr"
                style={{ textAlign: "left" }}
              />
            </div>
            <div>
              <label htmlFor="linkPassword" className="mb-1 block font-semibold">
                كلمة المرور الحالية
              </label>
              <input
                id="linkPassword"
                {...FIELDS.requestLinkEmail.currentPassword}
                type="password"
                className="field"
                value={linkPassword}
                onChange={(e) => setLinkPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            {linkSent && (
              <div>
                <label htmlFor="linkCode" className="mb-1 block font-semibold">
                  رمز التحقق من الإيميل
                </label>
                <input
                  id="linkCode"
                  {...FIELDS.verifyLinkEmail.code}
                  className="field text-center text-xl font-bold tracking-[0.3em]"
                  value={linkCode}
                  onChange={(e) => setLinkCode(e.target.value)}
                  placeholder="٦ أرقام"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  dir="ltr"
                />
              </div>
            )}
            <button type="submit" className="btn-cine px-6 py-3" disabled={busy}>
              {linkSent ? "تحقق واربط الإيميل" : "أرسل رمز التحقق إلى الإيميل"}
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              clear();
              if (!recoveryPassword) return setError("اكتب كلمة مرورك الحالية لإنشاء رمز الاستعادة");
              createRecovery.mutate();
            }}
            className="space-y-3"
          >
            <h4 className="text-lg font-bold">رمز الاستعادة</h4>
            <p className="leading-relaxed" style={{ color: "var(--dim)" }}>
              رمز احتياطي ترجع به لحسابك إذا نسيت كلمة المرور وما وصلك إيميل. يُستخدم مرة واحدة،
              فاحفظه في مكان آمن ولا تشاركه مع أحد.
            </p>
            <div>
              <label htmlFor="recoveryPassword" className="mb-1 block font-semibold">
                كلمة المرور الحالية
              </label>
              <input
                id="recoveryPassword"
                {...FIELDS.createRecoveryCode.currentPassword}
                type="password"
                className="field"
                value={recoveryPassword}
                onChange={(e) => setRecoveryPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            {recoveryCode && (
              <div className="flex flex-wrap items-center gap-2">
                <code
                  className="rounded-xl border px-4 py-2.5 text-lg font-bold tracking-widest"
                  style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
                  dir="ltr"
                >
                  {recoveryCode}
                </code>
                <button
                  type="button"
                  className="btn-ghost px-5 py-2.5"
                  onClick={() => void copyText(recoveryCode, notify, "نُسخ رمز الاستعادة")}
                >
                  انسخ الرمز
                </button>
              </div>
            )}
            <button type="submit" className="btn-ghost px-6 py-3" disabled={busy}>
              أنشئ رمز استعادة جديدًا
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}

function PlanTab({
  token,
  user,
  busy,
  onSetPlan,
  notify,
}: {
  token: string;
  user: User;
  busy: boolean;
  onSetPlan: (plan: Plan) => void;
  notify: (msg: string) => void;
}) {
  return (
    <section className="fade-rise">
      <h2 className="text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        الباقات
      </h2>
      <p className="mt-1" style={{ color: "var(--dim)" }}>
        باقتك الحالية: {PLAN_INFO[user.plan].name} · قصص اليوم: {fmt(user.todayCount)} من{" "}
        {fmt(user.dailyLimit)} · تحميلات اليوم: {fmt(user.downloadsToday)}
        {user.downloadLimit === null ? " (لا محدود)" : ` من ${fmt(user.downloadLimit)}`} · قصصك
        المنشورة: {fmt(user.publishedCount)}
        {user.publishLimit === null
          ? " (نشر لا محدود)"
          : user.publishLimit === 0
            ? " (النشر غير متاح)"
            : ` من ${fmt(user.publishLimit)}`}
      </p>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        {PACKAGE_CARDS.map((card) => {
          const current = user.plan === card.plan;
          return (
            <article
              key={card.plan}
              className="panel flex flex-col p-6"
              style={current ? { boxShadow: "0 0 0 2px var(--accent) inset, var(--shadow)" } : undefined}
            >
              <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                {card.name}
              </h3>
              <p className="mt-1 font-semibold" style={{ color: "var(--accent)" }}>
                {card.tagline}
              </p>
              <ul className="mt-3 flex-1 space-y-2" style={{ color: "var(--dim)" }}>
                {card.features.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
              {current ? (
                <p className="mt-6 font-bold" style={{ color: "var(--accent)" }}>
                  باقتك الحالية
                </p>
              ) : (
                <button
                  type="button"
                  className="btn-cine mt-6 w-full px-6 py-3.5 text-lg"
                  disabled={busy}
                  onClick={() => onSetPlan(card.plan)}
                >
                  فعّل {card.name}
                </button>
              )}
            </article>
          );
        })}
      </div>

      <article className="panel mt-5 p-6">
        <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
          نقاط النجوم ⭐
        </h3>
        {user.plan === "pro" ? (
          <>
            <p className="mt-2 text-lg">
              رصيدك: <strong style={{ color: "var(--accent)" }}>{fmt(user.points)} نقطة</strong> ·
              مشاهدات قصصك: {fmt(user.totalViews)} · قراءات فصولها: {fmt(user.totalReads)}
            </p>
            <p className="mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
              تكسب نقطة عن كل شخص يشاهد قصتك المنشورة، و٣ نقاط عن كل فصل يقرأه (مرة واحدة لكل
              قارئ في اليوم، ومشاهداتك لقصتك ما تنحسب). وبنقاطك تسرّع نشر قصتك: ٣٠ نقطة لثلاثة
              أيام، ٦٠ لسبعة أيام، ٢٠٠ لثلاثين يومًا تتصدر فيها قائمة القصص المنشورة. زر التسريع
              تلقاه داخل صفحة قصتك المنشورة.
            </p>
          </>
        ) : (
          <p className="mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
            في باقة النجوم تكسب نقطة عن كل مشاهدة لقصتك المنشورة و٣ نقاط عن كل فصل يُقرأ منها،
            وتقدر تصرف نقاطك على تسريع نشر قصتك عشان تتصدر قائمة القصص المنشورة ويراها ناس أكثر.
          </p>
        )}
      </article>

      <article className="panel mt-5 p-6">
        <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
          رابط دعوتك 🔗
        </h3>
        <p className="mt-2 leading-relaxed" style={{ color: "var(--dim)" }}>
          ادعُ أصدقاءك لموقع قصص: انسخ دعوتك وأرسلها لهم، وإذا سجّلوا بكودك تكسب{" "}
          <strong style={{ color: "var(--accent)" }}>٢٠ نقطة</strong> عن كل صديق. دعوت حتى الآن{" "}
          {fmt(user.invitedCount)} {user.invitedCount === 1 ? "صديق" : "أصدقاء"}.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code
            className="rounded-xl border px-4 py-2.5 text-lg font-bold tracking-widest"
            style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
            dir="ltr"
          >
            {user.inviteCode}
          </code>
          <button
            type="button"
            className="btn-ghost px-5 py-2.5"
            onClick={() => void copyText(user.inviteCode, notify, "نُسخ كود دعوتك")}
          >
            انسخ الكود
          </button>
          <button
            type="button"
            className="btn-cine px-5 py-2.5"
            onClick={() =>
              void copyText(
                getCurrentLang() === "en"
                  ? `Come try Story Site 🌊 It turns your idea into a complete book with a cover, chapters and illustrations, and you can read everyone's stories and publish your own. When you create your account, use my invite code: ${user.inviteCode}`
                  : `تعال جرّب موقع قصص 🌊 موقع يحوّل فكرتك إلى كتاب كامل بغلاف وفصول وصور، وتقدر تقرأ قصص الجميع وتنشر قصصك. عند إنشاء حسابك حط كود دعوتي: ${user.inviteCode}`,
                notify,
                "نُسخت دعوتك، الصقها وأرسلها لأصدقائك",
              )
            }
          >
            انسخ رابط الدعوة
          </button>
        </div>
      </article>

      <AccountSecurity token={token} user={user} notify={notify} />

      <p className="mt-4 text-sm" style={{ color: "var(--dim)" }}>
        ملاحظة: تفعيل الباقات حاليًا داخل الموقع مباشرة، وبوابة الدفع الحقيقية غير مربوطة بعد، فلا
        تُطلب منك أي بيانات بطاقة.
      </p>
    </section>
  );
}

/* ---------------- storyteller (audio narration, pro only) ---------------- */

function Storyteller({
  paragraphs,
  bookLang,
  isPro,
  onGoPlan,
  onParagraph,
  notify,
}: {
  paragraphs: string[];
  bookLang: Lang;
  isPro: boolean;
  onGoPlan: () => void;
  onParagraph: (idx: number | null) => void;
  notify: (msg: string) => void;
}) {
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [rate, setRate] = useState(1);
  const stateRef = useRef(state);
  stateRef.current = state;

  const stop = () => {
    window.speechSynthesis?.cancel();
    setState("idle");
    onParagraph(null);
  };

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, [paragraphs]);

  if (!isPro) {
    return (
      <div
        className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border p-4"
        style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
      >
        <span className="text-2xl" aria-hidden="true">🎧</span>
        <p className="flex-1 leading-relaxed">
          <strong>ستوري تلر</strong> يسرد لك القصة صوتيًا، وهو من مزايا باقة النجوم ⭐
        </p>
        <button type="button" className="btn-cine px-5 py-2.5" onClick={onGoPlan}>
          شوف الباقات
        </button>
      </div>
    );
  }

  const play = () => {
    if (!("speechSynthesis" in window)) {
      notify("متصفحك لا يدعم السرد الصوتي");
      return;
    }
    if (state === "paused") {
      window.speechSynthesis.resume();
      setState("playing");
      return;
    }
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang.toLowerCase().startsWith(bookLang));
    paragraphs.forEach((para, i) => {
      const utter = new SpeechSynthesisUtterance(para);
      utter.lang = voice?.lang ?? (bookLang === "en" ? "en-US" : "ar-SA");
      if (voice) utter.voice = voice;
      utter.rate = rate;
      utter.onstart = () => onParagraph(i);
      utter.onend = () => {
        if (i === paragraphs.length - 1 && stateRef.current !== "idle") {
          setState("idle");
          onParagraph(null);
          notify("انتهى سرد الفصل 🎧");
        }
      };
      window.speechSynthesis.speak(utter);
    });
    setState("playing");
  };

  const pause = () => {
    window.speechSynthesis?.pause();
    setState("paused");
  };

  return (
    <div
      className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border p-4"
      style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
      aria-label="ستوري تلر: السرد الصوتي"
    >
      <span className="text-2xl" aria-hidden="true">🎧</span>
      <strong className="me-1">ستوري تلر</strong>
      {state !== "playing" ? (
        <button type="button" className="btn-cine px-5 py-2" onClick={play}>
          {state === "paused" ? "▶ أكمل السرد" : "▶ اسمع الفصل"}
        </button>
      ) : (
        <button type="button" className="btn-cine px-5 py-2" onClick={pause}>
          ⏸ إيقاف مؤقت
        </button>
      )}
      {state !== "idle" && (
        <button type="button" className="btn-ghost px-4 py-2" onClick={stop}>
          ⏹ إيقاف
        </button>
      )}
      <label className="ms-auto flex items-center gap-2 text-sm" style={{ color: "var(--dim)" }}>
        السرعة
        <select
          aria-label="سرعة السرد الصوتي"
          className="field"
          style={{ width: "auto", padding: "0.35rem 0.6rem" }}
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
        >
          <option value={0.8}>بطيئة</option>
          <option value={1}>عادية</option>
          <option value={1.15}>سريعة</option>
        </select>
      </label>
      {state === "playing" && (
        <span className="ink-pulse w-full text-sm" style={{ color: "var(--accent)" }}>
          يُسرد الآن… الفقرة الحالية مظللة في النص
        </span>
      )}
    </div>
  );
}

/* ---------------- group book panel ---------------- */

function GroupPanel({
  token,
  book,
  notify,
  onLeft,
}: {
  token: string;
  book: Book;
  notify: (msg: string) => void;
  onLeft: () => void;
}) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [showWrite, setShowWrite] = useState(false);
  const [chTitle, setChTitle] = useState("");
  const [chPlace, setChPlace] = useState("");
  const [chContent, setChContent] = useState("");

  const groupQuery = useQuery({
    queryKey: ["group", token, book.id],
    queryFn: () => api.getGroup({ token, bookId: book.id }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["group", token, book.id] });
    void queryClient.invalidateQueries({ queryKey: ["book", token, book.id] });
    void queryClient.invalidateQueries({ queryKey: ["books", token] });
  };

  const post = useMutation({
    mutationFn: () => api.postMessage({ token, bookId: book.id, body: message.trim() }),
    onSuccess: () => {
      setMessage("");
      invalidate();
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر إرسال الرسالة"),
  });

  const addChapter = useMutation({
    mutationFn: () =>
      api.addManualChapter({
        token,
        bookId: book.id,
        title: chTitle.trim(),
        content: chContent.trim(),
        place: chPlace.trim(),
      }),
    onSuccess: (data) => {
      setChTitle("");
      setChPlace("");
      setChContent("");
      setShowWrite(false);
      invalidate();
      notify(`أُضيف فصلك «${data.chapter.title}» إلى الكتاب الجماعي`);
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر حفظ الفصل"),
  });

  const leave = useMutation({
    mutationFn: () => api.leaveGroup({ token, bookId: book.id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      notify("غادرت المجموعة");
      onLeft();
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر مغادرة المجموعة"),
  });

  const data = groupQuery.data;
  const memberCount = data?.members.length ?? book.memberCount;

  return (
    <section className="panel mt-6 p-5 sm:p-7" aria-label="الكتاب الجماعي">
      <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        👥 الكتاب الجماعي — {fmt(memberCount)} من ٨ أعضاء
      </h3>
      {memberCount < 2 && (
        <p
          className="mt-2 rounded-xl px-4 py-2.5"
          style={{ background: "color-mix(in srgb, var(--accent) 18%, transparent)" }}
        >
          المجموعة تحتاج عضوين على الأقل قبل بدء كتابة الفصول. شارك كود الدعوة مع صديقك عشان
          ينضم من مكتبته.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span style={{ color: "var(--dim)" }}>كود دعوة المجموعة:</span>
        <code
          className="rounded-xl border px-4 py-2 text-lg font-bold tracking-widest"
          style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
          dir="ltr"
        >
          {data?.code || book.groupCode}
        </code>
        <button
          type="button"
          className="btn-ghost px-4 py-2"
          onClick={() =>
            void copyText(
              getCurrentLang() === "en"
                ? `Come write a group book with me on Story Site 👥 Open your library and enter the group invite code: ${data?.code || book.groupCode}`
                : `تعال نكتب كتابًا جماعيًا معًا في موقع قصص 👥 ادخل مكتبتك وحط كود دعوة المجموعة: ${data?.code || book.groupCode}`,
              notify,
              "نُسخت دعوة المجموعة، أرسلها لمن تبغاه ينضم",
            )
          }
        >
          انسخ دعوة المجموعة
        </button>
        {!book.isOwner && (
          <button
            type="button"
            className="btn-ghost px-4 py-2"
            style={{ color: "#e0655a" }}
            disabled={leave.isPending}
            onClick={() => leave.mutate()}
          >
            مغادرة المجموعة
          </button>
        )}
      </div>

      {data && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="أعضاء المجموعة">
          {data.members.map((m, i) => (
            <li
              key={i}
              className="rounded-full border px-3 py-1.5 text-sm font-semibold"
              style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
            >
              {m.displayName}
              {m.role === "owner" ? " 👑 صاحب الكتاب" : ""}
              {m.isYou ? " (أنت)" : ""}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5">
        <button
          type="button"
          className="btn-cine px-6 py-2.5"
          aria-expanded={showWrite}
          onClick={() => setShowWrite(!showWrite)}
        >
          ✍️ اكتب فصلًا بنفسك للمجموعة
        </button>
        {showWrite && (
          <div className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="groupChTitle" className="mb-1 block font-semibold">
                  عنوان الفصل
                </label>
                <input
                  id="groupChTitle"
                  {...FIELDS.addManualChapter.title}
                  className="field"
                  value={chTitle}
                  onChange={(e) => setChTitle(e.target.value)}
                  placeholder="عنوان فصلك"
                />
              </div>
              <div>
                <label htmlFor="groupChPlace" className="mb-1 block font-semibold">
                  مكان الفصل (اختياري)
                </label>
                <input
                  id="groupChPlace"
                  {...FIELDS.addManualChapter.place}
                  className="field"
                  value={chPlace}
                  onChange={(e) => setChPlace(e.target.value)}
                  placeholder="أين تدور أحداثه؟"
                />
              </div>
            </div>
            <div>
              <label htmlFor="groupChContent" className="mb-1 block font-semibold">
                نص الفصل — {fmt(chContent.split(/\s+/).filter(Boolean).length)} كلمة
              </label>
              <textarea
                id="groupChContent"
                {...FIELDS.addManualChapter.content}
                className="field text-lg leading-loose"
                style={{ fontFamily: "var(--font-serif)", minHeight: 220 }}
                value={chContent}
                onChange={(e) => setChContent(e.target.value)}
                placeholder="اكتب فصلك هنا… فقرات منفصلة، والحوار بين «» في أسطر مستقلة"
              />
            </div>
            <button
              type="button"
              className="btn-cine px-6 py-3"
              disabled={addChapter.isPending || !chTitle.trim() || !chContent.trim()}
              onClick={() => addChapter.mutate()}
            >
              {addChapter.isPending ? "يُحفظ الفصل…" : "أضف الفصل إلى الكتاب"}
            </button>
          </div>
        )}
      </div>

      <h4 className="mt-7 text-xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        نقاش المجموعة
      </h4>
      <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pe-1">
        {groupQuery.isPending ? (
          <p className="ink-pulse" style={{ color: "var(--dim)" }}>نفتح نقاش المجموعة…</p>
        ) : data && data.messages.length > 0 ? (
          data.messages.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl border px-4 py-2.5"
              style={{
                borderColor: "var(--border)",
                background: m.isYou
                  ? "color-mix(in srgb, var(--sea) 22%, transparent)"
                  : "var(--input-bg)",
              }}
            >
              <strong className="text-sm" style={{ color: "var(--accent)" }}>
                {m.authorName}
                {m.isYou ? " (أنت)" : ""}
              </strong>
              <p className="leading-relaxed">{m.body}</p>
            </div>
          ))
        ) : (
          <p style={{ color: "var(--dim)" }}>
            لا رسائل بعد. ابدأ النقاش: من يكتب الفصل الأول؟ وش نهاية القصة؟
          </p>
        )}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (message.trim()) post.mutate();
        }}
      >
        <label htmlFor="groupMessage" className="sr-only">
          رسالة للمجموعة
        </label>
        <input
          id="groupMessage"
          {...FIELDS.postMessage.body}
          className="field flex-1"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="اكتب رسالة لمجموعتك…"
        />
        <button type="submit" className="btn-cine shrink-0 px-5 py-2.5" disabled={post.isPending || !message.trim()}>
          أرسل
        </button>
      </form>
    </section>
  );
}

/* ---------------- writing studio (write it yourself + AI assistant) ---------------- */

function WritingStudio({
  token,
  user,
  lang,
  books,
  initialBookId,
  notify,
  onOpenBook,
}: {
  token: string;
  user: User;
  lang: Lang;
  books: Book[];
  initialBookId: number | null;
  notify: (msg: string) => void;
  onOpenBook: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const manualBooks = books.filter((b) => b.isManual);
  const [selectedId, setSelectedId] = useState<number | null>(initialBookId);
  const [newTitle, setNewTitle] = useState("");
  const [newIdea, setNewIdea] = useState("");
  const [newGenre, setNewGenre] = useState("");
  const [newGroup, setNewGroup] = useState(false);
  const [manualLang, setManualLang] = useState<Lang>(lang);
  useEffect(() => setManualLang(lang), [lang]);

  const [metaTitle, setMetaTitle] = useState("");
  const [metaSummary, setMetaSummary] = useState("");
  const [editingChapterId, setEditingChapterId] = useState<number | null>(null);
  const [chTitle, setChTitle] = useState("");
  const [chContent, setChContent] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerMode, setAnswerMode] = useState<string>("");
  const textRef = useRef<HTMLTextAreaElement | null>(null);

  const bookQuery = useQuery({
    queryKey: ["book", token, selectedId],
    queryFn: () => api.getBook({ token, bookId: selectedId ?? 0 }),
    enabled: selectedId !== null,
  });
  const book = bookQuery.data?.book ?? null;
  const chapters = bookQuery.data?.chapters ?? [];

  useEffect(() => {
    if (book) {
      setMetaTitle(book.title);
      setMetaSummary(book.summary);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["books", token] });
    void queryClient.invalidateQueries({ queryKey: ["book", token, selectedId] });
    void queryClient.invalidateQueries({ queryKey: ["public", token] });
  };

  const create = useMutation({
    mutationFn: () =>
      api.createManualBook({
        token,
        title: newTitle.trim(),
        idea: newIdea.trim(),
        genre: manualLang === "en" ? (GENRE_EN[newGenre] ?? newGenre) : newGenre,
        audience: "",
        setting: "",
        group: newGroup,
        language: manualLang,
      }),
    onSuccess: (data) => {
      setNewTitle("");
      setNewIdea("");
      setNewGroup(false);
      setSelectedId(data.book.id);
      setEditingChapterId(null);
      setChTitle("");
      setChContent("");
      invalidate();
      notify(
        data.book.isGroup
          ? `أُنشئ كتابك الجماعي، كود دعوة المجموعة: ${data.book.groupCode}`
          : "أُنشئ كتابك، ابدأ كتابة فصلك الأول ✍️",
      );
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر إنشاء الكتاب"),
  });

  const saveMeta = useMutation({
    mutationFn: () =>
      api.updateBookMeta({
        token,
        bookId: selectedId ?? 0,
        title: metaTitle.trim(),
        summary: metaSummary.trim(),
        genre: book?.genre ?? "",
      }),
    onSuccess: () => {
      invalidate();
      notify("حُفظ عنوان الكتاب وملخصه");
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر الحفظ"),
  });

  const saveChapter = useMutation({
    mutationFn: async () =>
      editingChapterId !== null
        ? await api.updateChapter({
            token,
            bookId: selectedId ?? 0,
            chapterId: editingChapterId,
            title: chTitle.trim(),
            content: chContent.trim(),
          })
        : await api.addManualChapter({
            token,
            bookId: selectedId ?? 0,
            title: chTitle.trim(),
            content: chContent.trim(),
            place: "",
          }),
    onSuccess: () => {
      invalidate();
      notify(editingChapterId !== null ? "حُفظ تعديل الفصل" : "حُفظ فصلك الجديد");
      setEditingChapterId(null);
      setChTitle("");
      setChContent("");
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر حفظ الفصل"),
  });

  const ask = useMutation({
    mutationFn: (mode: "ask" | "evaluate" | "polish" | "continue" | "titles") =>
      api.askAssistant({
        token,
        bookId: selectedId,
        title: metaTitle || newTitle,
        idea: book?.idea || newIdea,
        draft: chContent,
        question: mode === "ask" ? question.trim() : "",
        mode,
        language: book?.language ?? manualLang,
      }),
    onSuccess: (data, mode) => {
      setAnswer(data.answer);
      setAnswerMode(mode);
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر سؤال المساعد"),
  });

  const openChapter = async (chapterId: number) => {
    if (selectedId === null) return;
    try {
      const data = await api.getChapter({ token, bookId: selectedId, chapterId });
      setEditingChapterId(chapterId);
      setChTitle(data.chapter.title);
      setChContent(data.chapter.content);
      setAnswer("");
    } catch (e) {
      notify(e instanceof Error ? e.message : "تعذّر فتح الفصل");
    }
  };

  const insertSnippet = (snippet: string) => {
    const el = textRef.current;
    if (!el) {
      setChContent(chContent + snippet);
      return;
    }
    const start = el.selectionStart ?? chContent.length;
    const end = el.selectionEnd ?? chContent.length;
    const next = chContent.slice(0, start) + snippet + chContent.slice(end);
    setChContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const fixPunctuation = () => {
    setChContent(
      chContent
        .replace(/,/g, "،")
        .replace(/\?/g, "؟")
        .replace(/\.\.\./g, "…")
        .replace(/[ \t]+/g, " "),
    );
    notify("ضُبطت علامات الترقيم العربية في مسودتك");
  };

  const words = chContent.split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.round(words / 180));

  return (
    <section className="fade-rise">
      <h2 className="text-3xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
        ✍️ اكتب قصتك بنفسك
      </h2>
      <p className="mt-1" style={{ color: "var(--dim)" }}>
        مساحة كتابة كاملة بأدوات تساعدك، ومساعد ذكاء تقدر تسأله عن قصتك وفكرتها وهل تحتاج تعديلًا.
        الكتابة اليدوية لا تُحسب من حد قصص الذكاء اليومي.
      </p>

      <div className="panel mt-5 p-5 sm:p-6">
        <h3 className="text-xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
          كتاب يدوي جديد
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="manualTitle" className="mb-1 block font-semibold">
              عنوان الكتاب
            </label>
            <input
              id="manualTitle"
              {...FIELDS.createManualBook.title}
              className="field"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان قصتك"
            />
          </div>
          <div>
            <label htmlFor="manualGenre" className="mb-1 block font-semibold">
              النوع
            </label>
            <select
              id="manualGenre"
              className="field"
              value={newGenre}
              onChange={(e) => setNewGenre(e.target.value)}
            >
              {GENRES.map((g) => (
                <option key={g || "none"} value={g}>
                  {g || "بدون تحديد"}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3">
          <label htmlFor="manualIdea" className="mb-1 block font-semibold">
            فكرة القصة / ملخصها
          </label>
          <textarea
            id="manualIdea"
            {...FIELDS.createManualBook.idea}
            className="field"
            style={{ minHeight: 80 }}
            value={newIdea}
            onChange={(e) => setNewIdea(e.target.value)}
            placeholder="اكتب فكرتك هنا، ومساعد الذكاء بيقرأها إذا سألته عنها"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" data-no-translate>
          <span className="font-semibold">{lang === "en" ? "Story language" : "لغة القصة"}</span>
          {(
            [
              { key: "ar" as Lang, label: "العربية" },
              { key: "en" as Lang, label: "English" },
            ]
          ).map((o) => (
            <button
              key={o.key}
              type="button"
              aria-pressed={manualLang === o.key}
              aria-label={`${lang === "en" ? "Story language" : "لغة القصة"}: ${o.label}`}
              className={manualLang === o.key ? "btn-cine px-5 py-2" : "btn-ghost px-5 py-2"}
              onClick={() => setManualLang(o.key)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            aria-label="كتاب جماعي يدوي"
            className="h-5 w-5 accent-[#0b6fa4]"
            checked={newGroup}
            onChange={(e) => setNewGroup(e.target.checked)}
          />
          <span>
            <strong>👥 كتاب جماعي</strong>{" "}
            <span style={{ color: "var(--dim)" }}>
              (٢ إلى ٨ أشخاص يكتبونه معًا بكود دعوة)
            </span>
          </span>
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-cine px-6 py-3"
            disabled={create.isPending || !newTitle.trim()}
            onClick={() => create.mutate()}
          >
            {create.isPending ? "لحظة…" : "أنشئ الكتاب وابدأ الكتابة"}
          </button>
          <button
            type="button"
            className="btn-ghost px-5 py-3"
            disabled={ask.isPending || (!newIdea.trim() && !newTitle.trim())}
            onClick={() => {
              setSelectedId(null);
              ask.mutate("evaluate");
            }}
          >
            🤖 اسأل الذكاء: هل فكرتي تحتاج تعديلًا؟
          </button>
        </div>
      </div>

      {manualBooks.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="كتبي اليدوية">
          {manualBooks.map((b) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={selectedId === b.id}
              className={selectedId === b.id ? "btn-cine px-5 py-2.5" : "btn-ghost px-5 py-2.5"}
              onClick={() => {
                setSelectedId(b.id);
                setEditingChapterId(null);
                setChTitle("");
                setChContent("");
                setAnswer("");
              }}
            >
              {b.isGroup ? "👥 " : "✍️ "}
              {b.title} · {fmt(b.chapterCount)} فصل
            </button>
          ))}
        </div>
      )}

      {selectedId !== null && book && (
        <div className="panel mt-5 p-5 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="metaTitle" className="mb-1 block font-semibold">
                عنوان الكتاب
              </label>
              <input
                id="metaTitle"
                {...FIELDS.updateBookMeta.title}
                className="field"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                disabled={!book.isOwner}
              />
            </div>
            <div>
              <label htmlFor="metaSummary" className="mb-1 block font-semibold">
                ملخص الكتاب
              </label>
              <input
                id="metaSummary"
                {...FIELDS.updateBookMeta.summary}
                className="field"
                value={metaSummary}
                onChange={(e) => setMetaSummary(e.target.value)}
                disabled={!book.isOwner}
                placeholder="ملخص يظهر للقراء عند النشر"
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {book.isOwner && (
              <button
                type="button"
                className="btn-ghost px-5 py-2.5"
                disabled={saveMeta.isPending || !metaTitle.trim()}
                onClick={() => saveMeta.mutate()}
              >
                احفظ العنوان والملخص
              </button>
            )}
            <button type="button" className="btn-ghost px-5 py-2.5" onClick={() => onOpenBook(book.id)}>
              افتح صفحة الكتاب (غلاف، نشر، PDF)
            </button>
            <span className="self-center text-sm" style={{ color: "var(--dim)" }}>
              {fmt(book.wordCount)} كلمة في {fmt(chapters.length)} فصل
              {book.isGroup ? ` · 👥 ${fmt(book.memberCount)} من ٨ أعضاء` : ""}
            </span>
          </div>

          {chapters.length > 0 && (
            <ol className="mt-5 space-y-2">
              {chapters.map((ch) => (
                <li key={ch.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-right"
                    style={{
                      borderColor: editingChapterId === ch.id ? "var(--accent)" : "var(--border)",
                      background: "var(--input-bg)",
                    }}
                    onClick={() => void openChapter(ch.id)}
                    aria-label={`تحرير الفصل ${ch.idx + 1}: ${ch.title}`}
                  >
                    <span className="font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                      الفصل {fmt(ch.idx + 1)}: {ch.title}
                      {ch.authorName ? ` — بقلم ${ch.authorName}` : ""}
                    </span>
                    <span className="text-sm" style={{ color: "var(--dim)" }}>
                      {fmt(ch.wordCount)} كلمة · تحرير
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}

          <h3 className="mt-6 text-xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
            {editingChapterId !== null ? "تحرير الفصل" : "فصل جديد"}
          </h3>
          <div className="mt-3">
            <label htmlFor="writeChTitle" className="mb-1 block font-semibold">
              عنوان الفصل
            </label>
            <input
              id="writeChTitle"
              {...FIELDS.addManualChapter.title}
              className="field"
              value={chTitle}
              onChange={(e) => setChTitle(e.target.value)}
              placeholder="عنوان الفصل"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2" aria-label="أدوات الكتابة">
            <button
              type="button"
              className="btn-ghost px-4 py-2"
              onClick={() =>
                insertSnippet((book?.language ?? manualLang) === "en" ? '\n\n""' : "\n\n«»")
              }
            >
              « حوار »
            </button>
            <button type="button" className="btn-ghost px-4 py-2" onClick={() => insertSnippet("\n\n")}>
              فقرة جديدة
            </button>
            <button type="button" className="btn-ghost px-4 py-2" onClick={() => insertSnippet("\n\n❦\n\n")}>
              ❦ فاصل مشهد
            </button>
            <button type="button" className="btn-ghost px-4 py-2" onClick={() => insertSnippet("…")}>
              … حذف
            </button>
            <button type="button" className="btn-ghost px-4 py-2" onClick={fixPunctuation}>
              ضبط الترقيم العربي
            </button>
            <span className="self-center text-sm" style={{ color: "var(--dim)" }}>
              {fmt(words)} كلمة · قراءة حوالي {fmt(readingMinutes)} دقيقة
            </span>
          </div>

          <label htmlFor="writeChContent" className="sr-only">
            نص الفصل
          </label>
          <textarea
            id="writeChContent"
            ref={textRef}
            {...FIELDS.addManualChapter.content}
            className="field mt-2 text-lg leading-loose"
            style={{ fontFamily: "var(--font-serif)", minHeight: 340 }}
            value={chContent}
            onChange={(e) => setChContent(e.target.value)}
            placeholder={"اكتب فصلك هنا…\n\nفقرات منفصلة بسطر فارغ، والحوار بين «» في أسطر مستقلة، واهتم بالتفاصيل الصغيرة: الأصوات والروائح والضوء."}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-cine px-6 py-3"
              disabled={saveChapter.isPending || !chTitle.trim() || !chContent.trim()}
              onClick={() => saveChapter.mutate()}
            >
              {saveChapter.isPending
                ? "يُحفظ…"
                : editingChapterId !== null
                  ? "احفظ تعديل الفصل"
                  : "احفظ الفصل"}
            </button>
            {editingChapterId !== null && (
              <button
                type="button"
                className="btn-ghost px-5 py-3"
                onClick={() => {
                  setEditingChapterId(null);
                  setChTitle("");
                  setChContent("");
                }}
              >
                فصل جديد بدلًا من التحرير
              </button>
            )}
          </div>
        </div>
      )}

      <div className="panel mt-5 p-5 sm:p-6">
        <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
          🤖 اسأل ذكاء الموقع عن قصتك
        </h3>
        <p className="mt-1" style={{ color: "var(--dim)" }}>
          يسمع فكرتك ومسودتك ويجاوبك: هل تحتاج تعديلًا؟ وين نقاط الضعف؟ ويقدر يحسّن صياغتك أو
          يكمل من حيث وقفت.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-ghost px-4 py-2.5" disabled={ask.isPending} onClick={() => ask.mutate("evaluate")}>
            قيّم قصتي: هل تحتاج تعديلًا؟
          </button>
          <button
            type="button"
            className="btn-ghost px-4 py-2.5"
            disabled={ask.isPending || !chContent.trim()}
            onClick={() => ask.mutate("polish")}
          >
            حسّن صياغة مسودتي
          </button>
          <button
            type="button"
            className="btn-ghost px-4 py-2.5"
            disabled={ask.isPending || !chContent.trim()}
            onClick={() => ask.mutate("continue")}
          >
            أكمل من حيث وقفت
          </button>
          <button type="button" className="btn-ghost px-4 py-2.5" disabled={ask.isPending} onClick={() => ask.mutate("titles")}>
            اقترح عناوين
          </button>
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim()) ask.mutate("ask");
          }}
        >
          <label htmlFor="assistantQuestion" className="sr-only">
            سؤالك عن قصتك
          </label>
          <input
            id="assistantQuestion"
            {...FIELDS.askAssistant.question}
            className="field flex-1"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="اسأل عن قصتك… مثال: هل نهاية فصلي مشوقة؟ وش أضعف شخصية عندي؟"
          />
          <button type="submit" className="btn-cine shrink-0 px-5 py-2.5" disabled={ask.isPending || !question.trim()}>
            اسأل
          </button>
        </form>
        {ask.isPending && (
          <p className="ink-pulse mt-4" style={{ color: "var(--accent)" }}>
            المساعد يقرأ قصتك ويفكر…
          </p>
        )}
        {answer && !ask.isPending && (
          <div
            className="mt-4 rounded-2xl border p-4"
            style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
          >
            <div
              className="reader-text text-lg"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {answer
                .split(/\n\s*\n/)
                .map((para) => para.trim())
                .filter(Boolean)
                .map((para, i) => (
                  <p
                    key={i}
                    className={
                      para.startsWith("«") || para.startsWith('"') || para.startsWith("“")
                        ? "dialogue"
                        : undefined
                    }
                  >
                    {para}
                  </p>
                ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {answerMode === "polish" && (
                <button
                  type="button"
                  className="btn-cine px-5 py-2.5"
                  onClick={() => {
                    setChContent(answer);
                    notify("استُبدلت مسودتك بالصياغة المحسّنة، راجعها قبل الحفظ");
                  }}
                >
                  طبّق الصياغة المحسّنة على مسودتي
                </button>
              )}
              {answerMode === "continue" && (
                <button
                  type="button"
                  className="btn-cine px-5 py-2.5"
                  onClick={() => {
                    setChContent((prev) => `${prev.trim()}\n\n${answer}`);
                    notify("أُضيفت التكملة إلى مسودتك، عدّلها على ذوقك");
                  }}
                >
                  أضف التكملة إلى مسودتي
                </button>
              )}
              <button
                type="button"
                className="btn-ghost px-5 py-2.5"
                onClick={() => void copyText(answer, notify, "نُسخ رد المساعد")}
              >
                انسخ الرد
              </button>
            </div>
          </div>
        )}
        <span className="hidden">{user.displayName}</span>
      </div>
    </section>
  );
}

/* ---------------- reader ---------------- */

interface GenerationState {
  bookId: number;
  wordCount: number;
  targetWords: number;
  chapterCount: number;
}

function Reader({
  token,
  bookId,
  user,
  generation,
  onGenerate,
  onStop,
  onBack,
  onGoPlan,
  onOpenWriting,
  backLabel,
  notify,
}: {
  token: string;
  bookId: number;
  user: User;
  generation: GenerationState | null;
  onGenerate: (book: Book, mode: "full" | "single") => void;
  onStop: () => void;
  onBack: () => void;
  onGoPlan: () => void;
  onOpenWriting: (bookId: number) => void;
  backLabel: string;
  notify: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [chapterId, setChapterId] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [spokenIdx, setSpokenIdx] = useState<number | null>(null);
  const [pdfProgress, setPdfProgress] = useState<string>("");

  const bookQuery = useQuery({
    queryKey: ["book", token, bookId],
    queryFn: () => api.getBook({ token, bookId }),
  });
  const chapterQuery = useQuery({
    queryKey: ["chapter", token, bookId, chapterId],
    queryFn: () => api.getChapter({ token, bookId, chapterId: chapterId ?? 0 }),
    enabled: chapterId !== null,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["book", token, bookId] });
    void queryClient.invalidateQueries({ queryKey: ["books", token] });
    void queryClient.invalidateQueries({ queryKey: ["public", token] });
    void queryClient.invalidateQueries({ queryKey: ["chapter", token, bookId] });
  };

  const publishMut = useMutation({
    mutationFn: (published: boolean) => api.setPublished({ token, bookId, published }),
    onSuccess: (data) => {
      invalidate();
      notify(
        data.book.published
          ? "نُشرت قصتك! صارت ظاهرة للجميع في «اكتشف القصص»"
          : "أُلغي نشر القصة، ورجعت خاصة فيك",
      );
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر تحديث النشر"),
  });

  const boostMut = useMutation({
    mutationFn: (days: 3 | 7 | 30) => api.boostBook({ token, bookId, days }),
    onSuccess: (data) => {
      invalidate();
      notify(
        `سُرّع نشر قصتك ⭐ بتتصدر القائمة، ورصيدك صار ${fmt(data.user.points)} نقطة`,
      );
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر تسريع النشر"),
  });

  const regen = useMutation({
    mutationFn: (cid: number | null) => api.regenerateImage({ token, bookId, chapterId: cid }),
    onSuccess: () => {
      invalidate();
      notify("رُسمت صورة جديدة");
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر رسم الصورة"),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteBook({ token, bookId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      notify("حُذف الكتاب من مكتبتك");
      onBack();
    },
    onError: (e) => notify(e instanceof Error ? e.message : "تعذّر حذف الكتاب"),
  });

  const downloadPdf = async () => {
    try {
      setPdfProgress("نجهّز ملف PDF…");
      const full = await api.getBookFull({ token, bookId });
      const blob = await buildBookPdf(
        { ...full.book, language: full.book.language },
        full.chapters,
        user.plan !== "free",
        (done, total) => setPdfProgress(`نجهّز PDF… صفحة ${fmt(done)} من حوالي ${fmt(total)}`),
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${full.book.title}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setPdfProgress("");
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      notify(
        full.downloadLimit === null
          ? "نُزّل ملف PDF (تحميلك لا محدود)"
          : `نُزّل ملف PDF — تحميلاتك اليوم ${fmt(full.downloadsToday)} من ${fmt(full.downloadLimit)}`,
      );
    } catch (e) {
      setPdfProgress("");
      notify(e instanceof Error ? e.message : "تعذّر إنشاء ملف PDF");
    }
  };

  if (bookQuery.isPending) {
    return <p className="ink-pulse py-16 text-center text-xl">نفتح الكتاب…</p>;
  }
  if (bookQuery.error || !bookQuery.data) {
    return (
      <div className="panel p-6 text-center">
        <p>تعذّر فتح الكتاب.</p>
        <button type="button" className="btn-cine mt-4 px-6 py-2.5" onClick={onBack}>
          رجوع للمكتبة
        </button>
      </div>
    );
  }

  const { book, chapters } = bookQuery.data;
  const premium = user.plan !== "free";
  const generating = generation?.bookId === book.id;
  const currentIdx = chapters.findIndex((c) => c.id === chapterId);
  const chapter = chapterQuery.data?.chapter;

  return (
    <section className="fade-rise relative">
      <button type="button" className="btn-ghost px-5 py-2" onClick={onBack}>
        → {backLabel}
      </button>

      {chapterId === null ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <FullPageImage
              url={book.coverUrl}
              alt={`غلاف كتاب ${book.title}`}
              caption={book.title}
              watermark={!premium}
            />
            {book.isMember && (
              <button
                type="button"
                className="btn-ghost mt-3 w-full px-5 py-2.5"
                disabled={regen.isPending}
                onClick={() => regen.mutate(null)}
              >
                {regen.isPending ? "يُرسم الغلاف…" : "أعد رسم الغلاف"}
              </button>
            )}
          </div>

          <div className="panel relative overflow-hidden p-5 sm:p-7">
            {!premium && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 text-5xl font-bold whitespace-nowrap"
                style={{
                  fontFamily: "var(--font-serif)",
                  color: "color-mix(in srgb, var(--sea) 13%, transparent)",
                  transform: "translate(-50%,-50%) rotate(-24deg)",
                }}
              >
                موقع قصص
              </span>
            )}
            <h2 className="relative text-4xl leading-snug font-bold" style={{ fontFamily: "var(--font-serif)" }}>
              {book.title}
            </h2>
            <p className="relative mt-2 text-sm" style={{ color: "var(--dim)" }}>
              {tierLabel(book)} · الهدف {fmt(book.targetWords)} كلمة · {fmt(chapters.length)} من
              حوالي {fmt(book.plannedChapters)} فصلًا
              {book.genre ? ` · ${book.genre}` : ""}
              {book.status === "complete" ? " · مكتمل" : " · قيد الكتابة"}
            </p>
            {!book.isOwner && book.authorName && (
              <p className="relative mt-1 font-semibold" style={{ color: "var(--accent)" }}>
                بقلم {book.authorName}
              </p>
            )}
            {book.published && (
              <p className="relative mt-1 text-sm" style={{ color: "var(--dim)" }}>
                منشورة للجميع{book.boosted ? " · مروّجة ⭐" : ""} · 👁 {fmt(book.views)} مشاهدة ·
                📖 {fmt(book.reads)} قراءة
              </p>
            )}

            <div className="relative mt-5">
              {book.isManual ? (
                <p style={{ color: "var(--dim)" }}>
                  ✍️ كتاب مكتوب يدويًا · {fmt(book.wordCount)} كلمة
                  {book.isGroup ? ` · 👥 جماعي ${fmt(book.memberCount)} من ٨ أعضاء` : ""}
                </p>
              ) : (
              <ProgressBar
                value={generating ? generation.wordCount : book.wordCount}
                max={book.targetWords}
                label={generating ? "يُكتب الآن، فصلًا بعد فصل" : "تقدم الكتاب"}
              />
              )}
              {book.isManual && book.isMember && (
                <button
                  type="button"
                  className="btn-cine mt-4 w-full px-6 py-3.5 text-lg"
                  onClick={() => onOpenWriting(book.id)}
                >
                  ✍️ افتح مساحة الكتابة وأدواتها ومساعد الذكاء
                </button>
              )}
              {generating && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="ink-pulse font-semibold" style={{ color: "var(--accent)" }}>
                    نكتب الفصل {fmt((generation.chapterCount ?? chapters.length) + 1)} ونرسم صورته…
                    الفصل الواحد يأخذ دقائق.
                  </span>
                  <button type="button" className="btn-ghost shrink-0 px-4 py-2" onClick={onStop}>
                    إيقاف بعد هذا الفصل
                  </button>
                </div>
              )}
              {book.isMember && !book.isManual && !generating && book.status !== "complete" && (
                <button
                  type="button"
                  className="btn-cine mt-4 w-full px-6 py-3.5 text-lg"
                  onClick={() => onGenerate(book, book.buildMode === "full" ? "full" : "single")}
                >
                  {chapters.length === 0
                    ? "اكتب الفصل الأول"
                    : book.buildMode === "full"
                      ? "أكمل بناء الكتاب كاملًا"
                      : "اكتب الفصل التالي"}
                </button>
              )}
            </div>

            {book.isOwner && (
              <div
                className="relative mt-6 rounded-2xl border p-4"
                style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
              >
                <h3 className="text-xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                  {book.published ? "قصتك منشورة للجميع" : "نشر القصة"}
                </h3>
                {user.plan === "free" ? (
                  <>
                    <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
                      باقتك المجانية تقرأ قصص الجميع، لكن النشر يبدأ من باقة النشر (١٥ قصة يوميًا
                      وتحميل لا محدود)، وباقة النجوم نشرها لا محدود وتكسبك نقاطًا على المشاهدات
                      والقراءات.
                    </p>
                    <button type="button" className="btn-cine mt-3 px-6 py-2.5" onClick={onGoPlan}>
                      شوف الباقات
                    </button>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
                      {book.published
                        ? `ظاهرة في «اكتشف القصص» · 👁 ${fmt(book.views)} مشاهدة · 📖 ${fmt(book.reads)} قراءة${
                            book.boosted && book.boostUntil
                              ? ` · مروّجة ⭐ حتى ${new Date(book.boostUntil).toLocaleDateString(getCurrentLang() === "en" ? "en-US" : "ar-EG")}`
                              : ""
                          }`
                        : user.plan === "pro"
                          ? "انشرها عشان يقرأها الجميع، وتكسب نقطة عن كل مشاهدة و٣ نقاط عن كل فصل يُقرأ."
                          : `انشرها عشان يقرأها الجميع (منشوراتك ${fmt(user.publishedCount)} من ${fmt(user.publishLimit ?? 0)}).`}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={book.published ? "btn-ghost px-6 py-2.5" : "btn-cine px-6 py-2.5"}
                        disabled={publishMut.isPending}
                        onClick={() => publishMut.mutate(!book.published)}
                      >
                        {publishMut.isPending
                          ? "لحظة…"
                          : book.published
                            ? "إلغاء النشر"
                            : "انشر القصة للجميع"}
                      </button>
                    </div>
                    {book.published && user.plan === "pro" && (
                      <div className="mt-4">
                        <p className="font-bold">
                          سرّع نشر قصتك بنقاطك ⭐{" "}
                          <span style={{ color: "var(--accent)" }}>
                            (رصيدك {fmt(user.points)} نقطة)
                          </span>
                        </p>
                        <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
                          التسريع يخلي قصتك تتصدر قائمة القصص المنشورة، فيشوفها ويقرأها ناس أكثر
                          وتكسب نقاطًا أكثر.
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {BOOST_OPTIONS.map((o) => (
                            <button
                              key={o.days}
                              type="button"
                              className="btn-cine px-4 py-2"
                              disabled={boostMut.isPending || user.points < o.cost}
                              aria-label={`تسريع النشر ${o.days} أيام مقابل ${o.cost} نقطة`}
                              onClick={() => boostMut.mutate(o.days)}
                            >
                              {fmt(o.days)} أيام · {fmt(o.cost)} نقطة
                            </button>
                          ))}
                        </div>
                        {user.points < 30 && (
                          <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>
                            نقاطك لسه ما تكفي؛ كل مشاهدة لقصتك بنقطة وكل قراءة فصل ب٣ نقاط.
                          </p>
                        )}
                      </div>
                    )}
                    {book.published && user.plan === "plus" && (
                      <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--dim)" }}>
                        في باقة النجوم تكسب نقاطًا على مشاهدات وقراءات قصتك، وتسرّع بها نشرها عشان
                        تتصدر القائمة، ونشرك يصير لا محدود.{" "}
                        <button type="button" className="font-bold underline" onClick={onGoPlan}>
                          شوف الباقات
                        </button>
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            <h3 className="relative mt-7 text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
              الملخص
            </h3>
            <p
              className="relative mt-2 text-lg leading-loose"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {book.summary}
            </p>

            <h3 className="relative mt-7 text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
              الشخصيات
            </h3>
            <ul className="relative mt-2 space-y-3">
              {book.characters.map((c, i) => (
                <li key={i}>
                  <strong style={{ fontFamily: "var(--font-serif)", fontSize: "1.15rem" }}>
                    {c.name}
                  </strong>{" "}
                  <span style={{ color: "var(--accent)" }}>— {c.role}</span>
                  {c.description && (
                    <p className="leading-relaxed" style={{ color: "var(--dim)" }}>
                      {c.description}
                    </p>
                  )}
                </li>
              ))}
            </ul>

            <div className="relative mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                className="btn-cine px-6 py-3"
                disabled={chapters.length === 0 || pdfProgress !== ""}
                onClick={() => void downloadPdf()}
              >
                {pdfProgress || "نزّل PDF"}
              </button>
              {book.isOwner && confirmDelete ? (
                <>
                  <button
                    type="button"
                    className="btn-ghost px-6 py-3"
                    style={{ color: "#e0655a", borderColor: "#e0655a" }}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate()}
                  >
                    متأكد، احذف الكتاب
                  </button>
                  <button type="button" className="btn-ghost px-6 py-3" onClick={() => setConfirmDelete(false)}>
                    إلغاء
                  </button>
                </>
              ) : book.isOwner ? (
                <button type="button" className="btn-ghost px-6 py-3" onClick={() => setConfirmDelete(true)}>
                  حذف الكتاب
                </button>
              ) : null}
            </div>
            {!premium && (
              <p className="relative mt-3 text-sm" style={{ color: "var(--dim)" }}>
                الباقة المجانية: تحميلك محدود (كتاب PDF واحد في اليوم، وإعادة تحميل نفس الكتاب اليوم
                ما تنحسب) وتحمل علامة مائية وحقوق الموقع؛ الباقات الأعلى تحميلها لا محدود وبدون
                علامة ولا حقوق. تحميلاتك اليوم: {fmt(user.downloadsToday)} من{" "}
                {fmt(user.downloadLimit ?? 1)}.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="mx-auto mt-5 max-w-3xl">
          {chapterQuery.isPending || !chapter ? (
            <p className="ink-pulse py-16 text-center text-xl">نفتح الفصل…</p>
          ) : (
            <>
              <p className="mb-3 text-center font-bold" style={{ color: "var(--accent)" }}>
                الفصل {fmt(chapter.idx + 1)}
              </p>
              <FullPageImage
                url={chapter.imageUrl}
                alt={`صورة مكان الفصل ${chapter.idx + 1}: ${chapter.place}`}
                caption={chapter.title}
                watermark={!premium}
              />
              {book.isMember && (
                <button
                  type="button"
                  className="btn-ghost mt-3 w-full px-5 py-2.5"
                  disabled={regen.isPending}
                  onClick={() => regen.mutate(chapter.id)}
                >
                  {regen.isPending ? "تُرسم الصورة…" : "أعد رسم صورة هذا الفصل"}
                </button>
              )}

              <Storyteller
                bookLang={book.language}
                paragraphs={chapter.content
                  .split(/\n\s*\n/)
                  .map((para) => para.trim())
                  .filter(Boolean)}
                isPro={user.plan === "pro"}
                onGoPlan={onGoPlan}
                onParagraph={setSpokenIdx}
                notify={notify}
              />
              <article
                className="panel relative mt-6 overflow-hidden p-6 sm:p-10"
                style={{ background: "var(--reader-bg)" }}
              >
                {!premium && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 text-6xl font-bold whitespace-nowrap"
                    style={{
                      fontFamily: "var(--font-serif)",
                      color: "color-mix(in srgb, var(--sea) 10%, transparent)",
                      transform: "translate(-50%,-50%) rotate(-24deg)",
                    }}
                  >
                    موقع قصص
                  </span>
                )}
                <h2
                  className="relative text-center text-4xl leading-snug font-bold"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {chapter.title}
                </h2>
                <div className="reader-text relative mt-8 text-xl" style={{ fontFamily: "var(--font-serif)" }}>
                  {chapter.content
                    .split(/\n\s*\n/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((para, i) => (
                      <p
                        key={i}
                        className={
                          para.startsWith("«") || para.startsWith('"') || para.startsWith("“")
                            ? "dialogue"
                            : undefined
                        }
                        style={
                          spokenIdx === i
                            ? {
                                background: "color-mix(in srgb, var(--accent) 22%, transparent)",
                                borderRadius: 10,
                                padding: "0.15rem 0.5rem",
                              }
                            : undefined
                        }
                      >
                        {para}
                      </p>
                    ))}
                </div>
                {!premium && (
                  <p className="relative mt-8 text-center text-sm" style={{ color: "var(--dim)" }}>
                    © موقع قصص — جميع الحقوق محفوظة
                  </p>
                )}
              </article>

              <nav className="mt-6 flex items-center justify-between gap-3" aria-label="تنقل الفصول">
                <button
                  type="button"
                  className="btn-ghost px-5 py-2.5"
                  disabled={currentIdx <= 0}
                  onClick={() => {
                    const prev = chapters[currentIdx - 1];
                    if (prev) setChapterId(prev.id);
                  }}
                >
                  الفصل السابق
                </button>
                <button type="button" className="btn-ghost px-5 py-2.5" onClick={() => setChapterId(null)}>
                  فهرس الكتاب
                </button>
                <button
                  type="button"
                  className="btn-cine px-5 py-2.5"
                  disabled={currentIdx < 0 || currentIdx >= chapters.length - 1}
                  onClick={() => {
                    const next = chapters[currentIdx + 1];
                    if (next) setChapterId(next.id);
                  }}
                >
                  الفصل التالي
                </button>
              </nav>
            </>
          )}
        </div>
      )}

      {chapterId === null && book.isGroup && book.isMember && (
        <GroupPanel token={token} book={book} notify={notify} onLeft={onBack} />
      )}

      {chapterId === null && chapters.length > 0 && (
        <div className="panel mt-6 p-5 sm:p-7">
          <h3 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>
            الفصول
          </h3>
          <ol className="mt-4 space-y-2">
            {chapters.map((ch: ChapterMeta) => (
              <li key={ch.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-4 rounded-2xl border p-3 text-right"
                  style={{ borderColor: "var(--border)", background: "var(--input-bg)" }}
                  onClick={() => setChapterId(ch.id)}
                  aria-label={`قراءة الفصل ${ch.idx + 1}: ${ch.title}`}
                >
                  <span
                    className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg"
                    style={{ background: "#06283d" }}
                  >
                    {ch.imageUrl ? (
                      <img
                        src={ch.imageUrl}
                        alt=""
                        className="absolute inset-0 h-full w-full object-contain"
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <BookGlyph size={22} color="#0e4d73" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-lg font-bold" style={{ fontFamily: "var(--font-serif)" }}>
                      الفصل {fmt(ch.idx + 1)}: {ch.title}
                    </span>
                    <span className="block text-sm" style={{ color: "var(--dim)" }}>
                      {ch.place ? `${ch.place} · ` : ""}
                      {fmt(ch.wordCount)} كلمة
                      {ch.authorName ? ` · بقلم ${ch.authorName}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/* ---------------- app root ---------------- */

export function App() {
  const queryClient = useQueryClient();
  const [theme, setTheme] = useState<"night" | "day">(() => {
    const saved = localStorage.getItem("qss-theme");
    if (saved === "night" || saved === "day") return saved;
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? "day" : "night";
  });
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem("qss-lang") === "en" ? "en" : "ar",
  );
  useInterfaceTranslation(lang);
  useEffect(() => {
    localStorage.setItem("qss-lang", lang);
  }, [lang]);
  const [quoteState, setQuoteState] = useState(() => ({ lang, quote: pickQuote(lang) }));
  if (quoteState.lang !== lang) setQuoteState({ lang, quote: pickQuote(lang) });
  const quote = quoteState.quote;
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("qss-token"));
  const [tab, setTab] = useState<"create" | "library" | "discover" | "writing" | "plan">("create");
  const [writingBookId, setWritingBookId] = useState<number | null>(null);
  const [openBookId, setOpenBookId] = useState<number | null>(null);
  const [openFrom, setOpenFrom] = useState<"library" | "discover">("library");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [pending, setPending] = useState<{ payload: CreatePayload; sets: NameSet[] } | null>(null);
  const [generation, setGeneration] = useState<GenerationState | null>(null);
  const stopRef = useRef(false);
  const generatingRef = useRef(false);

  useEffect(() => {
    localStorage.setItem("qss-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 7000);
    return () => clearTimeout(t);
  }, [notice]);

  const booksQuery = useQuery({
    queryKey: ["books", token],
    queryFn: () => api.listBooks({ token: token ?? "" }),
    enabled: token !== null,
  });

  useEffect(() => {
    if (booksQuery.error && token) {
      localStorage.removeItem("qss-token");
      setToken(null);
    }
  }, [booksQuery.error, token]);

  const publicQuery = useQuery({
    queryKey: ["public", token],
    queryFn: () => api.listPublicBooks({ token: token ?? "" }),
    enabled: token !== null,
  });

  const user = booksQuery.data?.user ?? null;
  const books = useMemo(() => booksQuery.data?.books ?? [], [booksQuery.data]);
  const publicBooks = useMemo(() => publicQuery.data?.books ?? [], [publicQuery.data]);

  const runGeneration = async (bookId: number, mode: "full" | "single", targetWords: number) => {
    if (!token || generatingRef.current) return;
    generatingRef.current = true;
    stopRef.current = false;
    try {
      let done = false;
      while (!done) {
        const result = await api.generateNextChapter({ token, bookId });
        setGeneration({
          bookId,
          wordCount: result.book.wordCount,
          targetWords: result.book.targetWords || targetWords,
          chapterCount: result.book.chapterCount,
        });
        void queryClient.invalidateQueries({ queryKey: ["books", token] });
        void queryClient.invalidateQueries({ queryKey: ["book", token, bookId] });
        done = result.done || mode === "single" || stopRef.current;
        if (result.done) setNotice(`اكتمل كتاب «${result.book.title}»`);
        else if (mode === "single" && result.chapter)
          setNotice(`كُتب الفصل ${fmt(result.chapter.idx + 1)}: ${result.chapter.title}`);
        else if (stopRef.current) setNotice("توقفنا بعد هذا الفصل، وتقدر تكمل متى شئت");
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "تعذّرت كتابة الفصل، حاول مرة أخرى");
    } finally {
      generatingRef.current = false;
      setGeneration(null);
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      void queryClient.invalidateQueries({ queryKey: ["book", token, bookId] });
    }
  };

  const handleCreate = async (payload: CreatePayload) => {
    if (!token) return;
    setCreating(true);
    setNotice("نخطط الكتاب ونرسم الغلاف… قد يأخذ هذا دقائق");
    try {
      const { book } = await api.createBook({ token, ...payload });
      setPending(null);
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      setOpenBookId(book.id);
      setNotice(
        book.isGroup
          ? `وُلد كتابك الجماعي «${book.title}» 👥 كود دعوة المجموعة: ${book.groupCode} — شاركه مع مجموعتك (٢ إلى ٨)، والكتابة تبدأ بعد انضمام عضو ثانٍ`
          : `وُلد كتاب «${book.title}»، ونبدأ كتابة فصوله`,
      );
      if (!book.isGroup) {
        void runGeneration(book.id, payload.buildMode === "full" ? "full" : "single", book.targetWords);
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "تعذّر إنشاء الكتاب");
    } finally {
      setCreating(false);
    }
  };

  const handleNeedNames = async (payload: CreatePayload) => {
    if (!token) return;
    setSuggesting(true);
    setNotice("نقترح أسماء مبنية على قصتك قبل ما نبدأ…");
    try {
      const { sets } = await api.suggestNames({
        token,
        idea: payload.idea,
        genre: payload.genre,
        audience: payload.audience,
        setting: payload.setting,
        characters: payload.characters,
        language: payload.language,
      });
      setPending({ payload, sets });
      setNotice("");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "تعذّر اقتراح الأسماء، حاول مرة أخرى");
    } finally {
      setSuggesting(false);
    }
  };

  const approveNames = (approved: CharacterDraft[]) => {
    if (!pending) return;
    const characters = approved.map((c, i) => ({
      name: c.name,
      description: pending.payload.characters[i]?.description ?? "",
    }));
    void handleCreate({ ...pending.payload, characters });
  };

  const setPlan = useMutation({
    mutationFn: (plan: Plan) => api.setPlan({ token: token ?? "", plan }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      void queryClient.invalidateQueries({ queryKey: ["public", token] });
      setNotice(
        data.user.plan === "pro"
          ? "فُعّلت باقة النجوم ⭐: ٣٥ قصة يوميًا، نشر لا محدود، ونقاط على المشاهدات والقراءات تسرّع بها نشر قصصك"
          : data.user.plan === "plus"
            ? "فُعّلت باقة النشر: ١٥ قصة يوميًا، تحميل لا محدود، ونشر قصصك للجميع بدون علامة مائية"
            : "رجعت للباقة المجانية: ٣ قصص يوميًا وتحميل محدود، وتقدر تقرأ قصص الجميع",
      );
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "تعذّر تحديث الباقة"),
  });

  const joinGroup = useMutation({
    mutationFn: (code: string) => api.joinGroup({ token: token ?? "", code }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["books", token] });
      setOpenFrom("library");
      setOpenBookId(data.book.id);
      setNotice(
        data.alreadyMember
          ? `أنت أصلًا عضو في «${data.book.title}»`
          : `انضممت إلى الكتاب الجماعي «${data.book.title}» 👥 اكتبوا فصولكم معًا`,
      );
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "تعذّر الانضمام للمجموعة"),
  });

  const logout = async () => {
    if (token) {
      try {
        await api.logout({ token });
      } catch {
        /* session already gone */
      }
    }
    localStorage.removeItem("qss-token");
    setToken(null);
    setOpenBookId(null);
    setTab("create");
    queryClient.clear();
  };

  const langToggle = (
    <button
      type="button"
      className="btn-ghost px-4 py-2"
      data-no-translate
      aria-label={lang === "en" ? "Switch language to Arabic" : "Switch language to English"}
      onClick={() => setLang(lang === "en" ? "ar" : "en")}
    >
      🌐 {lang === "en" ? "العربية" : "English"}
    </button>
  );

  const themeToggle = (
    <button
      type="button"
      className="btn-ghost px-4 py-2"
      aria-label={theme === "night" ? "التبديل إلى الوضع الصباحي" : "التبديل إلى الوضع الليلي"}
      onClick={() => setTheme(theme === "night" ? "day" : "night")}
    >
      {theme === "night" ? "☀ صباحي" : "☾ ليلي"}
    </button>
  );

  return (
    <div
      dir={lang === "en" ? "ltr" : "rtl"}
      lang={lang}
      className={theme === "night" ? "theme-night" : "theme-day"}
      style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}
    >
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <Scene theme={theme} />

      {!token || !user ? (
        <>
          <div className="relative z-10 flex justify-start gap-2 px-4 pt-4">
            {themeToggle}
            {langToggle}
          </div>
          {token && booksQuery.isPending ? (
            <p className="ink-pulse relative z-10 py-24 text-center text-xl">نفتح مكتبتك…</p>
          ) : (
            <AuthScreen
              quote={quote}
              onAuthed={(t) => {
                localStorage.setItem("qss-token", t);
                setToken(t);
              }}
            />
          )}
        </>
      ) : (
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20">
          <header className="flex flex-wrap items-center gap-2 pt-4">
            <nav className="flex flex-wrap gap-2" aria-label="أقسام الموقع">
              <button
                type="button"
                className={tab === "create" && openBookId === null ? "btn-cine px-5 py-2" : "btn-ghost px-5 py-2"}
                onClick={() => {
                  setTab("create");
                  setOpenBookId(null);
                }}
              >
                اصنع قصة
              </button>
              <button
                type="button"
                className={
                  tab === "library" || (openBookId !== null && openFrom === "library")
                    ? "btn-cine px-5 py-2"
                    : "btn-ghost px-5 py-2"
                }
                onClick={() => {
                  setTab("library");
                  setOpenBookId(null);
                }}
              >
                مكتبتي
              </button>
              <button
                type="button"
                className={tab === "writing" && openBookId === null ? "btn-cine px-5 py-2" : "btn-ghost px-5 py-2"}
                onClick={() => {
                  setTab("writing");
                  setOpenBookId(null);
                }}
              >
                ✍️ اكتب بنفسك
              </button>
              <button
                type="button"
                className={
                  tab === "discover" || (openBookId !== null && openFrom === "discover")
                    ? "btn-cine px-5 py-2"
                    : "btn-ghost px-5 py-2"
                }
                onClick={() => {
                  setTab("discover");
                  setOpenBookId(null);
                }}
              >
                اكتشف القصص
              </button>
              <button
                type="button"
                className={tab === "plan" && openBookId === null ? "btn-cine px-5 py-2" : "btn-ghost px-5 py-2"}
                onClick={() => {
                  setTab("plan");
                  setOpenBookId(null);
                }}
              >
                الباقات{user.plan === "pro" ? " ⭐" : user.plan === "plus" ? " ✦" : ""}
              </button>
            </nav>
            <div className="ms-auto flex items-center gap-2">
              {user.plan === "pro" && (
                <span
                  className="rounded-full px-3 py-1.5 text-sm font-bold"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                  aria-label={`رصيد نقاطك ${user.points}`}
                >
                  ⭐ {fmt(user.points)} نقطة
                </span>
              )}
              {themeToggle}
              {langToggle}
              <span className="hidden font-semibold sm:inline">
                أهلًا {user.displayName}
              </span>
              <button type="button" className="btn-ghost px-4 py-2" onClick={() => void logout()}>
                تسجيل الخروج
              </button>
            </div>
          </header>

          {notice && (
            <p
              role="status"
              className="panel fade-rise mt-4 px-5 py-3 text-center font-semibold"
              style={{ color: "var(--text)" }}
            >
              {notice}
            </p>
          )}

          {openBookId !== null ? (
            <main className="mt-6">
              <Reader
                token={token}
                bookId={openBookId}
                user={user}
                generation={generation}
                onGenerate={(book, mode) => void runGeneration(book.id, mode, book.targetWords)}
                onStop={() => {
                  stopRef.current = true;
                  setNotice("سنوقف بعد اكتمال الفصل الحالي وحفظه");
                }}
                onBack={() => {
                  setOpenBookId(null);
                  setTab(openFrom);
                }}
                onGoPlan={() => {
                  setOpenBookId(null);
                  setTab("plan");
                }}
                onOpenWriting={(id) => {
                  setWritingBookId(id);
                  setOpenBookId(null);
                  setTab("writing");
                }}
                backLabel={openFrom === "discover" ? "اكتشف القصص" : "مكتبتي"}
                notify={setNotice}
              />
            </main>
          ) : (
            <main className="mt-2">
              <QuoteBanner quote={quote} />
              <div className="mt-8">
                {tab === "create" && (
                  <CreateStudio
                    token={token}
                    user={user}
                    lang={lang}
                    busy={creating || suggesting}
                    onCreate={(p) => void handleCreate(p)}
                    onNeedNames={(p) => void handleNeedNames(p)}
                  />
                )}
                {tab === "library" && (
                  <Library
                    books={books}
                    generatingBookId={generation?.bookId ?? null}
                    onOpen={(id) => {
                      setOpenFrom("library");
                      setOpenBookId(id);
                    }}
                    onContinue={(book) =>
                      void runGeneration(
                        book.id,
                        book.buildMode === "full" ? "full" : "single",
                        book.targetWords,
                      )
                    }
                    onCreateTab={() => setTab("create")}
                    onJoinGroup={(code) => joinGroup.mutate(code)}
                    joining={joinGroup.isPending}
                  />
                )}
                {tab === "writing" && (
                  <WritingStudio
                    token={token}
                    user={user}
                    lang={lang}
                    books={books}
                    initialBookId={writingBookId}
                    notify={setNotice}
                    onOpenBook={(id) => {
                      setOpenFrom("library");
                      setOpenBookId(id);
                    }}
                  />
                )}
                {tab === "discover" &&
                  (publicQuery.isPending ? (
                    <p className="ink-pulse py-16 text-center text-xl">نبحر بين القصص المنشورة…</p>
                  ) : (
                    <Discover
                      books={publicBooks}
                      onOpen={(id) => {
                        setOpenFrom("discover");
                        setOpenBookId(id);
                      }}
                      onCreateTab={() => setTab("create")}
                    />
                  ))}
                {tab === "plan" && (
                  <PlanTab
                    token={token}
                    user={user}
                    busy={setPlan.isPending}
                    onSetPlan={(p) => setPlan.mutate(p)}
                    notify={setNotice}
                  />
                )}
              </div>
            </main>
          )}
        </div>
      )}

      <footer
        className="pb-safe relative z-10 px-4 pt-2 pb-6 text-center"
        style={{ color: "var(--dim)" }}
      >
        <p className="text-sm font-semibold" style={{ fontFamily: "var(--font-serif)" }}>
          تطوير: معاذ سلامه
        </p>
      </footer>

      {pending && (
        <NameSuggestions
          sets={pending.sets}
          busy={creating}
          onApprove={approveNames}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
}
