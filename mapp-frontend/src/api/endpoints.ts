// One function per mapp-backend route the app uses (docs/API-MAPA.md), returning app types.
import { File } from "expo-file-system";
import { Platform } from "react-native";
import type { Customer, Prefs, Product, Status, PaymentStatus, Variant } from "../data/catalog";
import {
  toBrand,
  toCartItem,
  toCategory,
  toMatches,
  toOrder,
  toProduct,
  toProductInput,
  toProductPatch,
  toRecommendationRequest,
  toShippingAddress,
  toShippingMethod,
  toStats,
  toUser,
  toVariant,
  toVariantInput,
} from "./adapters";
import { del, get, patch, post, put, request } from "./client";
import { UPLOAD_TIMEOUT_MS } from "./config";
import { ApiError } from "./errors";
import type {
  ApiAdminOrderQuery,
  ApiBrand,
  ApiCart,
  ApiCategory,
  ApiCouponCheck,
  ApiLogin,
  ApiOrder,
  ApiPage,
  ApiProduct,
  ApiProductImage,
  ApiProductQuery,
  ApiProfile,
  ApiChatAnswer,
  ApiChatMessage,
  ApiRecommendations,
  ApiReview,
  ApiSession,
  ApiShippingMethod,
  ApiStats,
  ApiVariant,
  ApiWishlistRow,
} from "./types";

const page = <A, B>(p: ApiPage<A>, map: (a: A) => B) => ({
  items: p.items.map(map),
  pagination: p.pagination,
});

export const health = () => get<{ status: string }>("/health", { retries: 0, timeoutMs: 5000 });

/* ---------- Auth & profile ---------- */

/** Tokens from login or refresh; the backend rotates the refresh token on every refresh. */
export type Session = { access: string; refresh: string };

export const auth = {
  login: async (email: string, password: string) => {
    const r = await post<ApiLogin>("/auth/login", { email, password });
    const session: Session = { access: r.access_token, refresh: r.refresh_token };
    return { session, user: toUser(r.profile) };
  },
  /** Creates the account; it returns no tokens, so log in afterwards. */
  register: (b: { email: string; password: string; fullName: string; phone?: string }) =>
    post<{ id: string; email: string }>("/auth/register", {
      email: b.email,
      password: b.password,
      full_name: b.fullName,
      phone: b.phone || undefined,
    }),
  refresh: async (refreshToken: string): Promise<Session> => {
    const r = await post<ApiSession>("/auth/refresh", { refresh_token: refreshToken });
    return { access: r.access_token, refresh: r.refresh_token };
  },
  /** Revokes the session on the server; pass the access token of the session being closed. */
  logout: (accessToken: string) =>
    post<{ message: string }>("/auth/logout", undefined, { auth: "required", token: accessToken }),
  forgotPassword: (email: string) => post<{ message: string }>("/auth/forgot-password", { email }),
  me: async () => toUser(await get<ApiProfile>("/auth/me", { auth: "required" })),
  updateProfile: async (b: { fullName?: string; phone?: string | null }) =>
    toUser(
      await patch<ApiProfile>(
        "/profile",
        { full_name: b.fullName, phone: b.phone },
        { auth: "required" },
      ),
    ),
};

/* ---------- Catalog (public) ---------- */

export const catalog = {
  products: async (q: ApiProductQuery = {}, signal?: AbortSignal) =>
    page(await get<ApiPage<ApiProduct>>("/products", { query: q, signal }), toProduct),
  /** Every active product: the API pages at most 50 per request. */
  allProducts: async (q: Omit<ApiProductQuery, "page" | "limit"> = {}, signal?: AbortSignal) => {
    const first = await catalog.products({ ...q, page: 1, limit: 50 }, signal);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, first.pagination.pages - 1) }, (_, i) =>
        catalog.products({ ...q, page: i + 2, limit: 50 }, signal),
      ),
    );
    return [first, ...rest].flatMap((r) => r.items);
  },
  /** Active product with gallery and rating; 404 when hidden. */
  product: async (idOrSlug: string, signal?: AbortSignal) =>
    toProduct(await get<ApiProduct>(`/products/${encodeURIComponent(idOrSlug)}`, { signal })),
  reviews: (idOrSlug: string, q: { page?: number; limit?: number } = {}) =>
    get<ApiPage<ApiReview>>(`/products/${encodeURIComponent(idOrSlug)}/reviews`, { query: q }),
  brands: async () => (await get<ApiBrand[]>("/brands")).map(toBrand),
  categories: async () => (await get<ApiCategory[]>("/categories")).map(toCategory),
  shippingMethods: async () =>
    (await get<ApiShippingMethod[]>("/shipping-methods")).map(toShippingMethod),
};

/* ---------- Wishlist, cart, coupons (signed-in customer) ---------- */

export const wishlist = {
  list: async () =>
    (await get<ApiWishlistRow[]>("/wishlist", { auth: "required" })).map((r) => r.product_id),
  add: (productId: string) =>
    post<unknown>(`/wishlist/${productId}`, undefined, { auth: "required" }),
  remove: (productId: string) => del<unknown>(`/wishlist/${productId}`, { auth: "required" }),
};

export const cart = {
  get: async () => {
    const r = await get<ApiCart>("/cart", { auth: "required" });
    return { items: r.items.map(toCartItem), subtotal: r.subtotal_cents };
  },
  /** Adds to the quantity already in the server cart (the backend merges). */
  add: (variantId: string, qty: number) =>
    post<unknown>("/cart/items", { variant_id: variantId, quantity: qty }, { auth: "required" }),
  setQty: (itemId: string, qty: number) =>
    patch<unknown>(`/cart/items/${itemId}`, { quantity: qty }, { auth: "required" }),
  remove: (itemId: string) => del<unknown>(`/cart/items/${itemId}`, { auth: "required" }),
  clear: () => del<{ cleared: true }>("/cart", { auth: "required" }),
  /** Checks a coupon against the server cart's subtotal. */
  coupon: async (code: string) => {
    const r = await post<ApiCouponCheck>("/coupons/validate", { code }, { auth: "required" });
    return { code: r.code, subtotal: r.subtotal_cents, discount: r.discount_cents };
  },
};

/* ---------- Orders (signed-in customer) ---------- */

export const orders = {
  /**
   * Turns the server cart into an order. Reuse the same idempotencyKey when retrying one
   * attempt: the backend then returns the first order instead of creating another.
   */
  create: async (b: {
    customer: Customer;
    shippingMethodId: string;
    couponCode?: string;
    idempotencyKey: string;
  }) =>
    toOrder(
      await post<ApiOrder>(
        "/orders",
        {
          shipping_address: toShippingAddress(b.customer),
          shipping_method_id: b.shippingMethodId,
          coupon_code: b.couponCode || undefined,
          notes: b.customer.note.trim() || undefined,
          idempotency_key: b.idempotencyKey,
        },
        { auth: "required" },
      ),
    ),
  list: async (q: { page?: number; limit?: number } = {}) =>
    page(await get<ApiPage<ApiOrder>>("/orders", { query: q, auth: "required" }), toOrder),
  get: async (id: string) => toOrder(await get<ApiOrder>(`/orders/${id}`, { auth: "required" })),
  cancel: async (id: string) =>
    toOrder(await patch<ApiOrder>(`/orders/${id}/cancel`, undefined, { auth: "required" })),
};

/* ---------- Recommendations ---------- */

/** Anonymous on purpose: with a token the backend also writes a history row. */
export const recommendations = async (prefs: Prefs, products: Product[]) => {
  const r = await post<ApiRecommendations>("/recommendations", toRecommendationRequest(prefs));
  const source: "ai" | "server" = r.source === "ai" ? "ai" : "server";
  return { matches: toMatches(r.items, products, prefs), source };
};

/**
 * A local file for FormData on the phone. Expo's fetch reads a part through bytes() and
 * rejects React Native's { uri, name, type } descriptor ("Unsupported FormDataPart").
 */
const filePart = (uri: string, name: string, type: string) =>
  ({ name, type, bytes: () => new File(uri).bytes() }) as unknown as Blob;

/**
 * One turn of the advisor chat. `voiceUri` is a recorded last message; otherwise the last of
 * `messages` is the question. Anonymous: the conversation is not tied to the account.
 */
export async function chat(messages: ApiChatMessage[], voiceUri?: string) {
  // Gemini may need up to 20 s when it is busy.
  const timeoutMs = 30_000;
  if (!voiceUri) return post<ApiChatAnswer>("/recommendations/chat", { messages }, { timeoutMs });
  const form = new FormData();
  form.append("messages", JSON.stringify(messages));
  if (Platform.OS === "web") {
    const blob = await (await fetch(voiceUri)).blob();
    form.append("audio", blob, blob.type.includes("mp4") ? "voice.m4a" : "voice.webm");
  } else {
    form.append("audio", filePart(voiceUri, "voice.m4a", "audio/m4a"));
  }
  return request<ApiChatAnswer>("POST", "/recommendations/chat", { form, timeoutMs });
}

/* ---------- Admin (token with profiles.role = 'admin') ---------- */

const A = { auth: "required" } as const;

/** An image file for multipart upload; field name "image", JPEG/PNG/WebP up to 5 MB. */
export type ImageFile = { uri: string; mime: "image/jpeg" | "image/png" | "image/webp" };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
async function imageForm(file: ImageFile) {
  const form = new FormData();
  const ext = file.mime === "image/jpeg" ? "jpg" : file.mime.split("/")[1];
  if (Platform.OS === "web") {
    const blob = await (await fetch(file.uri)).blob();
    // Same limit as the backend, checked before sending the whole file.
    if (blob.size > MAX_IMAGE_BYTES) throw new ApiError("http", 400, "Image must be 5 MB or smaller");
    form.append("image", blob, `photo.${ext}`);
  } else {
    form.append("image", filePart(file.uri, `photo.${ext}`, file.mime));
  }
  return form;
}

export const admin = {
  stats: async () => toStats(await get<ApiStats>("/admin/stats", A)),
  orders: async (q: ApiAdminOrderQuery = {}) =>
    page(await get<ApiPage<ApiOrder>>("/admin/orders", { ...A, query: q }), toOrder),
  order: async (id: string) => toOrder(await get<ApiOrder>(`/admin/orders/${id}`, A)),
  setStatus: async (id: string, status: Exclude<Status, "pending" | "refunded">) =>
    toOrder(await patch<ApiOrder>(`/admin/orders/${id}/status`, { status }, A)),
  setPayment: async (id: string, payment: PaymentStatus) =>
    toOrder(await patch<ApiOrder>(`/admin/orders/${id}/payment-status`, { payment_status: payment }, A)),
  /** Only cancelled orders can be deleted. */
  deleteOrder: (id: string) => del<{ id: string }>(`/admin/orders/${id}`, A),

  brands: async () => (await get<ApiBrand[]>("/admin/brands", A)).map(toBrand),
  createBrand: async (name: string) => toBrand(await post<ApiBrand>("/admin/brands", { name }, A)),
  categories: async () => (await get<ApiCategory[]>("/admin/categories", A)).map(toCategory),
  /** All products, hidden ones included; no gallery (use catalog.product for that). */
  products: async () => (await get<ApiProduct[]>("/admin/products", A)).map(toProduct),
  createProduct: async (p: Product) =>
    toProduct(await post<ApiProduct>("/admin/products", toProductInput(p), A)),
  updateProduct: async (p: Product) =>
    toProduct(await put<ApiProduct>(`/admin/products/${p.id}`, toProductPatch(p), A)),
  /** Show or hide in the shop. */
  setActive: (id: string, active: boolean) =>
    patch<ApiProduct>(`/admin/products/${id}/status`, { is_active: active }, A),
  /** Products already ordered are hidden instead of deleted: then deleted is false. */
  deleteProduct: async (id: string) => {
    const r = await del<{ id: string; deleted?: true } | ApiProduct>(`/admin/products/${id}`, A);
    return { deleted: "deleted" in r && r.deleted === true };
  },
  createVariant: async (productId: string, v: Variant) =>
    toVariant(await post<ApiVariant>(`/admin/products/${productId}/variants`, toVariantInput(v), A)),
  updateVariant: async (v: Variant) =>
    toVariant(await put<ApiVariant>(`/admin/variants/${v.id}`, toVariantInput(v), A)),
  deleteVariant: (id: string) => del<{ id: string }>(`/admin/variants/${id}`, A),
  setStock: async (id: string, stock: number) =>
    toVariant(await patch<ApiVariant>(`/admin/variants/${id}/stock`, { stock_quantity: stock }, A)),
  /** Replaces the cover image (the old file is deleted on the server). */
  uploadMain: async (productId: string, file: ImageFile) =>
    request<{ image_url: string }>("POST", `/admin/products/${productId}/image`, {
      ...A,
      form: await imageForm(file),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),
  uploadGallery: async (productId: string, file: ImageFile) =>
    request<ApiProductImage>("POST", `/admin/products/${productId}/gallery`, {
      ...A,
      form: await imageForm(file),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),
  deleteGallery: (productId: string, imageId: string) =>
    del<{ id: string }>(`/admin/products/${productId}/gallery/${imageId}`, A),
};
