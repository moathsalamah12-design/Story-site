// Arabic / English interface language.
//
// The interface is authored in Arabic; when English is chosen, this module
// translates the rendered text nodes and accessible attributes through the
// dictionary below (exact UI strings and fragments only, so book titles,
// chapter prose and other user content are never rewritten). Story language
// is separate: it is stored on each book and drives generation, narration
// and PDF export.

import { useEffect } from "react";

export type Lang = "ar" | "en";

let currentLang: Lang = "ar";
export function setCurrentLang(lang: Lang) {
  currentLang = lang;
}
export function getCurrentLang(): Lang {
  return currentLang;
}

const DICT: Record<string, string> = {
  // brand, plans, tiers, genres, audiences
  "موقع قصص": "Story Site",
  "الباقة المجانية": "Free package",
  "المجانية": "Free",
  "باقة النشر": "Publishing package",
  "باقة النجوم ⭐": "Stars package ⭐",
  "قصة قصيرة": "Short story",
  "رواية متوسطة": "Medium novel",
  "رواية كاملة": "Full novel",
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
  "يافعون": "Teens",
  "شباب": "Young adults",
  "بالغون": "Adults",
  "الجميع": "Everyone",
  "بدون تحديد": "No preference",
  "البطل": "Protagonist",
  "☀ صباحي": "☀ Day",
  "☾ ليلي": "☾ Night",
  "التبديل إلى الوضع الصباحي": "Switch to day mode",
  "التبديل إلى الوضع الليلي": "Switch to night mode",
  "الصورة لم تُرسم بعد": "The image has not been drawn yet",
  "تقدم الكتاب": "Book progress",
  "يُكتب الآن، فصلًا بعد فصل": "Writing now, chapter by chapter",
  "كلمة (": "words (",
  "٪)": "%)",

  // auth
  "اطرح فكرتك، ودع البحر يحوّلها إلى كتاب كامل بغلافه وفصوله وصوره.":
    "Share your idea, and let the sea turn it into a complete book with a cover, chapters and illustrations.",
  "الباقة المجانية: ٣ قصص كل يوم، وتقدر تقرأ قصص الجميع المنشورة.":
    "Free package: 3 stories a day, and you can read everyone's published stories.",
  "تسجيل الدخول أو إنشاء حساب": "Log in or create an account",
  "تسجيل الدخول": "Log in",
  "حساب جديد": "New account",
  "اسمك": "Your name",
  "مثال: معاذ": "e.g. Moath",
  "اسم المستخدم": "Username",
  "مثال: moath": "e.g. moath",
  "كلمة المرور": "Password",
  "٦ أحرف على الأقل": "At least 6 characters",
  "كود دعوة صديق (اختياري)": "A friend's invite code (optional)",
  "إذا دعاك أحد، حط كوده هنا ويكسب نقاطًا":
    "If someone invited you, put their code here and they earn points",
  "لحظة…": "One moment…",
  "أنشئ حسابي وابدأ الحكاية": "Create my account and start the story",
  "ادخل إلى مكتبتك": "Enter your library",
  "اسم المستخدم ٣ أحرف على الأقل": "Username must be at least 3 characters",
  "اكتب اسمك اللي بيظهر في الموقع": "Write the name that will appear on the site",
  "كلمة المرور ٦ أحرف على الأقل": "Password must be at least 6 characters",
  "حدث خطأ، حاول مرة أخرى": "Something went wrong, please try again",
  "نفتح مكتبتك…": "Opening your library…",

  // email verification, password change & recovery
  "الإيميل": "Email",
  "بيوصلك رمز تحقق على الإيميل لإتمام التسجيل، وتقدر تستعيد به كلمة المرور إذا نسيتها.":
    "A verification code will be emailed to you to complete registration, and you can use your email to recover your password if you forget it.",
  "أرسل رمز التحقق إلى إيميلي": "Send the verification code to my email",
  "تحقق من إيميلك 📩": "Verify your email 📩",
  "أرسلنا رمز تحقق من ٦ أرقام إلى": "We sent a 6-digit verification code to",
  "الرمز صالح ١٥ دقيقة، وقد يصل خلال دقائق — شيّك على البريد الوارد والمزعج.":
    "The code is valid for 15 minutes and may take a few minutes to arrive — check your inbox and spam folder.",
  "تعذّر بدء إرسال الإيميل حاليًا. جرّب إعادة الإرسال بعد دقيقة، وإذا استمرت المشكلة تواصل مع مالك الموقع.":
    "Email sending could not be started right now. Try resending in a minute, and if the problem continues, contact the site owner.",
  "رمز التحقق": "Verification code",
  "٦ أرقام": "6 digits",
  "تحقق وأنشئ حسابي": "Verify and create my account",
  "أرسلنا رمزًا جديدًا إلى إيميلك": "We sent a new code to your email",
  "إعادة إرسال الرمز": "Resend the code",
  "إعادة إرسال الرمز بعد": "Resend the code in",
  "ثانية": "seconds",
  "غيّر الإيميل أو البيانات": "Change the email or details",
  "نسيت كلمة المرور؟": "Forgot your password?",
  "نسيت كلمة المرور؟ 🔑": "Forgot your password? 🔑",
  "استعد حسابك نفسه — باقتك ومكتبتك وقصصك تبقى مثل ما هي.":
    "Recover your same account — your package, library and stories stay exactly as they are.",
  "طريقة استعادة كلمة المرور": "Password recovery method",
  "بالإيميل": "By email",
  "برمز الاستعادة": "By recovery code",
  "رمز الاستعادة هو الرمز اللي حفظته من حسابك، أو اللي أعطاك إياه مالك الموقع. يُستخدم مرة واحدة فقط.":
    "The recovery code is the one you saved from your account, or the one the site owner gave you. It can be used only once.",
  "اسم المستخدم أو الإيميل": "Username or email",
  "رمز الاستعادة": "Recovery code",
  "رمز الاستعادة من الإيميل": "Recovery code from your email",
  "كلمة المرور الجديدة": "New password",
  "تأكيد كلمة المرور الجديدة": "Confirm the new password",
  "اكتبها مرة ثانية": "Type it again",
  "أرسل رمز الاستعادة إلى إيميلي": "Send the recovery code to my email",
  "📩 أرسل رسالة إلى إيميلي": "📩 Send an email to my inbox",
  "📩 إعادة إرسال الرسالة إلى إيميلي": "📩 Resend the email to my inbox",
  "جارٍ إرسال الرسالة…": "Sending the email…",
  "إعادة إرسال الرسالة بعد": "Resend the email in",
  "اكتب اسم المستخدم أو الإيميل المربوط بحسابك، واضغط زر «أرسل رسالة إلى إيميلي» — بيوصلك إيميل بتصميم الموقع فيه رمز إعادة تعيين كلمة المرور، صالح ١٥ دقيقة.":
    "Write your username or the email linked to your account, then press “Send an email to my inbox” — you will receive a site-styled email with a password-reset code, valid for 15 minutes.",
  "إذا كان حسابك مربوطًا بإيميل موثّق، فستصلك رسالة فيها رمز إعادة تعيين كلمة المرور خلال دقائق — شيّك على البريد الوارد والمزعج. وإذا ما ربطت إيميلًا موثّقًا بحسابك فلن تصل رسالة؛ استخدم «برمز الاستعادة» بدلًا من ذلك":
    "If your account has a verified email linked, you will receive an email with a password-reset code within a few minutes — check your inbox and spam folder. If no verified email is linked to your account, no message will arrive; use “By recovery code” instead",
  "غيّر كلمة المرور وادخل": "Change my password and enter",
  "رجوع لتسجيل الدخول": "Back to log in",
  "إذا كان حسابك مربوطًا بإيميل موثّق، بيوصلك رمز استعادة خلال دقائق. شيّك على البريد الوارد والمزعج":
    "If your account has a verified email, a recovery code will arrive within a few minutes. Check your inbox and spam folder",
  "اكتب اسم المستخدم أو الإيميل": "Write your username or email",
  "اكتب كلمة المرور": "Write your password",
  "اكتب إيميلًا صحيحًا، بيوصلك عليه رمز التحقق":
    "Write a valid email; the verification code will be sent to it",
  "رمز التحقق ٦ أرقام": "The verification code is 6 digits",
  "رمز الاستعادة ٦ أرقام": "The recovery code is 6 digits",
  "اكتب اسم المستخدم": "Write your username",
  "اكتب رمز الاستعادة كاملًا": "Write the full recovery code",
  "كلمة المرور الجديدة ٦ أحرف على الأقل": "The new password must be at least 6 characters",
  "كلمتا المرور غير متطابقتين": "The two passwords do not match",
  "حسابي وأمانه 🔐": "My account & security 🔐",
  "اسم المستخدم:": "Username:",
  "· الإيميل:": "· Email:",
  "(موثّق ✅)": "(verified ✅)",
  "(غير موثّق)": "(not verified)",
  "· ما ربطت إيميلًا بعد — اربط إيميلك عشان تقدر تستعيد كلمة المرور إذا نسيتها":
    "· No email linked yet — link your email so you can recover your password if you forget it",
  "تغيير كلمة المرور": "Change password",
  "كلمة المرور الحالية": "Current password",
  "غيّر كلمة المرور": "Change password",
  "تم تغيير كلمة المرور ✅ وسجّلنا خروج حسابك من كل الأجهزة الثانية":
    "Your password has been changed ✅ and your account was signed out on all other devices",
  "ربط الإيميل": "Link email",
  "تغيير الإيميل": "Change email",
  "أرسل رمز التحقق إلى الإيميل": "Send the verification code to the email",
  "رمز التحقق من الإيميل": "Verification code from your email",
  "تحقق واربط الإيميل": "Verify and link the email",
  "أرسلنا رمز تحقق إلى إيميلك، قد يصل خلال دقائق — شيّك على البريد الوارد والمزعج":
    "We sent a verification code to your email; it may take a few minutes — check your inbox and spam folder",
  "تعذّر بدء إرسال الإيميل حاليًا، جرّب إعادة الطلب بعد دقيقة أو تواصل مع مالك الموقع":
    "Email sending could not be started right now; try again in a minute or contact the site owner",
  "تم ربط إيميلك وتوثيقه ✅ تقدر الحين تستعيد كلمة المرور بالإيميل إذا نسيتها":
    "Your email is linked and verified ✅ You can now recover your password by email if you forget it",
  "اكتب إيميلًا صحيحًا": "Write a valid email",
  "اكتب كلمة مرورك الحالية لتأكيد الربط": "Write your current password to confirm linking",
  "رمز احتياطي ترجع به لحسابك إذا نسيت كلمة المرور وما وصلك إيميل. يُستخدم مرة واحدة، فاحفظه في مكان آمن ولا تشاركه مع أحد.":
    "A backup code to get back into your account if you forget your password and no email arrives. It works once, so keep it somewhere safe and never share it.",
  "اكتب كلمة مرورك الحالية لإنشاء رمز الاستعادة":
    "Write your current password to create a recovery code",
  "أنشئ رمز استعادة جديدًا": "Create a new recovery code",
  "انسخ الرمز": "Copy the code",
  "نُسخ رمز الاستعادة": "Recovery code copied",
  "هذا رمز الاستعادة الجديد. احفظه في مكان آمن — يظهر مرة واحدة فقط، وصالح ١٨٠ يومًا، وإنشاء رمز جديد يلغي القديم":
    "This is your new recovery code. Keep it somewhere safe — it is shown only once, is valid for 180 days, and creating a new one cancels the old",

  "تعذّر بدء إرسال رمز التحقق إلى": "Sending the verification code to",
  "حاليًا، فالرمز لم يصلك بعد. جرّب إعادة الإرسال بعد دقيقة، وإذا استمرت المشكلة تواصل مع مالك الموقع عشان يربط إيميل الإرسال.":
    "could not be started right now, so the code has not reached you yet. Try resending in a minute, and if the problem continues, contact the site owner to connect the sending email.",
  "تعذّر بدء إرسال الإيميل حاليًا، جرّب بعد دقيقة أو تواصل مع مالك الموقع":
    "Email sending could not be started right now; try again in a minute or contact the site owner",

  "تطوير: معاذ سلامه": "Developed by Moath Salamah",
  // create studio
  "اصنع كتابك من فكرة": "Create your book from an idea",
  "قصص اليوم:": "Stories today:",
  "من": "of",
  "إلى": "to",
  "فكرة القصة": "Story idea",
  "مثال: حارس منارة في جزيرة منسية يستلم كل ليلة رسالة من سفينة غرقت قبل مئة عام…":
    "e.g. A lighthouse keeper on a forgotten island receives a letter every night from a ship that sank a hundred years ago…",
  "النوع": "Genre",
  "الجمهور": "Audience",
  "المكان / الزمان": "Place / time",
  "اختياري: مدينة ساحلية، عام ١٩٥٠…": "Optional: a coastal town, the year 1950…",
  "حجم الكتاب": "Book size",
  "كلمة": "words",
  "الهدف التقريبي": "Approximate target",
  "الكتابة تتم فصلًا فصلًا وتُحفظ أولًا بأول؛ الكتب الطويلة تأخذ وقتًا، وتقدر توقف وتكمل متى شئت.":
    "Writing happens chapter by chapter and is saved as it goes; long books take time, and you can stop and continue whenever you like.",
  "طريقة بناء الكتاب": "How to build the book",
  "الكتاب كامل دفعة واحدة": "The whole book at once",
  "يبني الفصول وراء بعضها حتى يكتمل، مع شريط تقدم وزر إيقاف.":
    "Builds the chapters one after another until it is complete, with a progress bar and a stop button.",
  "شابتر شابتر": "Chapter by chapter",
  "يكتب فصلًا وينتظرك تقرأه، ثم تطلب الفصل التالي لين يخلص الكتاب.":
    "Writes one chapter and waits for you to read it, then you ask for the next until the book is finished.",
  "الشخصيات": "Characters",
  "اترك الأسماء فاضية إذا تبغى الموقع يقترح لك أسماء مبنية على قصتك قبل ما يبدأ.":
    "Leave the names empty if you want the site to suggest names based on your story before it starts.",
  "اسم البطل": "Hero's name",
  "اتركه فاضي للاقتراحات": "Leave empty for suggestions",
  "وصف شخصية البطل": "Hero's character description",
  "شكله، طبعه، خوفه، حلمه…": "Their look, nature, fear, dream…",
  "اسم شخصية": "Character name",
  "وصفها": "Their description",
  "دورها وطبعها وعلاقتها بالبطل…": "Their role, nature and relationship to the hero…",
  "حذف": "Delete",
  "إضافة شخصية أخرى": "Add another character",
  "إضافة شخصية": "Add a character",
  "إظهار وجوه الشخصيات في الصور": "Show characters' faces in the images",
  "بدون هذا الخيار تركز الصور على أماكن الفصل وأجوائها، ولا يظهر من الشخصية إلا ظلها أو ظهرها من بعيد.":
    "Without this option the images focus on the chapter's places and atmosphere, and a character appears only as a shadow or from behind, far away.",
  "كتاب جماعي مع مجموعة": "A group book with a group",
  "👥 كتاب جماعي": "👥 Group book",
  "قروب من ٢ إلى ٨ أشخاص يصنعون الكتاب معًا: يجيك كود دعوة تشاركه معهم، وكل عضو يقدر يكتب فصولًا بنفسه أو يولّدها بالذكاء، وتتناقشون داخل صفحة الكتاب. الكتابة تبدأ بعد انضمام عضو ثانٍ على الأقل.":
    "A group of 2 to 8 people creating the book together: you get an invite code to share, every member can write chapters themselves or generate them with AI, and you discuss inside the book's page. Writing starts once a second member joins.",
  "اكتب فكرة قصتك أولًا، حتى لو سطر واحد": "Write your story idea first, even if it is one line",
  "وصلت لحد قصص اليوم (": "You have reached today's story limit (",
  ").": ").",
  "باقة النشر ترفع الحد إلى ١٥ قصة يوميًا، وباقة النجوم إلى ٣٥.":
    "The Publishing package raises the limit to 15 stories a day, and the Stars package to 35.",
  "باقة النجوم ترفع الحد إلى ٣٥ قصة يوميًا.":
    "The Stars package raises the limit to 35 stories a day.",
  "جرّب غدًا.": "Try again tomorrow.",
  "جارٍ بناء كتابك…": "Building your book…",
  "اصنع الكتاب": "Create the book",

  // name suggestions
  "اقتراحات أسماء الأبطال": "Hero name suggestions",
  "أسماء مبنية على قصتك": "Names built on your story",
  "ما بدأنا الكتابة بعد. اختر مجموعة، وعدّل أي اسم يعجبك، ثم اعتمدها.":
    "We have not started writing yet. Pick a set, edit any name you like, then approve it.",
  "مجموعات الأسماء": "Name sets",
  "جارٍ بناء الكتاب…": "Building the book…",
  "اعتمد الأسماء واصنع الكتاب": "Approve the names and create the book",
  "رجوع": "Back",

  // library
  "👥 انضم إلى كتاب جماعي": "👥 Join a group book",
  "حط كود دعوة المجموعة هنا": "Put the group invite code here",
  "انضم للمجموعة": "Join the group",
  "الكتاب الجماعي قروب من ٢ إلى ٨ أشخاص يكتبون كتابًا واحدًا معًا.":
    "A group book is a group of 2 to 8 people writing one book together.",
  "مكتبتك تنتظر أول كتاب": "Your library is waiting for its first book",
  "اكتب فكرة واحدة، وسيتحول البحر هنا إلى رفوف مليئة بحكاياتك.":
    "Write one idea, and the sea here will turn into shelves full of your stories.",
  "اصنع أول كتاب": "Create your first book",
  "مكتبتي": "My library",
  "👥 كتاب جماعي ·": "👥 Group book ·",
  "✍️ كتابة يدوية ·": "✍️ Handwritten ·",
  "✍️ كتابة يدوية": "✍️ Handwritten",
  "فصل ·": "chapters ·",
  "فصل": "chapters",
  "مكتمل": "Complete",
  "يُكتب الآن…": "Writing now…",
  "قيد الكتابة": "In progress",
  "منشورة للجميع": "Published for everyone",
  "· مروّجة ⭐": "· Boosted ⭐",
  "مروّجة ⭐": "Boosted ⭐",
  "كلمة مكتوبة يدويًا": "words written by hand",
  "افتح واكتب فصلًا": "Open and write a chapter",
  "أكمل بناء الكتاب": "Continue building the book",
  "اكتب الفصل التالي": "Write the next chapter",

  // discover
  "لا قصص منشورة بعد": "No published stories yet",
  "أول قصة تُنشر بتظهر هنا للجميع. اصنع قصتك وانشرها من باقتك عشان تكون الأولى.":
    "The first published story will appear here for everyone. Create your story and publish it to be the first.",
  "اصنع قصة": "Create a story",
  "قصص منشورة من الجميع": "Stories published by everyone",
  "اقرأ قصص غيرك مهما كانت باقتك؛ القصص المروّجة ⭐ تتصدر القائمة.":
    "Read other people's stories whatever your package; boosted stories ⭐ top the list.",
  "بقلم": "by",
  "(قصتك)": "(your story)",
  "مشاهدة · 📖": "views · 📖",
  "قراءة": "reads",
  "نبحر بين القصص المنشورة…": "Sailing among the published stories…",

  // packages
  "ابدأ واقرأ قصص الجميع": "Start out and read everyone's stories",
  "٣ قصص جديدة كل يوم": "3 new stories every day",
  "تحميل محدود: كتاب PDF واحد في اليوم": "Limited downloads: one PDF book a day",
  "تشوف قصص الثانيين المنشورة وتقرأها": "See and read other people's published stories",
  "غلاف وصورة صفحة كاملة قبل كل فصل": "A cover and a full-page image before every chapter",
  "علامة مائية وحقوق الموقع، وبدون نشر": "Watermark and site rights, and no publishing",
  "انشر قصصك للجميع": "Publish your stories for everyone",
  "١٥ قصة جديدة كل يوم": "15 new stories every day",
  "تحميل PDF لا محدود": "Unlimited PDF downloads",
  "نشر قصصك للجميع (حتى ١٠ قصص منشورة)": "Publish your stories for everyone (up to 10 published)",
  "قراءة قصص الجميع المنشورة": "Read everyone's published stories",
  "بدون علامة مائية وبدون حقوق الموقع": "No watermark and no site rights",
  "انشر بلا حدود واكسب نقاطًا": "Publish without limits and earn points",
  "٣٥ قصة جديدة كل يوم": "35 new stories every day",
  "نشر لا محدود لقصصك": "Unlimited publishing for your stories",
  "تكسب نقاطًا على مشاهدات وقراءات قصصك": "Earn points from your stories' views and reads",
  "تسرّع نشر قصتك بالنقاط عشان تتصدر القائمة":
    "Boost your story with points so it tops the list",
  "🎧 ستوري تلر: سرد صوتي للقصص": "🎧 Storyteller: audio narration of stories",
  "الباقات": "Packages",
  "باقتك الحالية:": "Your current package:",
  "· قصص اليوم:": "· Stories today:",
  "· تحميلات اليوم:": "· Downloads today:",
  "(لا محدود)": "(unlimited)",
  "· قصصك المنشورة:": "· Your published stories:",
  "(نشر لا محدود)": "(unlimited publishing)",
  "(النشر غير متاح)": "(publishing unavailable)",
  "باقتك الحالية": "Your current package",
  "فعّل": "Activate",
  "نقاط النجوم ⭐": "Star points ⭐",
  "رصيدك:": "Your balance:",
  "نقطة": "points",
  "· مشاهدات قصصك:": "· Views of your stories:",
  "· قراءات فصولها:": "· Chapter reads:",
  "تكسب نقطة عن كل شخص يشاهد قصتك المنشورة، و٣ نقاط عن كل فصل يقرأه (مرة واحدة لكل قارئ في اليوم، ومشاهداتك لقصتك ما تنحسب). وبنقاطك تسرّع نشر قصتك: ٣٠ نقطة لثلاثة أيام، ٦٠ لسبعة أيام، ٢٠٠ لثلاثين يومًا تتصدر فيها قائمة القصص المنشورة. زر التسريع تلقاه داخل صفحة قصتك المنشورة.":
    "You earn one point for every person who views your published story, and 3 points for every chapter they read (once per reader per day, and your own views do not count). With your points you can boost your story: 30 points for three days, 60 for seven days, 200 for thirty days at the top of the published stories list. The boost button is inside your published story's page.",
  "في باقة النجوم تكسب نقطة عن كل مشاهدة لقصتك المنشورة و٣ نقاط عن كل فصل يُقرأ منها، وتقدر تصرف نقاطك على تسريع نشر قصتك عشان تتصدر قائمة القصص المنشورة ويراها ناس أكثر.":
    "With the Stars package you earn a point for every view of your published story and 3 points for every chapter read, and you can spend your points to boost your story to the top of the published list so more people see it.",
  "رابط دعوتك 🔗": "Your invite link 🔗",
  "ادعُ أصدقاءك لموقع قصص: انسخ دعوتك وأرسلها لهم، وإذا سجّلوا بكودك تكسب":
    "Invite your friends to Story Site: copy your invite and send it to them, and when they sign up with your code you earn",
  "٢٠ نقطة": "20 points",
  "عن كل صديق. دعوت حتى الآن": "for every friend. So far you have invited",
  "صديق": "friend",
  "أصدقاء": "friends",
  "انسخ الكود": "Copy the code",
  "انسخ رابط الدعوة": "Copy the invite link",
  "نُسخ كود دعوتك": "Your invite code was copied",
  "نُسخت دعوتك، الصقها وأرسلها لأصدقائك": "Your invite was copied — paste it and send it to your friends",
  "ملاحظة: تفعيل الباقات حاليًا داخل الموقع مباشرة، وبوابة الدفع الحقيقية غير مربوطة بعد، فلا تُطلب منك أي بيانات بطاقة.":
    "Note: packages are currently activated directly inside the site, and a real payment gateway is not connected yet, so no card details are ever asked of you.",

  // storyteller
  "ستوري تلر": "Storyteller",
  "يسرد لك القصة صوتيًا، وهو من مزايا باقة النجوم ⭐":
    "narrates the story aloud for you, and it is one of the Stars package ⭐ features",
  "شوف الباقات": "See the packages",
  "متصفحك لا يدعم السرد الصوتي": "Your browser does not support audio narration",
  "انتهى سرد الفصل 🎧": "Chapter narration finished 🎧",
  "ستوري تلر: السرد الصوتي": "Storyteller: audio narration",
  "▶ أكمل السرد": "▶ Resume narration",
  "▶ اسمع الفصل": "▶ Listen to the chapter",
  "⏸ إيقاف مؤقت": "⏸ Pause",
  "⏹ إيقاف": "⏹ Stop",
  "السرعة": "Speed",
  "سرعة السرد الصوتي": "Narration speed",
  "بطيئة": "Slow",
  "عادية": "Normal",
  "سريعة": "Fast",
  "يُسرد الآن… الفقرة الحالية مظللة في النص":
    "Narrating now… the current paragraph is highlighted in the text",

  // group panel
  "الكتاب الجماعي": "Group book",
  "من ٨ أعضاء": "of 8 members",
  "المجموعة تحتاج عضوين على الأقل قبل بدء كتابة الفصول. شارك كود الدعوة مع صديقك عشان ينضم من مكتبته.":
    "The group needs at least two members before chapter writing begins. Share the invite code with your friend so they can join from their library.",
  "كود دعوة المجموعة:": "Group invite code:",
  "انسخ دعوة المجموعة": "Copy the group invite",
  "نُسخت دعوة المجموعة، أرسلها لمن تبغاه ينضم":
    "The group invite was copied — send it to whoever you want to join",
  "مغادرة المجموعة": "Leave the group",
  "أعضاء المجموعة": "Group members",
  "👑 صاحب الكتاب": "👑 Book owner",
  "(أنت)": "(you)",
  "✍️ اكتب فصلًا بنفسك للمجموعة": "✍️ Write a chapter yourself for the group",
  "عنوان الفصل": "Chapter title",
  "عنوان فصلك": "Your chapter's title",
  "مكان الفصل (اختياري)": "Chapter place (optional)",
  "أين تدور أحداثه؟": "Where does it take place?",
  "نص الفصل —": "Chapter text —",
  "اكتب فصلك هنا… فقرات منفصلة، والحوار بين «» في أسطر مستقلة":
    "Write your chapter here… separate paragraphs, with dialogue between «» on its own lines",
  "يُحفظ الفصل…": "Saving the chapter…",
  "أضف الفصل إلى الكتاب": "Add the chapter to the book",
  "نقاش المجموعة": "Group discussion",
  "نفتح نقاش المجموعة…": "Opening the group discussion…",
  "لا رسائل بعد. ابدأ النقاش: من يكتب الفصل الأول؟ وش نهاية القصة؟":
    "No messages yet. Start the discussion: who writes the first chapter? How does the story end?",
  "رسالة للمجموعة": "Message to the group",
  "اكتب رسالة لمجموعتك…": "Write a message to your group…",
  "أرسل": "Send",
  "غادرت المجموعة": "You left the group",

  // writing studio
  "✍️ اكتب قصتك بنفسك": "✍️ Write your story yourself",
  "مساحة كتابة كاملة بأدوات تساعدك، ومساعد ذكاء تقدر تسأله عن قصتك وفكرتها وهل تحتاج تعديلًا. الكتابة اليدوية لا تُحسب من حد قصص الذكاء اليومي.":
    "A complete writing space with tools to help you, and an AI assistant you can ask about your story, its idea, and whether it needs edits. Handwriting does not count toward the daily AI story limit.",
  "كتاب يدوي جديد": "A new handwritten book",
  "عنوان الكتاب": "Book title",
  "عنوان قصتك": "Your story's title",
  "فكرة القصة / ملخصها": "Story idea / summary",
  "اكتب فكرتك هنا، ومساعد الذكاء بيقرأها إذا سألته عنها":
    "Write your idea here, and the AI assistant will read it when you ask about it",
  "كتاب جماعي يدوي": "A handwritten group book",
  "(٢ إلى ٨ أشخاص يكتبونه معًا بكود دعوة)":
    "(2 to 8 people write it together with an invite code)",
  "أنشئ الكتاب وابدأ الكتابة": "Create the book and start writing",
  "🤖 اسأل الذكاء: هل فكرتي تحتاج تعديلًا؟": "🤖 Ask the AI: does my idea need edits?",
  "كتبي اليدوية": "My handwritten books",
  "ملخص الكتاب": "Book summary",
  "ملخص يظهر للقراء عند النشر": "A summary shown to readers when published",
  "احفظ العنوان والملخص": "Save title and summary",
  "افتح صفحة الكتاب (غلاف، نشر، PDF)": "Open the book page (cover, publishing, PDF)",
  "كلمة في": "words in",
  "الفصل": "Chapter",
  "كلمة · تحرير": "words · edit",
  "تحرير الفصل": "Edit chapter",
  "فصل جديد": "New chapter",
  "أدوات الكتابة": "Writing tools",
  "« حوار »": "“ Dialogue ”",
  "فقرة جديدة": "New paragraph",
  "❦ فاصل مشهد": "❦ Scene break",
  "… حذف": "… Ellipsis",
  "ضبط الترقيم العربي": "Fix Arabic punctuation",
  "ضُبطت علامات الترقيم العربية في مسودتك": "Arabic punctuation was fixed in your draft",
  "كلمة · قراءة حوالي": "words · about",
  "دقيقة": "minutes to read",
  "نص الفصل": "Chapter text",
  "اكتب فصلك هنا…\n\nفقرات منفصلة بسطر فارغ، والحوار بين «» في أسطر مستقلة، واهتم بالتفاصيل الصغيرة: الأصوات والروائح والضوء.":
    "Write your chapter here…\n\nParagraphs separated by a blank line, dialogue between «» on its own lines, and care for the small details: sounds, smells and light.",
  "يُحفظ…": "Saving…",
  "احفظ تعديل الفصل": "Save chapter edits",
  "احفظ الفصل": "Save the chapter",
  "فصل جديد بدلًا من التحرير": "A new chapter instead of editing",
  "🤖 اسأل ذكاء الموقع عن قصتك": "🤖 Ask the site's AI about your story",
  "يسمع فكرتك ومسودتك ويجاوبك: هل تحتاج تعديلًا؟ وين نقاط الضعف؟ ويقدر يحسّن صياغتك أو يكمل من حيث وقفت.":
    "It reads your idea and draft and answers you: does it need edits? Where are the weak points? It can also polish your wording or continue from where you stopped.",
  "قيّم قصتي: هل تحتاج تعديلًا؟": "Evaluate my story: does it need edits?",
  "حسّن صياغة مسودتي": "Polish my draft's wording",
  "أكمل من حيث وقفت": "Continue from where I stopped",
  "اقترح عناوين": "Suggest titles",
  "سؤالك عن قصتك": "Your question about your story",
  "اسأل عن قصتك… مثال: هل نهاية فصلي مشوقة؟ وش أضعف شخصية عندي؟":
    "Ask about your story… e.g. Is my chapter's ending gripping? What is my weakest character?",
  "اسأل": "Ask",
  "المساعد يقرأ قصتك ويفكر…": "The assistant is reading your story and thinking…",
  "طبّق الصياغة المحسّنة على مسودتي": "Apply the polished wording to my draft",
  "استُبدلت مسودتك بالصياغة المحسّنة، راجعها قبل الحفظ":
    "Your draft was replaced with the polished wording — review it before saving",
  "أضف التكملة إلى مسودتي": "Add the continuation to my draft",
  "أُضيفت التكملة إلى مسودتك، عدّلها على ذوقك":
    "The continuation was added to your draft — edit it to your taste",
  "انسخ الرد": "Copy the reply",
  "نُسخ رد المساعد": "The assistant's reply was copied",
  "حُفظ عنوان الكتاب وملخصه": "Book title and summary saved",
  "حُفظ تعديل الفصل": "Chapter edits saved",
  "حُفظ فصلك الجديد": "Your new chapter was saved",

  // reader
  "نفتح الكتاب…": "Opening the book…",
  "تعذّر فتح الكتاب.": "The book could not be opened.",
  "رجوع للمكتبة": "Back to the library",
  "يُرسم الغلاف…": "Drawing the cover…",
  "أعد رسم الغلاف": "Redraw the cover",
  "· الهدف": "· Target",
  "كلمة ·": "words ·",
  "من حوالي": "of about",
  "فصلًا": "chapters",
  "· مكتمل": "· Complete",
  "· قيد الكتابة": "· In progress",
  "مشاهدة ·": "views ·",
  "✍️ كتاب مكتوب يدويًا ·": "✍️ A handwritten book ·",
  "✍️ افتح مساحة الكتابة وأدواتها ومساعد الذكاء":
    "✍️ Open the writing space, its tools and the AI assistant",
  "نكتب الفصل": "Writing chapter",
  "ونرسم صورته… الفصل الواحد يأخذ دقائق.":
    "and drawing its image… one chapter takes a few minutes.",
  "إيقاف بعد هذا الفصل": "Stop after this chapter",
  "اكتب الفصل الأول": "Write the first chapter",
  "أكمل بناء الكتاب كاملًا": "Continue building the whole book",
  "قصتك منشورة للجميع": "Your story is published for everyone",
  "نشر القصة": "Publish the story",
  "باقتك المجانية تقرأ قصص الجميع، لكن النشر يبدأ من باقة النشر (١٥ قصة يوميًا وتحميل لا محدود)، وباقة النجوم نشرها لا محدود وتكسبك نقاطًا على المشاهدات والقراءات.":
    "Your free package reads everyone's stories, but publishing starts with the Publishing package (15 stories a day and unlimited downloads), and the Stars package publishes without limits and earns you points from views and reads.",
  "انشرها عشان يقرأها الجميع، وتكسب نقطة عن كل مشاهدة و٣ نقاط عن كل فصل يُقرأ.":
    "Publish it so everyone can read it, and earn a point for every view and 3 points for every chapter read.",
  "إلغاء النشر": "Unpublish",
  "انشر القصة للجميع": "Publish the story for everyone",
  "سرّع نشر قصتك بنقاطك ⭐": "Boost your story with your points ⭐",
  "(رصيدك": "(your balance",
  "نقطة)": "points)",
  "التسريع يخلي قصتك تتصدر قائمة القصص المنشورة، فيشوفها ويقرأها ناس أكثر وتكسب نقاطًا أكثر.":
    "Boosting puts your story at the top of the published list, so more people see and read it and you earn more points.",
  "أيام ·": "days ·",
  "نقاطك لسه ما تكفي؛ كل مشاهدة لقصتك بنقطة وكل قراءة فصل ب٣ نقاط.":
    "Your points are not enough yet; every view of your story is a point and every chapter read is 3 points.",
  "في باقة النجوم تكسب نقاطًا على مشاهدات وقراءات قصتك، وتسرّع بها نشرها عشان تتصدر القائمة، ونشرك يصير لا محدود.":
    "With the Stars package you earn points from your story's views and reads, boost it to top the list, and your publishing becomes unlimited.",
  "الملخص": "Summary",
  "نزّل PDF": "Download PDF",
  "نجهّز ملف PDF…": "Preparing the PDF file…",
  "متأكد، احذف الكتاب": "Yes, delete the book",
  "إلغاء": "Cancel",
  "حذف الكتاب": "Delete the book",
  "حُذف الكتاب من مكتبتك": "The book was deleted from your library",
  "الباقة المجانية: تحميلك محدود (كتاب PDF واحد في اليوم، وإعادة تحميل نفس الكتاب اليوم ما تنحسب) وتحمل علامة مائية وحقوق الموقع؛ الباقات الأعلى تحميلها لا محدود وبدون علامة ولا حقوق. تحميلاتك اليوم:":
    "Free package: your downloads are limited (one PDF book a day, and re-downloading the same book today does not count again) and carry a watermark and site rights; higher packages download without limits and with no watermark or rights. Your downloads today:",
  "نفتح الفصل…": "Opening the chapter…",
  "تُرسم الصورة…": "Drawing the image…",
  "أعد رسم صورة هذا الفصل": "Redraw this chapter's image",
  "© موقع قصص — جميع الحقوق محفوظة": "© Story Site — All rights reserved",
  "تنقل الفصول": "Chapter navigation",
  "الفصل السابق": "Previous chapter",
  "فهرس الكتاب": "Book index",
  "الفصل التالي": "Next chapter",
  "الفصول": "Chapters",
  "نُشرت قصتك! صارت ظاهرة للجميع في «اكتشف القصص»":
    "Your story is published! It now appears for everyone in “Discover stories”",
  "أُلغي نشر القصة، ورجعت خاصة فيك": "Publishing was cancelled, and the story is private to you again",
  "رُسمت صورة جديدة": "A new image was drawn",
  "نُزّل ملف PDF (تحميلك لا محدود)": "PDF downloaded (your downloads are unlimited)",

  // app shell / notices
  "أقسام الموقع": "Site sections",
  "اكتشف القصص": "Discover stories",
  "✍️ اكتب بنفسك": "✍️ Write it yourself",
  "أهلًا": "Hello",
  "تسجيل الخروج": "Log out",
  "توقفنا بعد هذا الفصل، وتقدر تكمل متى شئت":
    "We stopped after this chapter; you can continue whenever you like",
  "سنوقف بعد اكتمال الفصل الحالي وحفظه":
    "We will stop once the current chapter is complete and saved",
  "نخطط الكتاب ونرسم الغلاف… قد يأخذ هذا دقائق":
    "Planning the book and drawing the cover… this may take a few minutes",
  "نقترح أسماء مبنية على قصتك قبل ما نبدأ…":
    "Suggesting names based on your story before we start…",
  "فُعّلت باقة النجوم ⭐: ٣٥ قصة يوميًا، نشر لا محدود، ونقاط على المشاهدات والقراءات تسرّع بها نشر قصصك":
    "Stars package ⭐ activated: 35 stories a day, unlimited publishing, and points from views and reads to boost your stories",
  "فُعّلت باقة النشر: ١٥ قصة يوميًا، تحميل لا محدود، ونشر قصصك للجميع بدون علامة مائية":
    "Publishing package activated: 15 stories a day, unlimited downloads, and publishing your stories for everyone with no watermark",
  "رجعت للباقة المجانية: ٣ قصص يوميًا وتحميل محدود، وتقدر تقرأ قصص الجميع":
    "You are back on the free package: 3 stories a day and limited downloads, and you can read everyone's stories",
  "أُنشئ كتابك، ابدأ كتابة فصلك الأول ✍️":
    "Your book was created — start writing your first chapter ✍️",

  // client-side errors
  "تعذّر إرسال الرسالة": "The message could not be sent",
  "تعذّر حفظ الفصل": "The chapter could not be saved",
  "تعذّر مغادرة المجموعة": "You could not leave the group",
  "تعذّر إنشاء الكتاب": "The book could not be created",
  "تعذّر الحفظ": "Saving failed",
  "تعذّر سؤال المساعد": "The assistant could not be asked",
  "تعذّر فتح الفصل": "The chapter could not be opened",
  "تعذّر تحديث النشر": "Publishing could not be updated",
  "تعذّر تسريع النشر": "Boosting failed",
  "تعذّر رسم الصورة": "The image could not be drawn",
  "تعذّر حذف الكتاب": "The book could not be deleted",
  "تعذّر إنشاء ملف PDF": "The PDF file could not be created",
  "تعذّرت كتابة الفصل، حاول مرة أخرى": "Writing the chapter failed, please try again",
  "تعذّر اقتراح الأسماء، حاول مرة أخرى": "Name suggestions failed, please try again",
  "تعذّر تحديث الباقة": "The package could not be updated",
  "تعذّر الانضمام للمجموعة": "Joining the group failed",

  // server errors
  "انتهت الجلسة، سجّل دخولك من جديد": "Your session has ended; log in again",
  "اسم المستخدم هذا مستخدم من قبل، جرّب اسما آخر":
    "This username is already taken; try another one",
  "كود الدعوة غير صحيح، تأكد منه أو اتركه فاضيًا":
    "The invite code is not correct; check it or leave it empty",
  "تعذّر إنشاء الحساب، حاول مرة أخرى": "The account could not be created; please try again",
  "اسم المستخدم أو كلمة المرور غير صحيحة": "Username or password is incorrect",
  "تعذّر تحديث الاشتراك": "The subscription could not be updated",
  "اسم المستخدم لا يحتوي على @، جرّب اسمًا آخر":
    "The username cannot contain @; try another name",
  "هذا الإيميل مسجّل في الموقع من قبل، سجّل دخولك أو استعد كلمة المرور":
    "This email is already registered; log in or recover your password",
  "اسم المستخدم هذا بانتظار التحقق بإيميل آخر، جرّب اسمًا آخر أو انتظر يومًا":
    "This username is awaiting verification with another email; try another name or wait a day",
  "هذا الإيميل بانتظار التحقق باسم مستخدم آخر، أكمل التحقق أو انتظر يومًا":
    "This email is awaiting verification under another username; complete verification or wait a day",
  "تعذّر بدء التسجيل، حاول مرة أخرى": "Registration could not be started; please try again",
  "ما لقينا تسجيلًا بانتظار التحقق بهذا الإيميل، سجّل من جديد":
    "No registration awaiting verification was found for this email; register again",
  "رمز التحقق غير صحيح أو منتهٍ، تأكد منه أو اطلب رمزًا جديدًا":
    "The verification code is incorrect or expired; check it or request a new one",
  "رمز الاستعادة غير صحيح أو منتهٍ، تأكد منه أو اطلب رمزًا جديدًا":
    "The recovery code is incorrect or expired; check it or request a new one",
  "اسم المستخدم أو رمز الاستعادة غير صحيح أو منتهٍ":
    "The username or recovery code is incorrect or expired",
  "كلمة المرور الحالية غير صحيحة": "The current password is incorrect",
  "كلمة المرور الجديدة نفس الحالية، اختر واحدة مختلفة":
    "The new password is the same as the current one; choose a different one",
  "هذا الإيميل مربوط بحساب آخر في الموقع": "This email is linked to another account on the site",
  "هذا الإيميل بانتظار التحقق لتسجيل جديد، جرّب إيميلًا آخر":
    "This email is awaiting verification for a new registration; try another email",
  "اطلب رمز تحقق أولًا من خانة ربط الإيميل":
    "Request a verification code first from the email linking form",
  "تعذّر ربط الإيميل، حاول مرة أخرى": "Linking the email failed; please try again",
  "انتظر دقيقة قبل طلب رمز جديد": "Wait a minute before requesting a new code",
  "كثرت طلبات رموز التحقق، حاول بعد ساعة":
    "Too many verification code requests; try again in an hour",
  "وصلت لحد اليوم في باقتك: 35 قصة. جرّب غدا":
    "You have reached today's limit in your package: 35 stories. Try tomorrow",
  "وصلت لحد اليوم في باقتك: 15 قصة. الباقة الأعلى ترفع الحد إلى 35":
    "You have reached today's limit in your package: 15 stories. The higher package raises it to 35",
  "وصلت لحد اليوم في الباقة المجانية: 3 قصص. الباقات الأعلى ترفع الحد إلى 15 ثم 35":
    "You have reached today's limit in the free package: 3 stories. Higher packages raise it to 15, then 35",
  "الكتاب غير موجود في مكتبتك": "The book is not in your library",
  "الكتاب غير موجود أو غير منشور": "The book does not exist or is not published",
  "هذا الكتاب ليس من كتبك ولا من مجموعاتك":
    "This book is neither one of yours nor one of your groups'",
  "الكتاب الجماعي يحتاج عضوين على الأقل (حتى ٨) قبل بدء الكتابة؛ شارك كود الدعوة مع مجموعتك":
    "A group book needs at least two members (up to 8) before writing begins; share the invite code with your group",
  "تعذّر تخطيط الفصل التالي، حاول مرة أخرى":
    "Planning the next chapter failed; please try again",
  "جاء الفصل قصيرا جدا، حاول توليده مرة أخرى":
    "The chapter came out too short; please generate it again",
  "تعذّر حفظ الفصل، حاول مرة أخرى": "Saving the chapter failed; please try again",
  "الفصل غير موجود": "The chapter does not exist",
  "وصلت لحد التحميل اليومي في الباقة المجانية (كتاب واحد في اليوم). الباقات الأعلى تحميلها لا محدود":
    "You have reached the daily download limit in the free package (one book a day). Higher packages download without limits",
  "النشر غير متاح في الباقة المجانية؛ رقِّ باقتك عشان تنشر قصصك للجميع":
    "Publishing is not available in the free package; upgrade to publish your stories for everyone",
  "اكتب فصلًا واحدًا على الأقل قبل نشر القصة":
    "Write at least one chapter before publishing the story",
  "تسريع النشر بالنقاط متاح في الباقة الأعلى":
    "Boosting with points is available in the top package",
  "انشر القصة أولًا عشان تسرّع انتشارها": "Publish the story first to boost its reach",
  "تعذّر رسم الغلاف الآن، حاول بعد قليل": "The cover could not be drawn now; try again shortly",
  "تعذّر رسم صورة الفصل الآن، حاول بعد قليل":
    "The chapter image could not be drawn now; try again shortly",
  "تقدر تعدّل فصولك أنت فقط، أو صاحب الكتاب يعدّل أي فصل":
    "You can only edit your own chapters, or the book owner can edit any chapter",
  "تعذّر حفظ التعديل": "Saving the edit failed",
  "كود المجموعة غير صحيح، تأكد منه من صاحب الكتاب":
    "The group code is not correct; check it with the book owner",
  "المجموعة ممتلئة: الحد الأعلى ٨ أعضاء": "The group is full: the maximum is 8 members",
  "صاحب الكتاب الجماعي ما يقدر يغادر؛ يقدر يحذف الكتاب":
    "The group book owner cannot leave; they can delete the book",
  "هذا ليس كتابًا جماعيًا": "This is not a group book",
};

const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^فتح كتاب (.+)$/, (m) => `Open book ${m[1]}`],
  [/^غلاف كتاب (.+)$/, (m) => `Cover of the book ${m[1]}`],
  [/^غلاف قصة (.+)$/, (m) => `Cover of the story ${m[1]}`],
  [/^قراءة قصة (.+) بقلم (.+)$/, (m) => `Read the story ${m[1]} by ${m[2]}`],
  [/^قراءة الفصل (\S+): (.+)$/, (m) => `Read chapter ${m[1]}: ${m[2]}`],
  [/^تحرير الفصل (\S+): (.+)$/, (m) => `Edit chapter ${m[1]}: ${m[2]}`],
  [/^صورة مكان الفصل (\S+): (.+)$/, (m) => `Image of chapter ${m[1]}'s place: ${m[2]}`],
  [/^حذف شخصية (\S+)$/, (m) => `Delete character ${m[1]}`],
  [/^شخصية (\S+)$/, (m) => `Character ${m[1]}`],
  [/^تسريع النشر (\S+) أيام مقابل (\S+) نقطة$/, (m) => `Boost for ${m[1]} days for ${m[2]} points`],
  [/^رصيد نقاطك (.+)$/, (m) => `Your points balance ${m[1]}`],
  [/^اكتمل كتاب «(.+)»$/, (m) => `The book “${m[1]}” is complete`],
  [/^كُتب الفصل (\S+): (.+)$/, (m) => `Chapter ${m[1]} was written: ${m[2]}`],
  [/^وُلد كتاب «(.+)»، ونبدأ كتابة فصوله$/, (m) => `The book “${m[1]}” was born, and we start writing its chapters`],
  [
    /^وُلد كتابك الجماعي «(.+)» 👥 كود دعوة المجموعة: (\S+) — شاركه مع مجموعتك \(٢ إلى ٨\)، والكتابة تبدأ بعد انضمام عضو ثانٍ$/,
    (m) =>
      `Your group book “${m[1]}” was born 👥 Group invite code: ${m[2]} — share it with your group (2 to 8), and writing starts once a second member joins`,
  ],
  [/^أُضيف فصلك «(.+)» إلى الكتاب الجماعي$/, (m) => `Your chapter “${m[1]}” was added to the group book`],
  [/^أُنشئ كتابك الجماعي، كود دعوة المجموعة: (\S+)$/, (m) => `Your group book was created; group invite code: ${m[1]}`],
  [/^أنت أصلًا عضو في «(.+)»$/, (m) => `You are already a member of “${m[1]}”`],
  [
    /^انضممت إلى الكتاب الجماعي «(.+)» 👥 اكتبوا فصولكم معًا$/,
    (m) => `You joined the group book “${m[1]}” 👥 Write your chapters together`,
  ],
  [/^انسخ هذا يدويًا: (.+)$/, (m) => `Copy this manually: ${m[1]}`],
  [/^نجهّز PDF… صفحة (\S+) من حوالي (\S+)$/, (m) => `Preparing PDF… page ${m[1]} of about ${m[2]}`],
  [
    /^نُزّل ملف PDF — تحميلاتك اليوم (\S+) من (\S+)$/,
    (m) => `PDF downloaded — your downloads today: ${m[1]} of ${m[2]}`,
  ],
  [
    /^سُرّع نشر قصتك ⭐ بتتصدر القائمة، ورصيدك صار (\S+) نقطة$/,
    (m) => `Your story was boosted ⭐ It now tops the list, and your balance is ${m[1]} points`,
  ],
  [
    /^ظاهرة في «اكتشف القصص» · 👁 (\S+) مشاهدة · 📖 (\S+) قراءة(?: · مروّجة ⭐ حتى (.+))?$/,
    (m) =>
      `Shown in “Discover stories” · 👁 ${m[1]} views · 📖 ${m[2]} reads${m[3] ? ` · Boosted ⭐ until ${m[3]}` : ""}`,
  ],
  [
    /^انشرها عشان يقرأها الجميع \(منشوراتك (\S+) من (\S+)\)\.$/,
    (m) => `Publish it so everyone can read it (your published stories: ${m[1]} of ${m[2]}).`,
  ],
  [/^· صاحب الكتاب (.+)$/, (m) => `· Book owner ${m[1]}`],
  [/^· بقلم (.+)$/, (m) => `· by ${m[1]}`],
  [/^— بقلم (.+)$/, (m) => `— by ${m[1]}`],
  [/^👥 كتاب جماعي · (\S+) من ٨ أعضاء$/, (m) => `👥 Group book · ${m[1]} of 8 members`],
  [/^· 👥 (\S+) من ٨ أعضاء$/, (m) => `· 👥 ${m[1]} of 8 members`],
  [/^· 👥 جماعي (\S+) من ٨ أعضاء$/, (m) => `· 👥 Group ${m[1]} of 8 members`],
  [/^من (\S+) إلى (\S+) كلمة$/, (m) => `${m[1]} to ${m[2]} words`],
  [/^من (\S+)$/, (m) => `of ${m[1]}`],
  [/^نقاطك (\S+) ولا تكفي؛ تحتاج (\S+) نقطة لهذا التسريع$/, (m) => `Your ${m[1]} points are not enough; you need ${m[2]} points for this boost`],
  [
    /^وصلت لحد النشر في باقتك \((\S+) قصص منشورة\)\. الباقة الأعلى نشرها لا محدود$/,
    (m) => `You have reached your package's publishing limit (${m[1]} published stories). The higher package publishes without limits`,
  ],
  // A stored genre/audience label shown after a separator.
  [/^· (.+)$/, (m) => `· ${DICT[m[1] ?? ""] ?? m[1]}`],
];

export function translateText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || !/[\u0600-\u06FF]/.test(trimmed)) return raw;
  let out = DICT[trimmed];
  if (out === undefined) {
    for (const [re, fn] of PATTERNS) {
      const m = trimmed.match(re);
      if (m) {
        out = fn(m);
        break;
      }
    }
  }
  if (out === undefined) return raw;
  const lead = raw.startsWith(" ") ? " " : "";
  const trail = raw.endsWith(" ") ? " " : "";
  return lead + out + trail;
}

const ATTRS = ["placeholder", "aria-label", "alt", "title"] as const;

// Translates the live DOM while English is active and restores the original
// Arabic when switching back. React keeps rendering Arabic strings; the
// observer re-translates anything new or changed.
const originals = new WeakMap<Text, string>();
const attrOriginals = new WeakMap<Element, Map<string, string>>();

export function useInterfaceTranslation(lang: Lang) {
  useEffect(() => {
    setCurrentLang(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
    if (lang !== "en") {
      // Restore the authored Arabic everywhere it was translated; React
      // alone would not rewrite text nodes whose value did not change.
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      );
      let node = walker.nextNode();
      while (node) {
        if (node.nodeType === Node.TEXT_NODE) {
          const orig = originals.get(node as Text);
          // Only undo our own translation; if React already wrote a new
          // Arabic value, leave it.
          if (orig !== undefined && node.textContent === translateText(orig)) {
            node.textContent = orig;
          }
        } else {
          const map = attrOriginals.get(node as Element);
          if (map) {
            for (const [attr, orig] of map) {
              if ((node as Element).getAttribute(attr) === translateText(orig)) {
                (node as Element).setAttribute(attr, orig);
              }
            }
          }
        }
        node = walker.nextNode();
      }
      return;
    }

    let applying = false;

    const processText = (node: Text) => {
      const cur = node.data;
      let orig = originals.get(node);
      if (orig === undefined || (cur !== orig && cur !== translateText(orig))) {
        orig = cur;
        originals.set(node, orig);
      }
      const next = translateText(orig);
      if (node.data !== next) node.data = next;
    };

    const processElement = (el: Element) => {
      for (const attr of ATTRS) {
        const cur = el.getAttribute(attr);
        if (cur === null) continue;
        let map = attrOriginals.get(el);
        if (!map) {
          map = new Map();
          attrOriginals.set(el, map);
        }
        let orig = map.get(attr);
        if (orig === undefined || (cur !== orig && cur !== translateText(orig))) {
          orig = cur;
          map.set(attr, orig);
        }
        const next = translateText(orig);
        if (cur !== next) el.setAttribute(attr, next);
      }
    };

    const walk = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) {
        processText(root as Text);
        return;
      }
      if (root.nodeType !== Node.ELEMENT_NODE) return;
      const el = root as Element;
      if (el.closest("[data-no-translate]")) return;
      processElement(el);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let node = walker.nextNode();
      while (node) {
        if (node.nodeType === Node.TEXT_NODE) processText(node as Text);
        else processElement(node as Element);
        node = walker.nextNode();
      }
    };

    applying = true;
    walk(document.body);
    applying = false;

    const observer = new MutationObserver((mutations) => {
      if (applying) return;
      applying = true;
      for (const mut of mutations) {
        if (mut.type === "characterData") processText(mut.target as Text);
        else if (mut.type === "attributes") processElement(mut.target as Element);
        else mut.addedNodes.forEach((n) => walk(n));
      }
      applying = false;
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });
    return () => observer.disconnect();
  }, [lang]);
}
