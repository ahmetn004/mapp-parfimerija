import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, ScrollView, Switch, Text, View } from "react-native";
import {
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Plus,
  RefreshCcw,
  Replace,
  RotateCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  UserRound,
  ZoomIn,
  ZoomOut,
} from "lucide-react-native";
import {
  centsToInput,
  eur,
  formatDate,
  fromPrice,
  genders,
  inputToCents,
  nextStatuses,
  paymentLabel,
  paymentStatuses,
  sizeKind,
  sizeName,
  sortVariants,
  statuses,
  statusLabel,
  type Brand,
  type Category,
  type Order,
  type PaymentStatus,
  type Product,
  type ProductPhoto,
  type Status,
  type Variant,
} from "../catalog";
import { Appear, CountUp, Press, Reveal, RevealText, Screen, native, useViewport } from "../motion";
import { api, errorMessage, isApiError, type Stats } from "../api";
import { preparePhoto, rotatePhoto } from "../photo";
import { pickImage } from "../picker";
import { ErrorState, Skeleton, SkeletonRows } from "../states";
import { useStore } from "../store";
import { c, PAD, sansW, serif, statusColor, t } from "../theme";
import { Button, Chip, Empty, Field, IconButton, Photo, StatusBadge, TopBar } from "../ui";

/* ---------- Login ---------- */

export function AdminLogin() {
  const { login, replace } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;
  const fail = (message: string) => {
    setError(message);
    Animated.sequence(
      [10, -10, 7, -7, 3, 0].map((toValue) =>
        Animated.timing(shake, { toValue, duration: 55, useNativeDriver: native }),
      ),
    ).start();
  };
  async function submit() {
    if (busy) return;
    if (!email.trim() || !password) return fail("Unesi email i lozinku.");
    setBusy(true);
    setError("");
    try {
      // The backend decides: only profiles.role = 'admin' opens the panel (and admin routes).
      const user = await login(email, password);
      if (user.isAdmin) return replace({ name: "admin" });
      setBusy(false);
      fail("Ovaj nalog nema administratorska prava. Prijavljen si kao kupac.");
    } catch (e) {
      setBusy(false);
      fail(errorMessage(e));
    }
  }
  return (
    <Screen header={<TopBar />} contentStyle={{ padding: PAD + 4, paddingTop: 36, gap: 18 }}>
      <Appear
        style={{
          width: 76,
          height: 76,
          borderRadius: 38,
          backgroundColor: c.goldSoft,
          borderWidth: 1,
          borderColor: c.goldLine,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ShieldCheck size={32} color={c.gold} strokeWidth={1.4} />
      </Appear>
      <View style={{ gap: 10 }}>
        <Appear delay={120}>
          <Text style={t.eyebrow}>Samo za administratore</Text>
        </Appear>
        <RevealText text={"Prijava u *admin* *panel*"} style={t.h1} accent={t.accent} delay={150} />
        <Appear delay={400}>
          <Text style={t.sub}>Upravljaj narudžbama, parfemima i fotografijama.</Text>
        </Appear>
      </View>
      <Animated.View style={{ gap: 14, transform: [{ translateX: shake }] }}>
        <Appear delay={500}>
          <Field
            label="Email"
            icon={Mail}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="ime@primjer.com"
          />
        </Appear>
        <Appear delay={600}>
          <Field
            label="Lozinka"
            icon={Lock}
            value={password}
            onChangeText={setPassword}
            secure={!show}
            autoCapitalize="none"
            right={
              <Press
                onPress={() => setShow(!show)}
                accessibilityLabel={show ? "Sakrij lozinku" : "Prikaži lozinku"}
                style={{ padding: 6 }}
              >
                {show ? <EyeOff size={19} color={c.muted} /> : <Eye size={19} color={c.muted} />}
              </Press>
            }
          />
        </Appear>
        {!!error && (
          <Text accessibilityLiveRegion="assertive" style={[t.small, { color: c.danger }]}>
            {error}
          </Text>
        )}
      </Animated.View>
      <Appear delay={700}>
        <Button
          label={busy ? "Provjera…" : "Prijavi se"}
          icon={busy ? undefined : Lock}
          disabled={busy}
          onPress={submit}
        />
      </Appear>
    </Screen>
  );
}

/* ---------- Shared ---------- */

// Detail screens tell the open lists (dashboard, orders, products) to reload after a change.
const listeners = new Set<() => void>();
const adminChanged = () => listeners.forEach((f) => f());
function useOnAdminChange(fn: () => void) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    const f = () => latest.current();
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
}

type Load = { status: "loading" | "ready" | "missing" | "error"; error?: string };

/** A second step before any change that the server keeps: what will happen, confirm, cancel. */
function Confirm({
  text,
  action,
  danger = false,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  text: string;
  action: string;
  danger?: boolean;
  busy: boolean;
  error: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Appear
      style={{
        padding: 16,
        borderRadius: 20,
        backgroundColor: danger ? "rgba(239,143,146,0.08)" : c.goldSoft,
        borderWidth: 1,
        borderColor: danger ? "rgba(239,143,146,0.35)" : c.goldLine,
        gap: 12,
      }}
    >
      <Text style={t.body}>{text}</Text>
      {!!error && (
        <Text accessibilityLiveRegion="assertive" style={[t.small, { color: c.danger }]}>
          {error}
        </Text>
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button
          small
          variant={danger ? "danger" : "gold"}
          label={busy ? "Šaljem…" : action}
          disabled={busy}
          onPress={onConfirm}
          style={{ flex: 1 }}
        />
        <Button small variant="ghost" label="Odustani" disabled={busy} onPress={onCancel} />
      </View>
    </Appear>
  );
}

/* ---------- Dashboard ---------- */

export function AdminDashboard() {
  const { products, catalog, logout, reset, adminTab, setAdminTab } = useStore();
  const { width } = useViewport();
  const segment = (width - PAD * 2 - 8) / 2;
  const x = useRef(new Animated.Value(adminTab * segment)).current;
  useEffect(
    () =>
      Animated.spring(x, {
        toValue: adminTab * segment,
        useNativeDriver: native,
        speed: 16,
        bounciness: 6,
      }).start(),
    [adminTab, segment, x],
  );
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsError, setStatsError] = useState("");
  const loadStats = useCallback(() => {
    api.admin
      .stats()
      .then((s) => {
        setStats(s);
        setStatsError("");
      })
      .catch((e: unknown) => setStatsError(errorMessage(e)));
  }, []);
  useEffect(loadStats, [loadStats]);
  useOnAdminChange(loadStats);
  const tiles = stats
    ? [
        // GET /api/admin/stats counts revenue only from orders marked paid.
        { label: "Prihod (plaćeno)", value: stats.revenue, format: eur },
        { label: "Nove narudžbe", value: stats.perStatus.pending ?? 0 },
        { label: "Sve narudžbe", value: stats.totalOrders },
        ...(catalog.status === "ready"
          ? [{ label: "Parfemi u prodaji", value: products.length }]
          : []),
      ]
    : [];
  return (
    <Screen
      header={
        <TopBar
          title="Admin panel"
          onBack={() => reset([{ name: "profile" }])}
          right={
            <IconButton
              icon={LogOut}
              label="Odjava"
              onPress={() => {
                void logout();
                reset([{ name: "profile" }]);
              }}
            />
          }
        />
      }
      contentStyle={{ paddingTop: 22, paddingBottom: 40, gap: 20 }}
    >
      <View style={{ paddingHorizontal: PAD, gap: 8 }}>
        <Appear>
          <Text style={t.eyebrow}>Pregled poslovanja</Text>
        </Appear>
        <RevealText text={"Dobro *došli*"} style={t.h1} accent={t.accent} />
      </View>
      {statsError && !stats ? (
        <View style={{ paddingHorizontal: PAD }}>
          <ErrorState
            title="Statistika nije učitana"
            message={statsError}
            onRetry={() => {
              setStatsError("");
              loadStats();
            }}
          />
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: PAD, gap: 12 }}
        >
          {!stats &&
            [0, 1, 2].map((i) => (
              <Skeleton key={i} style={{ width: 150, height: 100, borderRadius: 22 }} />
            ))}
          {tiles.map((s, i) => (
            <Appear
              key={s.label}
              delay={150 + i * 90}
              style={{
                width: 150,
                padding: 18,
                borderRadius: 22,
                backgroundColor: i === 0 ? c.goldSoft : c.surface,
                borderWidth: 1,
                borderColor: i === 0 ? c.goldLine : c.line,
                gap: 10,
              }}
            >
              <Text style={t.small}>{s.label}</Text>
              <CountUp
                value={s.value}
                format={s.format}
                style={{ fontFamily: serif, fontSize: 30, color: i === 0 ? c.gold : c.text }}
              />
            </Appear>
          ))}
        </ScrollView>
      )}
      {!!stats?.lowStock.length && (
        <Reveal
          style={{
            marginHorizontal: PAD,
            padding: 18,
            borderRadius: 22,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.line,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Package size={17} color={c.gold} strokeWidth={1.6} />
            <Text style={[t.label, { flex: 1 }]}>Malo na stanju</Text>
            <Text style={t.small}>{stats.lowStock.length}</Text>
          </View>
          {stats.lowStock.slice(0, 5).map((v) => (
            <View key={v.variantId} style={{ flexDirection: "row", gap: 12 }}>
              <Text style={[t.small, { flex: 1 }]} numberOfLines={1}>
                {v.product} · {v.sku}
              </Text>
              <Text style={[t.small, { color: v.stock === 0 ? c.danger : c.text }]}>
                {v.stock} kom
              </Text>
            </View>
          ))}
        </Reveal>
      )}
      <Appear
        delay={350}
        style={{
          marginHorizontal: PAD,
          flexDirection: "row",
          padding: 4,
          borderRadius: 26,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.line,
        }}
      >
        <Animated.View
          style={{
            position: "absolute",
            top: 4,
            left: 4,
            width: segment,
            height: 44,
            borderRadius: 22,
            backgroundColor: c.gold,
            transform: [{ translateX: x }],
          }}
        />
        {["Narudžbe", "Parfemi"].map((label, i) => (
          <Press
            key={label}
            onPress={() => setAdminTab(i)}
            accessibilityRole="tab"
            accessibilityState={{ selected: adminTab === i }}
            style={{ width: segment, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Text
              style={{
                fontFamily: sansW("700"),
                fontSize: 14,
                color: adminTab === i ? c.onGold : c.text,
              }}
            >
              {label}
            </Text>
          </Press>
        ))}
      </Appear>
      {adminTab === 0 ? <OrdersPanel stats={stats} /> : <ProductsPanel />}
    </Screen>
  );
}

const ORDERS_PAGE = 20;

function OrdersPanel({ stats }: { stats: Stats | null }) {
  const { go, toast } = useStore();
  const [filter, setFilter] = useState<Status | "all">("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);
  const [list, setList] = useState<Order[]>([]);
  const [pages, setPages] = useState({ page: 0, pages: 0, total: 0 });
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [more, setMore] = useState(false);
  const seq = useRef(0);
  const fetchPage = useCallback(
    async (page: number, quiet = false) => {
      const id = ++seq.current;
      if (page === 1 && !quiet) setLoad({ status: "loading" });
      if (page > 1) setMore(true);
      try {
        const r = await api.admin.orders({
          status: filter === "all" ? undefined : filter,
          search: search || undefined,
          page,
          limit: ORDERS_PAGE,
        });
        if (id !== seq.current) return;
        setList((prev) =>
          page === 1
            ? r.items
            : [...prev, ...r.items.filter((o) => !prev.some((p) => p.id === o.id))],
        );
        setPages(r.pagination);
        setLoad({ status: "ready" });
      } catch (e) {
        if (id !== seq.current) return;
        if (page === 1 && !quiet) setLoad({ status: "error", error: errorMessage(e) });
        else toast(errorMessage(e));
      } finally {
        if (id === seq.current) setMore(false);
      }
    },
    [filter, search, toast],
  );
  useEffect(() => {
    // Loading state for a new filter or search; the request itself runs after the first await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchPage(1);
  }, [fetchPage]);
  useOnAdminChange(() => void fetchPage(1, true));
  const count = (s: Status | "all") =>
    stats ? (s === "all" ? stats.totalOrders : (stats.perStatus[s] ?? 0)) : undefined;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ paddingHorizontal: PAD }}>
        <Field
          icon={Search}
          value={query}
          onChangeText={setQuery}
          placeholder="Broj narudžbe ili email kupca"
          autoCapitalize="none"
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: PAD, gap: 8 }}
      >
        {(["all", ...statuses] as const).map((s) => {
          const n = count(s);
          const name = s === "all" ? "Sve" : statusLabel[s];
          return (
            <Chip
              key={s}
              label={n === undefined ? name : `${name} · ${n}`}
              selected={filter === s}
              onPress={() => setFilter(s)}
            />
          );
        })}
      </ScrollView>
      <View style={{ paddingHorizontal: PAD, gap: 12 }}>
        {load.status === "loading" && <SkeletonRows count={3} height={110} />}
        {load.status === "error" && (
          <ErrorState message={load.error ?? ""} onRetry={() => void fetchPage(1)} />
        )}
        {load.status === "ready" && list.length === 0 && (
          <Empty
            icon={Package}
            title={search ? "Nema rezultata" : "Nema narudžbi"}
            text={
              search
                ? "Nijedna narudžba ne odgovara pretrazi. Traži po broju (DEK-…) ili emailu."
                : filter === "all"
                  ? "Narudžbe kupaca će se pojaviti ovdje."
                  : "Nijedna narudžba nema ovaj status."
            }
          />
        )}
        {load.status === "ready" &&
          list.map((o, i) => (
            <Reveal key={o.id} delay={Math.min(i, 4) * 70}>
              <Press
                scale={0.98}
                onPress={() => go({ name: "adminOrder", id: o.id })}
                accessibilityLabel={`Narudžba ${o.number}, ${statusLabel[o.status]}`}
                style={{
                  padding: 18,
                  borderRadius: 22,
                  backgroundColor: c.surface,
                  borderWidth: 1,
                  borderColor: c.line,
                  gap: 12,
                  borderLeftWidth: 3,
                  borderLeftColor: statusColor[o.status],
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text style={t.h3}>{o.number}</Text>
                  <StatusBadge status={o.status} />
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                  }}
                >
                  <View style={{ gap: 3, flex: 1 }}>
                    <Text style={t.label}>
                      {o.customer.name || o.address.recipientName || o.customer.email}
                    </Text>
                    <Text style={t.small}>
                      {[o.address.city, formatDate(o.createdAt), paymentLabel[o.paymentStatus]]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: serif, fontSize: 22, color: c.gold }}>
                    {eur(o.total)}
                  </Text>
                </View>
              </Press>
            </Reveal>
          ))}
        {load.status === "ready" && pages.page < pages.pages && (
          <Button
            small
            variant="ghost"
            label={more ? "Učitavam…" : `Učitaj još (${list.length} od ${pages.total})`}
            disabled={more}
            onPress={() => void fetchPage(pages.page + 1)}
          />
        )}
      </View>
    </View>
  );
}

function ProductsPanel() {
  const { go, toast, refreshCatalog } = useStore();
  // The admin list has hidden products too; the shop catalog in the store has only active ones.
  const [list, setList] = useState<Product[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const load = useCallback(() => {
    api.admin
      .products()
      .then((p) => {
        setList(p);
        setError("");
      })
      .catch((e: unknown) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);
  useOnAdminChange(load);
  async function toggle(p: Product, active: boolean) {
    const flip = (on: boolean) =>
      setList((l) => l?.map((x) => (x.id === p.id ? { ...x, active: on } : x)) ?? l);
    flip(active);
    setBusy((b) => [...b, p.id]);
    try {
      await api.admin.setActive(p.id, active);
      toast(active ? `${p.name} je vidljiv u prodavnici` : `${p.name} je sakriven iz prodavnice`);
      refreshCatalog();
    } catch (e) {
      flip(!active);
      toast(errorMessage(e));
    } finally {
      setBusy((b) => b.filter((x) => x !== p.id));
    }
  }
  const q = query.trim().toLowerCase();
  const shown = (list ?? []).filter((p) => !q || `${p.brand} ${p.name}`.toLowerCase().includes(q));
  return (
    <View style={{ paddingHorizontal: PAD, gap: 14 }}>
      <Button
        label="Dodaj novi parfem"
        icon={Plus}
        onPress={() => go({ name: "adminProduct", id: "new" })}
      />
      <Field
        icon={Search}
        value={query}
        onChangeText={setQuery}
        placeholder="Pretraži parfeme"
        autoCapitalize="none"
      />
      {!list && !error && <SkeletonRows count={4} height={82} />}
      {!list && !!error && (
        <ErrorState
          message={error}
          onRetry={() => {
            setError("");
            load();
          }}
        />
      )}
      {list && shown.length === 0 && (
        <Empty
          icon={Search}
          title={q ? "Nema rezultata" : "Katalog je prazan"}
          text={q ? "Nijedan parfem ne odgovara pretrazi." : "Dodaj prvi parfem u katalog."}
        />
      )}
      {shown.map((p, i) => {
        const stock = p.variants.reduce((s, v) => s + v.stock, 0);
        return (
          <Reveal key={p.id} delay={Math.min(i, 4) * 60}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                padding: 12,
                borderRadius: 22,
                backgroundColor: c.surface,
                borderWidth: 1,
                borderColor: c.line,
                opacity: p.active ? 1 : 0.6,
              }}
            >
              <Press
                scale={0.97}
                onPress={() => go({ name: "adminProduct", id: p.id })}
                accessibilityLabel={`Uredi ${p.name}`}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 14 }}
              >
                <Photo photo={p.photos[0]} radius={12} style={{ width: 58 }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={[
                      t.small,
                      {
                        fontSize: 11,
                        letterSpacing: 1.1,
                        textTransform: "uppercase",
                        fontFamily: sansW("700"),
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {p.brand}
                    {p.active ? "" : " · skriven"}
                  </Text>
                  <Text style={t.label} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={t.small}>
                    {p.variants.length ? `od ${eur(fromPrice(p))} · ` : "bez veličina · "}
                    {stock} kom na stanju
                  </Text>
                </View>
              </Press>
              <Switch
                accessibilityLabel={`${p.name} vidljiv u prodavnici`}
                value={p.active}
                disabled={busy.includes(p.id)}
                onValueChange={(active) => void toggle(p, active)}
                trackColor={{ false: c.line, true: c.gold }}
                thumbColor={c.text}
                {...({ activeThumbColor: c.text } as object)}
              />
            </View>
          </Reveal>
        );
      })}
    </View>
  );
}

/* ---------- Order detail ---------- */

type Pending =
  | { kind: "status"; value: Status }
  | { kind: "payment"; value: PaymentStatus }
  | { kind: "delete" };

export function AdminOrder({ id }: { id: string }) {
  const { toast, back, refreshCatalog } = useStore();
  const [o, setO] = useState<Order | null>(null);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  useEffect(() => {
    let live = true;
    api.admin
      .order(id)
      .then((order) => {
        if (!live) return;
        setO(order);
        setLoad({ status: "ready" });
      })
      .catch((e: unknown) => {
        if (!live) return;
        setLoad(
          isApiError(e) && e.status === 404
            ? { status: "missing" }
            : { status: "error", error: errorMessage(e) },
        );
      });
    return () => {
      live = false;
    };
  }, [id, attempt]);
  const ask = (p: Pending) => {
    setActionError("");
    setPending(p);
  };
  async function apply() {
    if (!pending || !o) return;
    setBusy(true);
    setActionError("");
    try {
      if (pending.kind === "delete") {
        await api.admin.deleteOrder(o.id);
        adminChanged();
        toast(`Narudžba ${o.number} je obrisana`);
        back();
        return;
      }
      const next =
        pending.kind === "status"
          ? await api.admin.setStatus(
              o.id,
              pending.value as Exclude<Status, "pending" | "refunded">,
            )
          : await api.admin.setPayment(o.id, pending.value);
      // Status routes return the order row without items: keep the ones already shown.
      setO({ ...next, lines: next.lines ?? o.lines });
      toast(
        pending.kind === "status"
          ? `Status promijenjen: ${statusLabel[pending.value]}`
          : `Plaćanje: ${paymentLabel[pending.value]}`,
      );
      // A cancelled order puts its items back on the shelf.
      if (pending.kind === "status" && pending.value === "cancelled") refreshCatalog();
      setPending(null);
      adminChanged();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (!o) {
    if (load.status === "loading")
      return (
        <Screen header={<TopBar />} contentStyle={{ padding: PAD, gap: 14 }}>
          <Skeleton style={{ height: 34, width: 140, borderRadius: 17 }} />
          <Skeleton style={{ height: 44, width: "50%" }} />
          <SkeletonRows count={3} height={110} />
        </Screen>
      );
    if (load.status === "error")
      return (
        <Screen header={<TopBar />} contentStyle={{ padding: PAD }}>
          <ErrorState
            message={load.error ?? ""}
            onRetry={() => {
              setLoad({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          />
        </Screen>
      );
    return (
      <Screen header={<TopBar />}>
        <Empty
          icon={Package}
          title="Narudžba nije pronađena"
          text="Možda je obrisana."
          action="Nazad"
          onAction={back}
        />
      </Screen>
    );
  }
  // Only the moves the backend accepts; delivered, cancelled and refunded are final.
  const options: Status[] = [o.status, ...nextStatuses[o.status]];
  const confirmFor = (kind: Pending["kind"]) =>
    pending?.kind === kind ? (
      <Confirm
        text={
          pending.kind === "status"
            ? `Promijeniti status narudžbe ${o.number} u „${statusLabel[pending.value]}“?${
                pending.value === "cancelled" ? " Artikli se vraćaju na stanje." : ""
              }`
            : pending.kind === "payment"
              ? `Označiti plaćanje kao „${paymentLabel[pending.value]}“?`
              : `Trajno obrisati narudžbu ${o.number}? Ovo se ne može poništiti.`
        }
        action={pending.kind === "delete" ? "Obriši" : "Potvrdi"}
        danger={
          pending.kind === "delete" || (pending.kind === "status" && pending.value === "cancelled")
        }
        busy={busy}
        error={actionError}
        onConfirm={() => void apply()}
        onCancel={() => setPending(null)}
      />
    ) : null;
  return (
    <Screen
      header={<TopBar title={`Narudžba ${o.number}`} />}
      contentStyle={{ padding: PAD, gap: 22, paddingBottom: 40 }}
    >
      <Appear style={{ gap: 10 }}>
        <StatusBadge status={o.status} />
        <Text style={{ fontFamily: serif, fontSize: 40, color: c.text }}>{eur(o.total)}</Text>
        <Text style={t.small}>
          {formatDate(o.createdAt)} · pouzećem · {paymentLabel[o.paymentStatus]}
        </Text>
      </Appear>

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Promijeni status</Text>
        {options.length === 1 && (
          <Text style={t.small}>Ovo je završni status: dalje promjene nisu moguće.</Text>
        )}
        <View
          style={{
            borderRadius: 22,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.line,
            overflow: "hidden",
          }}
        >
          {options.map((s, i) => {
            const on = o.status === s;
            const chosen = pending?.kind === "status" && pending.value === s;
            return (
              <Press
                key={s}
                scale={0.98}
                disabled={busy}
                onPress={() => {
                  if (!on) ask({ kind: "status", value: s });
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  padding: 16,
                  borderTopWidth: i ? 1 : 0,
                  borderColor: c.line,
                  backgroundColor: on || chosen ? statusColor[s] + "14" : "transparent",
                }}
              >
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: statusColor[s],
                  }}
                />
                <Text style={[t.label, { flex: 1 }]}>
                  {statusLabel[s]}
                  {on ? " (trenutni)" : ""}
                </Text>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    borderWidth: 1,
                    borderColor: on || chosen ? statusColor[s] : c.faint,
                    backgroundColor: on ? statusColor[s] : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {on && <Check size={13} color={c.bg} strokeWidth={3} />}
                </View>
              </Press>
            );
          })}
        </View>
        {confirmFor("status")}
      </Reveal>

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Plaćanje pouzećem</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {paymentStatuses.map((p) => (
            <Chip
              key={p}
              label={paymentLabel[p]}
              selected={pending?.kind === "payment" ? pending.value === p : o.paymentStatus === p}
              onPress={() => {
                if (busy) return;
                if (p === o.paymentStatus) setPending(null);
                else ask({ kind: "payment", value: p });
              }}
            />
          ))}
        </View>
        {confirmFor("payment")}
      </Reveal>

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Kupac</Text>
        <View
          style={{
            padding: 18,
            borderRadius: 22,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.line,
            gap: 14,
          }}
        >
          {(
            [
              [UserRound, o.address.recipientName || o.customer.name],
              [Phone, o.address.phone || o.customer.phone],
              [Mail, o.customer.email],
              [
                MapPin,
                [
                  o.address.line1,
                  o.address.line2,
                  [o.address.postalCode, o.address.city].filter(Boolean).join(" "),
                  o.address.country,
                ]
                  .filter(Boolean)
                  .join(", "),
              ],
              [Truck, o.shippingMethod ?? ""],
              [MessageSquare, o.note],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([Icon, v], i) => (
              <View key={i} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <Icon size={17} color={c.gold} strokeWidth={1.6} />
                <Text style={[t.body, { flex: 1 }]}>{v}</Text>
              </View>
            ))}
        </View>
      </Reveal>

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Artikli</Text>
        <View
          style={{
            padding: 18,
            borderRadius: 22,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.line,
            gap: 12,
          }}
        >
          {(o.lines ?? []).map((l) => (
            <View key={l.id} style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={t.label}>{l.name}</Text>
                <Text style={t.small}>
                  {[l.brand, `${l.size} × ${l.qty}`, l.sku].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <Text style={t.label}>{eur(l.total)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: c.line }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={t.sub}>Međuzbir</Text>
            <Text style={t.label}>{eur(o.subtotal)}</Text>
          </View>
          {o.discount > 0 && (
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={t.sub}>Popust{o.couponCode ? ` (${o.couponCode})` : ""}</Text>
              <Text style={t.label}>−{eur(o.discount)}</Text>
            </View>
          )}
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={t.sub}>Dostava</Text>
            <Text style={t.label}>{o.shipping ? eur(o.shipping) : "Besplatna"}</Text>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={t.label}>Ukupno</Text>
            <Text style={[t.label, { color: c.gold }]}>{eur(o.total)}</Text>
          </View>
        </View>
      </Reveal>

      {/* The backend keeps no status history, only when the order was created and last changed. */}
      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Vrijeme</Text>
        {(
          [
            ["Kreirana", o.createdAt],
            ["Posljednja promjena", o.updatedAt],
          ] as const
        ).map(([label, at], i) => (
          <View
            key={label}
            style={{ flexDirection: "row", gap: 12, alignItems: "center", opacity: i ? 1 : 0.7 }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i ? statusColor[o.status] : c.faint,
              }}
            />
            <Text style={[t.label, { flex: 1 }]}>{label}</Text>
            <Text style={t.small}>{formatDate(at)}</Text>
          </View>
        ))}
      </Reveal>

      {/* DELETE /api/admin/orders/:id accepts only cancelled orders. */}
      {o.status === "cancelled" && (
        <Reveal style={{ gap: 12 }}>
          {pending?.kind === "delete" ? (
            confirmFor("delete")
          ) : (
            <Button
              variant="danger"
              icon={Trash2}
              label="Obriši otkazanu narudžbu"
              disabled={busy}
              onPress={() => ask({ kind: "delete" })}
            />
          )}
        </Reveal>
      )}
    </Screen>
  );
}

/* ---------- Product editor ---------- */

/** A photo in the editor: from the server (cover or gallery row) or picked on this phone. */
type EditorPhoto = ProductPhoto & { key: string; local: boolean };
/** A size as edited: the text fields stay as typed until save. */
type VariantDraft = { v: Variant; price: string; stock: string; ml: string };

const MAX_PHOTOS = 8;
const FULL_ML = 100;
let photoKey = 0;
const nextKey = () => `photo-${++photoKey}`;

const newVariant = (ml: number, fullBottle: boolean): Variant => ({
  id: `new-${fullBottle ? "full" : ml}-${Date.now()}`,
  sku: "",
  label: fullBottle ? "Full bottle" : `${ml} ml`,
  ml,
  price: 0,
  comparePrice: null,
  stock: 0,
  lowStock: 5,
  fullBottle,
  active: true,
});
// The sizes the shop sells today (as in the database).
const standardSizes = [
  { ml: 5, full: false },
  { ml: 10, full: false },
  { ml: 20, full: false },
  { ml: FULL_ML, full: true },
];
const hasSize = (list: VariantDraft[], s: { ml: number; full: boolean }) =>
  list.some((d) => (s.full ? d.v.fullBottle : !d.v.fullBottle && d.v.ml === s.ml));
const toDraft = (v: Variant): VariantDraft => ({
  v,
  price: v.price ? centsToInput(v.price) : "",
  stock: String(v.stock),
  ml: String(v.ml),
});
const blank = (): Product => ({
  id: "",
  slug: "",
  brandId: "",
  brand: "",
  name: "",
  gender: "Unisex",
  family: "",
  description: "",
  concentration: "",
  notes: [],
  pyramid: { top: [], heart: [], base: [] },
  categories: [],
  variants: standardSizes.map((s) => newVariant(s.ml, s.full)),
  photos: [],
  active: true,
  bestseller: false,
  featured: false,
  newArrival: false,
  rating: { average: null, count: 0 },
});
const skuPart = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/** The typed name's existing brand; case, accents and spacing do not matter ("creed" is Creed). */
const findBrand = (brands: Brand[], name: string) =>
  brands.find((b) => skuPart(b.name) === skuPart(name));
const splitNotes = (text: string) =>
  Array.from(
    new Set(
      text
        .split(",")
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => n[0].toLocaleUpperCase("bs") + n.slice(1)),
    ),
  );
const sameVariant = (a: Variant, b: Variant) =>
  a.label === b.label &&
  a.ml === b.ml &&
  a.sku === b.sku &&
  a.price === b.price &&
  a.stock === b.stock &&
  a.active === b.active;

export function ProductEditor({ id }: { id: string }) {
  const { back, toast, refreshCatalog } = useStore();
  const { width } = useViewport();
  const isNew = id === "new";
  // Set once the product exists on the server (right away when editing, after the first save
  // when new), so a retry after a failed photo upload updates instead of creating a copy.
  const [productId, setProductId] = useState(isNew ? "" : id);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [draft, setDraft] = useState<Product>(blank);
  const [notes, setNotes] = useState({ top: "", heart: "", base: "" });
  const [variants, setVariants] = useState<VariantDraft[]>(() => blank().variants.map(toDraft));
  const saved = useRef<{ active: boolean; variants: Variant[] }>({ active: true, variants: [] });
  const [cover, setCover] = useState<EditorPhoto | null>(null);
  const [savedCover, setSavedCover] = useState<EditorPhoto | null>(null);
  const [gallery, setGallery] = useState<EditorPhoto[]>([]);
  // null: the gallery could not be read (the public route hides inactive products).
  const [galleryKnown, setGalleryKnown] = useState(true);
  const [removed, setRemoved] = useState<string[]>([]);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");
  const [working, setWorking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([
      api.admin.brands(),
      api.admin.categories(),
      isNew ? Promise.resolve(null) : api.admin.products(),
    ])
      .then(([b, cats, list]) => {
        if (!live) return;
        setBrands(b);
        setCategories(cats);
        if (isNew) return setLoad({ status: "ready" });
        const p = list?.find((x) => x.id === id);
        if (!p) return setLoad({ status: "missing" });
        setDraft(p);
        setNotes({
          top: p.pyramid.top.join(", "),
          heart: p.pyramid.heart.join(", "),
          base: p.pyramid.base.join(", "),
        });
        setVariants(p.variants.map(toDraft));
        saved.current = { active: p.active, variants: p.variants };
        const main = p.photos.find((x) => x.main);
        const c0 = main ? { ...main, key: nextKey(), local: false } : null;
        setCover(c0);
        setSavedCover(c0);
        setLoad({ status: "ready" });
        // The admin list has no gallery: the public detail route has it (active products only).
        api.catalog
          .product(id)
          .then((d) => {
            if (!live) return;
            setGallery(
              d.photos
                .filter((x) => !x.main && x.id)
                .map((x) => ({ ...x, key: nextKey(), local: false })),
            );
            setGalleryKnown(true);
          })
          .catch(() => {
            if (live) setGalleryKnown(false);
          });
      })
      .catch((e: unknown) => {
        if (live) setLoad({ status: "error", error: errorMessage(e) });
      });
    return () => {
      live = false;
    };
  }, [id, isNew, attempt]);

  const set = (p: Partial<Product>) => setDraft((d) => ({ ...d, ...p }));
  const photos = [...(cover ? [cover] : []), ...gallery];
  const photo = photos[Math.min(selected, photos.length - 1)] as EditorPhoto | undefined;
  const isCover = !!photo && photo === cover;
  const editPhoto = (p: Partial<EditorPhoto>) => {
    if (!photo) return;
    const next = { ...photo, ...p };
    if (isCover) setCover(next);
    else setGallery((g) => g.map((x) => (x.key === photo.key ? next : x)));
  };

  async function addPhoto(replace = false) {
    try {
      const uri = await pickImage();
      if (!uri) return;
      const next: EditorPhoto = { src: uri, zoom: 1, rotation: 0, key: nextKey(), local: true };
      if (replace && photo) {
        if (isCover) setCover({ ...next, main: true });
        else {
          if (!photo.local && photo.id) setRemoved((r) => [...r, photo.id!]);
          setGallery((g) => g.map((x) => (x.key === photo.key ? next : x)));
        }
      } else if (!cover) {
        setCover({ ...next, main: true });
        setSelected(0);
      } else {
        setGallery((g) => [...g, next]);
        setSelected(photos.length);
      }
      setError("");
    } catch {
      setError("Slika nije učitana. Provjeri dozvolu za pristup galeriji.");
    }
  }
  function removePhoto() {
    if (!photo) return;
    if (isCover) {
      // An uploaded cover can only be replaced; a new one is dropped (back to the saved one).
      setCover(savedCover);
    } else {
      if (!photo.local && photo.id) setRemoved((r) => [...r, photo.id!]);
      setGallery((g) => g.filter((x) => x.key !== photo.key));
      setSelected(Math.max(0, selected - 1));
    }
  }
  async function rotate() {
    if (!photo?.local || typeof photo.src !== "string") return;
    setWorking(true);
    try {
      // Baked into the file right away, so the preview and the upload are the same picture.
      editPhoto({ src: await rotatePhoto(photo.src) });
    } catch {
      setError("Slika nije rotirana. Pokušaj ponovo.");
    } finally {
      setWorking(false);
    }
  }

  function build(): Product | string {
    const name = draft.name.trim();
    const typed = draft.brand.trim().replace(/\s+/g, " ");
    if (!typed) return "Upiši brend.";
    // The backend makes the brand's slug from these characters.
    if (!skuPart(typed)) return "Naziv brenda mora imati barem jedno latinično slovo ili broj.";
    const brand = findBrand(brands, typed);
    if (!name) return "Unesi naziv parfema.";
    const pyramid = {
      top: splitNotes(notes.top),
      heart: splitNotes(notes.heart),
      base: splitNotes(notes.base),
    };
    const all = Array.from(new Set([...pyramid.top, ...pyramid.heart, ...pyramid.base]));
    if (!all.length) return "Unesi barem jednu mirisnu notu.";
    if (!variants.length) return "Dodaj barem jednu veličinu.";
    const base = skuPart(`${brand?.name ?? typed} ${name}`);
    const built: Variant[] = [];
    for (const d of variants) {
      const price = inputToCents(d.price);
      const stock = Number(d.stock);
      const ml = d.v.fullBottle ? Number(d.ml) : d.v.ml;
      const what = d.v.fullBottle ? "pune bočice" : sizeName(d.v);
      if (!Number.isFinite(price) || price <= 0)
        return `Cijena za ${what} mora biti pozitivan iznos u eurima, npr. 4,50.`;
      if (!/^\d+$/.test(d.stock.trim()) || stock > 100000)
        return `Stanje za ${what} mora biti cijeli broj (0 ili više).`;
      if (!Number.isInteger(ml) || ml <= 0 || ml > 1000)
        return "Zapremina pune bočice mora biti cijeli broj mililitara, npr. 100.";
      built.push({
        ...d.v,
        price,
        stock,
        ml,
        sku: d.v.sku || `${base}-${d.v.fullBottle ? "FULL" : `${ml}ML`}`,
      });
    }
    return {
      ...draft,
      // Empty for a new brand: save() creates it first.
      brandId: brand?.id ?? "",
      brand: brand?.name ?? typed,
      name,
      description: draft.description.trim(),
      family: draft.family.trim(),
      concentration: draft.concentration.trim(),
      pyramid,
      notes: all,
      variants: sortVariants(built),
    };
  }

  async function save() {
    if (saving || working) return;
    const product = build();
    if (typeof product === "string") return setError(product);
    if (!productId && !cover) return setError("Dodaj naslovnu fotografiju.");
    setError("");
    let pid = productId;
    let coverNow = cover;
    let galleryNow = gallery;
    let removedNow = removed;
    let step = "Podaci o parfemu";
    try {
      setSaving("Spremam podatke…");
      if (!product.brandId) {
        step = "Brend";
        const brand = await api.admin.createBrand(product.brand);
        // Known from now on, so a retry after a later error does not create it again.
        setBrands((list) => [...list, brand]);
        product.brandId = brand.id;
        step = "Podaci o parfemu";
      }
      if (!pid) {
        const created = await api.admin.createProduct(product);
        pid = created.id;
        setProductId(pid);
        setDraft((d) => ({ ...d, id: pid, slug: created.slug }));
        setVariants(created.variants.map(toDraft));
        saved.current = { active: created.active, variants: created.variants };
      } else {
        await api.admin.updateProduct({ ...product, id: pid });
        if (product.active !== saved.current.active) {
          step = "Vidljivost";
          await api.admin.setActive(pid, product.active);
          saved.current.active = product.active;
        }
        step = "Veličine";
        const done: Variant[] = [];
        for (const v of product.variants) {
          const before = saved.current.variants.find((x) => x.id === v.id);
          if (!before) done.push(await api.admin.createVariant(pid, v));
          else if (!sameVariant(before, v)) done.push(await api.admin.updateVariant(v));
          else done.push(before);
        }
        saved.current.variants = done;
        setVariants(done.map(toDraft));
      }
      if (coverNow?.local && typeof coverNow.src === "string") {
        step = "Naslovna fotografija";
        setSaving("Šaljem naslovnu fotografiju…");
        const r = await api.admin.uploadMain(pid, await preparePhoto(coverNow.src, coverNow.zoom));
        coverNow = {
          src: r.image_url,
          zoom: 1,
          rotation: 0,
          main: true,
          key: coverNow.key,
          local: false,
        };
        setSavedCover(coverNow);
      }
      for (const imageId of removed) {
        step = "Brisanje fotografije";
        setSaving("Brišem uklonjene fotografije…");
        await api.admin.deleteGallery(pid, imageId);
        removedNow = removedNow.filter((x) => x !== imageId);
      }
      const uploads = gallery.filter((g) => g.local);
      for (const [i, g] of uploads.entries()) {
        step = "Fotografija galerije";
        setSaving(`Šaljem fotografiju ${i + 1} od ${uploads.length}…`);
        if (typeof g.src !== "string") continue;
        const row = await api.admin.uploadGallery(pid, await preparePhoto(g.src, g.zoom));
        galleryNow = galleryNow.map((x) =>
          x.key === g.key ? { ...x, src: row.image_url, zoom: 1, id: row.id, local: false } : x,
        );
      }
      adminChanged();
      refreshCatalog();
      toast(productId ? "Parfem je sačuvan" : "Parfem je dodan u katalog");
      back();
    } catch (e) {
      setError(`${step}: ${errorMessage(e)}`);
      // Whatever reached the server stays; the next save continues from here.
      if (pid) adminChanged();
    } finally {
      setCover(coverNow);
      setGallery(galleryNow);
      setRemoved(removedNow);
      setSaving("");
    }
  }

  async function remove() {
    if (!productId) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setSaving("Brišem…");
    try {
      const r = await api.admin.deleteProduct(productId);
      adminChanged();
      refreshCatalog();
      // A product that is part of an order is hidden by the backend instead of deleted.
      toast(
        r.deleted ? "Parfem je obrisan" : "Parfem ima narudžbe, pa je sakriven umjesto brisanja",
      );
      back();
    } catch (e) {
      setError(errorMessage(e));
      setConfirmDelete(false);
    } finally {
      setSaving("");
    }
  }

  const preview = width - PAD * 2;
  const thumb = 64;
  const title = isNew ? "Novi parfem" : "Uredi parfem";
  if (load.status !== "ready")
    return (
      <Screen header={<TopBar title={title} />} contentStyle={{ padding: PAD, gap: 16 }}>
        {load.status === "loading" && (
          <>
            <Skeleton style={{ width: preview, aspectRatio: 384 / 432, borderRadius: 24 }} />
            <SkeletonRows count={3} height={56} />
          </>
        )}
        {load.status === "error" && (
          <ErrorState
            message={load.error ?? ""}
            onRetry={() => {
              setLoad({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          />
        )}
        {load.status === "missing" && (
          <Empty
            icon={Search}
            title="Parfem nije pronađen"
            text="Možda je obrisan."
            action="Nazad"
            onAction={back}
          />
        )}
      </Screen>
    );
  const knownBrand = findBrand(brands, draft.brand);
  // While a new name is being typed only the similar brands stay; otherwise all are offered.
  const brandHints = knownBrand
    ? brands
    : brands.filter((b) => skuPart(b.name).includes(skuPart(draft.brand)));
  const missingSizes = standardSizes.filter((s) => !hasSize(variants, s));
  const editVariant = (i: number, p: Partial<VariantDraft> & { active?: boolean }) =>
    setVariants((list) =>
      list.map((d, j) =>
        j === i
          ? { ...d, ...p, v: p.active === undefined ? d.v : { ...d.v, active: p.active } }
          : d,
      ),
    );
  return (
    <Screen
      header={<TopBar title={title} />}
      footer={
        <View
          style={{
            padding: PAD,
            paddingTop: 14,
            backgroundColor: c.surface,
            borderTopWidth: 1,
            borderColor: c.line,
            gap: 8,
          }}
        >
          {!!error && (
            <Text accessibilityLiveRegion="assertive" style={[t.small, { color: c.danger }]}>
              {error}
            </Text>
          )}
          <Button
            label={saving || (productId ? "Sačuvaj promjene" : "Dodaj u katalog")}
            icon={saving ? undefined : Check}
            disabled={!!saving || working}
            onPress={() => void save()}
          />
        </View>
      }
      contentStyle={{ padding: PAD, gap: 22, paddingBottom: 40 }}
    >
      <Appear style={{ gap: 12 }}>
        <View
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
        >
          <Text style={t.eyebrow}>Fotografije</Text>
          <Text style={t.small}>
            {photos.length} / {MAX_PHOTOS}
          </Text>
        </View>
        {photo ? (
          <View>
            <Photo photo={photo} radius={24} style={{ width: preview }} />
            <View
              style={{
                position: "absolute",
                top: 12,
                left: 12,
                flexDirection: "row",
                gap: 8,
              }}
            >
              {isCover && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 10,
                    height: 26,
                    borderRadius: 13,
                    backgroundColor: "rgba(10,9,8,0.7)",
                  }}
                >
                  <Star size={12} color={c.gold} fill={c.gold} />
                  <Text style={{ color: c.gold, fontSize: 11, fontFamily: sansW("800") }}>
                    NASLOVNA
                  </Text>
                </View>
              )}
              {photo.local && (
                <View
                  style={{
                    justifyContent: "center",
                    paddingHorizontal: 10,
                    height: 26,
                    borderRadius: 13,
                    backgroundColor: "rgba(10,9,8,0.7)",
                  }}
                >
                  <Text style={{ color: c.text, fontSize: 11, fontFamily: sansW("800") }}>
                    NIJE POSLANA
                  </Text>
                </View>
              )}
            </View>
            {/* Edits apply to new photos only: the server stores uploaded files as they are. */}
            {photo.local && (
              <View
                style={{
                  position: "absolute",
                  bottom: 12,
                  left: 12,
                  right: 12,
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                <IconButton
                  icon={ZoomOut}
                  glass
                  label="Smanji"
                  onPress={() => editPhoto({ zoom: Math.max(1, +(photo.zoom - 0.1).toFixed(2)) })}
                />
                <IconButton
                  icon={ZoomIn}
                  glass
                  label="Uvećaj"
                  onPress={() => editPhoto({ zoom: Math.min(2.5, +(photo.zoom + 0.1).toFixed(2)) })}
                />
                <IconButton
                  icon={RotateCw}
                  glass
                  label="Rotiraj za 90 stepeni"
                  onPress={() => void rotate()}
                />
                <IconButton
                  icon={RefreshCcw}
                  glass
                  label="Poništi uvećanje"
                  onPress={() => editPhoto({ zoom: 1 })}
                />
              </View>
            )}
          </View>
        ) : (
          <Press
            onPress={() => void addPhoto()}
            accessibilityLabel="Dodaj fotografiju"
            style={{
              width: preview,
              aspectRatio: 384 / 432,
              borderRadius: 24,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: c.goldLine,
              backgroundColor: c.surface,
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
            }}
          >
            <ImagePlus size={36} color={c.gold} strokeWidth={1.3} />
            <Text style={t.label}>Dodaj naslovnu fotografiju</Text>
            <Text style={t.small}>JPEG, PNG ili WebP iz galerije</Text>
          </Press>
        )}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10 }}
        >
          {photos.map((p, i) => (
            <Press
              key={p.key}
              onPress={() => setSelected(i)}
              accessibilityLabel={
                i === 0 && cover ? "Naslovna fotografija" : `Fotografija ${i + 1}`
              }
              accessibilityState={{ selected: p === photo }}
              style={{
                borderRadius: 14,
                borderWidth: 2,
                borderColor: p === photo ? c.gold : "transparent",
              }}
            >
              <Photo photo={p} radius={12} style={{ width: thumb }} />
            </Press>
          ))}
          {photos.length > 0 && photos.length < MAX_PHOTOS && (
            <Press
              onPress={() => void addPhoto()}
              accessibilityLabel="Dodaj još jednu fotografiju"
              style={{
                width: thumb + 4,
                aspectRatio: 384 / 432,
                borderRadius: 14,
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: c.goldLine,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Plus size={22} color={c.gold} />
            </Press>
          )}
        </ScrollView>
        {photo && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip label="Zamijeni" icon={Replace} onPress={() => void addPhoto(true)} />
            {/* There is no route that clears an uploaded cover: it can only be replaced. */}
            {(!isCover || (photo.local && savedCover !== photo)) && (
              <Chip
                label={isCover && savedCover ? "Vrati prethodnu" : "Ukloni"}
                icon={Trash2}
                onPress={removePhoto}
              />
            )}
          </View>
        )}
        {!galleryKnown && (
          <Text style={t.small}>
            Dodatne fotografije skrivenog parfema se ne mogu učitati (server ih prikazuje samo za
            vidljive parfeme). Nove fotografije se i dalje mogu dodati.
          </Text>
        )}
        {(!!removed.length || photos.some((p) => p.local)) && (
          <Text style={t.small}>Promjene fotografija se šalju kada sačuvaš parfem.</Text>
        )}
      </Appear>

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Brend</Text>
        <Field
          label="Naziv brenda"
          value={draft.brand}
          onChangeText={(brand) => set({ brand })}
          placeholder="npr. Creed"
          autoCapitalize="words"
        />
        {!!draft.brand.trim() && !knownBrand && (
          <Text style={t.small}>
            Novi brend „{draft.brand.trim()}“ će biti dodan kada sačuvaš parfem.
          </Text>
        )}
        {brandHints.length > 0 && (
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {brandHints.map((b) => (
              <Chip
                key={b.id}
                label={b.name}
                selected={knownBrand?.id === b.id}
                onPress={() => set({ brand: b.name })}
              />
            ))}
          </View>
        )}
      </Reveal>

      <Reveal style={{ gap: 14 }}>
        <Text style={t.eyebrow}>Osnovno</Text>
        <Field
          label="Naziv"
          value={draft.name}
          onChangeText={(name) => set({ name })}
          autoCapitalize="words"
        />
        <Field
          label="Mirisna porodica"
          value={draft.family}
          onChangeText={(family) => set({ family })}
          placeholder="npr. Cvjetni orijentalni"
        />
        <Field
          label="Koncentracija"
          value={draft.concentration}
          onChangeText={(concentration) => set({ concentration })}
          placeholder="npr. Eau de Parfum"
        />
        <Field
          label="Opis"
          value={draft.description}
          onChangeText={(description) => set({ description })}
          multiline
        />
      </Reveal>

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Za koga</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {genders.map((g) => (
            <Chip
              key={g}
              label={g}
              selected={draft.gender === g}
              onPress={() => set({ gender: g })}
            />
          ))}
        </View>
      </Reveal>

      {categories.length > 0 && (
        <Reveal style={{ gap: 12 }}>
          <Text style={t.eyebrow}>Kategorije</Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {categories.map((cat) => {
              const on = draft.categories.some((x) => x.id === cat.id);
              return (
                <Chip
                  key={cat.id}
                  label={cat.name}
                  selected={on}
                  onPress={() =>
                    set({
                      categories: on
                        ? draft.categories.filter((x) => x.id !== cat.id)
                        : [...draft.categories, cat],
                    })
                  }
                />
              );
            })}
          </View>
        </Reveal>
      )}

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Mirisne note</Text>
        <Text style={t.small}>Odvoji note zarezom.</Text>
        <Field
          label="Gornje note"
          value={notes.top}
          onChangeText={(top) => setNotes((n) => ({ ...n, top }))}
          placeholder="Bergamot, Limun"
        />
        <Field
          label="Srednje note"
          value={notes.heart}
          onChangeText={(heart) => setNotes((n) => ({ ...n, heart }))}
          placeholder="Ruža, Jasmin"
        />
        <Field
          label="Bazne note"
          value={notes.base}
          onChangeText={(base) => setNotes((n) => ({ ...n, base }))}
          placeholder="Vanila, Ambra"
        />
      </Reveal>

      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Veličine, cijene i stanje</Text>
        {variants.map((d, i) => (
          <View
            key={d.v.id}
            style={{
              padding: 16,
              borderRadius: 22,
              backgroundColor: c.surface,
              borderWidth: 1,
              borderColor: c.line,
              gap: 12,
              opacity: d.v.active ? 1 : 0.7,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={[t.label, { flex: 1 }]}>
                {d.v.fullBottle ? "Puna bočica" : `${sizeName(d.v)} · ${sizeKind(d.v)}`}
                {d.v.id.startsWith("new-") && productId ? " · nova" : ""}
              </Text>
              <Text style={t.small}>{d.v.active ? "U prodaji" : "Skrivena"}</Text>
              <Switch
                accessibilityLabel={`${d.v.label} u prodaji`}
                value={d.v.active}
                onValueChange={(active) => editVariant(i, { active })}
                trackColor={{ false: c.line, true: c.gold }}
                thumbColor={c.text}
                {...({ activeThumbColor: c.text } as object)}
              />
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Cijena (€)"
                  value={d.price}
                  onChangeText={(price) =>
                    editVariant(i, { price: price.replace(/[^0-9.,]/g, "") })
                  }
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Na stanju (kom)"
                  value={d.stock}
                  onChangeText={(stock) => editVariant(i, { stock: stock.replace(/[^0-9]/g, "") })}
                  keyboardType="number-pad"
                  placeholder="0"
                />
              </View>
              {d.v.fullBottle && (
                <View style={{ flex: 1 }}>
                  <Field
                    label="Zapremina (ml)"
                    value={d.ml}
                    onChangeText={(ml) => editVariant(i, { ml: ml.replace(/[^0-9]/g, "") })}
                    keyboardType="number-pad"
                    placeholder={String(FULL_ML)}
                  />
                </View>
              )}
            </View>
            {/* Sizes already ordered cannot be deleted; a saved one is hidden with the switch. */}
            {d.v.id.startsWith("new-") && (
              <Press
                onPress={() => setVariants((list) => list.filter((_, j) => j !== i))}
                accessibilityLabel={`Ukloni ${d.v.label}`}
                style={{ alignSelf: "flex-start", paddingVertical: 4 }}
              >
                <Text style={[t.small, { color: c.danger }]}>Ukloni ovu veličinu</Text>
              </Press>
            )}
          </View>
        ))}
        {missingSizes.length > 0 && (
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {missingSizes.map((s) => (
              <Chip
                key={s.full ? "full" : s.ml}
                label={`Dodaj ${s.full ? "punu bočicu" : `${s.ml} ml`}`}
                icon={Plus}
                onPress={() => setVariants((list) => [...list, toDraft(newVariant(s.ml, s.full))])}
              />
            ))}
          </View>
        )}
      </Reveal>

      <Reveal
        style={{
          borderRadius: 22,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.line,
        }}
      >
        {(
          [
            ["Vidljiv u prodavnici", "active"],
            ["Istaknut na početnoj", "featured"],
            ["Novo u ponudi", "newArrival"],
            ["Bestseller", "bestseller"],
          ] as const
        ).map(([label, key], i) => (
          <View
            key={key}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderTopWidth: i ? 1 : 0,
              borderColor: c.line,
            }}
          >
            <Text style={t.label}>{label}</Text>
            <Switch
              accessibilityLabel={label}
              value={draft[key]}
              onValueChange={(v) => set({ [key]: v })}
              trackColor={{ false: c.line, true: c.gold }}
              thumbColor={c.text}
              {...({ activeThumbColor: c.text } as object)}
            />
          </View>
        ))}
      </Reveal>

      {!!productId && (
        <Reveal style={{ gap: 8 }}>
          {confirmDelete && (
            <Text style={[t.small, { textAlign: "center" }]}>
              Parfem koji je već naručen server samo sakrije, a ostale trajno briše.
            </Text>
          )}
          <Button
            variant="danger"
            icon={Trash2}
            disabled={!!saving}
            label={confirmDelete ? "Dodirni ponovo za brisanje" : "Obriši parfem"}
            onPress={() => void remove()}
          />
          {confirmDelete && (
            <Button
              small
              variant="ghost"
              label="Odustani"
              onPress={() => setConfirmDelete(false)}
            />
          )}
        </Reveal>
      )}
    </Screen>
  );
}
