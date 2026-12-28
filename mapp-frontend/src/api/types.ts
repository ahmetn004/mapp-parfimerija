// Response and request shapes of mapp-backend, field for field (see docs/API-MAPA.md).
// Amounts are integer euro cents; dates are ISO strings.

export type ApiEnvelope<T> = { success: true; data: T };
export type ApiFailure = {
  success: false;
  message: string;
  errors?: { path: string; message: string }[];
};
export type ApiPage<T> = {
  items: T[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

export type ApiGender = "men" | "women" | "unisex";
export type ApiOrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";
export type ApiPaymentStatus = "unpaid" | "paid" | "refunded";

export type ApiProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: "customer" | "admin";
  created_at: string;
  updated_at: string;
};
export type ApiSession = { access_token: string; refresh_token: string };
export type ApiLogin = ApiSession & { profile: ApiProfile };

export type ApiBrand = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  country: string | null;
  is_active: boolean;
  created_at: string;
};
export type ApiCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
};
export type ApiVariant = {
  id: string;
  product_id: string;
  size_label: string;
  size_ml: number;
  sku: string;
  price_cents: number;
  compare_at_price_cents: number | null;
  stock_quantity: number;
  low_stock_threshold: number;
  is_full_bottle: boolean;
  is_active: boolean;
  created_at: string;
};
export type ApiProductImage = {
  id: string;
  product_id: string;
  image_url: string;
  storage_path: string | null;
  sort_order: number;
  created_at: string;
};
export type ApiProduct = {
  id: string;
  name: string;
  slug: string;
  brand_id: string;
  description: string | null;
  fragrance_family: string | null;
  gender: ApiGender;
  top_notes: string[];
  heart_notes: string[];
  base_notes: string[];
  concentration: string | null;
  main_image_url: string | null;
  is_featured: boolean;
  is_new_arrival: boolean;
  is_bestseller: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  brand?: { id: string; name: string; slug: string; country: string | null; logo_url: string | null };
  product_categories?: { category: { id: string; name: string; slug: string } | null }[];
  product_variants?: ApiVariant[];
  // Only GET /api/products/:idOrSlug:
  product_images?: ApiProductImage[];
  review_count?: number;
  review_average?: number | null;
};
export type ApiProductQuery = {
  page?: number;
  limit?: number;
  search?: string;
  brand?: string;
  category?: string;
  gender?: ApiGender;
  fragrance_family?: string;
  min_price?: number;
  max_price?: number;
  sort?: "featured" | "newest" | "price_asc" | "price_desc" | "popular";
  featured?: boolean;
  new?: boolean;
  bestseller?: boolean;
};
export type ApiVariantInput = {
  size_label: string;
  size_ml: number;
  sku: string;
  price_cents: number;
  compare_at_price_cents?: number | null;
  stock_quantity?: number;
  low_stock_threshold?: number;
  is_full_bottle?: boolean;
  is_active?: boolean;
};
export type ApiProductInput = {
  name: string;
  slug?: string;
  brand_id: string;
  description?: string | null;
  fragrance_family?: string | null;
  gender?: ApiGender;
  top_notes?: string[];
  heart_notes?: string[];
  base_notes?: string[];
  concentration?: string | null;
  main_image_url?: string | null;
  is_featured?: boolean;
  is_new_arrival?: boolean;
  is_bestseller?: boolean;
  is_active?: boolean;
  categories?: string[];
  variants?: ApiVariantInput[];
};
/** PUT /api/admin/products/:id: is_active and variants have their own routes. */
export type ApiProductPatch = Partial<Omit<ApiProductInput, "is_active" | "variants">>;

export type ApiReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  verified_purchase: boolean;
  created_at: string;
  profile?: { full_name: string | null } | null;
};

export type ApiWishlistRow = {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product: {
    id: string;
    name: string;
    slug: string;
    main_image_url: string | null;
    brand: { name: string } | null;
  } | null;
};
export type ApiCartItem = {
  id: string;
  variant_id: string;
  name: string;
  brand: string;
  size: string;
  image: string | null;
  unit_price_cents: number;
  quantity: number;
  line_total_cents: number;
};
export type ApiCart = { items: ApiCartItem[]; subtotal_cents: number };
export type ApiShippingMethod = {
  id: string;
  name: string;
  price_cents: number;
  estimated_days: number | null;
  is_active: boolean;
};
export type ApiCouponCheck = {
  valid: true;
  code: string;
  subtotal_cents: number;
  discount_cents: number;
};

export type ApiAddress = {
  recipient_name: string;
  phone: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  region: string | null;
  postal_code: string | null;
  country: string;
};
export type ApiSavedAddress = ApiAddress & {
  id: string;
  user_id: string;
  is_default: boolean;
  created_at: string;
};
export type ApiOrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  brand_name: string;
  size_label: string;
  sku: string;
  unit_price_cents: number;
  quantity: number;
  line_total_cents: number;
};
export type ApiOrder = {
  id: string;
  order_number: string;
  user_id: string;
  status: ApiOrderStatus;
  payment_status: ApiPaymentStatus;
  payment_method: string;
  currency: string;
  subtotal_cents: number;
  discount_cents: number;
  shipping_cents: number;
  total_cents: number;
  coupon_code: string | null;
  shipping_method_name: string | null;
  shipping_address: Partial<ApiAddress>;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  notes: string | null;
  idempotency_key: string | null;
  created_at: string;
  updated_at: string;
  // Only on single-order routes:
  items?: ApiOrderItem[];
  customer?: { id: string; full_name: string | null; email: string | null; phone: string | null } | null;
};
export type ApiOrderCreate = {
  address_id?: string;
  shipping_address?: ApiAddress;
  shipping_method_id: string;
  coupon_code?: string;
  notes?: string;
  idempotency_key: string;
};
export type ApiAdminOrderQuery = {
  page?: number;
  limit?: number;
  status?: ApiOrderStatus;
  payment_status?: ApiPaymentStatus;
  search?: string;
  from?: string;
  to?: string;
};
export type ApiStats = {
  total_orders: number;
  revenue_cents: number;
  orders_per_status: Partial<Record<ApiOrderStatus, number>>;
  low_stock_variants: {
    id: string;
    sku: string;
    stock_quantity: number;
    low_stock_threshold: number;
    product: { name: string } | null;
  }[];
};

export type ApiRecommendationRequest = {
  fragrance_family?: string;
  gender?: ApiGender;
  preferred_notes?: string[];
  max_price_cents?: number;
  occasion?: string;
  season?: string;
  intensity?: string;
};
export type ApiRecommendation = {
  score: number;
  product_id: string;
  name: string;
  brand: string;
  matching_notes: string[];
  /** Bosnian explanation when source is "ai", otherwise an English one. */
  reason: string;
  /** Gemini's own estimate, 50-98; only when source is "ai". */
  match?: number;
  suitable_variant: { id: string; size_label: string; price_cents: number };
};
/** POST /recommendations/chat */
export type ApiChatMessage = { role: "user" | "assistant"; text: string; product_ids?: string[] };
export type ApiChatAnswer = {
  /** What was said in a voice message; empty for text. */
  heard: string;
  reply: string;
  items: { product_id: string; variant_id: string; reason: string }[];
};
export type ApiRecommendations = {
  items: ApiRecommendation[];
  source?: "ai" | "rules";
  message?: string;
};
