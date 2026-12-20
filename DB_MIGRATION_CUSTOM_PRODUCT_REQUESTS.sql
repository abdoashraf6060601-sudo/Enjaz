-- ENJAZ: Customer requests for products not listed in a shop menu
-- Apply this migration once in Supabase SQL Editor before deploying the app files.

create table if not exists public.w_custom_product_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.w_shops(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  product_name text not null check (length(btrim(product_name)) between 2 and 140),
  details text check (details is null or length(details) <= 700),
  quantity integer not null default 1 check (quantity between 1 and 50),
  image_url text,
  status text not null default 'pending' check (status in ('pending','quoted','unavailable','declined','ordered')),
  quoted_unit_price numeric(12,2) check (quoted_unit_price is null or quoted_unit_price > 0),
  merchant_note text check (merchant_note is null or length(merchant_note) <= 300),
  quoted_at timestamptz,
  order_id uuid references public.w_orders(id) on delete set null,
  ordered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists w_custom_product_requests_customer_shop_created_idx
  on public.w_custom_product_requests(customer_id, shop_id, created_at desc);
create index if not exists w_custom_product_requests_shop_status_created_idx
  on public.w_custom_product_requests(shop_id, status, created_at desc);

alter table public.w_custom_product_requests enable row level security;
revoke all on table public.w_custom_product_requests from anon, authenticated;
grant select on table public.w_custom_product_requests to authenticated;

drop policy if exists w_custom_product_requests_read_participants on public.w_custom_product_requests;
create policy w_custom_product_requests_read_participants
on public.w_custom_product_requests for select to authenticated
using (
  customer_id = (select auth.uid())
  or exists (select 1 from public.w_shops s where s.id = shop_id and s.owner_id = (select auth.uid()))
  or public.w_is_admin()
);

alter table public.w_order_items
  add column if not exists custom_request_id uuid references public.w_custom_product_requests(id) on delete set null;
create unique index if not exists w_order_items_custom_request_once_idx
  on public.w_order_items(custom_request_id) where custom_request_id is not null;

-- Extend merchant visibility to orders containing a custom-request item.
create or replace function public.w_merchant_owns_order(p_order_id uuid)
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.w_order_items oi
    left join public.w_products p on p.id = oi.product_id
    left join public.w_shops product_shop on product_shop.id = p.shop_id
    left join public.w_custom_product_requests cr on cr.id = oi.custom_request_id
    left join public.w_shops request_shop on request_shop.id = cr.shop_id
    where oi.order_id = p_order_id
      and (product_shop.owner_id = auth.uid() or request_shop.owner_id = auth.uid())
  );
$$;

drop policy if exists w_order_items_merchant_read on public.w_order_items;
create policy w_order_items_merchant_read
on public.w_order_items for select to authenticated
using (
  public.w_merchant_owns_product(product_id)
  or exists (
    select 1 from public.w_custom_product_requests cr
    join public.w_shops s on s.id = cr.shop_id
    where cr.id = custom_request_id and s.owner_id = (select auth.uid())
  )
);

create or replace function public.w_customer_create_custom_product_request(
  p_shop_id uuid, p_product_name text, p_details text default null,
  p_quantity integer default 1, p_image_url text default null
) returns uuid
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_owner uuid; v_id uuid;
begin
  if v_uid is null then raise exception 'سجّل الدخول قبل إرسال طلب المنتج'; end if;
  if length(btrim(coalesce(p_product_name,''))) not between 2 and 140 then raise exception 'اسم المنتج غير صحيح'; end if;
  if coalesce(p_quantity,0) not between 1 and 50 then raise exception 'الكمية يجب أن تكون من 1 إلى 50'; end if;
  if length(coalesce(p_details,'')) > 700 then raise exception 'تفاصيل المنتج طويلة أكثر من اللازم'; end if;
  select owner_id into v_owner from public.w_shops where id=p_shop_id and is_active=true;
  if not found or v_owner is null then raise exception 'المحل غير متاح حاليًا'; end if;
  insert into public.w_custom_product_requests(shop_id,customer_id,product_name,details,quantity,image_url)
  values(p_shop_id,v_uid,btrim(p_product_name),nullif(btrim(coalesce(p_details,'')),''),p_quantity,p_image_url)
  returning id into v_id;
  insert into public.w_notifications(recipient_id,title,body,notification_type,data)
  values(v_owner,'طلب منتج جديد',btrim(p_product_name)||' — الكمية: '||p_quantity,'custom_product_request',jsonb_build_object('custom_request_id',v_id,'shop_id',p_shop_id));
  return v_id;
end;
$$;

create or replace function public.w_merchant_respond_custom_product_request(
  p_request_id uuid, p_is_available boolean, p_unit_price numeric default null,
  p_merchant_note text default null
) returns void
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_customer uuid; v_name text; v_shop uuid;
begin
  if v_uid is null then raise exception 'سجّل الدخول أولًا'; end if;
  if p_is_available and (p_unit_price is null or p_unit_price <= 0) then raise exception 'سعر القطعة يجب أن يكون أكبر من صفر'; end if;
  if length(coalesce(p_merchant_note,'')) > 300 then raise exception 'الملاحظة أطول من المسموح'; end if;
  select cr.customer_id,cr.product_name,cr.shop_id into v_customer,v_name,v_shop
  from public.w_custom_product_requests cr
  join public.w_shops s on s.id=cr.shop_id
  where cr.id=p_request_id and s.owner_id=v_uid and cr.status in ('pending','quoted')
  for update of cr;
  if not found then raise exception 'الطلب غير موجود أو لا تملك صلاحية الرد عليه'; end if;
  update public.w_custom_product_requests
  set status=case when p_is_available then 'quoted' else 'unavailable' end,
      quoted_unit_price=case when p_is_available then round(p_unit_price,2) else null end,
      merchant_note=nullif(btrim(coalesce(p_merchant_note,'')),''),
      quoted_at=case when p_is_available then now() else null end,
      updated_at=now()
  where id=p_request_id;
  insert into public.w_notifications(recipient_id,title,body,notification_type,data)
  values(v_customer,case when p_is_available then 'المحل رد على طلب المنتج' else 'المنتج غير متوفر' end,
    case when p_is_available then 'سعر '||v_name||' هو '||round(p_unit_price,2)||' جنيه للقطعة.' else 'المحل أبلغك أن '||v_name||' غير متوفر حاليًا.' end,
    'custom_product_quote',jsonb_build_object('custom_request_id',p_request_id,'shop_id',v_shop));
end;
$$;

create or replace function public.w_customer_decline_custom_product_request(p_request_id uuid)
returns void
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'سجّل الدخول أولًا'; end if;
  update public.w_custom_product_requests
  set status='declined',updated_at=now()
  where id=p_request_id and customer_id=auth.uid() and status='quoted';
  if not found then raise exception 'العرض غير متاح للرفض أو لا يخص حسابك'; end if;
end;
$$;

create or replace function public.w_customer_order_custom_product_request(
  p_request_id uuid, p_address text, p_zone_id uuid
) returns uuid
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_uid uuid := auth.uid(); v_req public.w_custom_product_requests%rowtype;
  v_zone public.w_zones%rowtype; v_order_id uuid; v_subtotal numeric(12,2); v_delivery numeric(12,2);
begin
  if v_uid is null then raise exception 'سجّل الدخول قبل إتمام الطلب'; end if;
  if length(btrim(coalesce(p_address,''))) not between 5 and 500 then raise exception 'عنوان التوصيل غير صحيح'; end if;
  select * into v_req from public.w_custom_product_requests
  where id=p_request_id and customer_id=v_uid and status='quoted' and quoted_unit_price>0
  for update;
  if not found then raise exception 'عرض السعر لم يعد متاحًا أو سبق استخدامه'; end if;
  if not exists(select 1 from public.w_shops where id=v_req.shop_id and is_active=true) then raise exception 'المحل غير متاح حاليًا'; end if;
  select * into v_zone from public.w_zones where id=p_zone_id and is_active=true;
  if not found then raise exception 'اختار منطقة توصيل متاحة'; end if;
  v_subtotal:=round(v_req.quoted_unit_price*v_req.quantity,2);
  v_delivery:=greatest(coalesce(v_zone.delivery_fee,0),0);
  insert into public.w_orders(
    customer_id,zone_id,delivery_address,location,subtotal,base_delivery_fee,
    extra_trip_count,extra_trip_fee,delivery_fee,total,payment_method,payment_status,status
  ) values(
    v_uid,v_zone.id,btrim(p_address),null,v_subtotal,v_delivery,
    0,coalesce(v_zone.extra_trip_fee,0),v_delivery,v_subtotal+v_delivery,'cash','pending','pending'
  ) returning id into v_order_id;
  insert into public.w_order_items(
    order_id,product_id,product_name,unit_price,quantity,line_total,customer_note,selected_options,custom_request_id
  ) values(
    v_order_id,null,v_req.product_name,v_req.quoted_unit_price,v_req.quantity,v_subtotal,
    nullif(concat_ws(E'\n',v_req.details,'طلب منتج بالاسم — عرض سعر وافق عليه العميل'),''),'[]'::jsonb,v_req.id
  );
  update public.w_custom_product_requests
  set status='ordered',order_id=v_order_id,ordered_at=now(),updated_at=now()
  where id=v_req.id;
  insert into public.w_notifications(recipient_id,title,body,notification_type,order_id,data)
  select s.owner_id,'العميل وافق على عرض السعر','تم إنشاء طلب توصيل للمنتج: '||v_req.product_name,
    'custom_product_order',v_order_id,jsonb_build_object('custom_request_id',v_req.id,'shop_id',v_req.shop_id)
  from public.w_shops s where s.id=v_req.shop_id and s.owner_id is not null;
  return v_order_id;
end;
$$;

revoke all on function public.w_customer_create_custom_product_request(uuid,text,text,integer,text) from public, anon;
revoke all on function public.w_merchant_respond_custom_product_request(uuid,boolean,numeric,text) from public, anon;
revoke all on function public.w_customer_decline_custom_product_request(uuid) from public, anon;
revoke all on function public.w_customer_order_custom_product_request(uuid,text,uuid) from public, anon;
grant execute on function public.w_customer_create_custom_product_request(uuid,text,text,integer,text) to authenticated;
grant execute on function public.w_merchant_respond_custom_product_request(uuid,boolean,numeric,text) to authenticated;
grant execute on function public.w_customer_decline_custom_product_request(uuid) to authenticated;
grant execute on function public.w_customer_order_custom_product_request(uuid,text,uuid) to authenticated;

comment on table public.w_custom_product_requests is 'Customer requests for products not listed in a shop menu, with merchant quotes and customer approval.';
comment on column public.w_order_items.custom_request_id is 'Links an order item created from an approved custom product request.';

-- Customer uploads are restricted to their own request-image folder.
drop policy if exists enjaz_media_custom_request_upload on storage.objects;
create policy enjaz_media_custom_request_upload
on storage.objects for insert to authenticated
with check (
  bucket_id = 'enjaz-media'
  and (storage.foldername(name))[1] = 'custom-product-requests'
  and (storage.foldername(name))[2] = (select auth.uid())::text
);
