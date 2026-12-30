// Loading skeletons and the error state with retry, used wherever a screen waits for the API.
// Built from the existing design (surface colours, Empty, Button); no new visual language.
import { Animated, View, type StyleProp, type ViewStyle } from "react-native";
import { WifiOff } from "lucide-react-native";
import { useLoop, useViewport } from "./motion";
import { c, PAD } from "../theme/theme";
import { Empty, PHOTO_RATIO } from "./ui";

/** A softly pulsing placeholder block. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const pulse = useLoop(1100);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          backgroundColor: c.raised,
          borderRadius: 10,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.95] }),
        },
        style,
      ]}
    />
  );
}

/** Product cards while the catalog loads (same sizes as Grid / ProductCard). */
export function SkeletonCards({
  count = 4,
  width,
  row = false,
}: {
  count?: number;
  /** Card width; defaults to the two-column grid. */
  width?: number;
  /** One horizontal row instead of a grid. */
  row?: boolean;
}) {
  const viewport = useViewport();
  const card = width ?? (viewport.width - PAD * 2 - 14) / 2;
  return (
    <View
      accessibilityLabel="Učitavanje"
      style={{
        flexDirection: "row",
        flexWrap: row ? "nowrap" : "wrap",
        columnGap: 14,
        rowGap: 26,
        paddingHorizontal: PAD,
        overflow: "hidden",
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: card, gap: 10 }}>
          <Skeleton style={{ aspectRatio: PHOTO_RATIO, borderRadius: 20 }} />
          <Skeleton style={{ height: 10, width: "45%" }} />
          <Skeleton style={{ height: 16, width: "80%" }} />
          <Skeleton style={{ height: 12, width: "35%" }} />
        </View>
      ))}
    </View>
  );
}

/** List rows (orders, cart lines, admin lists) while loading. */
export function SkeletonRows({ count = 3, height = 96 }: { count?: number; height?: number }) {
  return (
    <View accessibilityLabel="Učitavanje" style={{ gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} style={{ height, borderRadius: 22 }} />
      ))}
    </View>
  );
}

/** A failed request: the reason in Bosnian and a retry button. */
export function ErrorState({
  message,
  onRetry,
  title = "Učitavanje nije uspjelo",
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <Empty
      icon={WifiOff}
      title={title}
      text={message}
      action={onRetry ? "Pokušaj ponovo" : undefined}
      onAction={onRetry}
    />
  );
}
