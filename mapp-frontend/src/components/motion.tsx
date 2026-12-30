import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { c, rgba } from "../theme/theme";

export const native = Platform.OS !== "web";
let reduce = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (reduce = v))
  .catch(() => {});
export const isReduced = () => reduce;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const tween = (
  v: Animated.Value,
  toValue: number,
  duration = 700,
  delay = 0,
  useNativeDriver = native,
) =>
  Animated.timing(v, {
    toValue,
    duration: reduce ? 0 : duration,
    delay: reduce ? 0 : delay,
    easing: ease,
    useNativeDriver,
  });

export type Viewport = { width: number; height: number; top: number };
export const ViewportCtx = createContext<Viewport>({ width: 390, height: 844, top: 0 });
export const useViewport = () => useContext(ViewportCtx);

type ScrollWatch = { subscribe: (f: () => void) => () => void; scrollY: Animated.Value };
const ScrollCtx = createContext<ScrollWatch | null>(null);
export const useScrollY = () => useContext(ScrollCtx)?.scrollY;

/** Screen shell: animated entrance, scroll tracking for reveals and parallax, keyboard avoidance. */
export function Screen({
  children,
  header,
  overlay,
  footer,
  contentStyle,
}: {
  children: ReactNode;
  header?: ReactNode;
  overlay?: ReactNode;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const subs = useRef(new Set<() => void>()).current;
  const scrollY = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const watch = useMemo<ScrollWatch>(
    () => ({
      scrollY,
      subscribe: (f) => {
        subs.add(f);
        return () => {
          subs.delete(f);
        };
      },
    }),
    [scrollY, subs],
  );
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: native,
        listener: () => subs.forEach((f) => f()),
      }),
    [scrollY, subs],
  );
  useEffect(() => tween(enter, 1, 560).start(), [enter]);
  return (
    <ScrollCtx.Provider value={watch}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <Animated.View
          style={{
            flex: 1,
            opacity: enter,
            transform: [
              { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
            ],
          }}
        >
          {header}
          <Animated.ScrollView
            onScroll={onScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={contentStyle}
          >
            {children}
          </Animated.ScrollView>
          {overlay}
          {footer}
        </Animated.View>
      </KeyboardAvoidingView>
    </ScrollCtx.Provider>
  );
}

/** Calls onShow once, when the element first scrolls into the visible part of the phone viewport. */
export function useInView(onShow: () => void, threshold = 0.9) {
  const watch = useContext(ScrollCtx);
  const vp = useViewport();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const shown = useRef(false);
  const check = useRef(() => {});
  check.current = () => {
    if (shown.current || !ref.current) return;
    ref.current.measureInWindow((_x, y) => {
      if (!shown.current && y < vp.top + vp.height * threshold) {
        shown.current = true;
        onShow();
      }
    });
  };
  useEffect(() => {
    const unsubscribe = watch?.subscribe(() => check.current());
    const timer = setTimeout(() => check.current(), 80);
    return () => {
      unsubscribe?.();
      clearTimeout(timer);
    };
  }, [watch]);
  return { ref, shown, onLayout: () => check.current() };
}

export function Reveal({
  children,
  delay = 0,
  style,
  distance = 28,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  distance?: number;
}) {
  const v = useRef(new Animated.Value(0)).current;
  const { ref, onLayout } = useInView(() => tween(v, 1, 850, delay).start());
  return (
    <View ref={ref} collapsable={false} onLayout={onLayout} style={style}>
      <Animated.View
        style={{
          opacity: v,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
          ],
        }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

/** Word-by-word text reveal on scroll. Words wrapped in *asterisks* use the accent style; \n breaks lines. */
export function RevealText({
  text,
  style,
  accent,
  delay = 0,
  stagger = 55,
  center = false,
}: {
  text: string;
  style: StyleProp<TextStyle>;
  accent?: StyleProp<TextStyle>;
  delay?: number;
  stagger?: number;
  center?: boolean;
}) {
  const lines = useMemo(() => text.split("\n").map((l) => l.split(" ").filter(Boolean)), [text]);
  const values = useMemo(() => lines.flat().map(() => new Animated.Value(0)), [lines]);
  const { ref, shown, onLayout } = useInView(() =>
    Animated.sequence([
      Animated.delay(reduce ? 0 : delay),
      Animated.stagger(
        reduce ? 0 : stagger,
        values.map((v) => tween(v, 1, 800)),
      ),
    ]).start(),
  );
  useEffect(() => {
    if (shown.current) values.forEach((v) => v.setValue(1));
  }, [values, shown]);
  const fontSize = (StyleSheet.flatten(style)?.fontSize as number | undefined) ?? 16;
  let k = 0;
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      accessible
      accessibilityRole="header"
      accessibilityLabel={text.replace(/\*/g, "").replace(/\n/g, " ")}
      style={{ alignItems: center ? "center" : "flex-start" }}
    >
      {lines.map((words, li) => (
        <View
          key={li}
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: center ? "center" : "flex-start",
          }}
        >
          {words.map((word, wi) => {
            const v = values[k++];
            return (
              <Animated.Text
                key={wi}
                style={[
                  style,
                  word.startsWith("*") && accent,
                  {
                    marginRight: wi < words.length - 1 ? fontSize * 0.25 : 0,
                    opacity: v,
                    transform: [
                      {
                        translateY: v.interpolate({
                          inputRange: [0, 1],
                          outputRange: [fontSize * 0.5, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {word.replace(/\*/g, "")}
              </Animated.Text>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Mount animation, used for content that is always visible when a screen opens. */
export function Appear({
  children,
  delay = 0,
  style,
  y = 18,
  x = 0,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  y?: number;
  x?: number;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => tween(v, 1, 700, delay).start(), [v, delay]);
  const move = (from: number) => v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: move(y) }, { translateX: move(x) }] }]}
    >
      {children}
    </Animated.View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** Pressable with a springy scale-down response. */
export function Press({
  style,
  children,
  scale = 0.96,
  ...rest
}: Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  scale?: number;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (toValue: number) =>
    Animated.spring(s, {
      toValue,
      useNativeDriver: native,
      speed: 32,
      bounciness: toValue === 1 ? 8 : 0,
    }).start();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPressIn={(e) => {
        to(scale);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        rest.onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale: s }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function useLoop(duration = 1800, autoReverse = true) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const step = (toValue: number) =>
      Animated.timing(v, {
        toValue,
        duration,
        easing: autoReverse ? Easing.inOut(Easing.sin) : Easing.linear,
        useNativeDriver: native,
      });
    const loop = Animated.loop(autoReverse ? Animated.sequence([step(1), step(0)]) : step(1));
    loop.start();
    return () => loop.stop();
  }, [v, duration, autoReverse]);
  return v;
}

export function Marquee({ children, speed = 34 }: { children: ReactNode; speed?: number }) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!w || reduce) return;
    x.setValue(0);
    const loop = Animated.loop(
      Animated.timing(x, {
        toValue: -w,
        duration: (w / speed) * 1000,
        easing: Easing.linear,
        useNativeDriver: native,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [w, x, speed]);
  return (
    <View
      style={{ overflow: "hidden" }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={{ flexDirection: "row", transform: [{ translateX: x }] }}>
        <View style={{ flexDirection: "row" }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {children}
        </View>
        <View style={{ flexDirection: "row" }}>{children}</View>
      </Animated.View>
    </View>
  );
}

/** Vertical gradient built from translucent strips, so it renders identically on iOS, Android and web. */
export function Fade({
  height,
  color = c.bg,
  reverse = false,
  style,
}: {
  height: number;
  color?: string;
  reverse?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const steps = 28;
  return (
    <View pointerEvents="none" style={[{ height }, style]}>
      {Array.from({ length: steps }, (_, i) => {
        const a = Math.pow((reverse ? steps - i : i + 1) / steps, 1.8);
        return <View key={i} style={{ flex: 1, backgroundColor: rgba(color, a) }} />;
      })}
    </View>
  );
}

/** Number that counts up when it scrolls into view. */
export function CountUp({
  value,
  style,
  format = (n: number) => String(n),
}: {
  value: number;
  style: StyleProp<TextStyle>;
  format?: (n: number) => string;
}) {
  const v = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value: n }) => setShown(Math.round(n)));
    return () => v.removeListener(id);
  }, [v]);
  const view = useInView(() => tween(v, value, 1200, 0, false).start());
  useEffect(() => {
    if (view.shown.current) tween(v, value, 600, 0, false).start();
  }, [value, v, view.shown]);
  return (
    <View ref={view.ref} collapsable={false} onLayout={view.onLayout}>
      <Animated.Text style={style}>{format(shown)}</Animated.Text>
    </View>
  );
}

/** Horizontal bar that fills to `progress` (0–1) once visible. */
export function Meter({
  progress,
  color = c.gold,
  height = 4,
}: {
  progress: number;
  color?: string;
  height?: number;
}) {
  const v = useRef(new Animated.Value(0)).current;
  const view = useInView(() => tween(v, progress, 1100, 150, false).start());
  useEffect(() => {
    if (view.shown.current) tween(v, progress, 600, 0, false).start();
  }, [progress, v, view.shown]);
  return (
    <View
      ref={view.ref}
      collapsable={false}
      onLayout={view.onLayout}
      style={{ height, borderRadius: height, backgroundColor: c.line, overflow: "hidden" }}
    >
      <Animated.View
        style={{
          height,
          borderRadius: height,
          backgroundColor: color,
          width: v.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
        }}
      />
    </View>
  );
}
