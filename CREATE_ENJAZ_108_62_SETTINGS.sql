-- ENJAZ 108.62: homepage hero visibility and restaurant product-card style
alter table public.w_home_service_settings
  add column if not exists hero_enabled boolean not null default true,
  add column if not exists product_card_style text not null default 'classic';

alter table public.w_home_service_settings
  drop constraint if exists w_home_service_settings_product_card_style_check;
alter table public.w_home_service_settings
  add constraint w_home_service_settings_product_card_style_check
  check (product_card_style in ('classic','visual','compact'));

insert into public.w_home_service_settings (id, hero_enabled, product_card_style)
values ('main', true, 'classic')
on conflict (id) do nothing;

-- Independent catalog for supermarket and bakery products (no shop records required).
create table if not exists public.w_marketplace_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 140),
  category text not null check (category in ('سوبر ماركت','مخابز')),
  price numeric(10,2) check (price is null or price >= 0),
  image_url text,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists w_marketplace_products_category_active_idx
  on public.w_marketplace_products(category, is_active, name);
alter table public.w_marketplace_products enable row level security;
drop policy if exists "Public can read active marketplace products" on public.w_marketplace_products;
create policy "Public can read active marketplace products"
  on public.w_marketplace_products for select using (is_active = true);
drop policy if exists "Admins manage marketplace products" on public.w_marketplace_products;
create policy "Admins manage marketplace products"
  on public.w_marketplace_products for all to authenticated
  using (exists (select 1 from public.w_profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.w_profiles p where p.id = auth.uid() and p.role = 'admin'));

grant select on public.w_marketplace_products to anon, authenticated;
grant insert, update, delete on public.w_marketplace_products to authenticated;
