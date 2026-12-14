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
