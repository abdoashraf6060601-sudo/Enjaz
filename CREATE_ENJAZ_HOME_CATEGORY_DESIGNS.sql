-- Enjaz: selectable homepage category tile design
alter table public.w_home_service_settings add column if not exists category_card_style text not null default 'classic';
alter table public.w_home_service_settings drop constraint if exists w_home_service_settings_category_card_style_check;
alter table public.w_home_service_settings add constraint w_home_service_settings_category_card_style_check check (category_card_style in ('classic','rounded','compact','square'));
