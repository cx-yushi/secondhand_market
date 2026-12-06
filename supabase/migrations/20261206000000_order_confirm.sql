-- 买家确认收货：允许买家把自己下的订单标记为已完成
-- 在 SQL Editor 里整段执行。

grant update on public.orders to authenticated;

drop policy if exists "buyers can confirm their orders" on public.orders;
create policy "buyers can confirm their orders"
  on public.orders for update
  to authenticated
  using (buyer_id = auth.uid())
  with check (buyer_id = auth.uid());

notify pgrst, 'reload schema';
