// AI advisor chat: the customer writes or speaks, Gemini answers from the shop's own catalog
// (POST /api/recommendations/chat). The questionnaire in advisor.tsx stays one tap away.
import { useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from "react-native";
import {
  ListChecks,
  Mic,
  RotateCcw,
  SendHorizontal,
  ShoppingBag,
  Sparkles,
  SquarePen,
  X,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage } from "../api";
import { eur, findVariant, sizeName, type Product } from "../data/catalog";
import { Appear, Press, useLoop } from "../components/motion";
import { emptyChat, useStore, type ChatMessage } from "../state/store";
import { c, PAD, sans, sansW, t } from "../theme/theme";
import { Button, Chip, IconButton, Photo } from "../components/ui";
import { LegalLink } from "./legal";
import { MAX_SECONDS, openSettings, useVoice, voiceMessage, type VoiceProblem } from "../device/voice";

const MAX_TEXT = 500;
/** Older messages are left out of the request; the backend accepts 20. */
const HISTORY = 12;
let lastId = 0;

/** The conversation in the backend's shape, without a voice message that has no text yet. */
function toRequest(messages: ChatMessage[]) {
  const list = messages.filter((m) => m.text).slice(-HISTORY);
  while (list[0]?.role === "assistant") list.shift();
  return list.map((m) => ({
    role: m.role,
    text: m.text.slice(0, 1500),
    product_ids: m.picks?.map((p) => p.productId),
  }));
}

export function Chat() {
  const { chat, setChat, advisor, setAdvisor, products, go } = useStore();
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const insets = useSafeAreaInsets();
  const waiting = chat.status === "waiting";
  const voice = useVoice(() => void finishVoice());

  /** Asks for an answer to the last message; `messages` ends with it. */
  async function ask(messages: ChatMessage[], voiceUri?: string) {
    const question = messages[messages.length - 1];
    setChat({ messages, status: "waiting", voiceUri });
    // A new conversation may have been started meanwhile: then the answer is dropped.
    const current = (list: ChatMessage[]) => list.some((m) => m.id === question.id);
    try {
      const answer = await api.chat(toRequest(messages), voiceUri);
      setChat((prev) =>
        current(prev.messages)
          ? {
              status: "idle",
              messages: [
                ...prev.messages.map((m) =>
                  m.id === question.id && voiceUri
                    ? { ...m, text: answer.heard || "Nerazumljiva glasovna poruka" }
                    : m,
                ),
                {
                  id: ++lastId,
                  role: "assistant",
                  text: answer.reply,
                  picks: answer.items.map((x) => ({
                    productId: x.product_id,
                    variantId: x.variant_id,
                    reason: x.reason,
                  })),
                },
              ],
            }
          : prev,
      );
    } catch (e) {
      setChat((prev) =>
        current(prev.messages) ? { ...prev, status: "error", error: errorMessage(e) } : prev,
      );
    }
  }

  function send(text: string) {
    const clean = text.trim();
    if (!clean || waiting) return;
    setDraft("");
    setProblem(null);
    // A question that got no answer is replaced by the new one.
    const answered = chat.status === "error" ? chat.messages.slice(0, -1) : chat.messages;
    void ask([...answered, { id: ++lastId, role: "user", text: clean }]);
  }

  async function startVoice() {
    setProblem(null);
    setProblem(await voice.start());
  }

  async function finishVoice() {
    const result = await voice.stop();
    if (typeof result === "string") return setProblem(result);
    const answered = chat.status === "error" ? chat.messages.slice(0, -1) : chat.messages;
    void ask([...answered, { id: ++lastId, role: "user", text: "", voice: true }], result.uri);
  }

  const favorite = products.find((p) => p.active && p.bestseller) ?? products[0];
  const starters = [
    "Nešto svježe za ljeto",
    "Topao miris za zimske izlaske",
    "Poklon do 20 €",
    ...(favorite ? [`Nešto slično kao ${favorite.name}`] : []),
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "web" ? undefined : "padding"}
      keyboardVerticalOffset={insets.top}
      style={{ flex: 1 }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: PAD,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: c.line,
        }}
      >
        <Sparkles size={15} color={c.gold} />
        <Text accessibilityRole="header" style={[t.eyebrow, { flex: 1 }]}>
          AI savjetnik
        </Text>
        {chat.messages.length > 0 && (
          <IconButton
            icon={SquarePen}
            label="Novi razgovor"
            onPress={() => setChat(emptyChat)}
          />
        )}
        <Chip
          label="Kviz"
          icon={ListChecks}
          selected={false}
          onPress={() => setAdvisor({ ...advisor, quiz: true })}
        />
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, padding: PAD, gap: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // Keeps the last message in view when the screen opens and when the keyboard shrinks it.
        onLayout={() => {
          if (chat.messages.length) scroll.current?.scrollToEnd({ animated: false });
        }}
        onContentSizeChange={() => {
          // Browsers drop a smooth scroll when the content changes again before it ends.
          if (chat.messages.length)
            scroll.current?.scrollToEnd({ animated: Platform.OS !== "web" });
        }}
      >
        {chat.messages.length === 0 ? (
          <View style={{ flexGrow: 1, justifyContent: "center", gap: 18 }}>
            <Text style={t.h1}>
              Kakav miris <Text style={t.accent}>tražiš?</Text>
            </Text>
            <Text style={t.sub}>
              Napiši ili reci šta voliš, za koju priliku i koliko želiš potrošiti. Predlažem samo
              parfeme iz naše ponude.
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {starters.map((s) => (
                <Chip key={s} label={s} selected={false} onPress={() => send(s)} />
              ))}
            </View>
            <Text style={[t.small, { lineHeight: 20 }]}>
              Odgovara Google Gemini i može pogriješiti. Ne unosi lične podatke. Više u{" "}
              <LegalLink
                id="privacy"
                label="Politici privatnosti"
                onOpen={(id) => go({ name: "legal", id })}
              />
              .
            </Text>
          </View>
        ) : (
          chat.messages.map((m) => <Bubble key={m.id} message={m} products={products} />)
        )}
        {waiting && <Typing />}
        {chat.status === "error" && (
          <View accessibilityLiveRegion="assertive" style={{ gap: 12, alignItems: "flex-start" }}>
            <Text style={[t.sub, { color: c.danger }]}>{chat.error}</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button
                small
                label="Pokušaj ponovo"
                icon={RotateCcw}
                onPress={() => void ask(chat.messages, chat.voiceUri)}
              />
              <Button
                small
                variant="ghost"
                label="Otvori kviz"
                onPress={() => setAdvisor({ ...advisor, quiz: true })}
              />
            </View>
          </View>
        )}
      </ScrollView>

      <View
        style={{
          paddingHorizontal: PAD - 6,
          paddingTop: 10,
          // The gold AI tab button rises above the tab bar.
          paddingBottom: 24,
          gap: 8,
          borderTopWidth: 1,
          borderColor: c.line,
        }}
      >
        {problem && (
          <View
            accessibilityLiveRegion="assertive"
            style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6 }}
          >
            <Text style={[t.small, { flex: 1, color: c.danger }]}>{voiceMessage[problem]}</Text>
            {problem === "blocked" && Platform.OS !== "web" && (
              <Button small variant="ghost" label="Postavke" onPress={openSettings} />
            )}
          </View>
        )}
        {voice.phase === "recording" ? (
          <Recording
            seconds={voice.seconds}
            onCancel={() => void voice.stop()}
            onSend={() => void finishVoice()}
          />
        ) : (
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <TextInput
              accessibilityLabel="Poruka savjetniku"
              value={draft}
              onChangeText={setDraft}
              placeholder="Napiši poruku…"
              placeholderTextColor={c.muted}
              selectionColor={c.gold}
              multiline
              maxLength={MAX_TEXT}
              onKeyPress={(e) => {
                // Web preview: Enter sends, Shift+Enter makes a new line.
                const key = e.nativeEvent as { key: string; shiftKey?: boolean };
                if (Platform.OS !== "web" || key.key !== "Enter" || key.shiftKey) return;
                e.preventDefault();
                send(draft);
              }}
              style={{
                flex: 1,
                minHeight: 48,
                maxHeight: 120,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: c.line,
                backgroundColor: c.surface,
                paddingHorizontal: 18,
                paddingVertical: 13,
                fontFamily: sans,
                fontSize: 16,
                lineHeight: 21,
                color: c.text,
              }}
            />
            {draft.trim() ? (
              <Round
                icon={SendHorizontal}
                label="Pošalji"
                disabled={waiting}
                onPress={() => send(draft)}
              />
            ) : (
              <Round
                icon={Mic}
                label="Govori savjetniku"
                disabled={waiting || voice.phase === "starting"}
                onPress={() => void startVoice()}
              />
            )}
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Round({
  icon: I,
  label,
  disabled = false,
  onPress,
}: {
  icon: typeof Mic;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.gold,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <I size={20} color={c.onGold} strokeWidth={2} />
    </Press>
  );
}

function Recording({
  seconds,
  onCancel,
  onSend,
}: {
  seconds: number;
  onCancel: () => void;
  onSend: () => void;
}) {
  const pulse = useLoop(700);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <IconButton icon={X} label="Odustani od snimanja" onPress={onCancel} />
      <View
        style={{
          flex: 1,
          height: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 16,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: c.goldLine,
          backgroundColor: c.goldSoft,
        }}
      >
        <Animated.View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: c.danger,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
          }}
        />
        <Text accessibilityLiveRegion="polite" style={[t.label, { flex: 1 }]}>
          Slušam te…
        </Text>
        <Text style={t.small}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} /{" "}
          {Math.floor(MAX_SECONDS / 60)}:{String(MAX_SECONDS % 60).padStart(2, "0")}
        </Text>
      </View>
      <Round icon={SendHorizontal} label="Pošalji glasovnu poruku" onPress={onSend} />
    </View>
  );
}

function Typing() {
  const pulse = useLoop(800);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
    >
      <Animated.View
        style={{ opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }}
      >
        <Sparkles size={16} color={c.gold} />
      </Animated.View>
      <Text style={t.small}>Tražim u našoj ponudi…</Text>
    </View>
  );
}

function Bubble({ message: m, products }: { message: ChatMessage; products: Product[] }) {
  if (m.role === "user")
    return (
      <Appear
        style={{
          alignSelf: "flex-end",
          maxWidth: "84%",
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 11,
          borderRadius: 20,
          borderBottomRightRadius: 6,
          backgroundColor: c.goldSoft,
          borderWidth: 1,
          borderColor: c.goldLine,
        }}
      >
        {m.voice && <Mic size={15} color={c.gold} />}
        <Text selectable style={[t.body, { flexShrink: 1 }]}>
          {m.text || "Glasovna poruka"}
        </Text>
      </Appear>
    );
  return (
    <Appear style={{ gap: 12 }}>
      <Text selectable style={[t.body, { maxWidth: "92%" }]}>
        {m.text}
      </Text>
      {m.picks?.map((p) => (
        <Pick key={p.productId} pick={p} products={products} />
      ))}
    </Appear>
  );
}

/** A recommended perfume. Name, price and photo come from the loaded catalog, not from the AI. */
function Pick({
  pick,
  products,
}: {
  pick: NonNullable<ChatMessage["picks"]>[number];
  products: Product[];
}) {
  const { go, addToCart, toast, admin } = useStore();
  const product = products.find((p) => p.id === pick.productId);
  const variant = findVariant(product, pick.variantId);
  if (!product || !variant) return null;
  return (
    <View
      style={{
        borderRadius: 22,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.line,
        padding: 12,
        gap: 12,
      }}
    >
      <Press
        scale={0.98}
        onPress={() => go({ name: "product", id: product.id })}
        accessibilityLabel={`${product.brand} ${product.name}`}
        style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
      >
        <Photo photo={product.photos[0]} radius={14} style={{ width: 76 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[t.small, { fontFamily: sansW("600") }]} numberOfLines={1}>
            {product.brand}
          </Text>
          <Text style={t.h3} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={t.price}>
            {eur(variant.price)} <Text style={t.small}>· {sizeName(variant)}</Text>
          </Text>
        </View>
      </Press>
      {!!pick.reason && <Text style={t.sub}>{pick.reason}</Text>}
      {!admin && (
        <Button
          small
          variant="dark"
          label={`Dodaj ${sizeName(variant)} u korpu`}
          icon={ShoppingBag}
          onPress={() => {
            addToCart(variant.id);
            toast(`${product.name} dodan u korpu`);
          }}
        />
      )}
    </View>
  );
}
