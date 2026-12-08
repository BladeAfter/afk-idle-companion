ALTER TABLE public.promo_packs DROP CONSTRAINT IF EXISTS promo_packs_price_stars_check;
ALTER TABLE public.promo_packs ADD CONSTRAINT promo_packs_price_stars_check CHECK (price_stars >= 0 AND price_stars <= 100000 AND (price_stars > 0 OR price_ton_nano IS NOT NULL));
INSERT INTO public.promo_packs (id,title,hero_id,price_stars,reference_value,rewards,image_url,starts_at,ends_at,purchase_limit,popup_every_hours,active,price_ton_nano)
VALUES ('goku-adult-lr','Goku Adulto LR Pack','db-goku-adult',0,'5 TON','{"gold":500000,"shards":{"db-goku-adult":50},"potions":{"superior":20},"materials":{"ascension_stone":30,"awakening_stone":10}}','',now(),now()+interval '7 days',1,24,true,5000000000)
ON CONFLICT (id) DO NOTHING;