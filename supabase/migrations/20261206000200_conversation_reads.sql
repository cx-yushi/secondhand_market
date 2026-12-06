-- 未读消息：记录每个用户在每个会话的最后已读时间
-- 在 SQL Editor 里整段执行。

create table if not exists public.conversation_reads (
  conversation_id bigint not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

alter table public.conversation_reads enable row level security;

grant select, insert, update on public.conversation_reads to authenticated;

drop policy if exists "own reads readable" on public.conversation_reads;
create policy "own reads readable"
  on public.conversation_reads for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "own reads insert" on public.conversation_reads;
create policy "own reads insert"
  on public.conversation_reads for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "own reads update" on public.conversation_reads;
create policy "own reads update"
  on public.conversation_reads for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

notify pgrst, 'reload schema';
