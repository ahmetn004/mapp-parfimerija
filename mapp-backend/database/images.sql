-- =====================================================
-- DEKANTCE - images.sql  (pokreni TREĆI, poslije uploada slika)
-- Povezuje slike iz Storage bucketa product-images s parfemima.
-- =====================================================
--
-- 1. U Supabase Storage, bucket product-images (pravi ga schema.sql), uploaduj:
--      naslovne/<slug>.jpg         jedna naslovna slika po parfemu
--      galerija/<slug>-1.jpg, galerija/<slug>-2.jpg, ...   dodatne slike (opcionalno)
--    Ekstenzija može biti .jpg, .jpeg, .png ili .webp, najviše 5 MB.
--    Primjer: naslovne/dior-sauvage-edp.jpeg, galerija/dior-sauvage-edp-1.jpg
-- 2. Ako je ovo drugi Supabase projekat, promijeni adresu u oba "base" reda ispod.
-- 3. Pokreni cijeli fajl. Sigurno je pokrenuti ga ponovo:
--      - parfem bez naslovne slike u naslovne/ zadržava staru sliku;
--      - slika koja je već u galeriji se ne dodaje drugi put.
--
-- Slike se mogu dodati i bez SQL-a, u aplikaciji: Admin → Parfemi → fotografije.
-- Fajl se ne briše SQL-om (delete iz storage.objects ostavlja fajl), nego u dashboardu.

-- Naslovne slike
with cfg as (
  select 'https://kocrhkidghlxvmurddba.supabase.co/storage/v1/object/public/product-images/'
         as base
)
update public.products p
set main_image_url = cfg.base || o.name
from storage.objects o, cfg
where o.bucket_id = 'product-images'
  and o.name ~* ('^naslovne/' || p.slug || '\.(jpe?g|png|webp)$');

-- Galerija: broj u imenu fajla određuje redoslijed
with cfg as (
  select 'https://kocrhkidghlxvmurddba.supabase.co/storage/v1/object/public/product-images/'
         as base
)
insert into public.product_images (product_id, image_url, storage_path, sort_order)
select p.id,
       cfg.base || o.name,
       o.name,
       substring(o.name from '-([0-9]+)\.[A-Za-z]+$')::int
from storage.objects o
join public.products p
  on o.name ~* ('^galerija/' || p.slug || '-[0-9]+\.(jpe?g|png|webp)$')
cross join cfg
where o.bucket_id = 'product-images'
  and not exists (
    select 1 from public.product_images i where i.storage_path = o.name
  );

-- Provjera: svaki parfem, njegova naslovna slika i broj slika u galeriji
select p.slug,
       p.main_image_url,
       count(i.id) as galerija
from public.products p
left join public.product_images i on i.product_id = p.id
group by p.slug, p.main_image_url
order by p.slug;
