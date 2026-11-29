-- 我的页：允许卖家更新自己商品的状态（标记已售 / 重新上架）
-- 在 SQL Editor 里整段执行。

grant update on public."Items" to authenticated;

drop policy if exists "sellers can update their own items" on public."Items";
create policy "sellers can update their own items"
  on public."Items" for update
  to authenticated
  using (seller_id = auth.uid())
  with check (seller_id = auth.uid());

notify pgrst, 'reload schema';
