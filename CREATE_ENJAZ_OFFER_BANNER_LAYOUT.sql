-- Enjaz: offers banner width and placement controls
alter table public.w_home_offer_banner_settings
  add column if not exists width_percent integer not null default 100,
  add column if not exists placement text not null default 'after_hero';
alter table public.w_home_offer_banner_settings drop constraint if exists w_home_offer_banner_settings_width_percent_check;
alter table public.w_home_offer_banner_settings add constraint w_home_offer_banner_settings_width_percent_check check (width_percent between 60 and 100);
alter table public.w_home_offer_banner_settings drop constraint if exists w_home_offer_banner_settings_placement_check;
alter table public.w_home_offer_banner_settings add constraint w_home_offer_banner_settings_placement_check check (placement in ('after_hero','after_categories','after_services'));
insert into public.w_home_offer_banner_settings (id,width_percent,placement) values ('main',100,'after_hero') on conflict (id) do nothing;
