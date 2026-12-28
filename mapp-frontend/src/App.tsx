import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Platform,
  Pressable,
  StatusBar,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { CircleCheck, Heart, House, LayoutGrid, Sparkles, UserRound } from "lucide-react-native";
import { api, errorMessage, isApiError, setAuthHandlers, type Session, type User } from "./api";
import type { Category, Order, Product, ShippingMethod } from "./catalog";
import { Press, ViewportCtx, isReduced, native, tween } from "./motion";
import { Login, Register } from "./screens/account";
import { Legal } from "./screens/legal";
import { Advisor, defaultPrefs } from "./screens/advisor";
import { AdminDashboard, AdminLogin, AdminOrder, ProductEditor } from "./screens/admin";
import {
  Cart,
  Catalog,
  Checkout,
  Favorites,
  Home,
  OrderDetail,
  Orders,
  ProductScreen,
  Profile,
  Success,
} from "./screens/shop";
import {
  StoreCtx,
  emptyChat,
  type Advisor as AdvisorState,
  type Chat,
  type Load,
  type Route,
  type RouteName,
  type Store,
} from "./store";
import { clearSession, loadSession, saveSession } from "./session";
import { useShopState } from "./shopState";
import { c, sansW, serif } from "./theme";

const tabs: { name: RouteName; label: string; icon: typeof House }[] = [
  { name: "home", label: "Početna", icon: House },
  { name: "catalog", label: "Katalog", icon: LayoutGrid },
  { name: "ai", label: "AI savjet", icon: Sparkles },
  { name: "favorites", label: "Omiljeni", icon: Heart },
  { name: "profile", label: "Profil", icon: UserRound },
];

export default function App() {
  const { width, height } = useWindowDimensions();
  const framed = Platform.OS === "web" && width >= 560;
  const viewport = {
    width: framed ? 400 : width,
    height: framed ? Math.min(860, height - 52) : height,
    top: 0,
  };
  viewport.top = framed ? (height - viewport.height) / 2 : 0;

  const [stack, setStack] = useState<Route[]>([{ name: "home" }]);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalog, setCatalog] = useState<Load>({ status: "loading" });
  const [categories, setCategories] = useState<Category[]>([]);
  const [shipping, setShipping] = useState<ShippingMethod[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoad, setOrdersLoad] = useState<Load>({ status: "loading" });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  // The tokens live in a ref: request handlers read them synchronously, renders don't need them.
  const sessionRef = useRef<Session | null>(null);
  const [advisor, setAdvisor] = useState<AdvisorState>({
    step: 0,
    phase: "form",
    prefs: defaultPrefs,
  });
  const [chat, setChat] = useState<Chat>(emptyChat);
  const [catalogFilter, setCatalogFilter] = useState("Sve");
  const [adminTab, setAdminTab] = useState(0);
  const [toastMessage, setToastMessage] = useState({ text: "", key: 0 });
  const [splash, setSplash] = useState(true);
  const route = stack[stack.length - 1];

  const toast = useCallback(
    (text: string) => setToastMessage((t) => ({ text, key: t.key + 1 })),
    [],
  );

  // Signed out locally at once; the stored tokens are deleted as well.
  const endSession = useCallback(async () => {
    sessionRef.current = null;
    setUser(null);
    setOrders([]);
    setOrdersLoad({ status: "loading" });
    await clearSession();
  }, []);

  // Session: token handlers for every API call, then restore the saved sign-in.
  useEffect(() => {
    setAuthHandlers({
      token: () => sessionRef.current?.access ?? null,
      refresh: async () => {
        const current = sessionRef.current;
        if (!current) return null;
        const next = await api.auth.refresh(current.refresh);
        // Signed out (or in again) while the refresh was running: keep the newer state.
        if (sessionRef.current !== current) return sessionRef.current?.access ?? null;
        sessionRef.current = next;
        await saveSession(next).catch(() => undefined);
        return next.access;
      },
      expired: () => {
        if (!sessionRef.current) return;
        void endSession();
        toast("Prijava je istekla. Prijavi se ponovo.");
      },
    });
    let alive = true;
    (async () => {
      const saved = await loadSession();
      if (!alive) return;
      if (!saved) return setAuthReady(true);
      // Show the saved profile right away; then confirm it (and the role) with the server.
      sessionRef.current = saved.session;
      setUser(saved.user);
      setAuthReady(true);
      try {
        const me = await api.auth.me();
        if (!alive || !sessionRef.current) return;
        setUser(me);
        await saveSession(sessionRef.current, me).catch(() => undefined);
      } catch (e) {
        // No network: stay signed in with the saved profile. A rejected session ends here
        // (a failed refresh has already ended it through expired()).
        if (alive && isApiError(e) && e.kind === "http" && e.status < 500 && sessionRef.current)
          await endSession();
      }
    })();
    return () => {
      alive = false;
      setAuthHandlers(null);
    };
  }, [endSession, toast]);

  const login = async (email: string, password: string) => {
    const r = await api.auth.login(email.trim().toLowerCase(), password);
    sessionRef.current = r.session;
    setUser(r.user);
    // If the keychain write fails the sign-in still works until the app is closed.
    await saveSession(r.session, r.user).catch(() => undefined);
    return r.user;
  };

  const shop = useShopState(user, toast);

  // Shop catalog: every active product, plus categories and shipping methods for the screens.
  // quiet: keep showing the current list while it refreshes (after an order or admin change).
  const loadCatalog = useCallback(async (quiet = false) => {
    if (!quiet) setCatalog({ status: "loading" });
    try {
      const [list, cats, methods] = await Promise.all([
        api.catalog.allProducts(),
        api.catalog.categories().catch(() => [] as Category[]),
        api.catalog.shippingMethods().catch(() => [] as ShippingMethod[]),
      ]);
      setProducts(list);
      setCategories(cats);
      setShipping(methods);
      setCatalog({ status: "ready" });
    } catch (e) {
      if (!quiet) setCatalog({ status: "error", error: errorMessage(e) });
    }
  }, []);
  useEffect(() => {
    // Loaders set their loading state before the first await; the data arrives asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCatalog();
  }, [loadCatalog]);

  const rememberOrder = (o: Order) =>
    setOrders((list) =>
      list.some((x) => x.id === o.id)
        ? list.map((x) => (x.id === o.id ? { ...x, ...o, lines: o.lines ?? x.lines } : x))
        : [o, ...list],
    );
  // The customer's orders (first page of 50, newest first); items come with the detail.
  const userId = user?.id;
  const loadOrders = useCallback(async () => {
    if (!userId) return;
    setOrdersLoad((l) => (l.status === "ready" ? l : { status: "loading" }));
    try {
      const page = await api.orders.list({ limit: 50 });
      setOrders(page.items);
      setOrdersLoad({ status: "ready" });
    } catch (e) {
      setOrdersLoad({ status: "error", error: errorMessage(e) });
    }
  }, [userId]);
  useEffect(() => {
    // Loaders set their loading state before the first await; the data arrives asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadOrders();
  }, [loadOrders]);

  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : [{ name: "home" }]));
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stack.length < 2) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [stack.length]);

  const store: Store = {
    route,
    go: (r) => setStack((s) => [...s, r]),
    back,
    tab: (name) => setStack([{ name }]),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    reset: setStack,
    products,
    catalog,
    reloadCatalog: () => void loadCatalog(),
    refreshCatalog: () => void loadCatalog(true),
    categories,
    shipping,
    favorites: shop.favorites,
    toggleFav: shop.toggleFav,
    cart: shop.cart,
    cartCount: shop.cart.reduce((sum, l) => sum + l.qty, 0),
    cartReady: shop.ready,
    addToCart: shop.addToCart,
    setQty: shop.setQty,
    syncCart: async () => {
      await shop.syncCart();
    },
    orders,
    ordersLoad,
    loadOrders,
    placeOrder: async (input) => {
      // Pending cart changes first: the backend builds the order from the server cart.
      await shop.syncCart();
      const order = await api.orders.create(input);
      shop.cartOrdered();
      rememberOrder(order);
      // Stock went down: refresh what the shop shows, without blocking the success screen.
      void loadCatalog(true);
      return order;
    },
    rememberOrder,
    user,
    authReady,
    admin: !!user?.isAdmin,
    login,
    register: async (r) => {
      const email = r.email.trim().toLowerCase();
      await api.auth.register({
        email,
        password: r.password,
        fullName: r.name.trim(),
        phone: r.phone.trim() || undefined,
      });
      return login(email, r.password).catch(() => null);
    },
    logout: async () => {
      const closing = sessionRef.current;
      await endSession();
      // Revoke the refresh token on the server; offline it simply stays unused.
      if (closing) void api.auth.logout(closing.access).catch(() => undefined);
    },
    advisor,
    setAdvisor,
    chat,
    setChat,
    catalogFilter,
    setCatalogFilter,
    adminTab,
    setAdminTab,
    toast,
  };

  const isAdminRoute = route.name.startsWith("admin");
  const showTabs = tabs.some((t) => t.name === route.name);
  const screen = (() => {
    if (isAdminRoute && route.name !== "adminLogin" && !user?.isAdmin) return <AdminLogin />;
    const id = route.id ?? "";
    switch (route.name) {
      case "home":
        return <Home />;
      case "catalog":
        return <Catalog />;
      case "ai":
        return <Advisor key={advisor.phase} />;
      case "favorites":
        return <Favorites />;
      case "profile":
        return <Profile />;
      case "product":
        return <ProductScreen id={id} />;
      case "cart":
        return <Cart />;
      case "checkout":
        // No guest checkout in the backend: sign in first, then come back here.
        return user ? <Checkout /> : <Login returnTo="checkout" />;
      case "login":
        return <Login returnTo={id} />;
      case "register":
        return <Register returnTo={id} />;
      case "legal":
        return <Legal id={id} />;
      case "success":
        return <Success id={id} />;
      // Orders belong to an account: a guest signs in and lands back here.
      case "orders":
        return user ? <Orders /> : <Login returnTo="orders" />;
      case "order":
        return user ? <OrderDetail id={id} /> : <Login returnTo="orders" />;
      case "adminLogin":
        return user?.isAdmin ? <AdminDashboard /> : <AdminLogin />;
      case "admin":
        return <AdminDashboard />;
      case "adminOrder":
        return <AdminOrder id={id} />;
      case "adminProduct":
        return <ProductEditor id={id} />;
    }
  })();

  const app = (
    <View style={{ flex: 1, backgroundColor: c.bg, overflow: "hidden" }}>
      <StatusBar barStyle="light-content" />
      <View key={`${stack.length}-${route.name}-${route.id ?? ""}`} style={{ flex: 1 }}>
        {screen}
      </View>
      {showTabs && <TabBar active={route.name} width={viewport.width} onTab={store.tab} />}
      <Toast message={toastMessage} />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </View>
  );

  return (
    <ViewportCtx.Provider value={viewport}>
      <StoreCtx.Provider value={store}>
        {framed ? (
          <View
            style={{
              flex: 1,
              backgroundColor: "#050404",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                padding: 6,
                borderRadius: 50,
                backgroundColor: "#1d1a18",
                shadowColor: c.gold,
                shadowOpacity: 0.12,
                shadowRadius: 60,
              }}
            >
              <View
                style={{
                  width: viewport.width,
                  height: viewport.height,
                  borderRadius: 44,
                  overflow: "hidden",
                }}
              >
                {app}
              </View>
            </View>
          </View>
        ) : (
          app
        )}
      </StoreCtx.Provider>
    </ViewportCtx.Provider>
  );
}

function TabBar({
  active,
  width,
  onTab,
}: {
  active: RouteName;
  width: number;
  onTab: (n: RouteName) => void;
}) {
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.name === active),
  );
  const w = width / tabs.length;
  const x = useRef(new Animated.Value(index * w)).current;
  useEffect(
    () =>
      Animated.spring(x, {
        toValue: index * w,
        useNativeDriver: native,
        speed: 14,
        bounciness: 7,
      }).start(),
    [index, w, x],
  );
  return (
    <View
      accessibilityRole="tablist"
      style={{
        height: 74,
        flexDirection: "row",
        backgroundColor: c.surface,
        borderTopWidth: 1,
        borderColor: c.line,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: -1,
          left: 0,
          width: w,
          alignItems: "center",
          transform: [{ translateX: x }],
        }}
      >
        <View style={{ width: 30, height: 2, borderRadius: 2, backgroundColor: c.gold }} />
      </Animated.View>
      {tabs.map((t, i) => {
        const on = i === index;
        const ai = t.name === "ai";
        return (
          <Press
            key={t.name}
            scale={0.88}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: on }}
            onPress={() => onTab(t.name)}
            style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 5 }}
          >
            {ai ? (
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  marginTop: -26,
                  marginBottom: -2,
                  backgroundColor: c.gold,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 4,
                  borderColor: c.bg,
                }}
              >
                <Sparkles size={20} color={c.onGold} strokeWidth={2} />
              </View>
            ) : (
              <t.icon size={22} color={on ? c.gold : c.muted} strokeWidth={on ? 2 : 1.6} />
            )}
            <Text
              numberOfLines={1}
              style={{
                fontSize: 10.5,
                fontFamily: sansW(on ? "700" : "500"),
                color: on ? c.text : c.muted,
              }}
            >
              {t.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

function Toast({ message }: { message: { text: string; key: number } }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!message.key) return;
    v.setValue(0);
    const a = Animated.sequence([tween(v, 1, 420), Animated.delay(1700), tween(v, 0, 380)]);
    a.start();
    return () => a.stop();
  }, [message.key, v]);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        left: 20,
        right: 20,
        bottom: 96,
        alignItems: "center",
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 18,
          paddingVertical: 13,
          borderRadius: 26,
          backgroundColor: c.raised,
          borderWidth: 1,
          borderColor: c.goldLine,
        }}
      >
        <CircleCheck size={18} color={c.gold} />
        <Text style={{ color: c.text, fontSize: 13.5, fontFamily: sansW("600") }}>
          {message.text}
        </Text>
      </View>
    </Animated.View>
  );
}

function Splash({ onDone }: { onDone: () => void }) {
  const letters = "Dekantce".split("");
  const values = useRef(letters.map(() => new Animated.Value(0))).current;
  const line = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  const done = useRef(onDone);
  done.current = onDone;
  const finish = () =>
    Animated.timing(out, {
      toValue: 0,
      duration: isReduced() ? 0 : 500,
      useNativeDriver: native,
    }).start(() => done.current());
  useEffect(() => {
    const a = Animated.sequence([
      Animated.stagger(
        isReduced() ? 0 : 120,
        values.map((v) => tween(v, 1, 800)),
      ),
      tween(line, 1, 700),
      Animated.delay(isReduced() ? 0 : 450),
    ]);
    a.start(({ finished }) => finished && finish());
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: c.bg,
        opacity: out,
      }}
    >
      <Pressable
        accessibilityLabel="Preskoči uvod"
        onPress={finish}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 18 }}
      >
        <View style={{ flexDirection: "row" }}>
          {letters.map((l, i) => (
            <Animated.Text
              key={i}
              style={{
                fontFamily: serif,
                fontSize: 56,
                color: c.text,
                letterSpacing: 2,
                opacity: values[i],
                transform: [
                  {
                    translateY: values[i].interpolate({ inputRange: [0, 1], outputRange: [30, 0] }),
                  },
                ],
              }}
            >
              {l}
            </Animated.Text>
          ))}
        </View>
        <Animated.View
          style={{ width: 120, height: 1, backgroundColor: c.gold, transform: [{ scaleX: line }] }}
        />
        <Animated.Text
          style={{
            fontSize: 11,
            letterSpacing: 4,
            color: c.gold,
            fontFamily: sansW("700"),
            opacity: line,
          }}
        >
          PARFEMI · DEKANTI
        </Animated.Text>
      </Pressable>
    </Animated.View>
  );
}
