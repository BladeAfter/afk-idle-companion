ALTER TABLE public.promo_packs ADD COLUMN IF NOT EXISTS price_ton_nano bigint CHECK (price_ton_nano IS NULL OR price_ton_nano > 0);
ALTER TABLE public.promo_pack_orders ADD COLUMN IF NOT EXISTS method text NOT NULL DEFAULT 'stars' CHECK (method IN ('stars','ton'));
ALTER TABLE public.promo_pack_orders ADD COLUMN IF NOT EXISTS ton_nano bigint;
UPDATE public.promo_packs SET price_ton_nano = 3000000000 WHERE id = 'astra-exclusive';