import { useEffect, useRef, useState } from "react";
import { Animated, Text, View } from "react-native";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Gem,
  MessageCircle,
  Moon,
  RotateCcw,
  SearchX,
  ShoppingBag,
  Sparkles,
  Sun,
} from "lucide-react-native";
import { api } from "../api";
import {
  eur,
  noteGroups,
  noteMatches,
  recommend,
  seasons,
  sizeName,
  sizeOptions,
  type Prefs,
  type Product,
} from "../data/catalog";
import { ErrorState, SkeletonRows } from "../components/states";
import {
  Appear,
  Meter,
  Press,
  Reveal,
  RevealText,
  Screen,
  isReduced,
  tween,
  useLoop,
  useViewport,
} from "../components/motion";
import { useStore, type AdvisorResult } from "../state/store";
import { c, PAD, sans, sansW, serif, t } from "../theme/theme";
import { Button, Chip, Empty, Photo } from "../components/ui";
import { Chat } from "./chat";

const MAX_NOTES = 6;
const occasionCards = [
  { label: "Svakodnevno", icon: Sun, text: "Lagano i nosivo" },
  { label: "Posao", icon: Briefcase, text: "Čisto i profesionalno" },
  { label: "Izlazak", icon: Moon, text: "Zavodljivo i toplo" },
  { label: "Posebna prilika", icon: Gem, text: "Upečatljivo i luksuzno" },
];
const budgets = [
  { label: "do 10 €", value: 1000 },
  { label: "do 20 €", value: 2000 },
  { label: "do 40 €", value: 4000 },
  { label: "do 200 €", value: 20000 },
  { label: "Bez limita", value: 10_000_000 },
];
const titles = [
  "Koje note *voliš?*",
  "Za koju *priliku?*",
  "Za *koga* biramo?",
  "Količina i *budžet*",
];
const hints = [
  `Odaberi do ${MAX_NOTES} nota koje te privlače.`,
  "Odaberi priliku i godišnje doba.",
  "Unisex mirisi su uključeni u svaki izbor.",
  "Preporučujemo samo mirise unutar budžeta.",
];
export const defaultPrefs: Prefs = {
  notes: [],
  occasion: "",
  season: "Cijela godina",
  gender: "",
  size: "10",
  budget: 4000,
};

/**
 * POST /api/recommendations, filtered to the advisor's rules (toMatches). When the server
 * cannot answer, the same answers are ranked on the phone from the loaded catalog.
 */
async function findMatches(prefs: Prefs, products: Product[]): Promise<AdvisorResult> {
  try {
    return await api.recommendations(prefs, products);
  } catch {
    return { matches: recommend(products, prefs), source: "local" };
  }
}

/** The advisor tab: the chat, or the questionnaire when it was opened from there. */
export function Advisor() {
  const { advisor, setAdvisor, catalog, reloadCatalog } = useStore();
  // Recommendations point at catalog products, so the catalog has to be there first.
  if (catalog.status !== "ready")
    return (
      <Screen contentStyle={{ padding: PAD, paddingTop: 24, gap: 16 }}>
        {catalog.status === "loading" ? (
          <SkeletonRows count={4} height={70} />
        ) : (
          <ErrorState message={catalog.error ?? ""} onRetry={reloadCatalog} />
        )}
      </Screen>
    );
  if (!advisor.quiz) return <Chat />;
  if (advisor.phase === "thinking")
    return (
      <Thinking
        prefs={advisor.prefs}
        onDone={(result) => setAdvisor({ ...advisor, phase: "results", result })}
      />
    );
  if (advisor.phase === "results") return <Results />;
  return <Wizard />;
}

function ToChat() {
  const { advisor, setAdvisor } = useStore();
  return (
    <Chip
      label="Chat"
      icon={MessageCircle}
      selected={false}
      onPress={() => setAdvisor({ ...advisor, quiz: false })}
    />
  );
}

function Wizard() {
  const { advisor, setAdvisor, products } = useStore();
  const { width } = useViewport();
  const { step, prefs } = advisor;
  const set = (p: Partial<Prefs>) => setAdvisor({ ...advisor, prefs: { ...prefs, ...p } });
  const progress = useRef(new Animated.Value((step + 1) / 4)).current;
  useEffect(() => tween(progress, (step + 1) / 4, 600, 0, false).start(), [step, progress]);
  const valid = [prefs.notes.length > 0, !!prefs.occasion, !!prefs.gender, true][step];
  // Only notes that some perfume in the catalog has; the rest of its notes go to "Ostale note".
  const stored = Array.from(new Set(products.flatMap((p) => p.notes)));
  const curated = noteGroups
    .map(([name, notes]): [string, string[]] => [
      name,
      notes.filter((n) => stored.some((s) => noteMatches(s, n))),
    ])
    .filter(([, notes]) => notes.length > 0);
  const covered = curated.flatMap(([, n]) => n);
  const extra = stored
    .filter((s) => !covered.some((n) => noteMatches(s, n)))
    .sort((a, b) => a.localeCompare(b, "bs"));
  const groups: [string, string[]][] = extra.length
    ? [...curated, ["Ostale note", extra]]
    : curated;
  const half = (width - PAD * 2 - 12) / 2;

  return (
    <Screen
      header={
        <View style={{ paddingHorizontal: PAD, paddingTop: 18, gap: 14 }}>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Sparkles size={15} color={c.gold} />
              <Text style={t.eyebrow}>Kviz</Text>
              <Text style={t.small}>· korak {step + 1} od 4</Text>
            </View>
            <ToChat />
          </View>
          <View style={{ height: 3, borderRadius: 2, backgroundColor: c.line, overflow: "hidden" }}>
            <Animated.View
              style={{
                height: 3,
                backgroundColor: c.gold,
                width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
              }}
            />
          </View>
        </View>
      }
      footer={
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            padding: PAD,
            paddingTop: 14,
            borderTopWidth: 1,
            borderColor: c.line,
            backgroundColor: c.surface,
          }}
        >
          {step > 0 && (
            <Button
              label="Nazad"
              icon={ArrowLeft}
              variant="ghost"
              onPress={() => setAdvisor({ ...advisor, step: step - 1 })}
              style={{ paddingHorizontal: 18 }}
            />
          )}
          <Button
            label={step === 3 ? "Pronađi moj miris" : "Dalje"}
            icon={step === 3 ? Sparkles : ArrowRight}
            disabled={!valid}
            onPress={() =>
              setAdvisor(
                step === 3 ? { ...advisor, phase: "thinking" } : { ...advisor, step: step + 1 },
              )
            }
            style={{ flex: 1 }}
          />
        </View>
      }
      contentStyle={{ padding: PAD, paddingTop: 26, paddingBottom: 40 }}
    >
      <View key={step} style={{ gap: 22 }}>
        <View style={{ gap: 10 }}>
          <RevealText text={titles[step]} style={t.h1} accent={t.accent} />
          <Appear delay={250}>
            <Text style={t.sub}>{hints[step]}</Text>
          </Appear>
        </View>

        {step === 0 &&
          groups.map(([group, notes], gi) => (
            <Appear key={group} delay={300 + gi * 90} x={24} y={0} style={{ gap: 12 }}>
              <Text style={[t.small, { color: c.text, fontFamily: sansW("700") }]}>{group}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {notes.map((n) => {
                  const on = prefs.notes.includes(n);
                  return (
                    <Chip
                      key={n}
                      label={n}
                      selected={on}
                      icon={on ? Check : undefined}
                      onPress={() =>
                        set({
                          notes: on
                            ? prefs.notes.filter((x) => x !== n)
                            : prefs.notes.length < MAX_NOTES
                              ? [...prefs.notes, n]
                              : prefs.notes,
                        })
                      }
                    />
                  );
                })}
              </View>
            </Appear>
          ))}

        {step === 1 && (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {occasionCards.map((o, i) => {
                const on = prefs.occasion === o.label;
                return (
                  <Appear key={o.label} delay={300 + i * 80} style={{ width: half }}>
                    <Press
                      onPress={() => set({ occasion: o.label })}
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={o.label}
                      style={{
                        height: 136,
                        padding: 16,
                        borderRadius: 22,
                        justifyContent: "space-between",
                        borderWidth: 1,
                        borderColor: on ? c.gold : c.line,
                        backgroundColor: on ? c.goldSoft : c.surface,
                      }}
                    >
                      <o.icon size={24} color={on ? c.gold : c.muted} strokeWidth={1.5} />
                      <View style={{ gap: 2 }}>
                        <Text style={t.label}>{o.label}</Text>
                        <Text style={t.small}>{o.text}</Text>
                      </View>
                    </Press>
                  </Appear>
                );
              })}
            </View>
            <Appear delay={650} style={{ gap: 12 }}>
              <Text style={[t.small, { color: c.text, fontFamily: sansW("700") }]}>
                Godišnje doba
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {["Cijela godina", ...seasons].map((s) => (
                  <Chip
                    key={s}
                    label={s}
                    selected={prefs.season === s}
                    onPress={() => set({ season: s })}
                  />
                ))}
              </View>
            </Appear>
          </>
        )}

        {step === 2 && (
          <View style={{ gap: 12 }}>
            {[
              ["Muški", "Drvenasti, aromatični i svježi potpisi"],
              ["Ženski", "Cvjetni, puderasti i gurmanski akordi"],
              ["Svejedno", "Prikaži sve, uključujući unisex"],
            ].map(([g, text], i) => {
              const on = prefs.gender === g;
              return (
                <Appear key={g} delay={300 + i * 90} x={24} y={0}>
                  <Press
                    onPress={() => set({ gender: g })}
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={g}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 16,
                      padding: 20,
                      borderRadius: 22,
                      borderWidth: 1,
                      borderColor: on ? c.gold : c.line,
                      backgroundColor: on ? c.goldSoft : c.surface,
                    }}
                  >
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[t.h3, { fontSize: 24 }]}>{g}</Text>
                      <Text style={t.small}>{text}</Text>
                    </View>
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: on ? c.gold : c.faint,
                        backgroundColor: on ? c.gold : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {on && <Check size={14} color={c.onGold} strokeWidth={3} />}
                    </View>
                  </Press>
                </Appear>
              );
            })}
          </View>
        )}

        {step === 3 && (
          <>
            <Appear delay={300} style={{ gap: 12 }}>
              <Text style={[t.small, { color: c.text, fontFamily: sansW("700") }]}>Količina</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {sizeOptions(products).map((s) => {
                  const on = prefs.size === s.key;
                  return (
                    <Press
                      key={s.key}
                      onPress={() => set({ size: s.key })}
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${s.label}, ${s.kind}`}
                      style={{
                        flex: 1,
                        paddingVertical: 14,
                        borderRadius: 18,
                        alignItems: "center",
                        gap: 2,
                        borderWidth: 1,
                        borderColor: on ? c.gold : c.line,
                        backgroundColor: on ? c.goldSoft : c.surface,
                      }}
                    >
                      <Text style={{ fontFamily: serif, fontSize: 21, color: c.text }}>
                        {s.key === "full" ? "Puna" : s.key}
                      </Text>
                      <Text style={[t.small, { fontSize: 11 }]}>
                        {s.key === "full" ? "bočica" : "ml dekant"}
                      </Text>
                    </Press>
                  );
                })}
              </View>
            </Appear>
            <Appear delay={420} style={{ gap: 12 }}>
              <Text style={[t.small, { color: c.text, fontFamily: sansW("700") }]}>
                Budžet po parfemu
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {budgets.map((b) => (
                  <Chip
                    key={b.label}
                    label={b.label}
                    selected={prefs.budget === b.value}
                    onPress={() => set({ budget: b.value })}
                  />
                ))}
              </View>
            </Appear>
            <Appear delay={540}>
              <View
                style={{
                  padding: 18,
                  borderRadius: 22,
                  backgroundColor: c.surface,
                  borderWidth: 1,
                  borderColor: c.line,
                  gap: 8,
                }}
              >
                <Text style={t.eyebrow}>Tvoj mirisni profil</Text>
                <Text style={t.body}>{prefs.notes.join(", ")}</Text>
                <Text style={t.small}>
                  {prefs.occasion} · {prefs.season} · {prefs.gender}
                </Text>
              </View>
            </Appear>
          </>
        )}
      </View>
    </Screen>
  );
}

const thinkingSteps = [
  "Analiziram tvoje omiljene note…",
  "Upoređujem prilike i sezonu…",
  "Filtriram prema budžetu…",
  "Biram najbolje spojeve…",
];
function Thinking({ prefs, onDone }: { prefs: Prefs; onDone: (result: AdvisorResult) => void }) {
  const { products } = useStore();
  const [i, setI] = useState(0);
  const pulse = useLoop(1100);
  const spin = useLoop(5000, false);
  const text = useRef(new Animated.Value(0)).current;
  const finish = useRef(onDone);
  finish.current = onDone;
  useEffect(() => {
    let live = true;
    const total = isReduced() ? 400 : 2800;
    const tick = setInterval(
      () => setI((x) => Math.min(x + 1, thinkingSteps.length - 1)),
      total / thinkingSteps.length,
    );
    // The request runs during the animation; results open when both are done.
    const shown = new Promise((resolve) => setTimeout(resolve, total));
    void Promise.all([findMatches(prefs, products), shown]).then(([result]) => {
      if (live) finish.current(result);
    });
    return () => {
      live = false;
      clearInterval(tick);
    };
    // One request per visit of this screen, with the answers it was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    text.setValue(0);
    tween(text, 1, 450).start();
  }, [i, text]);
  return (
    <View
      style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: PAD, gap: 44 }}
      accessibilityLiveRegion="polite"
    >
      <View style={{ width: 220, height: 220, alignItems: "center", justifyContent: "center" }}>
        {[220, 168, 118].map((s, k) => (
          <Animated.View
            key={s}
            style={{
              position: "absolute",
              width: s,
              height: s,
              borderRadius: s / 2,
              borderWidth: 1,
              borderColor: c.goldLine,
              backgroundColor: k === 2 ? c.goldSoft : "transparent",
              opacity: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: k % 2 ? [1, 0.3] : [0.3, 1],
              }),
              transform: [
                {
                  scale: pulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: k % 2 ? [1.05, 0.92] : [0.92, 1.05],
                  }),
                },
              ],
            }}
          />
        ))}
        <Animated.View
          style={{
            transform: [
              { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) },
            ],
          }}
        >
          <Sparkles size={46} color={c.gold} strokeWidth={1.3} />
        </Animated.View>
      </View>
      <View style={{ alignItems: "center", gap: 12 }}>
        <Text style={[t.h2, { textAlign: "center" }]}>Tražimo tvoj miris</Text>
        <Animated.Text
          style={[
            t.sub,
            {
              textAlign: "center",
              opacity: text,
              transform: [
                { translateY: text.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
              ],
            },
          ]}
        >
          {thinkingSteps[i]}
        </Animated.Text>
      </View>
    </View>
  );
}

function Results() {
  const { advisor, setAdvisor, products, go, addToCart, toast, admin } = useStore();
  const { prefs } = advisor;
  // The result comes from the thinking screen; ranked here only if it is missing.
  const result = advisor.result ?? { matches: recommend(products, prefs), source: "local" };
  const { matches } = result;
  const restart = () => setAdvisor({ step: 0, phase: "form", prefs: defaultPrefs, quiz: true });
  return (
    <Screen contentStyle={{ padding: PAD, paddingTop: 24, paddingBottom: 40, gap: 22 }}>
      <View style={{ gap: 12 }}>
        <Appear style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Sparkles size={15} color={c.gold} />
          <Text style={[t.eyebrow, { flex: 1 }]}>Tvoje preporuke</Text>
          <ToChat />
        </Appear>
        <RevealText
          text={matches.length ? "Mirisi stvoreni *za* *tebe*" : "Nismo našli *savršen* *spoj*"}
          style={t.h1}
          accent={t.accent}
        />
        <Appear delay={300} style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {[
            ...prefs.notes,
            prefs.occasion,
            sizeOptions(products).find((s) => s.key === prefs.size)?.label ?? "",
            prefs.budget >= 10_000_000 ? "Bez limita" : `do ${eur(prefs.budget)}`,
          ].map((x) => (
            <View
              key={x}
              style={{
                paddingHorizontal: 10,
                height: 26,
                borderRadius: 13,
                justifyContent: "center",
                backgroundColor: c.raised,
                borderWidth: 1,
                borderColor: c.line,
              }}
            >
              <Text style={[t.small, { fontSize: 11.5 }]}>{x}</Text>
            </View>
          ))}
        </Appear>
      </View>

      {result.source === "local" && (
        <Appear delay={350}>
          <Text style={t.small}>
            Server za preporuke trenutno ne odgovara, pa su prijedlozi izračunati na telefonu iz
            učitanog kataloga.
          </Text>
        </Appear>
      )}

      {matches.length === 0 && (
        <Empty
          icon={SearchX}
          title="Proširi izbor"
          text="Probaj veći budžet, manju količinu ili dodaj još nota."
          action="Promijeni odgovore"
          onAction={() => setAdvisor({ ...advisor, phase: "form", step: 0 })}
        />
      )}

      {matches.map((m, i) => (
        <Reveal key={m.product.id} delay={i * 140}>
          <View
            style={{
              borderRadius: 28,
              backgroundColor: c.surface,
              borderWidth: 1,
              borderColor: i === 0 ? c.goldLine : c.line,
              overflow: "hidden",
            }}
          >
            <Press
              scale={0.98}
              onPress={() => go({ name: "product", id: m.product.id })}
              accessibilityLabel={`${m.product.brand} ${m.product.name}`}
              style={{ flexDirection: "row", gap: 16, padding: 16 }}
            >
              <Photo photo={m.product.photos[0]} radius={16} style={{ width: 104 }} />
              <View style={{ flex: 1, gap: 6, justifyContent: "center" }}>
                <Text style={{ fontFamily: serif, fontSize: 18, color: c.gold }}>
                  {i === 0 ? "Najbolji izbor" : `0${i + 1}`}
                </Text>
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
                  {m.product.brand}
                </Text>
                <Text style={t.h3} numberOfLines={2}>
                  {m.product.name}
                </Text>
                <Text style={t.price}>
                  {eur(m.variant.price)} <Text style={t.small}>· {sizeName(m.variant)}</Text>
                </Text>
              </View>
            </Press>
            <View style={{ paddingHorizontal: 16, paddingBottom: 18, gap: 14 }}>
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={t.small}>Podudaranje</Text>
                  <Text style={[t.label, { color: c.gold }]}>{m.percent}%</Text>
                </View>
                <Meter progress={m.percent / 100} />
              </View>
              {m.reasons.map((r) => (
                <View key={r} style={{ flexDirection: "row", gap: 10 }}>
                  <Check size={15} color={c.gold} strokeWidth={2.4} style={{ marginTop: 3 }} />
                  <Text style={[t.sub, { flex: 1, color: "#cfc6be" }]}>{r}</Text>
                </View>
              ))}
              {!admin && (
                <Button
                  small
                  label={`Dodaj ${sizeName(m.variant)} u korpu`}
                  icon={ShoppingBag}
                  variant={i === 0 ? "gold" : "dark"}
                  onPress={() => {
                    addToCart(m.variant.id);
                    toast(`${m.product.name} dodan u korpu`);
                  }}
                />
              )}
            </View>
          </View>
        </Reveal>
      ))}

      {matches.length > 0 && (
        <Reveal style={{ gap: 10 }}>
          <Button
            label="Promijeni odgovore"
            icon={ArrowLeft}
            variant="ghost"
            onPress={() => setAdvisor({ ...advisor, phase: "form", step: 3 })}
          />
          <Button label="Počni ispočetka" icon={RotateCcw} variant="ghost" onPress={restart} />
        </Reveal>
      )}
      <Text style={[t.small, { textAlign: "center", fontFamily: sans }]}>
        {result.source === "ai"
          ? "Preporuke je odabrao i objasnio Google Gemini. AI može pogriješiti."
          : "Preporuke su izračunate bodovanjem nota, spola i budžeta, bez AI modela."}
      </Text>
    </Screen>
  );
}
