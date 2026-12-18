-- Enjaz: product sizes/prices and immutable order-line variant snapshots.
-- Safe to run on an existing project; no existing order/payment logic is replaced.
CREATE TABLE IF NOT EXISTS public.w_product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.w_products(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  price numeric(10,2) NOT NULL CHECK (price > 0),
  is_available boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS w_product_variants_product_sort_idx
  ON public.w_product_variants(product_id, sort_order);
ALTER TABLE public.w_product_variants ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.w_product_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.w_product_variants TO authenticated;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='w_product_variants' AND policyname='w_product_variants_public_read') THEN
    CREATE POLICY w_product_variants_public_read ON public.w_product_variants
      FOR SELECT TO anon, authenticated
      USING (
        EXISTS (SELECT 1 FROM public.w_products p JOIN public.w_shops s ON s.id=p.shop_id
                WHERE p.id=product_id AND p.is_available=true AND s.is_active=true)
        OR public.w_is_admin() OR public.w_merchant_owns_product(product_id)
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='w_product_variants' AND policyname='w_product_variants_manage') THEN
    CREATE POLICY w_product_variants_manage ON public.w_product_variants
      FOR ALL TO authenticated
      USING (public.w_is_admin() OR public.w_merchant_owns_product(product_id))
      WITH CHECK (public.w_is_admin() OR public.w_merchant_owns_product(product_id));
  END IF;
END $$;
ALTER TABLE public.w_order_items ADD COLUMN IF NOT EXISTS variant_id uuid NULL;
ALTER TABLE public.w_order_items ADD COLUMN IF NOT EXISTS variant_name text NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='w_order_items_variant_id_fkey') THEN
    ALTER TABLE public.w_order_items ADD CONSTRAINT w_order_items_variant_id_fkey
      FOREIGN KEY (variant_id) REFERENCES public.w_product_variants(id) ON DELETE SET NULL;
  END IF;
END $$;


-- Base order routine prices and snapshots the selected variant. Existing overloads
-- for points, wallet/payment, campaign, coupon and scheduling continue delegating here.
CREATE OR REPLACE FUNCTION public.w_place_order(p_address text, p_location jsonb, p_items jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public','auth','pg_temp'
AS $function$
DECLARE
 v_user uuid:=auth.uid(); v_lng numeric; v_lat numeric;
 v_zone public.w_zones%rowtype; v_item jsonb; v_product public.w_products%rowtype;
 v_variant public.w_product_variants%rowtype; v_order_id uuid;
 v_shop_ids uuid[]:=array[]::uuid[]; v_shop_count integer:=0;
 v_extra_trips integer:=0; v_extra_fee numeric(10,2):=0;
 v_total_delivery_fee numeric(10,2):=0; v_qty integer;
 v_subtotal numeric(10,2):=0; v_unit_price numeric(10,2);
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول قبل الطلب'; END IF;
 IF p_address IS NULL OR length(trim(p_address))<5 OR length(p_address)>500 THEN RAISE EXCEPTION 'عنوان التوصيل غير صحيح'; END IF;
 IF coalesce(jsonb_typeof(p_location),'')<>'object' OR coalesce(p_location->>'type','')<>'Point' OR coalesce(jsonb_typeof(p_location->'coordinates'),'')<>'array' OR coalesce(jsonb_array_length(p_location->'coordinates'),0)<>2 THEN RAISE EXCEPTION 'موقع التوصيل غير صحيح'; END IF;
 v_lng:=(p_location->'coordinates'->>0)::numeric; v_lat:=(p_location->'coordinates'->>1)::numeric;
 IF v_lng < -180 OR v_lng > 180 OR v_lat < -90 OR v_lat > 90 THEN RAISE EXCEPTION 'إحداثيات الموقع غير صحيحة'; END IF;
 IF coalesce(jsonb_typeof(p_items),'')<>'array' OR coalesce(jsonb_array_length(p_items),0)<1 OR coalesce(jsonb_array_length(p_items),0)>50 THEN RAISE EXCEPTION 'السلة غير صحيحة'; END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  IF coalesce(jsonb_typeof(v_item->'quantity'),'')<>'number' THEN RAISE EXCEPTION 'كمية المنتج غير صحيحة'; END IF;
  v_qty:=(v_item->>'quantity')::integer;
  IF v_qty<1 OR v_qty>50 THEN RAISE EXCEPTION 'كمية المنتج يجب أن تكون بين 1 و50'; END IF;
  SELECT p.* INTO v_product FROM public.w_products p JOIN public.w_shops s ON s.id=p.shop_id AND s.is_active=true WHERE p.id=(v_item->>'product_id')::uuid AND p.is_available=true FOR SHARE OF p;
  IF NOT FOUND THEN RAISE EXCEPTION 'أحد المنتجات لم يعد متاحًا'; END IF;
  v_unit_price:=v_product.price;
  IF nullif(v_item->>'variant_id','') IS NOT NULL THEN
   SELECT * INTO v_variant FROM public.w_product_variants WHERE id=(v_item->>'variant_id')::uuid AND product_id=v_product.id AND is_available=true FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'الحجم المختار لم يعد متاحًا لهذا المنتج'; END IF;
   v_unit_price:=v_variant.price;
  END IF;
  IF v_unit_price<=0 THEN RAISE EXCEPTION 'سعر أحد المنتجات غير صالح'; END IF;
  IF NOT (v_product.shop_id=ANY(v_shop_ids)) THEN v_shop_ids:=array_append(v_shop_ids,v_product.shop_id); END IF;
  v_subtotal:=v_subtotal+(v_unit_price*v_qty);
 END LOOP;
 SELECT z.* INTO v_zone FROM public.w_zones z WHERE z.is_active=true AND public.w_geojson_contains_point(z.geojson,v_lng,v_lat) ORDER BY z.created_at ASC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'العنوان خارج مناطق التوصيل حاليًا'; END IF;
 v_shop_count:=cardinality(v_shop_ids); v_extra_trips:=greatest(v_shop_count-1,0); v_extra_fee:=coalesce(v_zone.extra_trip_fee,0);
 v_total_delivery_fee:=v_zone.delivery_fee+(v_extra_trips*v_extra_fee);
 INSERT INTO public.w_orders(customer_id,zone_id,delivery_address,location,subtotal,base_delivery_fee,extra_trip_count,extra_trip_fee,delivery_fee,total,payment_method,payment_status,status)
 VALUES(v_user,v_zone.id,trim(p_address),p_location,v_subtotal,v_zone.delivery_fee,v_extra_trips,v_extra_fee,v_total_delivery_fee,v_subtotal+v_total_delivery_fee,'cash','pending','pending') RETURNING id INTO v_order_id;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  v_qty:=(v_item->>'quantity')::integer;
  SELECT p.* INTO v_product FROM public.w_products p WHERE p.id=(v_item->>'product_id')::uuid AND p.is_available=true;
  v_unit_price:=v_product.price; v_variant:=NULL;
  IF nullif(v_item->>'variant_id','') IS NOT NULL THEN
   SELECT * INTO v_variant FROM public.w_product_variants WHERE id=(v_item->>'variant_id')::uuid AND product_id=v_product.id AND is_available=true;
   IF NOT FOUND THEN RAISE EXCEPTION 'الحجم المختار لم يعد متاحًا لهذا المنتج'; END IF;
   v_unit_price:=v_variant.price;
  END IF;
  INSERT INTO public.w_order_items(order_id,product_id,product_name,unit_price,quantity,line_total,variant_id,variant_name)
  VALUES(v_order_id,v_product.id,v_product.name,v_unit_price,v_qty,v_unit_price*v_qty,v_variant.id,v_variant.name);
 END LOOP;
 RETURN v_order_id;
END;
$function$;

-- Variant-aware coupon preview. Existing coupon eligibility and usage rules are retained.
CREATE OR REPLACE FUNCTION public.w_preview_coupon(p_code text, p_items jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public','auth','pg_temp'
AS $function$
DECLARE
 v_user uuid:=auth.uid(); c public.w_coupons%rowtype; it jsonb;
 p public.w_products%rowtype; v_variant public.w_product_variants%rowtype;
 v_qty integer; v_unit_price numeric(12,2);
 v_subtotal numeric(12,2):=0; v_eligible numeric(12,2):=0; v_discount numeric(12,2):=0;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'سجّل الدخول لاستخدام الكوبون'; END IF;
 IF p_code IS NULL OR length(trim(p_code))<3 OR length(trim(p_code))>40 THEN RAISE EXCEPTION 'اكتب كود كوبون صحيح'; END IF;
 IF jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)<1 OR jsonb_array_length(p_items)>50 THEN RAISE EXCEPTION 'السلة غير صحيحة'; END IF;
 SELECT * INTO c FROM public.w_coupons WHERE lower(code)=lower(trim(p_code)) AND is_active=true;
 IF NOT FOUND THEN RAISE EXCEPTION 'الكوبون غير موجود أو غير مفعّل'; END IF;
 IF c.starts_at IS NOT NULL AND c.starts_at>now() THEN RAISE EXCEPTION 'الكوبون لم يبدأ بعد'; END IF;
 IF c.ends_at IS NOT NULL AND c.ends_at<=now() THEN RAISE EXCEPTION 'انتهت صلاحية الكوبون'; END IF;
 IF c.usage_limit IS NOT NULL AND c.used_count>=c.usage_limit THEN RAISE EXCEPTION 'تم الوصول للحد الأقصى لاستخدام الكوبون'; END IF;
 IF c.per_customer_limit IS NOT NULL AND (SELECT count(*) FROM public.w_coupon_usages u WHERE u.coupon_id=c.id AND u.customer_id=v_user)>=c.per_customer_limit THEN RAISE EXCEPTION 'استخدمت هذا الكوبون الحد المسموح لحسابك'; END IF;
 FOR it IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  IF coalesce(jsonb_typeof(it->'quantity'),'')<>'number' THEN RAISE EXCEPTION 'كمية أحد المنتجات غير صحيحة'; END IF;
  v_qty:=(it->>'quantity')::integer;
  IF v_qty<1 OR v_qty>50 THEN RAISE EXCEPTION 'كمية المنتج يجب أن تكون بين 1 و50'; END IF;
  SELECT pr.* INTO p FROM public.w_products pr JOIN public.w_shops s ON s.id=pr.shop_id AND s.is_active=true WHERE pr.id=(it->>'product_id')::uuid AND pr.is_available=true;
  IF NOT FOUND THEN RAISE EXCEPTION 'أحد المنتجات لم يعد متاحًا'; END IF;
  v_unit_price:=p.price; v_variant:=NULL;
  IF nullif(it->>'variant_id','') IS NOT NULL THEN
   SELECT * INTO v_variant FROM public.w_product_variants WHERE id=(it->>'variant_id')::uuid AND product_id=p.id AND is_available=true;
   IF NOT FOUND THEN RAISE EXCEPTION 'الحجم المختار لم يعد متاحًا لهذا المنتج'; END IF;
   v_unit_price:=v_variant.price;
  END IF;
  v_subtotal:=v_subtotal+v_unit_price*v_qty;
  IF c.shop_id IS NULL OR p.shop_id=c.shop_id THEN v_eligible:=v_eligible+v_unit_price*v_qty; END IF;
 END LOOP;
 IF v_subtotal<c.min_order_amount THEN RAISE EXCEPTION 'الحد الأدنى للطلب لاستخدام الكوبون هو % جنيه',c.min_order_amount; END IF;
 IF v_eligible<=0 THEN RAISE EXCEPTION 'الكوبون لا ينطبق على منتجات السلة'; END IF;
 IF c.discount_type='percentage' THEN v_discount:=round(v_eligible*c.discount_value/100,2); ELSE v_discount:=least(v_eligible,c.discount_value); END IF;
 IF c.max_discount IS NOT NULL THEN v_discount:=least(v_discount,c.max_discount); END IF;
 v_discount:=least(v_discount,v_eligible);
 RETURN jsonb_build_object('coupon_id',c.id,'code',c.code,'discount_type',c.discount_type,'discount_amount',v_discount,'eligible_subtotal',v_eligible,'cart_subtotal',v_subtotal);
END;
$function$;
