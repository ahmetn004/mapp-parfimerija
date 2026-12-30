// Cart and favorites. A guest keeps them on the phone (AsyncStorage); after sign-in they move
// to the server (POST /api/cart/items, /api/wishlist/:id) and the server is the source of truth.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage, type CartItem, type User } from "../api";
import type { CartLine } from "../data/catalog";

const GUEST_CART = "dekantce.guestCart";
const GUEST_FAVORITES = "dekantce.guestFavorites";
/** Per line, as before; the server still checks the stock. */
export const MAX_QTY = 20;

async function readList<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}
const writeList = (key: string, list: unknown[]) =>
  AsyncStorage.setItem(key, JSON.stringify(list)).catch(() => undefined);
const guestLines = (lines: CartLine[]) => lines.map(({ variantId, qty }) => ({ variantId, qty }));

const fromServer = (items: CartItem[]): CartLine[] =>
  items.map((i) => ({
    variantId: i.variantId,
    qty: i.qty,
    itemId: i.itemId,
    info: { name: i.name, brand: i.brand, size: i.size, price: i.price, image: i.image },
  }));

/** Server calls run one after another; when the last one is done the server state is reloaded. */
type Queue = { tail: Promise<void>; pending: number };
const newQueue = (): Queue => ({ tail: Promise.resolve(), pending: 0 });

export function useShopState(user: User | null, toast: (message: string) => void) {
  const userId = user?.id ?? null;
  // An admin has no cart or favorites; what a guest collected on this phone stays with the guest.
  const admin = !!user?.isAdmin;
  const [cart, setCartState] = useState<CartLine[]>([]);
  const [favorites, setFavoritesState] = useState<string[]>([]);
  // False while the current user's cart and favorites are being read (or moved after sign-in).
  const [ready, setReady] = useState(false);
  const cartRef = useRef<CartLine[]>([]);
  const favRef = useRef<string[]>([]);
  // Bumped on every sign-in/out: answers that arrive for the previous user are dropped.
  const epoch = useRef(0);
  const cartQ = useRef(newQueue());
  const favQ = useRef(newQueue());

  const setCart = (next: CartLine[]) => {
    cartRef.current = next;
    setCartState(next);
  };
  const setFavorites = (next: string[]) => {
    favRef.current = next;
    setFavoritesState(next);
  };
  const reloadCart = async (e: number) => {
    const r = await api.cart.get();
    if (e === epoch.current) setCart(fromServer(r.items));
    return fromServer(r.items);
  };
  const reloadFavorites = async (e: number) => {
    const ids = await api.wishlist.list();
    if (e === epoch.current) setFavorites(ids);
  };

  function enqueue(q: Queue, op: () => Promise<unknown>, reload: (e: number) => Promise<unknown>) {
    const e = epoch.current;
    q.pending++;
    q.tail = q.tail
      .then(op)
      .then(
        () => undefined,
        (err: unknown) => {
          if (e === epoch.current) toast(errorMessage(err));
        },
      )
      .then(async () => {
        q.pending--;
        // After the last queued change, show what the server really has (also undoes a failed one).
        if (q.pending === 0 && e === epoch.current) await reload(e).catch(() => undefined);
      });
    return q.tail;
  }

  useEffect(() => {
    const e = ++epoch.current;
    cartQ.current = newQueue();
    favQ.current = newQueue();
    // A new user (or sign-out) starts from an unknown cart until its lists are read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(false);
    if (admin) {
      setCart([]);
      setFavorites([]);
      setReady(true);
      return;
    }
    (async () => {
      const guestCart = await readList<CartLine>(GUEST_CART);
      const guestFavorites = await readList<string>(GUEST_FAVORITES);
      if (e !== epoch.current) return;
      if (!userId) {
        setCart(guestCart.filter((l) => typeof l?.variantId === "string" && l.qty > 0));
        setFavorites(guestFavorites.filter((id) => typeof id === "string"));
        setReady(true);
        return;
      }
      setCart([]);
      setFavorites([]);
      // What the guest collected before signing in joins the account (the server adds quantities).
      if (guestCart.length || guestFavorites.length) {
        let skipped = 0;
        for (const l of guestCart) await api.cart.add(l.variantId, l.qty).catch(() => skipped++);
        for (const id of guestFavorites) await api.wishlist.add(id).catch(() => undefined);
        await AsyncStorage.multiRemove([GUEST_CART, GUEST_FAVORITES]).catch(() => undefined);
        if (skipped && e === epoch.current)
          toast("Neki artikli nisu prebačeni u korpu: nema ih dovoljno na stanju.");
      }
      try {
        await Promise.all([reloadCart(e), reloadFavorites(e)]);
      } catch (err) {
        if (e === epoch.current) toast(errorMessage(err));
      }
      if (e === epoch.current) setReady(true);
    })();
    // Runs only when the signed-in user changes; the helpers read refs, not render state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, admin]);

  const addToCart = (variantId: string) => {
    if (admin) return;
    const lines = cartRef.current;
    const line = lines.find((l) => l.variantId === variantId);
    if (line && line.qty >= MAX_QTY) return;
    const next = line
      ? lines.map((l) => (l.variantId === variantId ? { ...l, qty: l.qty + 1 } : l))
      : [...lines, { variantId, qty: 1 }];
    setCart(next);
    if (!userId) return void writeList(GUEST_CART, guestLines(next));
    void enqueue(cartQ.current, () => api.cart.add(variantId, 1), reloadCart);
  };

  const setQty = (variantId: string, qty: number) => {
    if (admin) return;
    const lines = cartRef.current;
    const line = lines.find((l) => l.variantId === variantId);
    if (!line) return;
    const target = Math.min(MAX_QTY, Math.max(0, Math.round(qty)));
    const delta = target - line.qty;
    if (!delta) return;
    const next = target
      ? lines.map((l) => (l.variantId === variantId ? { ...l, qty: target } : l))
      : lines.filter((l) => l.variantId !== variantId);
    setCart(next);
    if (!userId) return void writeList(GUEST_CART, guestLines(next));
    void enqueue(
      cartQ.current,
      async () => {
        if (delta > 0) return api.cart.add(variantId, delta);
        // Read the server row right before changing it: its id may be new, its quantity may differ.
        const row = (await api.cart.get()).items.find((i) => i.variantId === variantId);
        if (!row) return;
        const left = target === 0 ? 0 : row.qty + delta;
        return left > 0 ? api.cart.setQty(row.itemId, left) : api.cart.remove(row.itemId);
      },
      reloadCart,
    );
  };

  const toggleFav = (productId: string) => {
    if (admin) return;
    const has = favRef.current.includes(productId);
    const next = has
      ? favRef.current.filter((x) => x !== productId)
      : [...favRef.current, productId];
    setFavorites(next);
    if (!userId) return void writeList(GUEST_FAVORITES, next);
    void enqueue(
      favQ.current,
      () => (has ? api.wishlist.remove(productId) : api.wishlist.add(productId)),
      reloadFavorites,
    );
  };

  /** Waits for queued cart changes and returns the server cart (before ordering). */
  const syncCart = async () => {
    if (!userId) return cartRef.current;
    await cartQ.current.tail;
    return reloadCart(epoch.current);
  };

  /** After an order: create_order_from_cart already emptied the server cart. */
  const cartOrdered = () => setCart([]);

  return { cart, favorites, ready, addToCart, setQty, toggleFav, syncCart, cartOrdered };
}
