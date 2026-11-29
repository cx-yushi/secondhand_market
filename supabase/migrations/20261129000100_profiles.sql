-- 匿名登录建档：profiles 表 + Items.seller_id + 收紧写入策略
-- 执行前：Supabase → Authentication → Sign In / Providers → 打开 Anonymous sign-ins
-- 在 SQL Editor 里整段执行。

-- 1. 档案表（id 与 auth.users.id 一致）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 20),
  avatar_url text,
  dorm_building text,
  is_verified boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- 档案公开可读（详情页要联表显示卖家昵称/认证）
drop policy if exists "profiles readable by everyone" on public.profiles;
create policy "profiles readable by everyone"
  on public.profiles for select
  to anon, authenticated
  using (true);

-- 只能写自己的档案
drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- 2. 商品表的卖家字段
alter table public."Items"
  add column if not exists seller_id uuid references public.profiles(id) on delete set null;

create index if not exists items_seller_id_idx on public."Items" (seller_id);

-- 3. 收紧商品写入：只有本人能发布，且 seller_id 必须是本人
drop policy if exists "anyone can create items" on public."Items";
drop policy if exists "users can create their own items" on public."Items";
create policy "users can create their own items"
  on public."Items" for insert
  to authenticated
  with check (seller_id = auth.uid());

-- 4. 刷新 PostgREST 的 schema 缓存（联表关系要重新加载）
notify pgrst, 'reload schema';
