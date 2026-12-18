-- ENJAZ V65.1 hardening: expose only offers currently within their date range.
-- Applied to Supabase project qqmiyiyspyqwgkrhlsnw on 2026-12-17.
drop policy if exists \"shop offers public approved read\" on public.w_shop_offers;
create policy \"shop offers public approved read\" on public.w_shop_offers
for select using (
  status='approved' and is_active=true
  and (starts_at is null or starts_at <= now())
  and (ends_at is null or ends_at > now())
);
