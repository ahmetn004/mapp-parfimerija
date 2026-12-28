# API mapa: Dekantce aplikacija ↔ `mapp-backend`

Faza 1, analiza, 23. 12. 2026. Izvor istine je kod u `mapp-backend` (`src/routes`, `src/validators/schemas.js`, `src/services/api.js`) i `mapp-backend/database/schema.sql`.

> **Stanje nakon Faze 6:** aplikacija je u `mapp-frontend/src` i koristi rute iz ove mape preko `src/api/`. U backendu su, uz izričito odobrenje, promijenjena četiri fajla:
> - `src/config/supabase.js` i `src/services/api.js`: prijava i obnova tokena koriste nov Supabase klijent za svaki poziv (ranije je `refreshSession` na dijeljenom service klijentu slao sve kasnije upite kao taj korisnik).
> - `src/routes/commerce.js`: parametri ruta za favorite i stavke korpe više ne traže `id` (`.pick({})`).
> - `src/middleware/errorHandler.js`: za greške 500 u terminal se upisuje originalna greška.
>
> Bucket `product-images` u Supabase Storageu je napravio vlasnik projekta. Šema baze nije mijenjana.

---

## 1. Opšte

| Stavka | Vrijednost |
|---|---|
| Osnovna adresa | `http://<host>:3000/api` |
| Format uspjeha | `{ "success": true, "data": <rezultat> }` |
| Format greške | `{ "success": false, "message": "…", "errors"?: [{ "path": "limit", "message": "…" }] }` (`errors` postoji samo kod greške validacije) |
| Body | JSON, najviše **1 MB** (`express.json({ limit: '1mb' })`); upload slika je `multipart/form-data` |
| Validacija | Zod za `body`, `query` i `params`. Nepoznata polja se tiho uklanjaju (nema `strict`). |
| Paginacija | `?page=1&limit=12`, `limit` najviše **50**. Odgovor: `{ items: [...], pagination: { page, limit, total, pages } }` |
| CORS | `app.use(cors())` bez opcija → `Access-Control-Allow-Origin: *`. Varijabla `CORS_ORIGIN` postoji u `.env`, ali je kod ne koristi. Web pregled **nije blokiran** (provjereno preflightom). |
| Novac | Svi iznosi su **cijeli brojevi u „centima"** (`*_cents`). `orders.currency` ima podrazumijevanu vrijednost **`'EUR'`**. Vidi odjeljak 11, pitanje 2. |
| Plaćanje | Samo pouzećem: `payment_method = 'cash_on_delivery'` |

### HTTP kodovi grešaka (`errorHandler.js`)

| Kod | Kada |
|---|---|
| 400 | `Validation failed` (Zod); Postgres `23502`/`23514`/`22P02` („The submitted data is invalid"); `CART_EMPTY`, `INVALID_SHIPPING`, `INVALID_COUPON`; slika veća od 5 MB ili pogrešnog tipa; nedostaje fajl |
| 401 | `Authentication required` (nema `Bearer` tokena); `Invalid or expired token`; `Invalid email or password`; `Invalid or expired refresh token` |
| 403 | `Administrator access required` |
| 404 | `Resource not found`, `Route not found`, `User profile not found`, `Address not found`, `Invalid coupon` |
| 409 | Duplikat (`23505`); konflikt stranog ključa (`23503`); `ITEM_UNAVAILABLE`, `INSUFFICIENT_STOCK`, `Insufficient stock`, `Product variant is unavailable`; nedozvoljen prelaz statusa; `Order status changed concurrently`; otkazivanje koje nije dozvoljeno |
| 500 | `Internal server error` |

Poruke iz funkcije `create_order_from_cart` stižu **na bosanskom** (npr. „Korpa je prazna", „Nema dovoljno zaliha za …"). Ostale poruke backenda su **na engleskom**, pa ih aplikacija treba prevesti prema HTTP kodu ili poznatom tekstu.

---

## 2. Prijava i uloge

- Prijava ide **isključivo preko backenda**. Klijent ne razgovara sa Supabase direktno i ne treba mu ni anon ključ.
- `POST /api/auth/login` → `{ access_token, refresh_token, profile }`. `access_token` je Supabase JWT, a šalje se kao `Authorization: Bearer <access_token>`.
- Odgovor **ne sadrži `expires_in`/`expires_at`**. Rok važenja se čita iz polja `exp` u JWT-u ili se token obnavlja nakon odgovora 401.
- `POST /api/auth/refresh` `{ refresh_token }` → `{ access_token, refresh_token }`. Refresh token se rotira, pa treba sačuvati **novi**.
- `POST /api/auth/logout` (Bearer) poništava trenutnu sesiju (`admin.signOut(token, 'local')`).
- Backend prepoznaje admina tako da za svaki zahtjev provjeri token (`auth.getUser`), učita red iz `profiles` i provjeri **`profiles.role === 'admin'`** (`middleware/authorize.js`). Uloge su `customer` i `admin`. Admin se postavlja ručno u bazi, a ruta za to ne postoji.
- Registracija (`POST /api/auth/register`) pravi korisnika s već potvrđenim e-mailom (`email_confirm: true`) i **ne vraća tokene**. Nakon nje treba pozvati login.
- `POST /api/auth/forgot-password` šalje Supabase e-mail za reset. **Ne postoji ruta za postavljanje nove lozinke**, a link iz e-maila vodi na podrazumijevanu Supabase stranicu.

---

## 3. Sve rute

Oznake: **J** = javno, **A** = potreban Bearer token, **A?** = token nije obavezan, **ADM** = token i `role = 'admin'`.

### 3.1 Zdravlje i autentifikacija

| Metoda | Putanja | Pristup | Ulaz | Odgovor (`data`) |
|---|---|---|---|---|
| GET | `/api/health` | J | — | `{ status: "ok" }` |
| POST | `/api/auth/register` | J | `{ email, password (min 8), full_name (1–120), phone? (≤40) }` | `201 { id, email }` · 409 ako e-mail postoji |
| POST | `/api/auth/login` | J | `{ email, password }` | `{ access_token, refresh_token, profile }` · 401 |
| POST | `/api/auth/logout` | A | — | `{ message: "Logged out" }` |
| POST | `/api/auth/refresh` | J | `{ refresh_token }` | `{ access_token, refresh_token }` · 401 |
| POST | `/api/auth/forgot-password` | J | `{ email }` | `{ message }` |
| GET | `/api/auth/me` | A | — | profil + `email` (vidi `Profile`) |

### 3.2 Profil i adrese

| Metoda | Putanja | Pristup | Ulaz | Odgovor |
|---|---|---|---|---|
| GET | `/api/profile` | A | — | `Profile` |
| PATCH | `/api/profile` | A | bar jedno od `{ full_name?, phone?, avatar_url? (URL) }` | `Profile` |
| GET | `/api/addresses` | A | — | `Address[]` (podrazumijevana prva) |
| POST | `/api/addresses` | A | `AddressInput` | `201 Address` |
| PUT | `/api/addresses/:id` | A | `AddressInput` (puna zamjena) | `Address` |
| PATCH | `/api/addresses/:id/default` | A | — | `Address` |
| DELETE | `/api/addresses/:id` | A | — | `{ id }` |

`AddressInput`: `recipient_name` (obavezno), `phone?`, `address_line1` (obavezno), `address_line2?`, `city` (obavezno), `region?`, `postal_code?`, `country` (podrazumijevano „Bosna i Hercegovina"), `is_default?`.

### 3.3 Katalog (javno)

| Metoda | Putanja | Pristup | Ulaz | Odgovor |
|---|---|---|---|---|
| GET | `/api/brands` | J | — | `Brand[]` (aktivni, po imenu) |
| GET | `/api/brands/:slug` | J | — | `Brand` · 404 |
| GET | `/api/categories` | J | — | `Category[]` (aktivne) |
| GET | `/api/products` | J | query, vidi ispod | `{ items: ProductListItem[], pagination }` |
| GET | `/api/products/:idOrSlug` | J | UUID ili slug | `ProductDetail` · 404 (i za neaktivne) |
| GET | `/api/products/:idOrSlug/reviews` | J | `page`, `limit` | `{ items: Review[], pagination }` (samo odobrene) |

Query za `GET /api/products`:

| Parametar | Vrijednosti | Napomena |
|---|---|---|
| `page`, `limit` | int, `limit ≤ 50` (podrazumijevano 12) | |
| `search` | tekst | `ILIKE` **samo po `name`** (ne po brendu ni notama) |
| `brand` | slug brenda | |
| `category` | slug kategorije | `men`, `women`, `unisex`, `designer`, `niche`, `arabic` |
| `gender` | `men` \| `women` \| `unisex` | |
| `fragrance_family` | tekst, tačno poklapanje bez obzira na velika i mala slova | podaci su na bosanskom: `Cvjetna`, `Aromatična`, `Voćna`, `Ambrasta`, `Gurmanska`, `Svježa`, `Orijentalna` |
| `min_price`, `max_price` | int u centima | filtrira proizvode koji imaju **bar jednu** aktivnu varijantu u rasponu |
| `sort` | `featured` (podrazumijevano), `newest`, `price_asc`, `price_desc`, `popular` | `popular` sortira po `is_bestseller` |
| `featured`, `new`, `bestseller` | `true` \| `false` | |

### 3.4 Omiljeni, korpa, dostava, kuponi

| Metoda | Putanja | Pristup | Ulaz | Odgovor |
|---|---|---|---|---|
| GET | `/api/wishlist` | A | — | `[{ id, user_id, product_id, created_at, product: { id, name, slug, main_image_url, brand: { name } } }]` |
| POST | `/api/wishlist/:productId` | A | — | red ili `{ product_id }` ⚠️ vidi 10.1 |
| DELETE | `/api/wishlist/:productId` | A | — | `{ product_id }` ⚠️ vidi 10.1 |
| GET | `/api/cart` | A | — | `{ items: CartItem[], subtotal_cents }` (pravi korpu ako ne postoji) |
| POST | `/api/cart/items` | A | `{ variant_id, quantity (>0) }` | `201` red `cart_items`; **sabira** se s postojećom količinom · 409 zalihe/nedostupno |
| PATCH | `/api/cart/items/:itemId` | A | `{ quantity (>0) }` | red `cart_items` ⚠️ vidi 10.1 |
| DELETE | `/api/cart/items/:itemId` | A | — | `{ id }` ⚠️ vidi 10.1 |
| DELETE | `/api/cart` | A | — | `{ cleared: true }` |
| GET | `/api/shipping-methods` | J | — | `ShippingMethod[]` (po cijeni) |
| POST | `/api/coupons/validate` | A | `{ code, subtotal_cents? }` | `{ valid, code, subtotal_cents, discount_cents }`. `subtotal_cents` iz body-ja se **ignoriše**; računa se iz serverske korpe. · 404/400 |

`CartItem` (već spljošten u servisu): `{ id, variant_id, name, brand, size, image, unit_price_cents, quantity, line_total_cents }`.

### 3.5 Narudžbe kupca

| Metoda | Putanja | Pristup | Ulaz | Odgovor |
|---|---|---|---|---|
| POST | `/api/orders` | A | `OrderCreate` | `201 Order` (red iz `orders`, **bez `items`**) |
| GET | `/api/orders` | A | `page`, `limit` | `{ items: Order[], pagination }` |
| GET | `/api/orders/:id` | A | — | `Order & { items: OrderItem[] }` |
| PATCH | `/api/orders/:id/cancel` | A | — | `Order`; samo iz `pending`/`confirmed`, vraća zalihe · 409 |

`OrderCreate`:
```json
{
  "address_id": "uuid",                // ILI shipping_address (jedno je obavezno)
  "shipping_address": { "recipient_name": "…", "phone": null, "address_line1": "…",
                        "address_line2": null, "city": "…", "region": null,
                        "postal_code": null, "country": "…" },
  "shipping_method_id": "uuid",        // obavezno
  "coupon_code": "DEKANT10",           // opciono
  "notes": "…",                        // opciono, ≤ 2000
  "idempotency_key": "uuid-v4"         // obavezno, 1–200 znakova
}
```
- Narudžba se pravi **iz serverske korpe** (`create_order_from_cart`). Stavke se **ne šalju** u body. Prije slanja korpa mora biti napunjena preko `POST /api/cart/items`.
- Server sam računa `subtotal`, `discount`, `shipping` i `total`, smanjuje zalihe, povećava `used_count` kupona i prazni korpu.
- Isti `idempotency_key` vraća **istu** narudžbu. To je zaštita od dvostrukog slanja.
- **Nema narudžbe bez prijave** (gost ne može naručiti).

### 3.6 Recenzije

| Metoda | Putanja (stvarna) | Pristup | Ulaz | Odgovor |
|---|---|---|---|---|
| POST | `/api/products/:id/reviews` | A | `{ rating 1–5, title? ≤150, body? ≤3000 }`; `:id` mora biti **UUID** | `201 Review` (`is_approved: false`) · 409 druga recenzija za isti proizvod |
| PUT | **`/api/:id`** ⚠️ | A | bar jedno od `rating/title/body` | `Review` |
| DELETE | **`/api/:id`** ⚠️ | A | — | `{ id }` |
| GET | `/api/admin/reviews` | ADM | `?approved=true\|false` | `Review[]` s `profile { full_name, email }`, `product { name }` |
| PATCH | `/api/admin/reviews/:id/approve` | ADM | — | `Review` |
| DELETE | `/api/admin/reviews/:id` | ADM | — | `{ id }` |

⚠️ README navodi `/api/reviews/:id`, ali je router montiran na `/`, pa su stvarne putanje `PUT /api/<uuid>` i `DELETE /api/<uuid>` (vidi 10.2).

### 3.7 Preporuke („AI savjetnik")

| Metoda | Putanja | Pristup | Ulaz | Odgovor |
|---|---|---|---|---|
| POST | `/api/recommendations` | A? | `{ fragrance_family?, gender?, preferred_notes?: string[], max_price_cents?, occasion?, season?, intensity? }` | `{ items: Recommendation[] (do 5), message? }` |
| POST | `/api/recommendations/chat` | — | `{ messages: { role, text, product_ids? }[] }`, ili multipart `messages` (JSON) + `audio` | `{ heard, reply, items: { product_id, variant_id, reason }[] }`, 503 kad Gemini ne odgovara |
| GET | `/api/recommendations/history` | A | — | redovi iz `ai_recommendations` |

- Algoritam je **deterministički, bez AI servisa**: porodica mirisa +4, pol +2, svaka nota +2, a zadat budžet +1. U obzir ulaze samo proizvodi s aktivnom varijantom na stanju u okviru budžeta.
- `occasion`, `season` i `intensity` se primaju, ali **ne utiču na rezultat**.
- `Recommendation`: `{ score, product_id, name, brand, matching_notes, reason (na engleskom), suitable_variant: { id, size_label, price_cents } }`.
- ⚠️ **Poziv s tokenom upisuje red u `ai_recommendations`**, dakle mijenja podatke. Bez tokena ne upisuje ništa.

### 3.8 Admin: katalog

| Metoda | Putanja | Ulaz | Odgovor |
|---|---|---|---|
| GET/POST | `/api/admin/brands` | POST: `{ name, slug?, description?, logo_url?, country?, is_active? }` | lista / `201 Brand` |
| GET/PUT/PATCH/DELETE | `/api/admin/brands/:id` | PUT: kao POST; PATCH: djelimično | `Brand` / `{ id }` |
| GET/POST | `/api/admin/categories` | `{ name, slug?, description?, image_url?, is_active? }` | lista / `201` |
| GET/PUT/PATCH/DELETE | `/api/admin/categories/:id` | | |
| GET | `/api/admin/products` | — | **svi** proizvodi (i neaktivni), s `brand`, `product_categories`, `product_variants`; **bez paginacije i bez `product_images`** |
| POST | `/api/admin/products` | `ProductCreate` (ispod) | `201` proizvod s relacijama |
| PUT | `/api/admin/products/:id` | `ProductPatch` (djelimično; `categories` mijenja sve veze) | proizvod s relacijama |
| PATCH | `/api/admin/products/:id/status` | `{ is_active: boolean }` | red proizvoda (**sakrij/prikaži**) |
| DELETE | `/api/admin/products/:id` | — | ako je proizvod u narudžbama: **soft-delete** (`is_active=false`) i vraća red; inače `{ id, deleted: true }` |
| POST | `/api/admin/products/:id/variants` | `Variant` | `201 Variant` |
| PUT | `/api/admin/variants/:id` | `Variant` djelimično | `Variant` |
| DELETE | `/api/admin/variants/:id` | — | `{ id }` (409 ako je varijanta u korpi ili narudžbi, zbog FK) |
| PATCH | `/api/admin/variants/:id/stock` | `{ stock_quantity }` | `Variant` |
| POST | `/api/admin/products/:id/image` | multipart `image` | `{ image_url }`; zamjenjuje naslovnu i briše staru iz Storagea |
| POST | `/api/admin/products/:id/gallery` | multipart `image` | `201 ProductImage` (`sort_order` = 0) |
| DELETE | `/api/admin/products/:id/gallery/:imageId` | — | `{ id }` |

`ProductCreate`: `name` (obavezno), `slug?` (pravi se iz imena), `brand_id` (UUID, obavezno), `description?`, `fragrance_family?`, `gender` (`men|women|unisex`, podrazumijevano `unisex`), `top_notes[]`, `heart_notes[]`, `base_notes[]`, `concentration?`, `main_image_url?` (URL), `is_featured`, `is_new_arrival`, `is_bestseller`, `is_active`, `categories: uuid[]`, `variants: Variant[]`.

`Variant`: `size_label` (npr. „5 ml", „Full bottle"), `size_ml` (int > 0), `sku` (jedinstven), `price_cents`, `compare_at_price_cents?`, `stock_quantity` (0), `low_stock_threshold` (5), `is_full_bottle` (false), `is_active` (true). Par (`product_id`, `size_label`) mora biti jedinstven.

### 3.9 Admin: trgovina i narudžbe

| Metoda | Putanja | Ulaz | Odgovor |
|---|---|---|---|
| GET/POST, GET/PUT/PATCH/DELETE `:id` | `/api/admin/coupons` | `{ code, discount_type: percentage\|fixed, discount_value (>0; % ≤ 100), min_order_cents, starts_at?, expires_at? (ISO), usage_limit?, used_count?, is_active? }` | CRUD |
| isto | `/api/admin/shipping-methods` | `{ name, price_cents, estimated_days?, is_active? }` | CRUD |
| GET | `/api/admin/stats` | — | `{ total_orders, revenue_cents (samo payment_status = paid), orders_per_status: { pending: n, … }, low_stock_variants: [{ id, sku, stock_quantity, low_stock_threshold, product: { name } }] }` |
| GET | `/api/admin/orders` | `page`, `limit`, `status`, `payment_status`, `search` (po `order_number` ili `customer_email`), `from`, `to` (ISO datetime) | `{ items: Order[], pagination }` |
| GET | `/api/admin/orders/:id` | — | `Order & { items, customer: { id, full_name, email, phone } }` |
| PATCH | `/api/admin/orders/:id/status` | `{ status }`, vidi odjeljak 5 | `Order` · 409 |
| PATCH | `/api/admin/orders/:id/payment-status` | `{ payment_status: unpaid\|paid\|refunded }` | `Order` (bez pravila prelaza) |
| PUT | `/api/admin/orders/:id` | bar jedno od `{ shipping_address (objekat), customer_name, customer_phone, notes }` | `Order` · 409 ako je `shipped`/`delivered` |
| DELETE | `/api/admin/orders/:id` | — | `{ id }`, **samo za `cancelled`** (inače 404) |

---

## 4. Modeli podataka (nazivi polja tačno kao u bazi)

```ts
Profile        { id, full_name, email, phone, avatar_url, role: 'customer'|'admin', created_at, updated_at }
Address        { id, user_id, recipient_name, phone, address_line1, address_line2, city, region, postal_code, country, is_default, created_at }
Brand          { id, name, slug, description, logo_url, country, is_active, created_at }
Category       { id, name, slug, description, image_url, is_active, created_at }

ProductListItem {
  id, name, slug, brand_id, description, fragrance_family, gender: 'men'|'women'|'unisex',
  top_notes: string[], heart_notes: string[], base_notes: string[], concentration,
  main_image_url, is_featured, is_new_arrival, is_bestseller, is_active, created_at, updated_at,
  brand: { id, name, slug, country, logo_url },
  product_categories: [{ category: { id, name, slug } }],
  product_variants: Variant[]          // samo aktivne
}
ProductDetail = ProductListItem & { product_images: ProductImage[], review_count: number, review_average: number|null }

Variant        { id, product_id, size_label, size_ml, sku, price_cents, compare_at_price_cents, stock_quantity, low_stock_threshold, is_full_bottle, is_active, created_at }
ProductImage   { id, product_id, image_url, storage_path, sort_order, created_at }
ShippingMethod { id, name, price_cents, estimated_days, is_active }

Order {
  id, order_number /* "DEK-2026-000001" */, user_id, status, payment_status, payment_method /* 'cash_on_delivery' */,
  currency /* 'EUR' */, subtotal_cents, discount_cents, shipping_cents, total_cents,
  coupon_code, shipping_method_name, shipping_address /* jsonb, oblik AddressInput */,
  customer_name, customer_email, customer_phone, notes, idempotency_key, created_at, updated_at
}
OrderItem      { id, order_id, product_id|null, variant_id|null, product_name, brand_name, size_label, sku, unit_price_cents, quantity, line_total_cents }
Review         { id, user_id, product_id, rating, title, body, verified_purchase, is_approved, created_at, updated_at }
```

**Cijena proizvoda** ne postoji na nivou proizvoda, nego samo po varijanti. Za „od X" treba uzeti najmanju `price_cents` među aktivnim varijantama. U seed podacima svaki proizvod ima varijante `5 ml`, `10 ml`, `20 ml` i `Full bottle` (npr. Dior J'adore: 1300 / 2200 / 3900 / 11900).

**Slike:** `products.main_image_url` (naslovna, u seedu su `placehold.co` URL-ovi) i `product_images[]` (galerija, za sada prazna).

---

## 5. Statusi narudžbe i dozvoljeni prelazi

Vrijednosti u bazi (`orders.status`): `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`, `refunded`.

Prelazi koje dozvoljava admin ruta (`adminOrderStatus`):

```
pending    → confirmed | cancelled
confirmed  → processing | cancelled
processing → shipped
shipped    → delivered
delivered, cancelled, refunded → (nema prelaza)
```

- Otkazivanje (`cancelled`) vraća zalihe varijanti.
- Kupac smije otkazati samo iz `pending` i `confirmed` (`PATCH /api/orders/:id/cancel`).
- `refunded` postoji u bazi i u filteru liste, ali **nijedna ruta ne postavlja taj status**.
- Status se mijenja uslovnim upitom (`eq('status', stari)`), pa istovremena izmjena dobija 409 „Order status changed concurrently".

`payment_status`: `unpaid` (podrazumijevano), `paid`, `refunded`, bez pravila prelaza. Zarada u statistici broji **samo `paid`**, pa admin mora ručno označiti narudžbu plaćenom pouzećem.

---

## 6. Upload slika

| Stavka | Vrijednost |
|---|---|
| Rute | `POST /api/admin/products/:id/image` (naslovna, **zamjenjuje** staru), `POST /api/admin/products/:id/gallery` (dodaje), `DELETE /api/admin/products/:id/gallery/:imageId` |
| Format | `multipart/form-data`, polje **`image`**, tačno 1 fajl |
| Tipovi | `image/jpeg`, `image/png`, `image/webp` |
| Veličina | najviše **5 MB** |
| Storage | Supabase bucket `product-images`, putanja `<productId>/<kind>-<timestamp>-<random>.<ext>`, javni URL |
| Odgovor | naslovna: `{ image_url }`; galerija: `ProductImage` |
| Ne postoji | zoom, crop, rotacija, promjena redoslijeda (`sort_order` uvijek ostaje 0), proglašavanje slike iz galerije naslovnom, upload avatara |

Za Fazu 4 predlažem obradu na telefonu prije uploada (`expo-image-manipulator`: crop, rotacija, smanjenje i JPEG kompresija ispod 5 MB). „Naslovnu" sliku treba slati na `/image`, a ostale na `/gallery`. Opcije za redoslijed treba sakriti.

---

## 7. Ruta za AI preporuke

**Postoji:** `POST /api/recommendations` (odjeljak 3.7). Nije pravi AI nego bodovanje po pravilima na serveru. Aplikacija ne treba nikakav AI ključ. `Prefs` iz aplikacije treba mapirati na `fragrance_family`, `gender`, `preferred_notes`, `max_price_cents` (i opciono `occasion`, `season`, `intensity`, koji ne utiču na rezultat).

---

## 8. Provjera dostupnosti (samo GET, 23. 12. 2026)

| Zahtjev | Rezultat |
|---|---|
| `GET /api/health` | **200** `{ status: "ok" }` |
| `GET /api/products?limit=50` | **200**, 8 proizvoda, svaki s 4 varijante |
| `GET /api/products/dior-jadore-edp` | **200**, detalji: `product_images: []`, `review_count: 0`, `review_average: null` |
| `GET /api/products/dior-jadore-edp/reviews` | **200**, prazna lista |
| `GET /api/products?sort=price_asc&gender=men&limit=3` | **200** |
| `GET /api/categories` / `GET /api/brands` / `GET /api/brands/dior` | **200** (6 kategorija, 4 brenda) |
| `GET /api/shipping-methods` | **200**: Lično preuzimanje 0, Standardna dostava 500 (4 dana), Brza dostava 1000 (2 dana) |
| `GET /api/products/ne-postoji` | **404** `Resource not found` |
| `GET /api/products?limit=999` | **400** `Validation failed`, `errors[0].path = "limit"` |
| `GET /api/auth/me`, `GET /api/admin/orders` bez tokena | **401** `Authentication required` |
| `GET /api/nepostojeca-ruta` | **404** `Route not found` |
| `OPTIONS /api/products` (Origin `http://localhost:8081`) | **204**, `Access-Control-Allow-Origin: *`, dozvoljeno `authorization, content-type` |

Rute s tokenom i rute koje mijenjaju podatke **nisu pozivane**.

---

## 9. Ekran ili akcija → ruta → razlike

| Ekran ili akcija (iz opisa zadatka) | Ruta | Razlike i šta adapter mora uraditi |
|---|---|---|
| Katalog / početna | `GET /api/products` (+ `featured`, `new`, `bestseller`) | Paginacija (najviše 50 po strani). Cijena je po varijanti, pa „od" cijenu treba izračunati. `brand` je objekat. Kategorije su ugniježđene (`product_categories[].category`). |
| Detalji parfema | `GET /api/products/:idOrSlug` | Note su u tri niza (`top_notes`, `heart_notes`, `base_notes`). Veličine su `product_variants` (`size_label`, `size_ml`, `price_cents`, `stock_quantity`). Galerija je `product_images`, a ocjena `review_average`/`review_count`. |
| Pretraga | `GET /api/products?search=` | Traži samo po nazivu proizvoda, ne po brendu ni notama. |
| Filteri | `brand` (slug), `category` (slug), `gender`, `fragrance_family`, `min_price`/`max_price` (centi), `sort` | Pol je `men`/`women`/`unisex` (engleski). Porodice mirisa su na bosanskom. Filter po noti ne postoji. |
| Lista brendova / kategorija | `GET /api/brands`, `GET /api/categories` | Nazivi kategorija su na engleskom (`Men`, `Niche`…), a opisi na bosanskom. |
| Omiljeni | `GET/POST/DELETE /api/wishlist[/:productId]` | Zahtijeva prijavu. POST/DELETE su vjerovatno neispravni (10.1), pa omiljeni ostaju lokalno (AsyncStorage) dok se to ne popravi. |
| Korpa | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:itemId`, `DELETE /api/cart` | Zahtijeva prijavu. POST **sabira** količine. PATCH/DELETE stavke su vjerovatno neispravni (10.1), a zaobilaženje je `DELETE /api/cart` pa ponovno dodavanje. Za goste korpa ostaje lokalna i šalje se na server pri prijavi ili checkoutu. |
| Checkout / narudžba | `GET /api/shipping-methods`, `GET/POST /api/addresses`, `POST /api/coupons/validate`, `POST /api/orders` | Stavke se ne šalju; server čita svoju korpu. Obavezni su `shipping_method_id` i `idempotency_key`. Ukupan iznos je `total_cents` iz odgovora. Gost ne može naručiti. Plaćanje je samo pouzećem. |
| Moje narudžbe / praćenje | `GET /api/orders`, `GET /api/orders/:id` | Statusi su na engleskom (odjeljak 5) i treba ih prevesti i obojiti. Lista ne sadrži stavke; detalji ih sadrže (`items`). Prikazuje se `order_number`. |
| Otkazivanje narudžbe (kupac) | `PATCH /api/orders/:id/cancel` | Samo iz `pending`/`confirmed`. |
| Profil: prijava, registracija, odjava | `POST /api/auth/login`, `register`, `logout`, `refresh`, `GET /api/auth/me`, `PATCH /api/profile` | Registracija ne vraća token, pa slijedi login. Odgovor nema `expires_in`. |
| Zaboravljena lozinka | `POST /api/auth/forgot-password` | Postavljanje nove lozinke u aplikaciji nije podržano. |
| Recenzije (čitanje / pisanje) | `GET /api/products/:idOrSlug/reviews`, `POST /api/products/:id/reviews` | POST traži **UUID** (ne slug). Nova recenzija čeka odobrenje. |
| AI savjetnik | `POST /api/recommendations` | `Prefs` treba mapirati na polja iz 3.7. Rezultat nije cijeli proizvod (`product_id`, `name`, `brand`, `suitable_variant`), pa sliku treba dopuniti iz kataloga. `reason` je na engleskom. Poziv s tokenom upisuje istoriju. |
| Admin prijava (umjesto `DEMO_ADMIN`) | `POST /api/auth/login` → `profile.role === 'admin'` | Admin i kupac koriste istu rutu za prijavu. |
| Admin: lista i filteri narudžbi | `GET /api/admin/orders` | Filteri su `status`, `payment_status`, `search`, `from`, `to`. |
| Admin: detalji narudžbe | `GET /api/admin/orders/:id` | `customer` je objekat. |
| Admin: promjena statusa | `PATCH /api/admin/orders/:id/status` | Treba nuditi samo prelaze iz odjeljka 5. |
| Admin: plaćeno / neplaćeno | `PATCH /api/admin/orders/:id/payment-status` | Ova funkcija je nova u odnosu na opis aplikacije. |
| Admin: izmjena ili brisanje narudžbe | `PUT` / `DELETE /api/admin/orders/:id` | Brisanje je moguće samo za `cancelled`. |
| Admin: lista parfema | `GET /api/admin/products` | Uključuje neaktivne. Nema paginacije ni galerije; za galeriju treba `GET /api/products/:id`, koji radi samo za aktivne. |
| Admin: dodaj parfem | `POST /api/admin/products` | Obavezni su `brand_id` (UUID postojećeg brenda) i varijante sa `sku`. Brend se u aplikaciji upisuje; ako ne postoji, prvo se šalje `POST /api/admin/brands`. Cijene su u centima. |
| Admin: izmijeni parfem | `PUT /api/admin/products/:id` + rute za varijante | Varijante se mijenjaju posebnim rutama. |
| Admin: sakrij / prikaži | `PATCH /api/admin/products/:id/status` | |
| Admin: obriši | `DELETE /api/admin/products/:id` | Proizvod iz narudžbi se samo sakriva (soft-delete), pa poruka treba to razlikovati. |
| Admin: zalihe | `PATCH /api/admin/variants/:id/stock` | |
| Admin: slike | `POST .../image`, `POST .../gallery`, `DELETE .../gallery/:imageId` | Vidi odjeljak 6. |
| Admin: statistika | `GET /api/admin/stats` | Zarada broji samo `paid`. Ostalo (npr. po danima) treba računati iz liste narudžbi. |
| Admin: recenzije, kuponi, dostava, brendovi, kategorije | rute iz 3.6, 3.8 i 3.9 | Ove funkcije su nove u odnosu na opis aplikacije i opcione su za UI. |

---

## 10. Uočeni problemi u backendu (iz čitanja koda, **netestirano**)

Ništa od ovoga nije popravljano. Ovo su prijedlozi za tebe.

### 10.1 Validacija parametara uvijek pada za 4 rute
`routes/commerce.js` koristi `s.uuidParams.extend({ productId })` i `s.idParams.extend({ itemId })`. Bazna šema već ima **obavezno** polje `id`, a te rute nemaju `:id` u putanji, pa Zod vjerovatno uvijek vraća **400 „Validation failed" (path `id`)** za:
- `POST /api/wishlist/:productId`
- `DELETE /api/wishlist/:productId`
- `PATCH /api/cart/items/:itemId`
- `DELETE /api/cart/items/:itemId`

Prijedlog: `z.object({ productId: uuid })` / `z.object({ itemId: uuid })`. Potvrda zahtijeva poziv s tokenom, a to čeka tvoje odobrenje.

### 10.2 Recenzije: pogrešna putanja za izmjenu i brisanje
`routes/reviews.js` je montiran na `/` i definiše `PUT /:id` i `DELETE /:id`, pa su stvarne rute `PUT /api/<uuid>` i `DELETE /api/<uuid>`, a ne `/api/reviews/:id` kako piše u README-u. Prijedlog: putanje `/reviews/:id`.

### 10.3 Ostalo
- `refunded` status narudžbe ne može se postaviti nijednom rutom.
- Nema rute za postavljanje nove lozinke (nakon `forgot-password`) ni za upload avatara.
- Nema redoslijeda slika galerije (`sort_order`) ni „postavi kao naslovnu".
- `GET /api/admin/products` nema paginaciju ni galeriju, a admin ne može dobiti detalje **neaktivnog** proizvoda s galerijom.
- Pretraga ne traži po brendu ni notama.
- `CORS_ORIGIN` iz `.env` se ne koristi (CORS je otvoren za sve).
- Login ne vraća `expires_in`.
- Poruke grešaka su miješane (engleski i bosanski), a `reason` u preporukama je na engleskom.

---

## 11. Funkcije bez rute i otvorena pitanja

### Funkcije aplikacije za koje ruta ne postoji
| Funkcija | Postupanje u aplikaciji |
|---|---|
| Narudžba bez prijave (gost) | Checkout traži prijavu, uz jasnu poruku |
| Omiljeni i korpa za goste | Čuvaju se lokalno (AsyncStorage); za prijavljene se koristi server gdje rute rade |
| Postavljanje nove lozinke u aplikaciji | Samo „Pošalji link na e-mail" |
| Zoom, rotacija i redoslijed slika na serveru | Obrada na telefonu prije uploada; redoslijed se sakriva |
| Status `refunded` | Prikazuje se ako stigne, ali se ne nudi kao akcija |
| AI preporuke putem pravog AI servisa | Koristi se serverska deterministička ruta |
| Upload avatara | Sakriva se |
| Push obavještenja o statusu | Ne postoji |

### Otvorena pitanja (treba tvoja odluka prije Faze 2)
1. **Gdje je Dekantce aplikacija?** `mapp-frontend` je prazan Expo predložak. `Desktop/dekant-frontend` je zaseban web projekt (Vite + React DOM + Tailwind), a ne React Native aplikacija s opisanim fajlovima.
2. **Valuta.** Backend čuva cijene u „centima", a `orders.currency = 'EUR'` i podrazumijevana država je BiH. Aplikacija prikazuje dinare preko `din()`. Brojevi iz seeda su smisleni i kao EUR centi (Dior 100 ml = 119,00 €) i kao cijeli dinari (11.900 din). Šta je tačno?
3. **Alati.** `mapp-frontend` koristi `npm` (`package-lock.json`) i Expo web (Metro), a ne `pnpm` i Vite. `VITE_API_URL` i `pnpm build` iz zadatka ovdje nemaju pravo značenje.
4. **Testni nalozi** (kupac i admin) za kasnije testiranje uz tvoje odobrenje.

### Adrese API-ja
- Web pregled i iOS simulator: `http://localhost:3000`
- Android emulator: `http://10.0.2.2:3000`
- Pravi telefon (Expo Go, ista Wi-Fi mreža): `http://<IP-računara>:3000` (IPv4 adresa Wi-Fi adaptera iz `ipconfig`, npr. `http://192.168.100.135:3000`). Adresa se mijenja s mrežom, zato je samo u `.env`, a **nije upisana u kod**.
