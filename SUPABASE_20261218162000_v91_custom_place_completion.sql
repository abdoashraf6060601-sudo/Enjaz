create or replace function public.w_admin_complete_custom_place_order(
  p_order_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_user_id uuid;
  v_place_name text;
begin
  if auth.uid() is null or not public.w_is_admin() then
    raise exception 'غير مصرح';
  end if;

  update public.w_custom_place_orders
     set status = 'completed',
         admin_note = coalesce(nullif(trim(coalesce(p_note, '')), ''), admin_note),
         updated_at = now()
   where id = p_order_id
     and status = 'accepted'
  returning user_id, place_name into v_user_id, v_place_name;

  if not found then
    raise exception 'لا يمكن إكمال الطلب قبل موافقة العميل على عرض السعر';
  end if;

  insert into public.w_notifications(
    recipient_id, title, body, notification_type, data, is_read, created_at
  )
  values (
    v_user_id,
    'تم إكمال طلب المكان الجديد',
    'تم الانتهاء من طلبك من ' || coalesce(v_place_name, 'المكان الجديد') || '. شكرًا لاستخدام إنجاز.',
    'custom_place_order',
    jsonb_build_object('order_id', p_order_id, 'status', 'completed'),
    false,
    now()
  );
end;
$function$;

revoke all on function public.w_admin_complete_custom_place_order(uuid,text) from public, anon;
grant execute on function public.w_admin_complete_custom_place_order(uuid,text) to authenticated;
