-- 历史浏览上云：每个用户对每件商品一条浏览记录
-- 在 SQL Editor 里整段执行。

create table if not exists public.item_views (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id bigint not null references public."Items"(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create index if not exists item_views_user_idx
  on public.item_views (user_id, viewed_at desc);

alter table public.item_views enable row level security;

grant select, insert, update, delete on public.item_views to authenticated;

drop policy if exists "own views readable" on public.item_views;
create policy "own views readable"
  on public.item_views for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "own views insert" on public.item_views;
create policy "own views insert"
  on public.item_views for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "own views update" on public.item_views;
create policy "own views update"
  on public.item_views for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own views delete" on public.item_views;
create policy "own views delete"
  on public.item_views for delete
  to authenticated
  using (user_id = auth.uid());

notify pgrst, 'reload schema';
