-- Enjaz: independent delivery price per origin/destination zone pair
create table if not exists public.w_zone_route_prices (
  id uuid primary key default gen_random_uuid(),
  origin_zone_id uuid not null references public.w_zones(id) on delete cascade,
  destination_zone_id uuid not null references public.w_zones(id) on delete cascade,
  price numeric(10,2) not null check (price >= 0),
  is_enabled boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint w_zone_route_prices_pair_unique unique (origin_zone_id,destination_zone_id),
  constraint w_zone_route_prices_distinct_zones check (origin_zone_id <> destination_zone_id)
);
alter table public.w_zone_route_prices enable row level security;
drop policy if exists "Public can read enabled zone route prices" on public.w_zone_route_prices;
create policy "Public can read enabled zone route prices" on public.w_zone_route_prices for select to anon, authenticated using (is_enabled = true);
drop policy if exists "Admins manage zone route prices" on public.w_zone_route_prices;
create policy "Admins manage zone route prices" on public.w_zone_route_prices for all to authenticated
using (exists (select 1 from public.w_profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.w_profiles p where p.id = auth.uid() and p.role = 'admin'));
grant select on public.w_zone_route_prices to anon, authenticated;
grant insert, update, delete on public.w_zone_route_prices to authenticated;
