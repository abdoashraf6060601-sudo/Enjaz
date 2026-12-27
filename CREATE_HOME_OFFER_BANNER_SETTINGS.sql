-- إعدادات شكل صور بانر العروض في الصفحة الرئيسية
create table if not exists public.w_home_offer_banner_settings (
  id text primary key default 'main' check (id = 'main'),
  image_fit text not null default 'cover' check (image_fit in ('cover','contain','fill')),
  position_x integer not null default 50 check (position_x between 0 and 100),
  position_y integer not null default 50 check (position_y between 0 and 100),
  zoom integer not null default 100 check (zoom between 100 and 200),
  image_height integer not null default 125 check (image_height in (90,110,130,155)),
  border_radius integer not null default 0 check (border_radius in (0,8,14,22)),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.w_home_offer_banner_settings enable row level security;
drop policy if exists "Public can read home offer banner settings" on public.w_home_offer_banner_settings;
create policy "Public can read home offer banner settings"
  on public.w_home_offer_banner_settings for select using (true);
drop policy if exists "Admins manage home offer banner settings" on public.w_home_offer_banner_settings;
create policy "Admins manage home offer banner settings"
  on public.w_home_offer_banner_settings for all to authenticated
  using (exists (select 1 from public.w_profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.w_profiles p where p.id = auth.uid() and p.role = 'admin'));
insert into public.w_home_offer_banner_settings (id) values ('main') on conflict (id) do nothing;
