# 📚 موقع قصص

موقع يحوّل فكرة المستخدم إلى كتاب كامل: عنوان، وملخص، وشخصيات، وفصول مترابطة.

**تطوير: معاذ سلامه**

## اللي موجود في هذي النسخة

- إنشاء حساب بالإيميل، مع رابط تفعيل يوصل للإيميل
- تسجيل الدخول والخروج
- استعادة كلمة المرور برابط على الإيميل
- صنع قصة من فكرة: النوع، والجمهور، وطول القصة (قصيرة 15–35 ألف كلمة، متوسطة 35–55 ألف، كاملة 55–150 ألف)، وأسماء الأبطال، والمكان، واللغة (عربي أو إنجليزي)
- كتابة الفصول وحدة وحدة مع شريط تقدّم، وتقدر توقف الكتابة وتكملها بعدين
- مكتبة فيها كتبك، وتقدر تقرأ الكتاب أو تحمّله كنص أو تحذفه
- الباقات والدفع عبر Moyasar (مدى، فيزا، ماستركارد): المجانية 3 قصص وتحميل واحد يوميًا، باقة النشر 15 قصة وتحميل غير محدود، باقة النجوم 35 قصة. المستخدم ما يقدر يغيّر باقته بنفسه
- وضع ليلي ووضع نهاري

---

## الخطوة 1: تجهيز Supabase (قاعدة البيانات والحسابات)

1. ادخل https://supabase.com وسجّل، ثم اضغط **New project**.
2. اختر اسمًا وكلمة مرور لقاعدة البيانات، واختر المنطقة الأقرب لك (مثل Frankfurt)، ثم انتظر دقيقة لين يجهز المشروع.
3. من القائمة الجانبية افتح **SQL Editor** ← **New query**.
4. افتح ملف `supabase/schema.sql` من هذا المشروع، وانسخ كل اللي فيه، والصقه هناك، ثم اضغط **Run**.
5. افتح **Project Settings** ← **API** (أو **API Keys**)، وانسخ قيمتين:
   - **Project URL**
   - **anon public key**

## الخطوة 2: مفتاح الذكاء الاصطناعي (مجاني)

1. ادخل https://aistudio.google.com/apikey بحساب Google.
2. اضغط **Create API key** وانسخ المفتاح.

## الخطوة 3: تشغيل الموقع على جهازك (ويندوز)

1. ثبّت **Node.js** (نسخة LTS) من https://nodejs.org إذا ما كان مثبّت عندك.
2. اضغط دبل كليك على **START.bat**.
3. أول مرة بيفتح لك ملف في Notepad. حط فيه المفاتيح الثلاثة اللي نسختها، واحفظ الملف (Ctrl+S)، وسكّره.
4. اضغط **START.bat** مرة ثانية. الموقع بيفتح على http://localhost:3000

## الخطوة 4: النشر على الإنترنت (Vercel)

1. ارفع هذا المجلد إلى GitHub في مستودع جديد. ملف `.env.local` ما ينرفع، وهذا مقصود عشان مفاتيحك تبقى سرية.
2. ادخل https://vercel.com بحساب GitHub، واضغط **Add New** ← **Project**، واختر المستودع.
3. قبل ما تضغط Deploy، افتح **Environment Variables** وأضف المتغيرات الثلاثة:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
4. اضغط **Deploy**، وبعد دقيقتين تقريبًا يعطيك رابط الموقع.
5. **مهم:** ارجع إلى Supabase ← **Authentication** ← **URL Configuration**:
   - في **Site URL** حط رابط موقعك على Vercel.
   - في **Redirect URLs** أضف: `https://رابط-موقعك.vercel.app/**` و `http://localhost:3000/**`

   بدون هذي الخطوة، روابط التفعيل واستعادة كلمة المرور بتفتح على عنوان غلط.

## الخطوة 5: تفعيل الدفع (Moyasar)

### أ) الحساب والمفاتيح
1. سجّل في https://moyasar.com. تقدر تجرب بوضع الاختبار فورًا، لكن الدفع الحقيقي يحتاج توثيق الحساب (سجل تجاري أو وثيقة عمل حر) وحساب بنكي.
2. من لوحة Moyasar ← **Settings** ← **API Keys** انسخ:
   - `pk_test_...` ← في `NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY`
   - `sk_test_...` ← في `MOYASAR_SECRET_KEY`
3. من Supabase ← **Project Settings** ← **API** انسخ مفتاح **service_role** ← في `SUPABASE_SERVICE_ROLE_KEY`.
   ⚠️ هذا المفتاح يتجاوز كل الحماية. لا تحطه في أي ملف يُرفع لـ GitHub، ولا تبدأ اسمه بـ `NEXT_PUBLIC_`.
4. اختر كلمة سر طويلة عشوائية وحطها في `MOYASAR_WEBHOOK_SECRET`.
5. حط رابط موقعك في `NEXT_PUBLIC_SITE_URL`.

### ب) قاعدة البيانات
شغّل `supabase/schema.sql` كامل مرة ثانية في SQL Editor. يضيف جداول `subscriptions` و`orders` و`usage_daily` ودوال التفعيل، ويحمي كل شي من التعديل من المتصفح.

### ج) الإشعارات (Webhook) — مهمة
بدونها، إذا دفع المستخدم وسكّر الصفحة قبل الرجوع للموقع، ما يتفعّل اشتراكه.
1. في لوحة Moyasar ← **Settings** ← **Webhooks** ← **Add**.
2. الرابط: `https://رابط-موقعك/api/billing/webhook`
3. الطريقة: POST. الأحداث: `payment_paid` و`payment_refunded` و`payment_voided`.
4. Secret token: نفس قيمة `MOYASAR_WEBHOOK_SECRET`.
5. إذا طلب Moyasar تأكيد الـ Webhook برمز من 6 أرقام: افتح Vercel ← مشروعك ← **Logs**، ودوّر على `Moyasar webhook verification code`، وانسخ الرمز للوحة Moyasar (صالح 30 دقيقة).

### د) Vercel
أضف المتغيرات الجديدة في **Settings** ← **Environment Variables**، ثم **Redeploy**:
`SUPABASE_SERVICE_ROLE_KEY`، `NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY`، `MOYASAR_SECRET_KEY`، `MOYASAR_WEBHOOK_SECRET`، `NEXT_PUBLIC_MOYASAR_METHODS`، `NEXT_PUBLIC_SITE_URL`

### هـ) التجربة
1. افتح `/pricing` واختر باقة، وادفع ببطاقة اختبار من صفحة بطاقات الاختبار في توثيق Moyasar.
2. لازم ترجع لصفحة "تم تفعيل اشتراكك"، وتظهر الباقة في `/billing`.
3. جرّب الاسترداد من لوحة Moyasar، ولازم يرجع الحساب للمجانية.
4. لما تتأكد، بدّل للمفاتيح الحقيقية (`pk_live_` و`sk_live_`) في Vercel، وسوّ Webhook جديد للوضع الحقيقي.

### كيف يشتغل الاشتراك
- الاشتراك **مدفوع مسبقًا لمدة 30 يوم** وما يتجدد تلقائيًا. بعد المدة يرجع المستخدم للمجانية تلقائيًا، فما يحتاج زر إلغاء.
- **التجديد** لنفس الباقة يضيف 30 يوم بعد نهاية المدة الحالية.
- **الترقية** من النشر إلى النجوم تبدأ فورًا لمدة 30 يوم (الأيام الباقية من باقة النشر ما تنضاف).
- النزول لباقة أقل ممنوع وهي شغالة.
- **الاسترداد** من لوحة Moyasar يلغي المدة المدفوعة تلقائيًا عبر الـ Webhook.
- **الأسعار** تتغير من ملف `lib/plans.ts` فقط.

### منح باقة يدويًا (هدية أو تعويض)
في Supabase ← SQL Editor:
```sql
insert into public.subscriptions (user_id, plan, status, current_period_end)
select id, 'pro', 'active', now() + interval '30 days' from auth.users where email = 'الإيميل@example.com'
on conflict (user_id) do update set plan = excluded.plan, status = 'active', current_period_end = excluded.current_period_end;
```

## ملاحظات

- Supabase يرسل إيميلات التفعيل مجانًا لكن بعدد محدود في الساعة. إذا كثر المستخدمون، اربط خدمة بريد (SMTP) من **Authentication** ← **Emails**.
- إذا طلعت رسالة "تجاوز حد الاستخدام"، فهذا حد الاستخدام المجاني في Gemini. انتظر دقيقة وجرّب مرة ثانية.
- ضريبة القيمة المضافة: إذا كنت مسجّل في الزكاة والضريبة، لازم السعر يشمل 15% وتصدر فواتير إلكترونية. استشر محاسب قبل التشغيل الحقيقي.
