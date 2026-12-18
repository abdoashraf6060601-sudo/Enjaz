alter table public.w_shops
  add column if not exists slug text;

update public.w_shops
set slug = 'shop-' || substr(replace(id::text, '-', ''), 1, 8)
where slug is null or btrim(slug) = '';

alter table public.w_shops
  alter column slug set not null;

create unique index if not exists w_shops_slug_lower_uidx
  on public.w_shops (lower(slug));

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.w_shops'::regclass
      and conname = 'w_shops_slug_format_check'
  ) then
    alter table public.w_shops
      add constraint w_shops_slug_format_check
      check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80);
  end if;
end $$;
