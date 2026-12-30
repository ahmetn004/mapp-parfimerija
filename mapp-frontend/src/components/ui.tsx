import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Image,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { ArrowLeft, Heart, ShoppingBag, type LucideIcon } from "lucide-react-native";
import {
  eur,
  fromPrice,
  imageSource,
  statusLabel,
  type Product,
  type ProductPhoto,
  type Status,
} from "../data/catalog";
import { native, Press, Reveal, useViewport } from "./motion";
import { useStore } from "../state/store";
import { c, PAD, sans, sansW, serifBold, statusColor, t } from "../theme/theme";

export const PHOTO_RATIO = 384 / 432;

type ButtonVariant = "gold" | "ghost" | "dark" | "danger";
export function Button({
  label,
  onPress,
  icon: I,
  variant = "gold",
  disabled = false,
  small = false,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: ButtonVariant;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = { gold: c.gold, ghost: "transparent", dark: c.raised, danger: "transparent" }[variant];
  const fg = { gold: c.onGold, ghost: c.text, dark: c.text, danger: c.danger }[variant];
  const border = { gold: c.gold, ghost: c.line, dark: c.line, danger: "rgba(239,143,146,0.35)" }[
    variant
  ];
  return (
    <Press
      disabled={disabled}
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        {
          height: small ? 42 : 54,
          borderRadius: 30,
          backgroundColor: bg,
          borderWidth: 1,
          borderColor: border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 9,
          paddingHorizontal: small ? 16 : 22,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      {I && <I size={small ? 16 : 18} color={fg} strokeWidth={1.9} />}
      <Text
        numberOfLines={1}
        style={{
          color: fg,
          fontSize: small ? 13.5 : 15,
          fontFamily: sansW("700"),
          letterSpacing: 0.2,
        }}
      >
        {label}
      </Text>
    </Press>
  );
}

export function IconButton({
  icon: I,
  label,
  onPress,
  active = false,
  glass = false,
  size = 44,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  active?: boolean;
  glass?: boolean;
  size?: number;
}) {
  return (
    <Press
      accessibilityLabel={label}
      onPress={onPress}
      scale={0.88}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: glass ? "rgba(10,9,8,0.62)" : c.raised,
        borderWidth: 1,
        borderColor: glass ? "rgba(255,255,255,0.08)" : c.line,
      }}
    >
      <I
        size={size * 0.43}
        color={active ? c.gold : c.text}
        fill={active ? c.gold : "none"}
        strokeWidth={1.7}
      />
    </Press>
  );
}

export function BagButton({ glass = false }: { glass?: boolean }) {
  const { cartCount, go, admin } = useStore();
  const bump = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    bump.setValue(1.45);
    Animated.spring(bump, {
      toValue: 1,
      useNativeDriver: native,
      speed: 14,
      bounciness: 14,
    }).start();
  }, [cartCount, bump]);
  if (admin) return null;
  return (
    <View>
      <IconButton
        icon={ShoppingBag}
        label={`Korpa, ${cartCount} artikala`}
        glass={glass}
        onPress={() => go({ name: "cart" })}
      />
      {cartCount > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -2,
            right: -2,
            minWidth: 19,
            height: 19,
            borderRadius: 10,
            paddingHorizontal: 4,
            backgroundColor: c.gold,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: bump }],
          }}
        >
          <Text style={{ color: c.onGold, fontSize: 10.5, fontFamily: sansW("800") }}>
            {cartCount}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon: I,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: LucideIcon;
}) {
  return (
    <Press
      onPress={onPress}
      accessibilityState={{ selected }}
      scale={0.93}
      style={{
        height: 40,
        borderRadius: 20,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        backgroundColor: selected ? c.gold : c.raised,
        borderWidth: 1,
        borderColor: selected ? c.gold : c.line,
      }}
    >
      {I && <I size={15} color={selected ? c.onGold : c.muted} strokeWidth={1.8} />}
      <Text
        style={{
          fontSize: 13.5,
          fontFamily: sansW(selected ? "700" : "500"),
          color: selected ? c.onGold : c.text,
        }}
      >
        {label}
      </Text>
    </Press>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure = false,
  keyboardType,
  multiline = false,
  error,
  autoCapitalize,
  right,
  icon: I,
  autoFocus,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  error?: string;
  autoCapitalize?: "none" | "sentences" | "words";
  right?: ReactNode;
  icon?: LucideIcon;
  autoFocus?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      {label && (
        <Text style={[t.small, { color: c.muted, fontFamily: sansW("600"), letterSpacing: 0.3 }]}>
          {label}
        </Text>
      )}
      <View
        style={{
          flexDirection: "row",
          alignItems: multiline ? "flex-start" : "center",
          gap: 10,
          minHeight: multiline ? 96 : 52,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: error ? c.danger : focused ? c.gold : c.line,
          backgroundColor: c.surface,
          paddingHorizontal: 15,
        }}
      >
        {I && <I size={18} color={c.muted} strokeWidth={1.7} />}
        <TextInput
          accessibilityLabel={label ?? placeholder}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.faint}
          secureTextEntry={secure}
          keyboardType={keyboardType}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          autoFocus={autoFocus}
          selectionColor={c.gold}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            fontFamily: sans,
            color: c.text,
            fontSize: 16,
            paddingVertical: 14,
            minHeight: multiline ? 96 : 50,
            textAlignVertical: multiline ? "top" : "center",
          }}
        />
        {right}
      </View>
      {!!error && <Text style={[t.small, { color: c.danger }]}>{error}</Text>}
    </View>
  );
}

export function Photo({
  photo,
  style,
  radius = 20,
}: {
  photo?: ProductPhoto;
  style?: StyleProp<ViewStyle>;
  radius?: number;
}) {
  return (
    <View
      style={[
        {
          aspectRatio: PHOTO_RATIO,
          borderRadius: radius,
          overflow: "hidden",
          backgroundColor: c.raised,
        },
        style,
      ]}
    >
      {photo && (
        <Image
          source={imageSource(photo.src)}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          style={{
            width: "100%",
            height: "100%",
            transform: [{ scale: photo.zoom }, { rotate: `${photo.rotation}deg` }],
          }}
        />
      )}
    </View>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  const color = statusColor[status] ?? c.muted;
  const label = statusLabel[status] ?? status;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        alignSelf: "flex-start",
        paddingHorizontal: 10,
        height: 26,
        borderRadius: 13,
        backgroundColor: color + "1f",
        borderWidth: 1,
        borderColor: color + "55",
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ fontSize: 12, fontFamily: sansW("700"), color }}>{label}</Text>
    </View>
  );
}

export function TopBar({
  title,
  right,
  onBack,
}: {
  title?: string;
  right?: ReactNode;
  onBack?: () => void;
}) {
  const { back } = useStore();
  return (
    <View
      style={{
        height: 64,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: PAD - 4,
        borderBottomWidth: 1,
        borderColor: c.line,
        backgroundColor: c.bg,
      }}
    >
      <IconButton icon={ArrowLeft} label="Nazad" onPress={onBack ?? back} />
      {title ? (
        <Text
          numberOfLines={1}
          style={[t.label, { fontSize: 16, flex: 1, textAlign: "center", marginHorizontal: 8 }]}
        >
          {title}
        </Text>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={{ minWidth: 44, alignItems: "flex-end" }}>{right}</View>
    </View>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  action,
  onAction,
}: {
  eyebrow?: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 12,
        paddingHorizontal: PAD,
      }}
    >
      <View style={{ flex: 1, gap: 8 }}>
        {eyebrow && <Text style={t.eyebrow}>{eyebrow}</Text>}
        <Text style={t.h2}>{title}</Text>
      </View>
      {action && onAction && (
        <Press onPress={onAction} accessibilityLabel={action} style={{ paddingVertical: 6 }}>
          <Text style={[t.small, { color: c.gold, fontFamily: sansW("700") }]}>{action}</Text>
        </Press>
      )}
    </View>
  );
}

export function Empty({
  icon: I,
  title,
  text,
  action,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <Reveal style={{ alignItems: "center", paddingHorizontal: PAD + 12, paddingVertical: 48 }}>
      <View style={{ alignItems: "center", gap: 14 }}>
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: c.goldSoft,
            borderWidth: 1,
            borderColor: c.goldLine,
          }}
        >
          <I size={30} color={c.gold} strokeWidth={1.5} />
        </View>
        <Text style={[t.h2, { textAlign: "center" }]}>{title}</Text>
        <Text style={[t.sub, { textAlign: "center" }]}>{text}</Text>
        {action && onAction && (
          <Button
            label={action}
            onPress={onAction}
            style={{ marginTop: 8, alignSelf: "stretch" }}
          />
        )}
      </View>
    </Reveal>
  );
}

export function ProductCard({
  product,
  width,
  delay = 0,
  priceLabel,
}: {
  product: Product;
  width: number;
  delay?: number;
  priceLabel?: string;
}) {
  const { go, favorites, toggleFav, admin } = useStore();
  const liked = favorites.includes(product.id);
  return (
    <Reveal delay={delay} style={{ width }}>
      <Press
        scale={0.97}
        accessibilityLabel={`${product.brand} ${product.name}`}
        onPress={() => go({ name: "product", id: product.id })}
      >
        <Photo photo={product.photos[0]} />
        <View style={{ paddingTop: 12, gap: 4 }}>
          <Text
            numberOfLines={1}
            style={[
              t.small,
              { fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase", fontFamily: sansW("700") },
            ]}
          >
            {product.brand}
          </Text>
          <Text numberOfLines={1} style={[t.h3, { fontSize: 19 }]}>
            {product.name}
          </Text>
          <Text style={[t.small, { color: c.text }]}>
            {priceLabel ?? (
              <>
                od{" "}
                <Text style={{ color: c.gold, fontFamily: sansW("700") }}>{eur(fromPrice(product))}</Text>
              </>
            )}
          </Text>
        </View>
      </Press>
      {product.bestseller && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 10,
            top: 10,
            paddingHorizontal: 9,
            height: 24,
            borderRadius: 12,
            justifyContent: "center",
            backgroundColor: "rgba(10,9,8,0.66)",
            borderWidth: 1,
            borderColor: c.goldLine,
          }}
        >
          <Text
            style={{
              fontSize: 10,
              letterSpacing: 1,
              fontFamily: sansW("800"),
              color: c.gold,
            }}
          >
            BESTSELLER
          </Text>
        </View>
      )}
      {!admin && (
        <View style={{ position: "absolute", right: 8, top: 8 }}>
          <IconButton
            icon={Heart}
            size={36}
            glass
            active={liked}
            label={liked ? `Ukloni ${product.name} iz omiljenih` : `Dodaj ${product.name} u omiljene`}
            onPress={() => toggleFav(product.id)}
          />
        </View>
      )}
    </Reveal>
  );
}

export function Grid({ products }: { products: Product[] }) {
  const { width } = useViewport();
  const card = (width - PAD * 2 - 14) / 2;
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        columnGap: 14,
        rowGap: 26,
        paddingHorizontal: PAD,
      }}
    >
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} width={card} delay={(i % 2) * 110} />
      ))}
    </View>
  );
}

export const Logo = ({ size = 30 }: { size?: number }) => (
  <Text
    accessibilityRole="header"
    style={{
      fontFamily: serifBold,
      color: c.text,
      fontSize: size,
      letterSpacing: size * 0.026,
    }}
  >
    Dekantce
  </Text>
);
