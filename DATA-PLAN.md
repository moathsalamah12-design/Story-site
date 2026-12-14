# Data Plan

## Context provenance
- `ابغا اسوي موقع قصص يخلي المستخدم يصنع قصصه من خلال انه يطرح فكره للموقع و يصنع كتاب من فكرة المستخدم` (verbatim; idea -> full Arabic book)
- `اذا المستخدم ما حط اسماء للأبطال لا تسوي القصه إلى بعد ما يتعطيه اقتراحات للأسماء و للأسماء تكون مبنيه على حسب القصه` (verbatim; 3 editable name sets with role+reason gate creation)
- `صور الشبترات قبل الشابتر و تكون عباره عن صفحه كامله` + tiers `قصه قصيره ١٥-٣٥ الف، روايه متوسطه ٣٥-٥٥ الف، روايه كامله ٥٥-١٥٠ الف كلمه` (verbatim; full-page chapter image before chapter, word tiers with target slider, real counting, progress/stop/resume)
- `ينزل الملف بي دي اف` + `اشتراك يشل العلامه المائيه و الحقوق ويرتفع حد صناعت القصه اليومي من ٣ إلى ١٥` + `يبني الكتاب كامل ولا شابتر شابتر` (verbatim; PDF, subscription toggle labelled as no real payment gateway/no card fields, build modes)
- `قلل من رسم الشخصيات ووجيها، الأفضل يرسم مكان موجود في الشابتر، ظل الشخصيه، ما يحط وجه إلا لو المستخدم طلب، الصور متناسقه مع الصفحه` + `خانه وصف شخصيت البطل وعلامت زايد لشخصيات ثانيه` (verbatim; place-focused prompts, silhouettes, faces toggle, uncropped display, character descriptions with +)
- `خلاي فيه تسجيل دخول` / `أعد بناء موقع القصص بكل التعديلات وتسجيل الدخول` (verbatim; local accounts, per-user library/plan/limit)
- Design follow-up: `شكل الموقع سينمائي و لونه ازرق كانه بحر و الازرار سوداء عليها نجوم و خلفيه كتب جالسه تغرق و مقوله تتجدد كل مره يدخل فيها المستخدم و حالتين ليلى و صباحي: الصباحي ألوان فاتحه أزرق سما و بدال الأسود و نجوم أبيض و شمس` (verbatim; cinematic sea-blue night mode, black star buttons, sinking-books animated background, fresh quote on each entry, light sky-blue day mode with white/sun buttons; quotes are original site lines, no fabricated attributions)
- Prior accepted build: genre/audience/setting, title/summary/characters, novel style (spaced paragraphs, dialogue «» separate lines, Arabic punctuation, small details), library read/download/delete.

## Tested sources
### ctx.inference.complete
**Used by**: suggestNames, createBook plan, generateNextChapter
**Test command**: `bun /opt/muse/assets/spaces/ts-runtime/dist/probe-ctx.js < /tmp/probe-story.ts`
**Sample output**: 401 Arabic words in 24s; second probe 1756 words in 94s
**Processing**: chapter-sized calls (~1800-2500 words), persisted immediately, outline in batches, full mode loops client-side with progress/stop/resume.

### ctx.tool.generate_media
**Used by**: cover, chapter images, regenerateImage
**Test command**: probe runner (returns: not available in probe mode, requires built artifact)
**Sample output**: verified after build via real sandbox actions
**Processing**: portrait, place-focused, no faces/text/watermark unless faces enabled, generous margins, blobKey persisted, object-contain over blurred fill; image failure never blocks text, retry offered.

### Google Fonts Amiri + IBM Plex Sans Arabic
**Used by**: theme.css, canvas PDF
**Processing**: display only, system-font fallback.

## Long-term data behavior
- Refresh: none, no schedules. Growth: users/sessions/books/chapters; images as blobs.
- Daily limit by Asia/Riyadh day. Auth: PBKDF2 password hash, hashed session token, ownership checks.
- PDF: client canvas rendering (correct Arabic shaping), JPEG pages in hand-written PDF; free watermark+rights, premium removes.

## Rejected approaches
- One call per book (probe timing), jsPDF Arabic text (shaping), card collection without gateway.
- Packages follow-up: `باقه المجانيه ٣ قصص في اليوم و تحميل محدود بس يقدر يشوف قصص الثانيه و يقرئها الباقيه الثانيه ١٥ قصه تنزيل لا محدود و نشر للقصص الباقه الاخيره ٣٥ قصه نشر لا محدود و يمديه يكسب نقاط على عدد الأشخاص الي شافو قصته و قرئوها و النقاط يقدر يسرع في نشر قصته` (verbatim; three packages free/plus/pro replacing free/premium: free 3/day + 1 PDF download/day + reads published + no publish + watermark; plus 15/day + unlimited downloads + publish up to 10; pro 35/day + unlimited downloads/publishing + points 1/view & 3/chapter-read once per reader/day, spent 30/60/200 to boost 3/7/30 days to top of public list). Owner account migrated to pro; other former premium accounts to plus (same 15/day + no watermark, plus publishing).
- Additions follow-up: `ضيف كمان رابط دعوه و ضيف شي اسمه الكتاب الجماعي قروب يسون كتاب مع بعض اقل عدد للقروب هو ٢ واعلى شي ٨ و شي اسمه ستوري تلر يعني تكون القصه صوت كمان بس هذا للمشتركين للباقه الاخيره و ضيف كمان خانه تخلي المستخدم يكتب القصه بنفسه و تكون في أدوات تساعده و يمديه يسال الذكاء الموجود في الموقع عن قصته و فكرتها و إذا تحتاج تعديل` (verbatim; personal invite code/link copyable in-app, +20 points per signup using it, registration field; group books 2-8 members via invite code, members write/generate chapters + discussion, writing gated until 2 members; Storyteller audio narration of chapters via runtime speechSynthesis for generated text, pro package only, paragraph highlighting; manual writing studio with chapter editor, writing tools, and AI assistant ask/evaluate/polish/continue/titles).
- Languages follow-up: `طيب ضيف الحين الغات عربي و انجليزي` (verbatim; Arabic/English interface toggle persisted per browser, English = full UI translation + LTR + English quotes/numbers, and a per-book story-language choice at creation/manual writing stored on the book driving AI generation, name suggestions, assistant answers, Storyteller voice, and PDF layout; existing books default to Arabic).
- Password/email follow-up: `نسيته، ضيف خاصية تغيير كلمة المرور للموقع` + owner locked out of their account (stars plan) needing safe recovery to the same account + `وضيف انه التسجيل يحتاج ايميل و إذا دخل ايميل يجي رمز تحقق` (verbatim; change password inside account with current-password check + other sessions signed out; one-time hashed recovery codes the user can generate in-account (180 days, shown once) plus a one-time owner recovery code seeded hashed-only in migration 0006 expiring 2026-12-28, delivered to the owner outside the codebase, no new password in code; registration now requires a verified email — pending registration + 6-digit emailed code (15 min, 5 attempts, 60s resend cooldown, hourly cap), account created only after verification; password reset by emailed code; login by username or email; legacy accounts without email keep working and can link/verify an email in-account after recovery. Email delivery: no mail channel exists in the artifact runtime and the owner's Gmail was not connected at build time (checked 2026-12-14), so codes are delivered by ctx.agent.spawnTask through the owner's connected Gmail once connected; UI honestly reports when sending could not start).
- Footer follow-up: `اكتب تطوري (معاذ سلامه) تحت الموقع` (verbatim; footer credit "تطوير: معاذ سلامه" / "Developed by Moath Salamah" on every screen).
- Email-message follow-up: `لما اجي اسوي ارجع اعيد كلمة المرور ما يطلع لي اسرل رساله للاميل ضيف هاذي و خليه يرسل رساله الاميل و سوي انت محتوى الرساله و تكون تصميم الرساله نفس الموقع الليلي و مكتوب فيها انه سبب الرساله و الرمز (يعني اذا كان إعادة كلمة مرور تكتب اذا كان انشاء حساب تكتب)` (verbatim; recover-by-email now has a prominent "📩 أرسل رسالة إلى إيميلي" button directly under the username/email field plus a resend button with 60s cooldown, instead of only the form's bottom submit; all emailed codes — register, link, reset — are now a designed HTML email mirroring the night theme (deep sea blue, stars, black star code pill, gold accent, RTL, footer credit) whose subject, heading and body state the reason for the message and show the code prominently, with a plain-text version carrying the same reason+code as fallback; delivery still via ctx.agent.spawnTask through the owner's connected Gmail using +send --html, so sending depends on that Gmail being connected).
