// App types follow mapp-backend (docs/API-MAPA.md); src/api/adapters.ts converts between them.
// All amounts are integer euro cents, as in the backend (11900 = 119,00 €).

// Remote photos are URLs, bundled ones are Metro asset ids.
export type ImageSrc = string | number;
/**
 * A product photo. zoom and rotation only preview edits on the phone: the backend stores
 * plain images, so the editor bakes them into the file before upload.
 * main: products.main_image_url; id: a product_images row (gallery).
 */
export type ProductPhoto = {
  src: ImageSrc;
  zoom: number;
  rotation: number;
  main?: boolean;
  id?: string;
};
export type Gender = "Muški" | "Ženski" | "Unisex";
export const genders: Gender[] = ["Muški", "Ženski", "Unisex"];

/** One size of a product (product_variants). */
export type Variant = {
  id: string;
  sku: string;
  /** size_label as stored, e.g. "5 ml" or "Full bottle". */
  label: string;
  ml: number;
  price: number;
  comparePrice: number | null;
  stock: number;
  lowStock: number;
  fullBottle: boolean;
  active: boolean;
};
export type Category = { id: string; name: string; slug: string };
export type Brand = { id: string; name: string; slug: string; country: string | null };
export type Product = {
  id: string;
  slug: string;
  brandId: string;
  brand: string;
  name: string;
  gender: Gender;
  family: string;
  description: string;
  concentration: string;
  /** Top, heart and base notes in that order, without repeats. */
  notes: string[];
  pyramid: { top: string[]; heart: string[]; base: string[] };
  categories: Category[];
  /** Sorted by size, full bottles last. The shop only receives active variants. */
  variants: Variant[];
  photos: ProductPhoto[];
  active: boolean;
  bestseller: boolean;
  featured: boolean;
  newArrival: boolean;
  rating: { average: number | null; count: number };
};

/* ---------- Sizes ---------- */

/** Same key for the same size across products: "5", "10", "20" or "full". */
export const sizeKey = (v: Variant) => (v.fullBottle ? "full" : String(v.ml));
export const sizeName = (v: Variant) => `${v.ml} ml`;
export const sizeKind = (v: Variant) => (v.fullBottle ? "Puna bočica" : "Dekant");
export const variantFor = (p: Product, key: string) => p.variants.find((v) => sizeKey(v) === key);
export const findVariant = (p: Product | undefined, id: string) =>
  p?.variants.find((v) => v.id === id);
/** The product and size of a cart line, while the variant is still in the catalog. */
export function findByVariant(products: Product[], variantId: string) {
  for (const product of products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return undefined;
}
export const inStock = (v: Variant) => v.active && v.stock > 0;
/** Lowest price the shop can sell, for "od X €". */
export const fromPrice = (p: Product) => {
  const prices = p.variants.filter(inStock).map((v) => v.price);
  const all = prices.length ? prices : p.variants.map((v) => v.price);
  return all.length ? Math.min(...all) : 0;
};
/** Sizes offered anywhere in the catalog, for filters and the advisor. */
export function sizeOptions(products: Product[]) {
  const map = new Map<string, { key: string; ml: number; full: boolean }>();
  for (const v of products.flatMap((p) => p.variants)) {
    const key = sizeKey(v);
    if (!map.has(key)) map.set(key, { key, ml: v.ml, full: v.fullBottle });
  }
  return [...map.values()]
    .sort((a, b) => Number(a.full) - Number(b.full) || a.ml - b.ml)
    .map((s) => ({
      key: s.key,
      label: s.full ? "Bočica" : `${s.ml} ml`,
      kind: s.full ? "Puna bočica" : "Dekant",
    }));
}
export const sortVariants = (list: Variant[]) =>
  [...list].sort((a, b) => Number(a.fullBottle) - Number(b.fullBottle) || a.ml - b.ml);

/* ---------- Orders ---------- */

export const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;
export type Status = (typeof statuses)[number];
export const statusLabel: Record<Status, string> = {
  pending: "Nova",
  confirmed: "Potvrđena",
  processing: "U pripremi",
  shipped: "Poslana",
  delivered: "Dostavljena",
  cancelled: "Otkazana",
  refunded: "Refundirana",
};
/** The happy path shown in order tracking. */
export const statusFlow: Status[] = ["pending", "confirmed", "processing", "shipped", "delivered"];
/** Status changes the backend allows an admin (adminOrderStatus in mapp-backend). */
export const nextStatuses: Record<Status, Status[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  refunded: [],
};
/** A customer may cancel only these (PATCH /api/orders/:id/cancel). */
export const canCancel = (s: Status) => s === "pending" || s === "confirmed";

export type PaymentStatus = "unpaid" | "paid" | "refunded";
export const paymentStatuses: PaymentStatus[] = ["unpaid", "paid", "refunded"];
export const paymentLabel: Record<PaymentStatus, string> = {
  unpaid: "Nije plaćeno",
  paid: "Plaćeno",
  refunded: "Novac vraćen",
};

/** What the server cart row says about an item (shown even if the product left the catalog). */
export type CartInfo = {
  name: string;
  brand: string;
  size: string;
  price: number;
  image: string | null;
};
/**
 * A cart line. A guest keeps lines on the phone; a signed-in customer's lines mirror the
 * server cart (itemId, info). The product is found through the variant in the catalog.
 */
export type CartLine = { variantId: string; qty: number; itemId?: string; info?: CartInfo };
/** The checkout form. */
export type Customer = {
  name: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  note: string;
};
/** The country the database uses by default for addresses. */
export const DEFAULT_COUNTRY = "Bosna i Hercegovina";
export type Address = {
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
};
/** A snapshot of an ordered item (order_items); prices are as charged. */
export type OrderLine = {
  id: string;
  productId: string | null;
  variantId: string | null;
  brand: string;
  name: string;
  size: string;
  sku: string;
  qty: number;
  price: number;
  total: number;
};
export type Order = {
  id: string;
  /** e.g. "DEK-2026-000001" */
  number: string;
  createdAt: number;
  updatedAt: number;
  status: Status;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  currency: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  couponCode: string | null;
  shippingMethod: string | null;
  address: Address;
  customer: { name: string; email: string; phone: string };
  note: string;
  /** Undefined when the order came from a list route, which has no items. */
  lines?: OrderLine[];
};
export type ShippingMethod = { id: string; name: string; price: number; days: number | null };
/** "2 dana", "1 dan"; empty when the backend has no estimate. */
export const daysLabel = (days: number | null) =>
  days === null ? "" : days === 0 ? "isti dan" : days === 1 ? "1 dan" : `${days} dana`;
/** One line about delivery, from the backend's shipping methods (sorted by price). */
export function deliverySummary(methods: ShippingMethod[]) {
  const paid = methods.filter((m) => m.price > 0);
  const free = methods.find((m) => m.price === 0);
  return [
    paid.length ? `Dostava od ${eur(Math.min(...paid.map((m) => m.price)))}` : "",
    free ? `${free.name} besplatno` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
/** The fastest paid delivery, e.g. "Brza dostava za 2 dana". */
export function fastestDelivery(methods: ShippingMethod[]) {
  const timed = methods.filter((m) => m.price > 0 && m.days !== null);
  const best = timed.sort((a, b) => (a.days ?? 0) - (b.days ?? 0))[0];
  return best ? `${best.name} za ${daysLabel(best.days)}` : "";
}
/**
 * One key per checkout attempt: the backend returns the same order when a retry repeats it,
 * so a lost response never creates a second order.
 */
export const newIdempotencyKey = () =>
  `dek-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/* ---------- Formatting ---------- */

// Spelled as in the database (top_notes, heart_notes, base_notes): the backend matches a chosen
// note as part of a stored one, so "Papar" also finds "Crni papar" and "Ambra" "Ambrasto drvo".
// The advisor shows only the notes the loaded catalog has; the rest appear under "Ostale note".
export const noteGroups: [string, string[]][] = [
  ["Svježe i citrusne", ["Bergamot", "Limun", "Mandarina", "Ananas", "Lavanda", "Zeleni čaj"]],
  ["Cvjetne", ["Ruža", "Jasmin", "Iris", "Đurđica", "Bijeli cvjetovi"]],
  ["Slatke i gurmanske", ["Vanila", "Tonka", "Pralina", "Kafa", "Urme"]],
  ["Drvenaste i začinske", ["Cedar", "Sandalovina", "Papar", "Šafran", "Pačuli", "Ambra", "Mošus"]],
];
/** Whether a chosen note appears in a stored one, the way the backend compares them. */
export const noteMatches = (stored: string, chosen: string) =>
  stored.toLocaleLowerCase("bs").includes(chosen.toLocaleLowerCase("bs"));
export const occasions = ["Svakodnevno", "Posao", "Izlazak", "Posebna prilika"];
export const seasons = ["Proljeće", "Ljeto", "Jesen", "Zima"];

/** Formats euro cents, e.g. 13000 → "130 €", 450 → "4,50 €". */
export const eur = (cents: number) => {
  const [whole, decimals] = (Math.round(cents) / 100).toFixed(2).split(".");
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${decimals === "00" ? "" : `,${decimals}`} €`;
};
/** Euro cents → editable text, e.g. 450 → "4,50". */
export const centsToInput = (cents: number) =>
  cents ? eur(cents).replace(" €", "").replace(/\./g, "") : "";
/** Editable text → euro cents, NaN when invalid. */
export const inputToCents = (text: string) => {
  const t = text.trim();
  // With a comma, dots are thousand separators (1.250,50); otherwise a dot is the decimal point (4.5).
  const value = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
  return t && Number.isFinite(value) ? Math.round(value * 100) : NaN;
};
export const formatDate = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}. u ${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const imageSource = (src: ImageSrc) => (typeof src === "string" ? { uri: src } : src);

/* ---------- Local recommendations (fallback when POST /api/recommendations fails) ---------- */

export type Prefs = {
  notes: string[];
  occasion: string;
  season: string;
  gender: string;
  /** A sizeKey: "5", "10", "20" or "full". */
  size: string;
  budget: number;
};
export type Match = {
  product: Product;
  variant: Variant;
  score: number;
  percent: number;
  matched: string[];
  reasons: string[];
};

// Content-based ranking on the fields the backend has: notes dominate, gender refines.
export function recommend(products: Product[], prefs: Prefs): Match[] {
  return products
    .filter(
      (p) =>
        p.active &&
        (prefs.gender === "Svejedno" || p.gender === prefs.gender || p.gender === "Unisex"),
    )
    .flatMap((p) => {
      const variant = variantFor(p, prefs.size);
      if (!variant || !inStock(variant) || variant.price > prefs.budget) return [];
      const matched = prefs.notes.filter((w) => p.notes.some((n) => noteMatches(n, w)));
      const noteScore =
        matched.length / Math.sqrt(Math.max(1, prefs.notes.length) * Math.max(1, p.notes.length));
      const exactGender = p.gender === prefs.gender;
      const score = noteScore * 0.8 + (exactGender ? 0.2 : 0);
      const reasons = [
        matched.length ? `Sadrži note koje voliš: ${matched.join(", ")}.` : "",
        p.family ? `Mirisna porodica: ${p.family.toLowerCase()}.` : "",
        `${sizeName(variant)} za ${eur(variant.price)}, u okviru tvog budžeta.`,
      ].filter(Boolean);
      return [
        {
          product: p,
          variant,
          matched,
          score,
          reasons,
          percent: Math.min(98, Math.round(46 + score * 54)),
        },
      ];
    })
    .filter((m) => m.matched.length > 0)
    .sort((a, b) => b.score - a.score || a.variant.price - b.variant.price)
    .slice(0, 3);
}
