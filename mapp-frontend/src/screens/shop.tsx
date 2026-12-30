import { useEffect, useRef, useState } from "react";
import { Animated, ScrollView, Text, View } from "react-native";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Droplet,
  Heart,
  MapPin,
  Minus,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  UserRound,
  Wallet,
  LogIn,
  LogOut,
  Ticket,
  XCircle,
} from "lucide-react-native";
import { api, errorMessage, isApiError } from "../api";
import {
  canCancel,
  daysLabel,
  deliverySummary,
  fastestDelivery,
  findByVariant,
  findVariant,
  formatDate,
  fromPrice,
  genders,
  inStock,
  eur,
  newIdempotencyKey,
  paymentLabel,
  sizeKind,
  sizeName,
  sizeOptions,
  statusFlow,
  statusLabel,
  type Customer,
  type Product,
  type ProductPhoto,
  type Variant,
} from "../data/catalog";
import { legalDocs, type LegalId } from "../data/legal";
import { PerfumeScene } from "../scene/PerfumeScene";
import { ErrorState, Skeleton, SkeletonCards, SkeletonRows } from "../components/states";
import {
  Appear,
  Fade,
  Marquee,
  Press,
  Reveal,
  RevealText,
  Screen,
  native,
  tween,
  useLoop,
  useScrollY,
  useViewport,
} from "../components/motion";
import { useStore } from "../state/store";
import { c, PAD, sansW, serif, serifItalic, t, TAB_BAR } from "../theme/theme";
import {
  BagButton,
  Button,
  Chip,
  Empty,
  Field,
  Grid,
  IconButton,
  Logo,
  Photo,
  ProductCard,
  SectionTitle,
  StatusBadge,
  TopBar,
} from "../components/ui";
import { Legal, LegalLink } from "./legal";

/* ---------- Home ---------- */

function HomeHeader() {
  const y = useScrollY()!;
  const { tab, admin } = useStore();
  const solid = y.interpolate({
    inputRange: [40, 160],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: 68 }}>
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(10,9,8,0.95)",
          borderBottomWidth: 1,
          borderColor: c.line,
          opacity: solid,
        }}
      />
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: PAD - 4,
        }}
      >
        <IconButton icon={Search} glass label="Pretraga" onPress={() => tab("catalog")} />
        <Logo />
        {/* Keeps the logo centered when there is no cart. */}
        {admin ? <View style={{ width: 44 }} /> : <BagButton glass />}
      </View>
    </View>
  );
}

/** "5, 10 ili 20 ml" and the smallest decant, from the sizes the catalog really sells. */
function decantSizes(products: Product[]) {
  const sizes = sizeOptions(products);
  const decants = sizes.filter((x) => x.kind === "Dekant").map((x) => x.label.replace(" ml", ""));
  const list =
    decants.length > 1
      ? `${decants.slice(0, -1).join(", ")} ili ${decants[decants.length - 1]} ml`
      : decants.length
        ? `${decants[0]} ml`
        : "";
  return {
    smallest: decants[0],
    list,
    fullBottle: sizes.some((x) => x.kind === "Puna bočica"),
  };
}

const HERO_TOP = 80;
const HERO_BOTTOM = 22;

function Hero({ eyebrow }: { eyebrow: string }) {
  const y = useScrollY()!;
  const { width, height } = useViewport();
  const { tab, introDone } = useStore();
  // Exactly the space above the tab bar: the bottles and both buttons are seen without scrolling.
  const h = Math.max(500, Math.round(height - TAB_BAR));
  // Measured, so the bottles always stand in the space the texts leave free.
  const [text, setText] = useState({ top: 140, bottom: 160 });
  const imageY = y.interpolate({
    inputRange: [-200, 0, h],
    outputRange: [-100, 0, h * 0.42],
    extrapolateRight: "clamp",
  });
  const scale = y.interpolate({
    inputRange: [-200, 0],
    outputRange: [1.35, 1],
    extrapolate: "clamp",
  });
  const fadeOut = y.interpolate({
    inputRange: [0, h * 0.42],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const lift = y.interpolate({
    inputRange: [0, h * 0.5],
    outputRange: [0, -50],
    extrapolate: "clamp",
  });
  return (
    <View style={{ height: h, overflow: "hidden" }}>
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          transform: [{ translateY: imageY }, { scale }],
        }}
      >
        <PerfumeScene
          width={width}
          height={h}
          top={HERO_TOP + text.top + 6}
          bottom={h - HERO_BOTTOM - text.bottom - 30}
          play={introDone}
        />
      </Animated.View>
      {/* Dark behind the lower text, so the reflections never run into the letters. */}
      <View
        pointerEvents="none"
        style={{ position: "absolute", bottom: 0, left: 0, right: 0 }}
      >
        <Fade height={56} />
        <View style={{ height: HERO_BOTTOM + text.bottom - 6, backgroundColor: c.bg }} />
      </View>
      <Animated.View
        pointerEvents="none"
        onLayout={(e) => {
          const top = Math.round(e.nativeEvent.layout.height);
          setText((x) => (x.top === top ? x : { ...x, top }));
        }}
        style={{
          position: "absolute",
          top: HERO_TOP,
          left: PAD + 4,
          right: PAD,
          gap: 12,
          opacity: fadeOut,
          transform: [{ translateY: lift }],
        }}
      >
        <Appear delay={200}>
          <Text style={t.eyebrow}>{eyebrow}</Text>
        </Appear>
        <RevealText
          text={"Pronađi svoj\n*signature* *scent*"}
          style={[t.display, { fontSize: 50, lineHeight: 54 }]}
          accent={t.accent}
          delay={420}
          stagger={90}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="box-none"
        onLayout={(e) => {
          const bottom = Math.round(e.nativeEvent.layout.height);
          setText((x) => (x.bottom === bottom ? x : { ...x, bottom }));
        }}
        style={{
          position: "absolute",
          bottom: HERO_BOTTOM,
          left: PAD,
          right: PAD,
          gap: 18,
          opacity: fadeOut,
        }}
      >
        <Appear delay={1000}>
          <Text
            style={[
              t.sub,
              { color: c.text, fontFamily: sansW("600"), fontSize: 16, lineHeight: 23 },
            ]}
          >
            Probaj luksuzne mirise u dekantima prije nego što se zaljubiš u punu bočicu.
          </Text>
        </Appear>
        <Appear delay={1200} style={{ flexDirection: "row", gap: 10 }}>
          <Button label="Katalog" onPress={() => tab("catalog")} style={{ flex: 1 }} />
          <Button
            label="AI savjetnik"
            icon={Sparkles}
            variant="ghost"
            onPress={() => tab("ai")}
            style={{ flex: 1.35, backgroundColor: "rgba(10,9,8,0.5)" }}
          />
        </Appear>
      </Animated.View>
    </View>
  );
}

function AdvisorPromo() {
  const { tab } = useStore();
  const pulse = useLoop(2200);
  const spin = useLoop(14000, false);
  return (
    <Reveal style={{ paddingHorizontal: PAD }}>
      <Press
        scale={0.98}
        onPress={() => tab("ai")}
        accessibilityLabel="Otvori AI savjetnika"
        style={{
          borderRadius: 28,
          overflow: "hidden",
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.goldLine,
          padding: 24,
          gap: 18,
        }}
      >
        <View
          style={{
            height: 130,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {[150, 112, 76].map((s, i) => (
            <Animated.View
              key={s}
              style={{
                position: "absolute",
                width: s,
                height: s,
                borderRadius: s / 2,
                borderWidth: 1,
                borderColor: c.goldLine,
                backgroundColor: i === 2 ? c.goldSoft : "transparent",
                opacity: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.35 + i * 0.2, 1],
                }),
                transform: [
                  {
                    scale: pulse.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.92 + i * 0.03, 1.04],
                    }),
                  },
                ],
              }}
            />
          ))}
          <Animated.View
            style={{
              transform: [
                {
                  rotate: spin.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "360deg"],
                  }),
                },
              ],
            }}
          >
            <Sparkles size={34} color={c.gold} strokeWidth={1.4} />
          </Animated.View>
        </View>
        <Text style={t.eyebrow}>AI savjetnik</Text>
        <RevealText
          text="Reci nam šta voliš. *Mi* *pronalazimo* *miris.*"
          style={t.h2}
          accent={t.accent}
        />
        <Text style={t.sub}>
          Napiši ili reci kakav miris tražiš. Savjetnik poznaje našu ponudu i predlaže ono što
          imamo na stanju.
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={[t.label, { color: c.gold }]}>Započni razgovor</Text>
          <ArrowRight size={17} color={c.gold} />
        </View>
      </Press>
    </Reveal>
  );
}

export function Home() {
  const { products, catalog, reloadCatalog, tab, setCatalogFilter } = useStore();
  const { width } = useViewport();
  const active = products.filter((p) => p.active);
  const best = active.filter((p) => p.bestseller);
  const brands = Array.from(new Set(active.map((p) => p.brand)));
  const sizes = decantSizes(active);
  const steps = [
    [
      "Odaberi miris",
      sizes.list
        ? `Izaberi parfem i količinu od ${sizes.list}${sizes.fullBottle ? " ili punu bočicu" : ""}.`
        : "Izaberi parfem i količinu koja ti odgovara.",
    ],
    ["Pretačemo original", "Ručno, u sterilne staklene atomizere s raspršivačem."],
    ["Nosi ga danima", "Upoznaj kako se miris razvija na tvojoj koži prije kupovine."],
  ];
  return (
    <Screen overlay={<HomeHeader />} contentStyle={{ paddingBottom: 40 }}>
      <Hero
        eyebrow={
          sizes.smallest
            ? `Originalni parfemi · Dekanti od ${sizes.smallest} ml`
            : "Originalni parfemi · Dekanti"
        }
      />
      <View
        style={{
          paddingVertical: 22,
          borderBottomWidth: 1,
          borderColor: c.line,
          minHeight: 72,
        }}
      >
        {brands.length > 0 && (
          <Marquee>
            {brands.map((b) => (
              <View key={b} style={{ flexDirection: "row", alignItems: "center" }}>
                <Text
                  style={{
                    fontFamily: serifItalic,
                    fontSize: 22,
                    color: c.muted,
                    paddingHorizontal: 18,
                  }}
                >
                  {b}
                </Text>
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: c.gold,
                  }}
                />
              </View>
            ))}
          </Marquee>
        )}
      </View>

      {/* Hidden when there is nothing to show (no bestsellers, or the catalog failed below). */}
      {(catalog.status === "loading" || best.length > 0) && (
        <View style={{ paddingTop: 44, gap: 22 }}>
          <SectionTitle
            eyebrow="Najtraženiji"
            title="Bestselleri"
            action="Vidi sve"
            onAction={() => {
              setCatalogFilter("Bestseller");
              tab("catalog");
            }}
          />
          {catalog.status === "loading" ? (
            <SkeletonCards row count={2} width={width * 0.58} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={width * 0.58 + 14}
              decelerationRate="fast"
              contentContainerStyle={{ paddingHorizontal: PAD, gap: 14 }}
            >
              {best.map((p, i) => (
                <ProductCard key={p.id} product={p} width={width * 0.58} delay={i * 110} />
              ))}
            </ScrollView>
          )}
        </View>
      )}

      <View style={{ paddingTop: 56, paddingHorizontal: PAD, gap: 26 }}>
        <Reveal>
          <Text style={t.eyebrow}>Kako funkcionišu dekanti</Text>
        </Reveal>
        <RevealText text={"Luksuz, *bez* *rizika.*"} style={t.h1} accent={t.accent} />
        {steps.map(([title, text], i) => (
          <Reveal key={title} delay={i * 120}>
            <View
              style={{
                flexDirection: "row",
                gap: 18,
                paddingTop: 18,
                borderTopWidth: 1,
                borderColor: c.line,
              }}
            >
              <Text
                style={{
                  fontFamily: serif,
                  fontSize: 34,
                  lineHeight: 36,
                  color: c.gold,
                  width: 44,
                }}
              >
                0{i + 1}
              </Text>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={t.h3}>{title}</Text>
                <Text style={t.sub}>{text}</Text>
              </View>
            </View>
          </Reveal>
        ))}
      </View>

      <View style={{ paddingTop: 56, gap: 22 }}>
        <SectionTitle
          eyebrow="Kolekcija"
          title="Svi mirisi"
          action="Katalog"
          onAction={() => tab("catalog")}
        />
        {catalog.status === "loading" ? (
          <SkeletonCards />
        ) : catalog.status === "error" ? (
          <ErrorState message={catalog.error ?? ""} onRetry={reloadCatalog} />
        ) : active.length ? (
          <Grid products={active} />
        ) : (
          <Empty icon={Search} title="Katalog je prazan" text="Uskoro dodajemo nove mirise." />
        )}
      </View>

      <View style={{ paddingTop: 56 }}>
        <AdvisorPromo />
      </View>

      <View style={{ paddingTop: 56, paddingHorizontal: PAD + 6, gap: 14 }}>
        <RevealText
          center
          text={"„Parfem je najintenzivniji *oblik* *sjećanja.*“"}
          style={[t.h1, { fontSize: 32, lineHeight: 38, textAlign: "center" }]}
          accent={t.accent}
          stagger={80}
        />
        <Reveal delay={300} style={{ alignItems: "center" }}>
          <Text style={[t.small, { letterSpacing: 1.6 }]}>JEAN-PAUL GUERLAIN</Text>
        </Reveal>
      </View>
    </Screen>
  );
}

/* ---------- Catalog ---------- */

export function TabHeader({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
        paddingHorizontal: PAD,
        paddingTop: 18,
        paddingBottom: 8,
      }}
    >
      <View style={{ gap: 8, flex: 1 }}>
        <Appear>
          <Text style={t.eyebrow}>{eyebrow}</Text>
        </Appear>
        <RevealText text={title} style={t.h1} accent={t.accent} />
      </View>
      <BagButton />
    </View>
  );
}

const sorts = ["Popularno", "Najniža cijena", "Najviša cijena"];
// Categories that repeat the gender chips are left out of the filter row.
const genderSlugs = ["men", "women", "unisex"];
const matchesFilter = (p: Product, filter: string) =>
  filter === "Sve" ||
  (filter === "Bestseller"
    ? p.bestseller
    : filter.startsWith("cat:")
      ? p.categories.some((x) => x.slug === filter.slice(4))
      : p.gender === filter);

export function Catalog() {
  const { products, catalog, reloadCatalog, categories, catalogFilter, setCatalogFilter } =
    useStore();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(sorts[0]);
  const q = query.trim().toLowerCase();
  const filters = [
    ...["Sve", ...genders, "Bestseller"].map((f) => ({ key: f, label: f })),
    ...categories
      .filter((x) => !genderSlugs.includes(x.slug))
      .map((x) => ({ key: `cat:${x.slug}`, label: x.name })),
  ];
  // Brand, name, family and notes are searched on the phone: the API searches names only,
  // and the whole catalog is already loaded.
  const list = products
    .filter((p) => p.active)
    .filter((p) => matchesFilter(p, catalogFilter))
    .filter(
      (p) => !q || [p.brand, p.name, p.family, ...p.notes].join(" ").toLowerCase().includes(q),
    )
    .sort((a, b) =>
      sort === sorts[0]
        ? Number(b.bestseller) - Number(a.bestseller)
        : sort === sorts[1]
          ? fromPrice(a) - fromPrice(b)
          : fromPrice(b) - fromPrice(a),
    );
  return (
    <Screen contentStyle={{ paddingBottom: 40, gap: 18 }}>
      <TabHeader eyebrow="Kolekcija" title="Katalog" />
      <Appear delay={150} style={{ paddingHorizontal: PAD }}>
        <Field
          icon={Search}
          value={query}
          onChangeText={setQuery}
          placeholder="Parfem, brend ili nota…"
          autoCapitalize="none"
        />
      </Appear>
      <Appear delay={250}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: PAD, gap: 8 }}
        >
          {filters.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              selected={catalogFilter === f.key}
              onPress={() => setCatalogFilter(f.key)}
            />
          ))}
        </ScrollView>
      </Appear>
      <Appear delay={330} style={{ paddingHorizontal: PAD, gap: 14 }}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Sortiranje"
          style={{
            flexDirection: "row",
            padding: 4,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: c.surface,
          }}
        >
          {sorts.map((x) => {
            const on = x === sort;
            return (
              <Press
                key={x}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={x}
                scale={0.96}
                onPress={() => setSort(x)}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: on ? c.goldSoft : "transparent",
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 12.5,
                    fontFamily: sansW(on ? "700" : "500"),
                    color: on ? c.gold : c.muted,
                  }}
                >
                  {x}
                </Text>
              </Press>
            );
          })}
        </View>
        <Text style={t.small}>
          {catalog.status === "ready"
            ? `${list.length} ${list.length === 1 ? "miris" : "mirisa"}`
            : " "}
        </Text>
      </Appear>
      {catalog.status === "loading" ? (
        <SkeletonCards count={6} />
      ) : catalog.status === "error" ? (
        <ErrorState message={catalog.error ?? ""} onRetry={reloadCatalog} />
      ) : list.length ? (
        <View key={catalogFilter + sort + q}>
          <Grid products={list} />
        </View>
      ) : (
        <Empty
          icon={Search}
          title="Nema rezultata"
          text="Probaj drugi pojam ili ukloni filter."
          action="Očisti filtere"
          onAction={() => {
            setQuery("");
            setCatalogFilter("Sve");
          }}
        />
      )}
    </Screen>
  );
}

/* ---------- Product ---------- */

export function ProductScreen({ id }: { id: string }) {
  const { products, catalog, shipping, favorites, toggleFav, addToCart, toast, back, go, admin } =
    useStore();
  const { width } = useViewport();
  const [variantId, setVariantId] = useState("");
  const [page, setPage] = useState(0);
  // The list has no gallery or rating: the detail route adds them (and is the final word).
  const [detail, setDetail] = useState<Product | null>(null);
  const [detailError, setDetailError] = useState<{
    missing: boolean;
    message: string;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    api.catalog
      .product(id)
      .then((d) => {
        if (alive) setDetail(d);
      })
      .catch((e: unknown) => {
        if (alive)
          setDetailError({
            missing: isApiError(e) && e.status === 404,
            message: errorMessage(e),
          });
      });
    return () => {
      alive = false;
    };
  }, [id, attempt]);
  const listed = products.find((x) => x.id === id);
  const p = detail ?? (detailError?.missing ? undefined : listed);
  // Default to the second size (usually the 10 ml decant) when it can be sold.
  const v =
    findVariant(p, variantId) ??
    p?.variants.filter(inStock)[1] ??
    p?.variants.find(inStock) ??
    p?.variants[0];
  if (!p) {
    if (detailError && !detailError.missing)
      return (
        <Screen header={<TopBar />}>
          <ErrorState
            message={detailError.message}
            onRetry={() => {
              setDetailError(null);
              setAttempt((n) => n + 1);
            }}
          />
        </Screen>
      );
    if (!detailError && (catalog.status === "loading" || !detail))
      return (
        <Screen header={<TopBar />} contentStyle={{ gap: 18, paddingBottom: 40 }}>
          <Skeleton style={{ width, aspectRatio: 384 / 432, borderRadius: 0 }} />
          <View style={{ paddingHorizontal: PAD, gap: 12 }}>
            <Skeleton style={{ height: 12, width: "30%" }} />
            <Skeleton style={{ height: 40, width: "70%" }} />
            <Skeleton style={{ height: 14, width: "90%" }} />
            <Skeleton style={{ height: 14, width: "80%" }} />
          </View>
        </Screen>
      );
    return (
      <Screen header={<TopBar />}>
        <Empty
          icon={Search}
          title="Parfem nije pronađen"
          text="Moguće je da je uklonjen iz ponude."
          action="Nazad"
          onAction={back}
        />
      </Screen>
    );
  }
  const liked = favorites.includes(p.id);
  const delivery = deliverySummary(shipping);
  const similar = products
    .filter((x) => x.active && x.id !== p.id && x.notes.some((n) => p.notes.includes(n)))
    .slice(0, 4);
  const tile = (width - PAD * 2 - 12) / 2;
  return (
    <Screen
      overlay={
        <View
          style={{
            position: "absolute",
            top: 12,
            left: PAD - 4,
            right: PAD - 4,
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <IconButton icon={ArrowLeft} label="Nazad" glass onPress={back} />
          {!admin && (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <IconButton
                icon={Heart}
                glass
                active={liked}
                label={liked ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}
                onPress={() => toggleFav(p.id)}
              />
              <BagButton glass />
            </View>
          )}
        </View>
      }
      footer={
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
            paddingHorizontal: PAD,
            paddingVertical: 14,
            backgroundColor: c.surface,
            borderTopWidth: 1,
            borderColor: c.line,
          }}
        >
          {v && (
            <View>
              <Text style={t.small}>
                {sizeName(v)} · {sizeKind(v)}
              </Text>
              <Text style={{ fontFamily: serif, fontSize: 28, color: c.text }}>{eur(v.price)}</Text>
            </View>
          )}
          {admin ? (
            <Button
              label="Uredi parfem"
              icon={Pencil}
              style={{ flex: 1 }}
              onPress={() => go({ name: "adminProduct", id: p.id })}
            />
          ) : (
            <Button
              label={v && inStock(v) ? "Dodaj u korpu" : "Nema na stanju"}
              icon={ShoppingBag}
              style={{ flex: 1 }}
              disabled={!v || !inStock(v)}
              onPress={() => {
                if (!v || !inStock(v)) return;
                addToCart(v.id);
                toast(`${p.name} · ${sizeName(v)} dodan u korpu`);
              }}
            />
          )}
        </View>
      }
      contentStyle={{ paddingBottom: 40 }}
    >
      <ProductGallery photos={p.photos} width={width} onPage={setPage} />
      {p.photos.length > 1 && (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap: 6,
            marginTop: -28,
            marginBottom: 16,
          }}
        >
          {p.photos.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === page ? 18 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: i === page ? c.gold : "rgba(255,255,255,0.35)",
              }}
            />
          ))}
        </View>
      )}
      <View style={{ paddingHorizontal: PAD, paddingTop: 22, gap: 14 }}>
        <Appear>
          <Text style={t.eyebrow}>{p.brand}</Text>
        </Appear>
        <RevealText text={p.name} style={[t.display, { fontSize: 42, lineHeight: 46 }]} />
        <Appear delay={250}>
          <Text style={t.sub}>
            {p.family} · {p.gender}
          </Text>
        </Appear>
        <Appear delay={350}>
          <Text style={t.body}>{p.description}</Text>
        </Appear>

        <Reveal style={{ paddingTop: 16, gap: 12 }}>
          <Text style={t.eyebrow}>Odaberi količinu</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {p.variants.map((x) => {
              const on = x.id === v?.id;
              const available = inStock(x);
              return (
                <Press
                  key={x.id}
                  onPress={() => setVariantId(x.id)}
                  disabled={!available}
                  accessibilityState={{ selected: on, disabled: !available }}
                  accessibilityLabel={`${sizeName(x)}, ${sizeKind(x)}, ${eur(x.price)}${available ? "" : ", nema na stanju"}`}
                  style={{
                    width: tile,
                    padding: 16,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: on ? c.gold : c.line,
                    backgroundColor: on ? c.goldSoft : c.surface,
                    gap: 4,
                    opacity: available ? 1 : 0.45,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontFamily: serif, fontSize: 26, color: c.text }}>
                      {sizeName(x)}
                    </Text>
                    {on && (
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: c.gold,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Check size={13} color={c.onGold} strokeWidth={3} />
                      </View>
                    )}
                  </View>
                  <Text style={t.small}>{available ? sizeKind(x) : "Nema na stanju"}</Text>
                  <Text style={[t.price, { color: on ? c.gold : c.text }]}>{eur(x.price)}</Text>
                </Press>
              );
            })}
          </View>
        </Reveal>

        <Reveal style={{ paddingTop: 18, gap: 12 }}>
          <Text style={t.eyebrow}>Mirisne note</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {p.notes.map((n) => (
              <View
                key={n}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  height: 36,
                  paddingHorizontal: 14,
                  borderRadius: 18,
                  backgroundColor: c.raised,
                  borderWidth: 1,
                  borderColor: c.line,
                }}
              >
                <Droplet size={13} color={c.gold} />
                <Text style={[t.small, { color: c.text }]}>{n}</Text>
              </View>
            ))}
          </View>
        </Reveal>

        <Reveal style={{ paddingTop: 18, flexDirection: "row", gap: 12 }}>
          {[
            ["Koncentracija", p.concentration],
            [
              "Ocjena kupaca",
              p.rating.average
                ? `${p.rating.average.toFixed(1).replace(".", ",")} / 5 · ${p.rating.count}`
                : "",
            ],
          ]
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <View
                key={label}
                style={{
                  flex: 1,
                  padding: 16,
                  borderRadius: 20,
                  backgroundColor: c.surface,
                  borderWidth: 1,
                  borderColor: c.line,
                  gap: 6,
                }}
              >
                <Text style={t.small}>{label}</Text>
                <Text style={[t.label, { lineHeight: 20 }]}>{value}</Text>
              </View>
            ))}
        </Reveal>

        <Reveal style={{ paddingTop: 18, gap: 14 }}>
          {[
            [ShieldCheck, "100% originalan parfem"],
            [Truck, delivery],
          ]
            .filter(([, text]) => text)
            .map(([I, text]) => {
              const Icon = I as typeof Truck;
              return (
                <View
                  key={text as string}
                  style={{
                    flexDirection: "row",
                    gap: 12,
                    alignItems: "center",
                  }}
                >
                  <Icon size={18} color={c.gold} strokeWidth={1.6} />
                  <Text style={t.sub}>{text as string}</Text>
                </View>
              );
            })}
        </Reveal>
      </View>

      {similar.length > 0 && (
        <View style={{ paddingTop: 44, gap: 20 }}>
          <SectionTitle eyebrow="Slične note" title="Moglo bi ti se svidjeti" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: PAD, gap: 14 }}
          >
            {similar.map((x, i) => (
              <ProductCard key={x.id} product={x} width={width * 0.46} delay={i * 100} />
            ))}
          </ScrollView>
        </View>
      )}
    </Screen>
  );
}

function ProductGallery({
  photos,
  width,
  onPage,
}: {
  photos: { src: string | number; zoom: number; rotation: number }[];
  width: number;
  onPage: (i: number) => void;
}) {
  const y = useScrollY()!;
  const h = width / (384 / 432);
  const translateY = y.interpolate({
    inputRange: [-200, 0, h],
    outputRange: [-100, 0, h * 0.4],
    extrapolateRight: "clamp",
  });
  const scale = y.interpolate({
    inputRange: [-200, 0],
    outputRange: [1.4, 1],
    extrapolate: "clamp",
  });
  return (
    <View style={{ height: h, overflow: "hidden" }}>
      <Animated.View style={{ transform: [{ translateY }, { scale }] }}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => onPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          onScroll={(e) => onPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          scrollEventThrottle={64}
        >
          {photos.map((ph, i) => (
            <Photo key={i} photo={ph} radius={0} style={{ width, height: h }} />
          ))}
        </ScrollView>
      </Animated.View>
      <Fade height={120} style={{ position: "absolute", bottom: 0, left: 0, right: 0 }} />
      <Fade height={110} reverse style={{ position: "absolute", top: 0, left: 0, right: 0 }} />
    </View>
  );
}

/* ---------- Favorites ---------- */

export function Favorites() {
  const { products, catalog, reloadCatalog, favorites, cartReady, tab } = useStore();
  const list = products.filter((p) => favorites.includes(p.id) && p.active);
  return (
    <Screen contentStyle={{ paddingBottom: 40, gap: 18 }}>
      <TabHeader eyebrow="Tvoja lista" title="Omiljeni" />
      {catalog.status === "loading" || !cartReady ? (
        <SkeletonCards count={2} />
      ) : catalog.status === "error" ? (
        <ErrorState message={catalog.error ?? ""} onRetry={reloadCatalog} />
      ) : list.length ? (
        <Grid products={list} />
      ) : (
        <Empty
          icon={Heart}
          title="Još nema omiljenih"
          text="Dodirni srce na parfemu da ga sačuvaš ovdje."
          action="Istraži katalog"
          onAction={() => tab("catalog")}
        />
      )}
    </Screen>
  );
}

/* ---------- Cart & checkout ---------- */

/** Cart lines with their product, price and availability. */
function useCartTotals() {
  const { cart, products } = useStore();
  const lines = cart.map((l) => {
    const found = findByVariant(products, l.variantId);
    const v: Variant | undefined = found?.variant;
    // A signed-in cart carries the server price; a guest line takes the catalog price.
    const price = l.info?.price ?? v?.price ?? 0;
    const photo: ProductPhoto | undefined =
      found?.product.photos[0] ??
      (l.info?.image ? { src: l.info.image, zoom: 1, rotation: 0 } : undefined);
    return {
      ...l,
      product: found?.product,
      price,
      photo,
      available: !!v && inStock(v),
      brand: found?.product.brand ?? l.info?.brand ?? "",
      name: found?.product.name ?? l.info?.name ?? "Artikal",
      size: v ? `${sizeName(v)} · ${sizeKind(v)}` : (l.info?.size ?? ""),
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  return { lines, subtotal, unavailable: lines.some((l) => !l.available) };
}

function Summary({
  subtotal,
  discount = 0,
  shipping,
  total,
  couponCode,
}: {
  subtotal: number;
  discount?: number;
  /** null: chosen at checkout. */
  shipping: number | null;
  total: number;
  couponCode?: string | null;
}) {
  const rows: [string, string][] = [["Međuzbir", eur(subtotal)]];
  if (discount > 0)
    rows.push([`Popust${couponCode ? ` (${couponCode})` : ""}`, `−${eur(discount)}`]);
  rows.push([
    "Dostava",
    shipping === null ? "Bira se pri plaćanju" : shipping ? eur(shipping) : "Besplatna",
  ]);
  return (
    <View
      style={{
        padding: 20,
        borderRadius: 24,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.line,
        gap: 12,
      }}
    >
      {rows.map(([a, b]) => (
        <View key={a} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={t.sub}>{a}</Text>
          <Text style={t.label}>{b}</Text>
        </View>
      ))}
      <View style={{ height: 1, backgroundColor: c.line }} />
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text style={t.label}>{shipping === null ? "Ukupno bez dostave" : "Ukupno"}</Text>
        <Text style={{ fontFamily: serif, fontSize: 28, color: c.gold }}>{eur(total)}</Text>
      </View>
    </View>
  );
}

export function Cart() {
  const { setQty, go, tab, user, cartReady, shipping } = useStore();
  const { lines, subtotal, unavailable } = useCartTotals();
  const delivery = deliverySummary(shipping);
  return (
    <Screen
      header={<TopBar title="Korpa" />}
      footer={
        cartReady &&
        lines.length > 0 && (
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
            {unavailable && (
              <Text style={[t.small, { color: c.danger }]}>
                Ukloni artikle koji više nisu dostupni da nastaviš.
              </Text>
            )}
            <Button
              label={`Nastavi na plaćanje · ${eur(subtotal)}`}
              icon={ArrowRight}
              disabled={unavailable}
              // Orders need an account: a guest signs in first and lands on checkout after.
              onPress={() => go(user ? { name: "checkout" } : { name: "login", id: "checkout" })}
            />
          </View>
        )
      }
      contentStyle={{ padding: PAD, gap: 16, paddingBottom: 40 }}
    >
      {!cartReady ? (
        <SkeletonRows count={2} height={120} />
      ) : lines.length === 0 ? (
        <Empty
          icon={ShoppingBag}
          title="Korpa je prazna"
          text="Dodaj dekant ili punu bočicu omiljenog mirisa."
          action="Istraži katalog"
          onAction={() => tab("catalog")}
        />
      ) : (
        <>
          {!!delivery && (
            <Reveal>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 16,
                  borderRadius: 20,
                  backgroundColor: c.goldSoft,
                  borderWidth: 1,
                  borderColor: c.goldLine,
                }}
              >
                <Truck size={18} color={c.gold} strokeWidth={1.6} />
                <Text style={[t.small, { color: c.text, flex: 1 }]}>{delivery}</Text>
              </View>
            </Reveal>
          )}
          {lines.map((l, i) => (
            <Reveal key={l.variantId} delay={i * 80}>
              <View
                style={{
                  flexDirection: "row",
                  gap: 14,
                  padding: 12,
                  borderRadius: 22,
                  backgroundColor: c.surface,
                  borderWidth: 1,
                  borderColor: l.available ? c.line : "rgba(239,143,146,0.35)",
                }}
              >
                <Photo photo={l.photo} radius={14} style={{ width: 78 }} />
                <View style={{ flex: 1, justifyContent: "space-between" }}>
                  <View style={{ gap: 2 }}>
                    <Text
                      style={[
                        t.small,
                        {
                          fontSize: 11,
                          letterSpacing: 1.2,
                          textTransform: "uppercase",
                          fontFamily: sansW("700"),
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {l.brand}
                    </Text>
                    <Text style={t.h3} numberOfLines={1}>
                      {l.name}
                    </Text>
                    <Text style={[t.small, !l.available && { color: c.danger }]}>
                      {l.available ? l.size : `${l.size ? `${l.size} · ` : ""}Više nije dostupno`}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <IconButton
                        size={34}
                        icon={l.qty === 1 || !l.available ? Trash2 : Minus}
                        label={l.qty === 1 || !l.available ? "Ukloni" : "Smanji količinu"}
                        onPress={() => setQty(l.variantId, l.available ? l.qty - 1 : 0)}
                      />
                      <Text style={[t.label, { minWidth: 14, textAlign: "center" }]}>{l.qty}</Text>
                      {l.available && (
                        <IconButton
                          size={34}
                          icon={Plus}
                          label="Povećaj količinu"
                          onPress={() => setQty(l.variantId, l.qty + 1)}
                        />
                      )}
                    </View>
                    <Text style={t.price}>{eur(l.price * l.qty)}</Text>
                  </View>
                </View>
              </View>
            </Reveal>
          ))}
          <Reveal>
            <Summary subtotal={subtotal} shipping={null} total={subtotal} />
          </Reveal>
        </>
      )}
    </Screen>
  );
}

const emptyCustomer: Customer = {
  name: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
  note: "",
};
export function Checkout() {
  const { placeOrder, reset, user, cartReady, shipping, reloadCatalog, syncCart, tab } = useStore();
  const { lines, subtotal, unavailable } = useCartTotals();
  // Start from the signed-in profile; the customer can still change it for this delivery.
  const [form, setForm] = useState<Customer>(() => ({
    ...emptyCustomer,
    name: user?.name ?? "",
    phone: user?.phone ?? "",
  }));
  const [errors, setErrors] = useState<Partial<Customer>>({});
  const [methodId, setMethodId] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{
    code: string;
    discount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [legal, setLegal] = useState<LegalId | null>(null);
  // One key for this checkout attempt; a retry after a lost answer reuses it, so the
  // backend returns the order it already made instead of making a second one.
  const attemptKey = useRef(newIdempotencyKey());
  const set = (k: keyof Customer) => (v: string) => setForm({ ...form, [k]: v });
  const method = shipping.find((m) => m.id === methodId) ?? shipping[0];
  const discount = coupon ? Math.min(coupon.discount, subtotal) : 0;
  const shippingPrice = method?.price ?? 0;
  const total = Math.max(0, subtotal - discount) + shippingPrice;

  async function applyCoupon() {
    const code = couponInput.trim();
    if (!code || checking) return;
    setChecking(true);
    setCouponError("");
    try {
      await syncCart();
      const r = await api.cart.coupon(code);
      setCoupon({ code: r.code, discount: r.discount });
    } catch (e) {
      setCoupon(null);
      setCouponError(errorMessage(e));
    } finally {
      setChecking(false);
    }
  }

  async function submit() {
    const e: Partial<Customer> = {};
    if (form.name.trim().length < 3) e.name = "Unesi ime i prezime.";
    if (!/^\+?[0-9 ()/-]{6,20}$/.test(form.phone.trim())) e.phone = "Unesi ispravan broj telefona.";
    if (form.address.trim().length < 4) e.address = "Unesi adresu za dostavu.";
    if (form.city.trim().length < 2) e.city = "Unesi grad.";
    if (form.note.length > 2000) e.note = "Napomena može imati najviše 2000 znakova.";
    setErrors(e);
    setError("");
    if (Object.keys(e).length) return setError("Provjeri označena polja.");
    if (busy || !lines.length || unavailable) return;
    if (!method) return setError("Izaberi način dostave.");
    setBusy(true);
    try {
      const order = await placeOrder({
        customer: { ...form, name: form.name.trim(), city: form.city.trim() },
        shippingMethodId: method.id,
        couponCode: coupon?.code,
        idempotencyKey: attemptKey.current,
      });
      reset([{ name: "success", id: order.id }]);
    } catch (err) {
      setBusy(false);
      setError(errorMessage(err));
    }
  }

  // Shown in place of the form, so that nothing typed is lost.
  if (legal) return <Legal id={legal} onBack={() => setLegal(null)} />;
  if (!cartReady)
    return (
      <Screen header={<TopBar title="Dostava i plaćanje" />} contentStyle={{ padding: PAD }}>
        <SkeletonRows count={3} height={70} />
      </Screen>
    );
  if (!lines.length)
    return (
      <Screen header={<TopBar title="Dostava i plaćanje" />}>
        <Empty
          icon={ShoppingBag}
          title="Korpa je prazna"
          text="Dodaj parfem u korpu prije plaćanja."
          action="Istraži katalog"
          onAction={() => tab("catalog")}
        />
      </Screen>
    );
  return (
    <Screen
      header={<TopBar title="Dostava i plaćanje" />}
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
            label={busy ? "Šaljemo narudžbu…" : `Potvrdi narudžbu · ${eur(total)}`}
            icon={busy ? undefined : Check}
            disabled={busy || unavailable || !method}
            onPress={submit}
          />
        </View>
      }
      contentStyle={{ padding: PAD, gap: 16, paddingBottom: 40 }}
    >
      <Reveal>
        <Text style={t.eyebrow}>Podaci za dostavu</Text>
      </Reveal>
      <Reveal delay={60}>
        <Field
          label="Ime i prezime"
          icon={UserRound}
          value={form.name}
          onChangeText={set("name")}
          error={errors.name}
          autoCapitalize="words"
        />
      </Reveal>
      <Reveal delay={120}>
        <Field
          label="Telefon"
          icon={Phone}
          value={form.phone}
          onChangeText={set("phone")}
          error={errors.phone}
          keyboardType="phone-pad"
        />
      </Reveal>
      <Reveal delay={180}>
        <Field
          label="Adresa"
          icon={MapPin}
          value={form.address}
          onChangeText={set("address")}
          error={errors.address}
        />
      </Reveal>
      <Reveal delay={240}>
        <Field
          label="Grad"
          value={form.city}
          onChangeText={set("city")}
          error={errors.city}
          autoCapitalize="words"
        />
      </Reveal>
      <Reveal delay={270}>
        <Field
          label="Poštanski broj (opcionalno)"
          value={form.postalCode}
          onChangeText={set("postalCode")}
          keyboardType="number-pad"
        />
      </Reveal>
      <Reveal delay={300}>
        <Field
          label="Napomena (opcionalno)"
          value={form.note}
          onChangeText={set("note")}
          error={errors.note}
          multiline
        />
      </Reveal>

      <Reveal>
        <Text style={[t.eyebrow, { marginTop: 10 }]}>Način dostave</Text>
      </Reveal>
      {shipping.length === 0 ? (
        <ErrorState
          title="Načini dostave nisu učitani"
          message="Bez njih narudžba ne može biti poslana."
          onRetry={reloadCatalog}
        />
      ) : (
        <Reveal style={{ gap: 10 }}>
          {shipping.map((m) => {
            const on = m.id === method?.id;
            return (
              <Press
                key={m.id}
                scale={0.98}
                onPress={() => setMethodId(m.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${m.name}, ${m.price ? eur(m.price) : "besplatno"}`}
                style={{
                  flexDirection: "row",
                  gap: 14,
                  alignItems: "center",
                  padding: 18,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: on ? c.gold : c.line,
                  backgroundColor: on ? c.goldSoft : c.surface,
                }}
              >
                <Truck size={22} color={on ? c.gold : c.muted} strokeWidth={1.6} />
                <View style={{ flex: 1 }}>
                  <Text style={t.label}>{m.name}</Text>
                  {m.days !== null && <Text style={t.small}>{daysLabel(m.days)}</Text>}
                </View>
                <Text style={[t.label, { color: on ? c.gold : c.text }]}>
                  {m.price ? eur(m.price) : "Besplatno"}
                </Text>
              </Press>
            );
          })}
        </Reveal>
      )}

      <Reveal>
        <Text style={[t.eyebrow, { marginTop: 10 }]}>Kupon</Text>
      </Reveal>
      <Reveal style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Field
              icon={Ticket}
              value={couponInput}
              onChangeText={(v) => {
                setCouponInput(v);
                setCoupon(null);
                setCouponError("");
              }}
              placeholder="Kod kupona (opcionalno)"
              autoCapitalize="none"
              error={couponError}
            />
          </View>
          <Button
            small
            variant="dark"
            label={checking ? "Provjera…" : "Primijeni"}
            disabled={checking || !couponInput.trim()}
            onPress={applyCoupon}
            style={{ height: 52 }}
          />
        </View>
        {coupon && (
          <Text style={[t.small, { color: c.ok }]}>
            Kupon {coupon.code} je važeći: popust {eur(discount)}.
          </Text>
        )}
      </Reveal>

      <Reveal>
        <Text style={[t.eyebrow, { marginTop: 10 }]}>Način plaćanja</Text>
      </Reveal>
      <Reveal>
        <View
          style={{
            flexDirection: "row",
            gap: 14,
            alignItems: "center",
            padding: 18,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: c.gold,
            backgroundColor: c.goldSoft,
          }}
        >
          <Wallet size={22} color={c.gold} strokeWidth={1.6} />
          <View style={{ flex: 1 }}>
            <Text style={t.label}>Plaćanje pouzećem</Text>
            <Text style={t.small}>Plaćaš kuriru prilikom preuzimanja.</Text>
          </View>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: c.gold,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Check size={13} color={c.onGold} strokeWidth={3} />
          </View>
        </View>
      </Reveal>
      <Reveal style={{ gap: 8 }}>
        <Summary
          subtotal={subtotal}
          discount={discount}
          couponCode={coupon?.code}
          shipping={shippingPrice}
          total={total}
        />
        <Text style={[t.small, { textAlign: "center" }]}>
          Konačan iznos obračunava server pri potvrdi narudžbe.
        </Text>
        <Text style={[t.small, { textAlign: "center", lineHeight: 21 }]}>
          Naručivanjem prihvataš{" "}
          <LegalLink id="terms" label="Uslove korištenja" onOpen={setLegal} />. Kako koristimo tvoje
          podatke piše u{" "}
          <LegalLink id="privacy" label="Politici privatnosti" onOpen={setLegal} />.
        </Text>
      </Reveal>
    </Screen>
  );
}

export function Success({ id }: { id: string }) {
  const { reset, tab, orders, rememberOrder } = useStore();
  const order = orders.find((o) => o.id === id);
  useEffect(() => {
    // Normally the order is already here (the create response); after a reload, fetch it.
    if (!order)
      void api.orders
        .get(id)
        .then(rememberOrder)
        .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const pop = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, {
      toValue: 1,
      useNativeDriver: native,
      speed: 6,
      bounciness: 14,
    }).start();
    Animated.loop(tween(ring, 1, 1800)).start();
  }, [pop, ring]);
  return (
    <Screen
      contentStyle={{
        flexGrow: 1,
        justifyContent: "center",
        padding: PAD + 8,
        gap: 18,
        alignItems: "center",
      }}
    >
      <View
        style={{
          width: 150,
          height: 150,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 12,
        }}
      >
        <Animated.View
          style={{
            position: "absolute",
            width: 150,
            height: 150,
            borderRadius: 75,
            borderWidth: 1,
            borderColor: c.gold,
            opacity: ring.interpolate({
              inputRange: [0, 1],
              outputRange: [0.7, 0],
            }),
            transform: [
              {
                scale: ring.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1.2],
                }),
              },
            ],
          }}
        />
        <Animated.View
          style={{
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: c.gold,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: pop }],
          }}
        >
          <Check size={44} color={c.onGold} strokeWidth={2.4} />
        </Animated.View>
      </View>
      <RevealText
        center
        text={"Hvala na *narudžbi!*"}
        style={[t.h1, { textAlign: "center" }]}
        accent={t.accent}
        delay={300}
      />
      <Appear delay={700}>
        <Text style={[t.sub, { textAlign: "center" }]}>
          Narudžba {order?.number ?? ""} je zaprimljena
          {order
            ? ` i iznosi ${eur(order.total)}${order.shippingMethod ? ` (${order.shippingMethod})` : ""}`
            : ""}
          . Status možeš pratiti u profilu.
        </Text>
      </Appear>
      <Appear delay={900} style={{ alignSelf: "stretch", gap: 10, marginTop: 10 }}>
        <Button
          label="Prati narudžbu"
          icon={Package}
          onPress={() => reset([{ name: "profile" }, { name: "order", id }])}
        />
        <Button label="Nazad na početnu" variant="ghost" onPress={() => tab("home")} />
      </Appear>
    </Screen>
  );
}

/* ---------- Orders & profile ---------- */

export function Orders() {
  const { orders, ordersLoad, loadOrders, go, tab } = useStore();
  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);
  return (
    <Screen
      header={<TopBar title="Moje narudžbe" />}
      contentStyle={{ padding: PAD, gap: 14, paddingBottom: 40 }}
    >
      {ordersLoad.status === "loading" && <SkeletonRows count={3} height={110} />}
      {ordersLoad.status === "error" && (
        <ErrorState message={ordersLoad.error ?? ""} onRetry={() => void loadOrders()} />
      )}
      {ordersLoad.status === "ready" && orders.length === 0 && (
        <Empty
          icon={Package}
          title="Još nema narudžbi"
          text="Kada naručiš, ovdje pratiš svaki korak dostave."
          action="Kreni u kupovinu"
          onAction={() => tab("catalog")}
        />
      )}
      {ordersLoad.status !== "loading" &&
        orders.map((o, i) => (
          <Reveal key={o.id} delay={Math.min(i, 5) * 80}>
            <Press
              scale={0.98}
              onPress={() => go({ name: "order", id: o.id })}
              accessibilityLabel={`Narudžba ${o.number}, ${statusLabel[o.status]}`}
              style={{
                padding: 18,
                borderRadius: 22,
                backgroundColor: c.surface,
                borderWidth: 1,
                borderColor: c.line,
                gap: 12,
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
              <Text style={t.small}>
                {formatDate(o.createdAt)}
                {o.lines ? ` · ${o.lines.reduce((s, l) => s + l.qty, 0)} art.` : ""}
              </Text>
              <Text style={[t.price, { color: c.gold }]}>{eur(o.total)}</Text>
            </Press>
          </Reveal>
        ))}
    </Screen>
  );
}

export function OrderDetail({ id }: { id: string }) {
  const { orders, back, rememberOrder, toast, refreshCatalog } = useStore();
  const listed = orders.find((x) => x.id === id);
  // The list route has no items: the detail route is fetched every time the screen opens.
  const [load, setLoad] = useState<{
    status: "loading" | "ready" | "missing" | "error";
    error?: string;
  }>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  useEffect(() => {
    let live = true;
    api.orders
      .get(id)
      .then((order) => {
        if (!live) return;
        rememberOrder(order);
        setLoad({ status: "ready" });
      })
      .catch((err: unknown) => {
        if (!live) return;
        if (isApiError(err) && err.status === 404) setLoad({ status: "missing" });
        else setLoad({ status: "error", error: errorMessage(err) });
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, attempt]);
  const cancel = async () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setCancelling(true);
    setCancelError("");
    try {
      rememberOrder(await api.orders.cancel(id));
      setConfirming(false);
      toast("Narudžba je otkazana.");
      // Cancelling returns stock to the shelf.
      refreshCatalog();
    } catch (err) {
      setCancelError(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  };
  const o = load.status === "missing" ? undefined : listed;
  if (!o) {
    if (load.status === "loading")
      return (
        <Screen header={<TopBar />} contentStyle={{ padding: PAD, gap: 14 }}>
          <Skeleton style={{ height: 34, width: 140, borderRadius: 17 }} />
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
          text="Provjeri broj narudžbe."
          action="Nazad"
          onAction={back}
        />
      </Screen>
    );
  }
  const flow = statusFlow;
  const current = flow.indexOf(o.status);
  const stopped = o.status === "cancelled" || o.status === "refunded";
  return (
    <Screen
      header={<TopBar title={`Narudžba ${o.number}`} />}
      contentStyle={{ padding: PAD, gap: 18, paddingBottom: 40 }}
    >
      <Appear style={{ gap: 10 }}>
        <StatusBadge status={o.status} />
        <Text style={t.small}>Kreirana {formatDate(o.createdAt)}</Text>
        {o.updatedAt > o.createdAt && (
          <Text style={t.small}>Posljednja promjena {formatDate(o.updatedAt)}</Text>
        )}
      </Appear>
      {stopped ? (
        <Reveal>
          <View
            style={{
              padding: 18,
              borderRadius: 20,
              backgroundColor: "rgba(239,143,146,0.1)",
              borderWidth: 1,
              borderColor: "rgba(239,143,146,0.35)",
            }}
          >
            <Text style={[t.body, { color: c.danger }]}>
              {o.status === "refunded" ? "Narudžba je refundirana." : "Narudžba je otkazana."}
            </Text>
          </View>
        </Reveal>
      ) : (
        <Reveal>
          <View
            style={{
              padding: 20,
              borderRadius: 24,
              backgroundColor: c.surface,
              borderWidth: 1,
              borderColor: c.line,
              gap: 0,
            }}
          >
            {flow.map((s, i) => {
              const done = i <= current;
              // The backend keeps no status history: only the current step has a time.
              const at = i === 0 ? o.createdAt : i === current ? o.updatedAt : undefined;
              return (
                <View key={s} style={{ flexDirection: "row", gap: 14 }}>
                  <View style={{ alignItems: "center", width: 24 }}>
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: done ? c.gold : c.raised,
                        borderWidth: 1,
                        borderColor: done ? c.gold : c.line,
                      }}
                    >
                      {done && <Check size={13} color={c.onGold} strokeWidth={3} />}
                    </View>
                    {i < flow.length - 1 && (
                      <View
                        style={{
                          width: 2,
                          flex: 1,
                          minHeight: 30,
                          backgroundColor: i < current ? c.gold : c.line,
                        }}
                      />
                    )}
                  </View>
                  <View style={{ paddingBottom: 22, flex: 1 }}>
                    <Text style={[t.label, { color: done ? c.text : c.faint }]}>
                      {statusLabel[s]}
                    </Text>
                    {at && <Text style={t.small}>{formatDate(at)}</Text>}
                  </View>
                </View>
              );
            })}
          </View>
        </Reveal>
      )}
      <Reveal style={{ gap: 12 }}>
        <Text style={t.eyebrow}>Artikli</Text>
        {!o.lines && load.status === "loading" && <SkeletonRows count={2} height={22} />}
        {!o.lines && load.status === "error" && (
          <Text style={t.small}>Artikli se nisu učitali. {load.error}</Text>
        )}
        {(o.lines ?? []).map((l) => (
          <View
            key={l.id}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <Text style={[t.body, { flex: 1 }]}>
              {l.name} · {l.size} × {l.qty}
            </Text>
            <Text style={t.label}>{eur(l.total)}</Text>
          </View>
        ))}
      </Reveal>
      <Reveal>
        <Summary
          subtotal={o.subtotal}
          discount={o.discount}
          couponCode={o.couponCode}
          shipping={o.shipping}
          total={o.total}
        />
      </Reveal>
      <Reveal style={{ gap: 6 }}>
        <Text style={t.eyebrow}>Plaćanje</Text>
        <Text style={t.body}>Plaćanje pouzećem · {paymentLabel[o.paymentStatus]}</Text>
      </Reveal>
      <Reveal style={{ gap: 6 }}>
        <Text style={t.eyebrow}>Dostava</Text>
        {!!o.shippingMethod && <Text style={t.label}>{o.shippingMethod}</Text>}
        <Text style={t.body}>{o.address.recipientName || o.customer.name}</Text>
        <Text style={t.sub}>
          {[o.address.line1, [o.address.postalCode, o.address.city].filter(Boolean).join(" ")]
            .filter(Boolean)
            .join(", ")}
          {o.address.phone || o.customer.phone ? ` · ${o.address.phone || o.customer.phone}` : ""}
        </Text>
        {!!o.note && <Text style={t.small}>Napomena: {o.note}</Text>}
      </Reveal>
      {canCancel(o.status) && (
        <Reveal style={{ gap: 10 }}>
          {confirming && (
            <Text style={[t.small, { textAlign: "center" }]}>
              Sigurno otkazati narudžbu {o.number}? Dodirni još jednom za potvrdu.
            </Text>
          )}
          {!!cancelError && (
            <Text style={[t.small, { color: c.danger, textAlign: "center" }]}>{cancelError}</Text>
          )}
          <Button
            variant="danger"
            icon={XCircle}
            label={
              cancelling ? "Otkazujem…" : confirming ? "Da, otkaži narudžbu" : "Otkaži narudžbu"
            }
            disabled={cancelling}
            onPress={() => void cancel()}
          />
          {confirming && !cancelling && (
            <Button variant="ghost" small label="Ne, zadrži" onPress={() => setConfirming(false)} />
          )}
        </Reveal>
      )}
    </Screen>
  );
}

export function Profile() {
  const {
    go,
    admin,
    user,
    authReady,
    logout,
    toast,
    orders,
    ordersLoad,
    favorites,
    cartCount,
    shipping,
  } = useStore();
  const customerRows = [
    {
      icon: Package,
      label: "Moje narudžbe",
      meta: user && ordersLoad.status === "ready" ? String(orders.length) : "",
      on: () => go({ name: "orders" }),
    },
    {
      icon: Heart,
      label: "Omiljeni",
      meta: String(favorites.length),
      on: () => go({ name: "favorites" }),
    },
    {
      icon: ShoppingBag,
      label: "Korpa",
      meta: String(cartCount),
      on: () => go({ name: "cart" }),
    },
  ];
  // An admin manages the shop and has no orders, favorites or cart.
  const rows = admin
    ? [{ icon: ShieldCheck, label: "Admin panel", meta: "", on: () => go({ name: "admin" }) }]
    : customerRows;
  const perks = [
    [ShieldCheck, "Originalni parfemi", "Pretačemo isključivo iz originalnih bočica."],
    [Droplet, "Sterilni atomizeri", "Staklo s preciznim raspršivačem, spremno za torbu."],
    [Truck, "Dostava", fastestDelivery(shipping) || "Dostava širom Srbije."],
  ] as const;
  const signedIn = authReady && !!user;
  return (
    <Screen contentStyle={{ paddingBottom: 40, gap: 18 }}>
      <TabHeader eyebrow="Račun" title="Profil" />
      <Appear
        delay={120}
        style={{
          marginHorizontal: PAD,
          padding: 20,
          borderRadius: 24,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.line,
          gap: 18,
        }}
      >
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
          <View
            style={{
              width: 58,
              height: 58,
              borderRadius: 29,
              backgroundColor: c.goldSoft,
              borderWidth: 1,
              borderColor: c.goldLine,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <UserRound size={26} color={c.gold} strokeWidth={1.5} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={t.h3} numberOfLines={1}>
              {signedIn ? user.name || user.email : "Gost"}
            </Text>
            {signedIn ? (
              <>
                <Text style={t.small} numberOfLines={1}>
                  {user.email}
                </Text>
                {!!user.phone && <Text style={t.small}>{user.phone}</Text>}
              </>
            ) : (
              <Text style={t.small}>Prijavi se da naručiš i pratiš svoje narudžbe.</Text>
            )}
          </View>
        </View>
        {authReady && !user && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              small
              label="Prijavi se"
              icon={LogIn}
              onPress={() => go({ name: "login" })}
              style={{ flex: 1 }}
            />
            <Button
              small
              variant="ghost"
              label="Registracija"
              onPress={() => go({ name: "register" })}
              style={{ flex: 1 }}
            />
          </View>
        )}
      </Appear>
      <View
        style={{
          marginHorizontal: PAD,
          borderRadius: 24,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.line,
          overflow: "hidden",
        }}
      >
        {rows.map((r, i) => (
          <Reveal key={r.label} delay={i * 70}>
            <Press
              scale={0.98}
              onPress={r.on}
              accessibilityLabel={r.label}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                padding: 18,
                borderTopWidth: i ? 1 : 0,
                borderColor: c.line,
              }}
            >
              <r.icon size={20} color={c.gold} strokeWidth={1.6} />
              <Text style={[t.label, { flex: 1 }]}>{r.label}</Text>
              <Text style={t.small}>{r.meta}</Text>
              <ChevronRight size={18} color={c.muted} />
            </Press>
          </Reveal>
        ))}
      </View>
      {signedIn && (
        <Reveal style={{ marginHorizontal: PAD }}>
          <Press
            scale={0.98}
            onPress={() => {
              void logout();
              toast("Odjavljen si.");
            }}
            accessibilityLabel="Odjava"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              padding: 18,
              borderRadius: 24,
              backgroundColor: c.surface,
              borderWidth: 1,
              borderColor: c.line,
            }}
          >
            <LogOut size={20} color={c.danger} strokeWidth={1.6} />
            <Text style={[t.label, { flex: 1, color: c.danger }]}>Odjava</Text>
          </Press>
        </Reveal>
      )}
      <View style={{ paddingHorizontal: PAD, paddingTop: 20, gap: 20 }}>
        {perks.map(([I, title, text], i) => (
          <Reveal key={title} delay={i * 90}>
            <View style={{ flexDirection: "row", gap: 14 }}>
              <I size={20} color={c.gold} strokeWidth={1.5} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={t.label}>{title}</Text>
                <Text style={t.small}>{text}</Text>
              </View>
            </View>
          </Reveal>
        ))}
        <Reveal style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 8 }}>
          {(Object.keys(legalDocs) as LegalId[]).map((id) => (
            <Press
              key={id}
              scale={0.98}
              onPress={() => go({ name: "legal", id })}
              accessibilityLabel={legalDocs[id].title}
              style={{ flexDirection: "row", alignItems: "center", minHeight: 48 }}
            >
              <Text style={[t.sub, { flex: 1 }]}>{legalDocs[id].title}</Text>
              <ChevronRight size={18} color={c.muted} />
            </Press>
          ))}
        </Reveal>
        <Reveal style={{ alignItems: "center", paddingTop: 16, gap: 6 }}>
          <Logo size={20} />
          <Text style={t.small}>Verzija 1.0</Text>
        </Reveal>
      </View>
    </Screen>
  );
}
