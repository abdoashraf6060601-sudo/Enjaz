-- ENJAZ V107.18: use the InstaPay payment link already supplied for checkout.
-- Run once in Supabase SQL Editor before deploying this full application.

ALTER TABLE public.w_payment_settings
  ADD COLUMN IF NOT EXISTS instapay_link text;

ALTER TABLE public.w_payment_settings
  ALTER COLUMN instapay_link SET DEFAULT 'https://ipn.eg/S/aboody_xxv/instapay/4jLJSB';

INSERT INTO public.w_payment_settings (
  id, recipient_name, instapay_handle, instapay_link, instapay_enabled
) VALUES (
  'main', 'عبدالرحمن', 'aboody_xxv@instapay', 'https://ipn.eg/S/aboody_xxv/instapay/4jLJSB', true
)
ON CONFLICT (id) DO UPDATE
SET instapay_link = CASE
  WHEN NULLIF(BTRIM(public.w_payment_settings.instapay_link), '') IS NULL
    THEN EXCLUDED.instapay_link
  ELSE public.w_payment_settings.instapay_link
END;

UPDATE public.w_payment_settings
SET instapay_link = 'https://ipn.eg/S/aboody_xxv/instapay/4jLJSB'
WHERE id = 'main'
  AND NULLIF(BTRIM(instapay_link), '') IS NULL;
