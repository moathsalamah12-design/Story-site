-- موقع قصص — قاعدة البيانات
-- انسخ هذا الملف كاملًا والصقه في Supabase → SQL Editor ثم اضغط Run (مرة وحدة فقط).

-- ===== الملفات الشخصية =====
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  plan text not null default 'free' check (plan in ('free', 'plus', 'pro')),
  created_at timestamptz not null default now()
);

-- ينشئ ملف شخصي تلقائيًا لكل حساب جديد
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== الكتب =====
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  summary text not null default '',
  idea text not null,
  genre text not null default '',
  audience text not null default '',
  setting text not null default '',
  language text not null default 'ar' check (language in ('ar', 'en')),
  characters jsonb not null default '[]',
  chapter_count int not null check (chapter_count between 1 and 60),
  length text not null default 'short' check (length in ('short', 'medium', 'long')),
  min_words int not null default 15000,
  max_words int not null default 35000,
  planned_chapters int,
  status text not null default 'writing' check (status in ('writing', 'done')),
  created_at timestamptz not null default now()
);
-- ترحيل قواعد البيانات القديمة: إضافة أعمدة الطول وتوسيع حد الفصول
alter table public.books add column if not exists length text not null default 'short';
alter table public.books add column if not exists min_words int not null default 15000;
alter table public.books add column if not exists max_words int not null default 35000;
alter table public.books add column if not exists planned_chapters int;
alter table public.books drop constraint if exists books_chapter_count_check;
alter table public.books add constraint books_chapter_count_check check (chapter_count between 1 and 60);
create index if not exists books_user_created on public.books (user_id, created_at desc);

-- ===== الفصول =====
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  idx int not null,
  title text not null default '',
  outline text not null default '',
  content text not null default '',
  created_at timestamptz not null default now(),
  unique (book_id, idx)
);

-- ===== الحماية (كل مستخدم يشوف بياناته فقط) =====
alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.chapters enable row level security;

drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profile update own" on public.profiles;
create policy "profile update own" on public.profiles for update using (auth.uid() = id);
-- المستخدم يقدر يغيّر اسمه فقط، وما يقدر يغيّر باقته بنفسه
revoke update on public.profiles from authenticated, anon;
grant update (display_name) on public.profiles to authenticated;

drop policy if exists "books own" on public.books;
create policy "books own" on public.books for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "chapters own" on public.chapters;
create policy "chapters own" on public.chapters for all
  using (exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid()))
  with check (exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid()));

-- =====================================================================
-- ===== الدفع والاشتراكات (Moyasar) =====
-- كل الكتابة في هذي الجداول تتم من الخادم فقط (service_role).
-- المستخدم يقدر يقرأ بياناته، وما يقدر يعدّلها.
-- =====================================================================

-- الاشتراك الحالي لكل مستخدم (صف واحد لكل مستخدم)
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('plus', 'pro')),
  status text not null default 'active' check (status in ('active', 'expired', 'revoked')),
  current_period_end timestamptz not null,
  updated_at timestamptz not null default now()
);

-- كل عملية دفع (طلب) — سجل دائم
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('plus', 'pro')),
  amount int not null check (amount > 0),          -- بالهللة
  currency text not null default 'SAR',
  period_days int not null check (period_days > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  payment_id text unique,                           -- رقم العملية في Moyasar
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists orders_user_created on public.orders (user_id, created_at desc);

-- عدّاد الاستخدام اليومي (التحميلات)
create table if not exists public.usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  downloads int not null default 0,
  primary key (user_id, day)
);

alter table public.subscriptions enable row level security;
alter table public.orders enable row level security;
alter table public.usage_daily enable row level security;

drop policy if exists "subscription read own" on public.subscriptions;
create policy "subscription read own" on public.subscriptions for select using (auth.uid() = user_id);
drop policy if exists "orders read own" on public.orders;
create policy "orders read own" on public.orders for select using (auth.uid() = user_id);
drop policy if exists "usage read own" on public.usage_daily;
create policy "usage read own" on public.usage_daily for select using (auth.uid() = user_id);

-- منع أي كتابة من المتصفح حتى لو أحد أضاف سياسة بالغلط
revoke insert, update, delete on public.subscriptions, public.orders, public.usage_daily from anon, authenticated;

-- تفعيل طلب مدفوع (ذرّي، ولا يتكرر لو وصل الإشعار مرتين)
create or replace function public.fulfill_order(p_order uuid, p_payment text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
  s public.subscriptions%rowtype;
  new_end timestamptz;
begin
  update public.orders
     set status = 'paid', payment_id = p_payment, paid_at = now()
   where id = p_order and status = 'pending'
  returning * into o;
  if not found then
    return false; -- مفعّل من قبل أو غير موجود
  end if;

  select * into s from public.subscriptions where user_id = o.user_id for update;
  if found and s.status = 'active' and s.plan = o.plan and s.current_period_end > now() then
    new_end := s.current_period_end + make_interval(days => o.period_days); -- تجديد نفس الباقة: يمدد
  else
    new_end := now() + make_interval(days => o.period_days);               -- باقة جديدة أو ترقية: تبدأ الآن
  end if;

  insert into public.subscriptions (user_id, plan, status, current_period_end, updated_at)
  values (o.user_id, o.plan, 'active', new_end, now())
  on conflict (user_id) do update
    set plan = excluded.plan, status = 'active',
        current_period_end = excluded.current_period_end, updated_at = now();
  return true;
end;
$$;

-- استرداد مبلغ: يلغي المدة المدفوعة
create or replace function public.refund_order(p_payment text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  o public.orders%rowtype;
begin
  update public.orders set status = 'refunded'
   where payment_id = p_payment and status = 'paid'
  returning * into o;
  if not found then
    return false;
  end if;

  update public.subscriptions
     set current_period_end = greatest(now(), current_period_end - make_interval(days => o.period_days)),
         updated_at = now()
   where user_id = o.user_id and plan = o.plan;
  update public.subscriptions
     set status = 'revoked', updated_at = now()
   where user_id = o.user_id and current_period_end <= now();
  return true;
end;
$$;

-- استهلاك تحميل واحد (يرجع false إذا وصل الحد)
create or replace function public.use_download(p_user uuid, p_day date, p_limit int)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  insert into public.usage_daily (user_id, day, downloads) values (p_user, p_day, 0)
  on conflict (user_id, day) do nothing;
  update public.usage_daily set downloads = downloads + 1
   where user_id = p_user and day = p_day and downloads < p_limit
  returning downloads into n;
  return found;
end;
$$;

-- هذي الدوال للخادم فقط
revoke execute on function public.fulfill_order(uuid, text) from public, anon, authenticated;
revoke execute on function public.refund_order(text) from public, anon, authenticated;
revoke execute on function public.use_download(uuid, date, int) from public, anon, authenticated;
grant execute on function public.fulfill_order(uuid, text) to service_role;
grant execute on function public.refund_order(text) to service_role;
grant execute on function public.use_download(uuid, date, int) to service_role;

-- نقل الباقات المعيّنة يدويًا سابقًا (عمود profiles.plan) إلى جدول الاشتراكات لمدة 30 يوم
insert into public.subscriptions (user_id, plan, status, current_period_end)
select id, plan, 'active', now() + interval '30 days'
  from public.profiles where plan in ('plus', 'pro')
on conflict (user_id) do nothing;
-- بعد النقل نرجّع العمود القديم إلى free عشان إعادة تشغيل الملف ما تعطي 30 يوم ثانية
update public.profiles set plan = 'free' where plan in ('plus', 'pro');
