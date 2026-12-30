import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { User } from "../api";
import type {
  CartLine,
  Category,
  Customer,
  Match,
  Order,
  Prefs,
  Product,
  ShippingMethod,
} from "../data/catalog";

export type RouteName =
  | "home"
  | "catalog"
  | "ai"
  | "favorites"
  | "profile"
  | "product"
  | "cart"
  | "checkout"
  | "success"
  | "orders"
  | "order"
  | "login"
  | "register"
  | "legal"
  | "admin"
  | "adminOrder"
  | "adminProduct";
/** For login/register, id is the route to open after signing in (e.g. "checkout"); for legal, a LegalId. */
export type Route = { name: RouteName; id?: string };
export type Registration = { name: string; email: string; phone: string; password: string };
/** A request the screen waits for: show a skeleton, then the data or an error with retry. */
export type Load = { status: "loading" | "ready" | "error"; error?: string };
export type OrderInput = {
  customer: Customer;
  shippingMethodId: string;
  couponCode?: string;
  /** Same key for every retry of one attempt (see newIdempotencyKey). */
  idempotencyKey: string;
};
/** Advisor results and their source: Gemini or the rules on the backend or, when it fails, the phone. */
export type AdvisorResult = { matches: Match[]; source: "ai" | "server" | "local" };
export type Advisor = {
  step: number;
  phase: "form" | "thinking" | "results";
  prefs: Prefs;
  result?: AdvisorResult;
  /** The questionnaire is open instead of the chat. */
  quiz?: boolean;
};
/** One bubble of the advisor chat; kept while the app is open, never saved. */
export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  text: string;
  /** Sent by voice: text is what the AI heard. */
  voice?: boolean;
  picks?: { productId: string; variantId: string; reason: string }[];
};
export type Chat = {
  messages: ChatMessage[];
  status: "idle" | "waiting" | "error";
  error?: string;
  /** The recording waiting for an answer, kept for a retry. */
  voiceUri?: string;
};
export const emptyChat: Chat = { messages: [], status: "idle" };

export type Store = {
  /** The opening animation is over and the screen below it can be seen. */
  introDone: boolean;
  route: Route;
  go: (r: Route) => void;
  back: () => void;
  tab: (name: RouteName) => void;
  replace: (r: Route) => void;
  reset: (stack: Route[]) => void;
  /** Active products from GET /api/products (all pages). */
  products: Product[];
  catalog: Load;
  /** Reloads the shop catalog (after a failed load, or after an admin change). */
  reloadCatalog: () => void;
  /** Reloads in the background, keeping the current list on screen (after a change). */
  refreshCatalog: () => void;
  categories: Category[];
  /** Active shipping methods, cheapest first. */
  shipping: ShippingMethod[];
  /** Product ids: on the phone for a guest, the server wishlist once signed in. */
  favorites: string[];
  toggleFav: (productId: string) => void;
  /** Guest: kept on the phone. Signed in: mirrors GET /api/cart. */
  cart: CartLine[];
  cartCount: number;
  /** False while the cart is read or moved to the account after sign-in. */
  cartReady: boolean;
  addToCart: (variantId: string) => void;
  /** 0 removes the line. */
  setQty: (variantId: string, qty: number) => void;
  /** Waits until queued cart changes reached the server (before a coupon check or order). */
  syncCart: () => Promise<void>;
  /** The signed-in customer's orders (GET /api/orders, newest first, without items). */
  orders: Order[];
  ordersLoad: Load;
  loadOrders: () => Promise<void>;
  /** Sends the server cart as an order; throws ApiError with the backend's reason. */
  placeOrder: (input: OrderInput) => Promise<Order>;
  /** Puts a fetched or changed order into the list (detail, cancel). */
  rememberOrder: (o: Order) => void;
  /** Signed-in customer or admin; null for a guest. */
  user: User | null;
  /** False until the saved session has been read at startup. */
  authReady: boolean;
  /**
   * True when the signed-in profile has role admin (the backend checks it again). An admin runs
   * the shop and does not buy: no cart, favorites or orders of their own.
   */
  admin: boolean;
  /** Throws ApiError (wrong password, no network…). */
  login: (email: string, password: string) => Promise<User>;
  /**
   * Creates the account, then signs in. Throws ApiError when the account is not created;
   * null means it was created but signing in failed (ask the user to log in).
   */
  register: (r: Registration) => Promise<User | null>;
  logout: () => Promise<void>;
  advisor: Advisor;
  setAdvisor: (a: Advisor) => void;
  chat: Chat;
  setChat: Dispatch<SetStateAction<Chat>>;
  catalogFilter: string;
  setCatalogFilter: (f: string) => void;
  adminTab: number;
  setAdminTab: (i: number) => void;
  toast: (message: string) => void;
};

export const StoreCtx = createContext<Store>(null!);
export const useStore = () => useContext(StoreCtx);
