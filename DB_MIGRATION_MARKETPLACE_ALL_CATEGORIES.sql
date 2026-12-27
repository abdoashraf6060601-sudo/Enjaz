-- ENJAZ: extend the independent product catalog to every home category
-- and store admin-curated recommended shops for each catalog product.

alter table public.w_marketplace_products
  drop constraint if exists w_marketplace_products_category_check;

alter table public.w_marketplace_products
  alter column category set not null;

create index if not exists w_marketplace_products_category_active_name_idx
  on public.w_marketplace_products(category, is_active, name);

create table if not exists public.w_marketplace_product_shops (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.w_marketplace_products(id) on delete cascade,
  shop_id uuid not null references public.w_shops(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(product_id, shop_id)
);

create index if not exists w_marketplace_product_shops_product_idx
  on public.w_marketplace_product_shops(product_id);
create index if not exists w_marketplace_product_shops_shop_idx
  on public.w_marketplace_product_shops(shop_id);

alter table public.w_marketplace_product_shops enable row level security;

drop policy if exists "Public can read recommended shops for active catalog products"
  on public.w_marketplace_product_shops;
create policy "Public can read recommended shops for active catalog products"
  on public.w_marketplace_product_shops for select
  using (exists (
    select 1 from public.w_marketplace_products p
    where p.id = product_id and p.is_active = true
  ));

drop policy if exists "Admins manage marketplace product shop recommendations"
  on public.w_marketplace_product_shops;
create policy "Admins manage marketplace product shop recommendations"
  on public.w_marketplace_product_shops for all to authenticated
  using (exists (
    select 1 from public.w_profiles p
    where p.id = auth.uid() and p.role = 'admin'
  ))
  with check (exists (
    select 1 from public.w_profiles p
    where p.id = auth.uid() and p.role = 'admin'
  ));

grant select on public.w_marketplace_product_shops to anon, authenticated;
grant insert, update, delete on public.w_marketplace_product_shops to authenticated;

comment on table public.w_marketplace_product_shops is
  'Admin-selected recommended shops shown to customers for each marketplace catalog product.';
