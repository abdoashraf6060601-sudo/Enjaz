-- ENJAZ V65: Restaurant offers system
-- Applied successfully to Supabase project qqmiyiyspyqwgkrhlsnw on 2026-12-17.
-- This file is retained for deployment/audit reference. Do not re-run on the same DB unless reviewed.

create table if not exists public.w_shop_offers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.w_shops(id) on delete cascade,
  product_id uuid null references public.w_products(id) on delete set null,
  title text,
  description text,
  image_url text,
  discount_type text check (discount_type in ('percent','amount')),
  discount_value numeric(10,2),
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  is_active boolean not null default true,
  admin_note text,
  rejection_reason text,
  submitted_by uuid references auth.users(id) on delete set null default auth.uid(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint w_shop_offers_discount_valid check (discount_value is null or discount_value > 0),
  constraint w_shop_offers_percent_valid check (discount_type <> 'percent' or discount_value is null or discount_value <= 100),
  constraint w_shop_offers_dates_valid check (starts_at is null or ends_at is null or ends_at > starts_at)
);
create index if not exists w_shop_offers_shop_idx on public.w_shop_offers(shop_id, created_at desc);
create index if not exists w_shop_offers_public_idx on public.w_shop_offers(status, is_active, starts_at, ends_at);
alter table public.w_shop_offers enable row level security;

drop policy if exists "shop offers public approved read" on public.w_shop_offers;
create policy "shop offers public approved read" on public.w_shop_offers for select using (
  status='approved' and is_active=true and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
);
drop policy if exists "shop offers owner read" on public.w_shop_offers;
create policy "shop offers owner read" on public.w_shop_offers for select to authenticated using (
  exists(select 1 from public.w_shops s where s.id=shop_id and s.owner_id=auth.uid())
);
drop policy if exists "shop offers admin read" on public.w_shop_offers;
create policy "shop offers admin read" on public.w_shop_offers for select to authenticated using (public.w_is_admin());
drop policy if exists "shop offers owner insert" on public.w_shop_offers;
create policy "shop offers owner insert" on public.w_shop_offers for insert to authenticated with check (
  submitted_by=auth.uid() and status='pending' and reviewed_by is null and reviewed_at is null
  and exists(select 1 from public.w_shops s where s.id=shop_id and s.owner_id=auth.uid())
);
drop policy if exists "shop offers owner update" on public.w_shop_offers;
create policy "shop offers owner update" on public.w_shop_offers for update to authenticated using (
  exists(select 1 from public.w_shops s where s.id=shop_id and s.owner_id=auth.uid())
) with check (exists(select 1 from public.w_shops s where s.id=shop_id and s.owner_id=auth.uid()));
drop policy if exists "shop offers owner delete" on public.w_shop_offers;
create policy "shop offers owner delete" on public.w_shop_offers for delete to authenticated using (
  exists(select 1 from public.w_shops s where s.id=shop_id and s.owner_id=auth.uid())
);
drop policy if exists "shop offers admin all" on public.w_shop_offers;
create policy "shop offers admin all" on public.w_shop_offers for all to authenticated using (public.w_is_admin()) with check (public.w_is_admin());

create or replace function public.w_shop_offer_guard()
returns trigger language plpgsql security definer set search_path=public,auth as $$
declare content_changed boolean;
begin
  new.updated_at := now();
  if new.product_id is not null and not exists (select 1 from public.w_products p where p.id=new.product_id and p.shop_id=new.shop_id) then
    raise exception 'The selected product must belong to the same shop as the offer';
  end if;
  if auth.uid() is not null and not public.w_is_admin() then
    if tg_op='INSERT' then
      new.status := 'pending'; new.reviewed_by := null; new.reviewed_at := null;
      new.rejection_reason := null; new.admin_note := null; new.submitted_by := auth.uid();
    else
      if new.shop_id <> old.shop_id then raise exception 'Shop offer cannot be moved to another shop'; end if;
      content_changed := (new.product_id,new.title,new.description,new.image_url,new.discount_type,new.discount_value,new.starts_at,new.ends_at)
        is distinct from (old.product_id,old.title,old.description,old.image_url,old.discount_type,old.discount_value,old.starts_at,old.ends_at);
      new.submitted_by := old.submitted_by; new.admin_note := old.admin_note; new.rejection_reason := old.rejection_reason;
      if content_changed then
        new.status := 'pending'; new.reviewed_by := null; new.reviewed_at := null; new.rejection_reason := null;
      else
        new.status := old.status; new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_w_shop_offer_guard on public.w_shop_offers;
create trigger trg_w_shop_offer_guard before insert or update on public.w_shop_offers for each row execute function public.w_shop_offer_guard();
revoke all on function public.w_shop_offer_guard() from public, anon, authenticated;
