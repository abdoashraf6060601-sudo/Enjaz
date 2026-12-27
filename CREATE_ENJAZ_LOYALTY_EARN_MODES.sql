-- Enjaz: configurable loyalty earning methods
alter table public.w_loyalty_settings
  add column if not exists earn_mode text not null default 'subtotal_amount',
  add column if not exists fixed_order_points integer not null default 0;
alter table public.w_loyalty_settings drop constraint if exists w_loyalty_settings_earn_mode_check;
alter table public.w_loyalty_settings add constraint w_loyalty_settings_earn_mode_check check (earn_mode in ('subtotal_amount','total_amount','fixed_order'));
alter table public.w_loyalty_settings drop constraint if exists w_loyalty_settings_fixed_order_points_check;
alter table public.w_loyalty_settings add constraint w_loyalty_settings_fixed_order_points_check check (fixed_order_points >= 0);

create or replace function public.w_loyalty_award_on_delivery()
returns trigger language plpgsql security definer set search_path = public, auth, pg_temp as $function$
declare
  v_enabled boolean; v_earn_enabled boolean; v_points numeric; v_amount_unit numeric;
  v_mode text; v_fixed_points integer; v_basis numeric; v_award integer; v_is_anonymous boolean := false;
begin
  select coalesce(u.is_anonymous,false) into v_is_anonymous from auth.users u where u.id = new.customer_id;
  if coalesce(v_is_anonymous,false) then return new; end if;
  if new.status <> 'delivered' then return new; end if;
  if not (new.payment_method in ('cash','wallet') or (new.payment_method in ('instapay','vodafone_cash','orange_cash','etisalat_cash','we_pay') and new.payment_status='paid')) then return new; end if;
  select is_enabled, earn_enabled, earn_points, earn_amount_unit, coalesce(earn_mode,'subtotal_amount'), coalesce(fixed_order_points,0)
    into v_enabled, v_earn_enabled, v_points, v_amount_unit, v_mode, v_fixed_points
  from public.w_loyalty_settings where id=1;
  if not coalesce(v_enabled,false) or not coalesce(v_earn_enabled,false) then return new; end if;
  if v_mode = 'fixed_order' then
    v_award := greatest(coalesce(v_fixed_points,0),0);
  else
    if v_mode = 'total_amount' then v_basis := greatest(coalesce(new.total,0),0);
    else v_basis := greatest(coalesce(new.subtotal,0),0); end if;
    if coalesce(v_points,0) <= 0 or coalesce(v_amount_unit,0) <= 0 then return new; end if;
    v_award := floor(v_basis / v_amount_unit * v_points)::integer;
  end if;
  if v_award > 0 then
    insert into public.w_loyalty_ledger(user_id,points_delta,entry_type,reason,order_id)
    values(new.customer_id,v_award,'earn','نقاط طلب مكتمل',new.id)
    on conflict (order_id,entry_type) where order_id is not null and entry_type='earn' do nothing;
  end if;
  return new;
end; $function$;
