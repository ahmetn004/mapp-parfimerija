// Converts mapp-backend shapes (api/types.ts) to app types (catalog.ts) and back.
// The backend is the source of truth: app types were adapted to it, never the other way.
import {
  DEFAULT_COUNTRY,
  eur,
  inStock,
  sizeName,
  sortVariants,
  variantFor,
  type Address,
  type Brand,
  type Category,
  type Customer,
  type Gender,
  type Match,
  type Order,
  type OrderLine,
  type Prefs,
  type Product,
  type ProductPhoto,
  type ShippingMethod,
  type Variant,
} from "../data/catalog";
import type {
  ApiAddress,
  ApiBrand,
  ApiCartItem,
  ApiCategory,
  ApiGender,
  ApiOrder,
  ApiOrderItem,
  ApiProduct,
  ApiProductInput,
  ApiProductPatch,
  ApiProfile,
  ApiRecommendation,
  ApiRecommendationRequest,
  ApiShippingMethod,
  ApiStats,
  ApiVariant,
  ApiVariantInput,
} from "./types";

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : 0);
const text = (v: string | null | undefined) => v ?? "";
const orNull = (v: string) => (v.trim() ? v.trim() : null);

/* ---------- Catalog ---------- */

const genderOf: Record<ApiGender, Gender> = { men: "Muški", women: "Ženski", unisex: "Unisex" };
const genderCode: Record<Gender, ApiGender> = { Muški: "men", Ženski: "women", Unisex: "unisex" };
export const toGender = (g: ApiGender): Gender => genderOf[g] ?? "Unisex";
export const toGenderCode = (g: Gender): ApiGender => genderCode[g];

export const toVariant = (v: ApiVariant): Variant => ({
  id: v.id,
  sku: v.sku,
  label: v.size_label,
  ml: v.size_ml,
  price: v.price_cents,
  comparePrice: v.compare_at_price_cents,
  stock: v.stock_quantity,
  lowStock: v.low_stock_threshold,
  fullBottle: v.is_full_bottle,
  active: v.is_active,
});

export const toBrand = (b: ApiBrand): Brand => ({
  id: b.id,
  name: b.name,
  slug: b.slug,
  country: b.country,
});
export const toCategory = (c: ApiCategory): Category => ({ id: c.id, name: c.name, slug: c.slug });

/**
 * Image URL to show. placehold.co (the seed images) answers with SVG unless the path names
 * a format, and React Native's Image cannot draw SVG on phones: ask it for the same image
 * as PNG. Uploaded images (JPEG/PNG/WebP in Supabase Storage) are returned unchanged.
 */
export function displayUrl(url: string) {
  const m = /^(https:\/\/placehold\.co\/[^?#]*?)(\?[^#]*)?$/.exec(url);
  if (!m || /\.(png|jpe?g|webp|gif|avif)$/i.test(m[1])) return url;
  return `${m[1]}.png${m[2] ?? ""}`;
}

/** main_image_url first (marked main), then gallery rows in sort_order. */
function toPhotos(p: ApiProduct): ProductPhoto[] {
  const photos: ProductPhoto[] = [];
  if (p.main_image_url)
    photos.push({ src: displayUrl(p.main_image_url), zoom: 1, rotation: 0, main: true });
  for (const img of [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order))
    photos.push({ src: displayUrl(img.image_url), zoom: 1, rotation: 0, id: img.id });
  return photos;
}

export function toProduct(p: ApiProduct): Product {
  const top = p.top_notes ?? [];
  const heart = p.heart_notes ?? [];
  const base = p.base_notes ?? [];
  return {
    id: p.id,
    slug: p.slug,
    brandId: p.brand_id,
    brand: p.brand?.name ?? "",
    name: p.name,
    gender: toGender(p.gender),
    family: text(p.fragrance_family),
    description: text(p.description),
    concentration: text(p.concentration),
    notes: Array.from(new Set([...top, ...heart, ...base])),
    pyramid: { top, heart, base },
    categories: (p.product_categories ?? []).flatMap((x) => (x.category ? [x.category] : [])),
    variants: sortVariants((p.product_variants ?? []).map(toVariant)),
    photos: toPhotos(p),
    active: p.is_active,
    bestseller: p.is_bestseller,
    featured: p.is_featured,
    newArrival: p.is_new_arrival,
    rating: { average: p.review_average ?? null, count: p.review_count ?? 0 },
  };
}

/**
 * Body for POST /api/admin/products. Photos are not sent: images go through the upload
 * routes after the product exists (main_image_url only accepts an http(s) URL).
 */
export function toProductInput(p: Product): ApiProductInput {
  return {
    ...toProductPatch(p),
    name: p.name.trim(),
    brand_id: p.brandId,
    is_active: p.active,
    variants: p.variants.map(toVariantInput),
  };
}
/** Body for PUT /api/admin/products/:id (variants and visibility have their own routes). */
export function toProductPatch(p: Product): ApiProductPatch & { name: string } {
  return {
    name: p.name.trim(),
    slug: p.slug.trim() || undefined,
    brand_id: p.brandId,
    description: orNull(p.description),
    fragrance_family: orNull(p.family),
    gender: toGenderCode(p.gender),
    top_notes: p.pyramid.top,
    heart_notes: p.pyramid.heart,
    base_notes: p.pyramid.base,
    concentration: orNull(p.concentration),
    is_featured: p.featured,
    is_new_arrival: p.newArrival,
    is_bestseller: p.bestseller,
    categories: p.categories.map((c) => c.id),
  };
}
export const toVariantInput = (v: Variant): ApiVariantInput => ({
  size_label: v.label.trim(),
  size_ml: v.ml,
  sku: v.sku.trim(),
  price_cents: v.price,
  compare_at_price_cents: v.comparePrice,
  stock_quantity: v.stock,
  low_stock_threshold: v.lowStock,
  is_full_bottle: v.fullBottle,
  is_active: v.active,
});

/* ---------- Cart, shipping ---------- */

/** A server cart row (GET /api/cart), already flattened by the backend. */
export type CartItem = {
  itemId: string;
  variantId: string;
  name: string;
  brand: string;
  size: string;
  image: string | null;
  price: number;
  qty: number;
  total: number;
};
export const toCartItem = (i: ApiCartItem): CartItem => ({
  itemId: i.id,
  variantId: i.variant_id,
  name: i.name,
  brand: i.brand,
  size: i.size,
  image: i.image ? displayUrl(i.image) : null,
  price: i.unit_price_cents,
  qty: i.quantity,
  total: i.line_total_cents,
});
export const toShippingMethod = (s: ApiShippingMethod): ShippingMethod => ({
  id: s.id,
  name: s.name,
  price: s.price_cents,
  days: s.estimated_days,
});

/* ---------- Orders ---------- */

export const toAddress = (a: Partial<ApiAddress> | null | undefined): Address => ({
  recipientName: text(a?.recipient_name),
  phone: text(a?.phone),
  line1: text(a?.address_line1),
  line2: text(a?.address_line2),
  city: text(a?.city),
  region: text(a?.region),
  postalCode: text(a?.postal_code),
  country: text(a?.country),
});
/** shipping_address for POST /api/orders from the checkout form. */
export const toShippingAddress = (c: Customer): ApiAddress => ({
  recipient_name: c.name.trim(),
  phone: orNull(c.phone),
  address_line1: c.address.trim(),
  address_line2: null,
  city: c.city.trim(),
  region: null,
  postal_code: orNull(c.postalCode),
  country: DEFAULT_COUNTRY,
});

export const toOrderLine = (i: ApiOrderItem): OrderLine => ({
  id: i.id,
  productId: i.product_id,
  variantId: i.variant_id,
  brand: i.brand_name,
  name: i.product_name,
  size: i.size_label,
  sku: i.sku,
  qty: i.quantity,
  price: i.unit_price_cents,
  total: i.line_total_cents,
});

export function toOrder(o: ApiOrder): Order {
  return {
    id: o.id,
    number: o.order_number,
    createdAt: ms(o.created_at),
    updatedAt: ms(o.updated_at),
    status: o.status,
    paymentStatus: o.payment_status,
    paymentMethod: o.payment_method,
    currency: o.currency,
    subtotal: o.subtotal_cents,
    discount: o.discount_cents,
    shipping: o.shipping_cents,
    total: o.total_cents,
    couponCode: o.coupon_code,
    shippingMethod: o.shipping_method_name,
    address: toAddress(o.shipping_address),
    customer: {
      name: text(o.customer?.full_name ?? o.customer_name),
      email: text(o.customer?.email ?? o.customer_email),
      phone: text(o.customer_phone ?? o.customer?.phone),
    },
    note: text(o.notes),
    lines: o.items?.map(toOrderLine),
  };
}

/* ---------- Users ---------- */

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  isAdmin: boolean;
};
export const toUser = (p: ApiProfile): User => ({
  id: p.id,
  name: text(p.full_name),
  email: text(p.email),
  phone: text(p.phone),
  isAdmin: p.role === "admin",
});

/* ---------- Admin stats ---------- */

export type Stats = {
  totalOrders: number;
  /** Only orders marked paid (payment_status = paid). */
  revenue: number;
  perStatus: Partial<Record<Order["status"], number>>;
  lowStock: { variantId: string; sku: string; stock: number; threshold: number; product: string }[];
};
export const toStats = (s: ApiStats): Stats => ({
  totalOrders: s.total_orders,
  revenue: s.revenue_cents,
  perStatus: s.orders_per_status,
  lowStock: s.low_stock_variants.map((v) => ({
    variantId: v.id,
    sku: v.sku,
    stock: v.stock_quantity,
    threshold: v.low_stock_threshold,
    product: v.product?.name ?? "",
  })),
});

/* ---------- Recommendations ---------- */

/** "Bez limita" in the advisor; not sent as a price ceiling. */
export const NO_BUDGET = 10_000_000;

export function toRecommendationRequest(prefs: Prefs): ApiRecommendationRequest {
  const gender = prefs.gender as Gender;
  return {
    preferred_notes: prefs.notes.length ? prefs.notes : undefined,
    gender: genderCode[gender],
    max_price_cents: prefs.budget < NO_BUDGET ? prefs.budget : undefined,
    occasion: prefs.occasion || undefined,
    season: prefs.season && prefs.season !== "Cijela godina" ? prefs.season : undefined,
  };
}

/**
 * Backend matches → advisor matches (at most three). The backend sends ids and names, so
 * products come from the loaded catalog. Items chosen by Gemini carry `match` and a Bosnian reason;
 * for the rule-based ones the reasons are rebuilt in Bosnian (the API's are English).
 * Its score: family 4, gender 2, each note 2, budget 1. The backend ranks every in-stock product
 * and only scores gender, so the same rules as the local advisor apply here: at least one chosen
 * note, no product made for the other gender, and the chosen size when it is in stock and within
 * budget (otherwise the cheapest size the backend picked).
 */
export function toMatches(items: ApiRecommendation[], products: Product[], prefs: Prefs): Match[] {
  const req = toRecommendationRequest(prefs);
  const max =
    2 * (req.preferred_notes?.length ?? 0) + (req.gender ? 2 : 0) + (req.max_price_cents ? 1 : 0);
  return items
    .flatMap((r) => {
      const product = products.find((p) => p.id === r.product_id);
      if (!product) return [];
      if (prefs.notes.length && !r.matching_notes.length) return [];
      if (req.gender && product.gender !== "Unisex" && product.gender !== toGender(req.gender))
        return [];
      const chosen = variantFor(product, prefs.size);
      const variant =
        chosen && inStock(chosen) && chosen.price <= prefs.budget
          ? chosen
          : product.variants.find((v) => v.id === r.suitable_variant.id);
      if (!variant) return [];
      const reasons = [
        r.match !== undefined ? r.reason : "",
        r.matching_notes.length ? `Sadrži note koje voliš: ${r.matching_notes.join(", ")}.` : "",
        req.gender && product.gender === toGender(req.gender)
          ? `Odgovara tvom izboru: ${product.gender.toLowerCase()}.`
          : "",
        product.family ? `Mirisna porodica: ${product.family.toLowerCase()}.` : "",
        `${sizeName(variant)} za ${eur(variant.price)}${req.max_price_cents ? ", u okviru tvog budžeta" : ""}.`,
      ].filter(Boolean);
      return [
        {
          product,
          variant,
          score: r.score,
          matched: r.matching_notes,
          reasons,
          percent: r.match ?? Math.min(98, Math.round(46 + (max ? r.score / max : 0) * 52)),
        },
      ];
    })
    .slice(0, 3);
}
