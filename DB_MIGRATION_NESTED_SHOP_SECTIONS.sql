-- ENJAZ: real parent/child shop sections.
-- Safe to run more than once. This preserves existing products and section IDs.

ALTER TABLE public.w_shop_categories
  ADD COLUMN IF NOT EXISTS parent_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'w_shop_categories_parent_same_shop_fkey'
      AND conrelid = 'public.w_shop_categories'::regclass
  ) THEN
    ALTER TABLE public.w_shop_categories
      ADD CONSTRAINT w_shop_categories_parent_same_shop_fkey
      FOREIGN KEY (parent_id, shop_id)
      REFERENCES public.w_shop_categories(id, shop_id)
      ON DELETE CASCADE;
  END IF;
END $$;

DO $$
DECLARE
  v_shop uuid;
  v_parent uuid;
  v_old text;
  v_new text;
  v_pair text[];
BEGIN
  -- Convert the existing "main › sub" rows into true parent links.
  UPDATE public.w_shop_categories c
     SET parent_id = p.id
    FROM public.w_shop_categories p
   WHERE c.shop_id = 'ec82382b-a811-4a24-9dcf-09d70cb9ec9a'::uuid
     AND p.shop_id = c.shop_id
     AND c.parent_id IS NULL
     AND position(' › ' in c.name) > 0
     AND p.parent_id IS NULL
     AND p.name = split_part(c.name, ' › ', 1);

  -- Group the existing Qormosha menu without losing any products.
  v_shop := '89f7263a-4d7f-47bf-b671-d4229e58373b'::uuid;
  INSERT INTO public.w_shop_categories(shop_id,name,parent_id,sort_order)
  SELECT v_shop, x.name, NULL,
         COALESCE((SELECT max(sort_order)+1 FROM public.w_shop_categories WHERE shop_id=v_shop),0) + x.ord
    FROM (VALUES ('برجر وفراخ',1),('وجبات',2),('إضافات',3)) AS x(name,ord)
  ON CONFLICT (shop_id,name) DO NOTHING;

  FOR v_pair IN
    SELECT ARRAY['كريبات مكس','كريبات'] UNION ALL
    SELECT ARRAY['كريب حلو','كريبات'] UNION ALL
    SELECT ARRAY['برجر لحمه','برجر وفراخ'] UNION ALL
    SELECT ARRAY['قرمشه بروست','برجر وفراخ'] UNION ALL
    SELECT ARRAY['فرايد تشيكن','برجر وفراخ'] UNION ALL
    SELECT ARRAY['استربس','برجر وفراخ'] UNION ALL
    SELECT ARRAY['وجبات الاطفال','وجبات'] UNION ALL
    SELECT ARRAY['الريزو','وجبات'] UNION ALL
    SELECT ARRAY['البطاطس والاضافات','إضافات'] UNION ALL
    SELECT ARRAY['الصوصات','إضافات']
  LOOP
    v_old := v_pair[1];
    SELECT id INTO v_parent
      FROM public.w_shop_categories
     WHERE shop_id=v_shop AND name=v_pair[2] AND parent_id IS NULL
     LIMIT 1;
    IF v_parent IS NOT NULL THEN
      v_new := v_pair[2] || ' › ' || v_old;
      UPDATE public.w_products SET category=v_new
       WHERE shop_id=v_shop AND category=v_old;
      UPDATE public.w_shop_categories SET name=v_new,parent_id=v_parent
       WHERE shop_id=v_shop AND name=v_old AND parent_id IS NULL;
    END IF;
  END LOOP;

  UPDATE public.w_shop_categories
     SET sort_order = CASE name
       WHEN 'غير مصنف' THEN 0
       WHEN 'كريبات' THEN 10
       WHEN 'السندوتشات' THEN 20
       WHEN 'المكرونات' THEN 30
       WHEN 'برجر وفراخ' THEN 40
       WHEN 'وجبات' THEN 50
       WHEN 'إضافات' THEN 60
       WHEN 'المشروبات' THEN 70
       WHEN 'عروض' THEN 80
       ELSE sort_order
     END
   WHERE shop_id=v_shop AND parent_id IS NULL;
END $$;

NOTIFY pgrst, 'reload schema';
