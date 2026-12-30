// The opening of the app: the name "Dekantce" as empty glass that fills up with perfume.
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { imageSource } from "../data/catalog";
// The background color with the letters cut out (Cormorant Garamond Bold, made heavier) and their
// gold outline: the liquid behind the picture shows only through the letters.
import stencil from "../images/splash-letters.png";
import { isReduced, native, tween, useViewport } from "./motion";
import { c, sansW } from "../theme/theme";

/** Size of the word in its own units; the stencil picture has the same shape. */
const BOX = { width: 401, height: 88 };

const WAVE = 120;
/** The liquid with a wavy top, drawn longer than the word so it can flow sideways. */
const wave = (height: number, waves: number, depth: number) =>
  `M0 ${height}` +
  Array.from(
    { length: waves },
    (_, i) =>
      `Q${(i + 0.25) * WAVE} ${-height} ${(i + 0.5) * WAVE} ${height}T${(i + 1) * WAVE} ${height}`,
  ).join("") +
  `V${depth}H0Z`;

/** Where a bubble rises (share of the width), its size, and when and how fast. */
const BUBBLES = [
  [0.07, 5, 0, 1500],
  [0.19, 3, 500, 1200],
  [0.31, 4, 250, 1700],
  [0.45, 5, 700, 1400],
  [0.57, 3, 100, 1300],
  [0.68, 4, 450, 1600],
  [0.81, 5, 300, 1250],
  [0.93, 3, 800, 1500],
];

export function Splash({ onDone }: { onDone: () => void }) {
  const viewport = useViewport();
  const width = Math.min(viewport.width - 44, 400);
  const unit = width / BOX.width;
  const height = BOX.height * unit;
  const waves = Math.ceil(BOX.width / WAVE) + 1;

  const [letters] = useState(() => new Animated.Value(0));
  const [level] = useState(() => new Animated.Value(0));
  const [flow] = useState(() => new Animated.Value(0));
  const [bubbles] = useState(() => BUBBLES.map(() => new Animated.Value(0)));
  const [line] = useState(() => new Animated.Value(0));
  const [ready, setReady] = useState(false);
  const [out] = useState(() => new Animated.Value(1));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const finish = () =>
    Animated.timing(out, {
      toValue: 0,
      duration: isReduced() ? 0 : 500,
      useNativeDriver: native,
    }).start(() => done.current());

  // It starts when the stencil is there; without it the liquid would be a plain rectangle.
  useEffect(() => {
    if (!ready) return;
    const still = isReduced();
    const linear = { easing: Easing.linear, useNativeDriver: native };
    const loops = still
      ? []
      : [
          Animated.loop(Animated.timing(flow, { toValue: 1, duration: 1500, ...linear })),
          ...bubbles.map((v, i) =>
            Animated.loop(
              Animated.timing(v, {
                toValue: 1,
                delay: BUBBLES[i][2],
                duration: BUBBLES[i][3],
                ...linear,
              }),
            ),
          ),
        ];
    loops.forEach((l) => l.start());
    const story = Animated.sequence([
      tween(letters, 1, 500),
      Animated.parallel([
        Animated.timing(level, {
          toValue: 1,
          duration: still ? 0 : 2300,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: native,
        }),
        tween(line, 1, 800, 1400),
      ]),
      Animated.delay(still ? 900 : 450),
    ]);
    story.start(({ finished }) => finished && finish());
    return () => {
      story.stop();
      loops.forEach((l) => l.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const drift = (from: number, to: number) => ({
    translateX: flow.interpolate({
      inputRange: [0, 1],
      outputRange: [from * unit, to * unit],
    }),
  });
  const surface = (color: string, id: string, top: string) => (
    <Svg
      width={waves * WAVE * unit}
      height={(BOX.height + 20) * unit}
      viewBox={`0 0 ${waves * WAVE} ${BOX.height + 20}`}
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={color} />
        </LinearGradient>
      </Defs>
      <Path d={wave(5, waves, BOX.height + 20)} fill={`url(#${id})`} />
    </Svg>
  );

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
        accessibilityLabel="Dekantce. Preskoči uvod"
        onPress={finish}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
        }}
      >
        <Animated.View style={{ width, height, opacity: letters }}>
          {/* The empty glass; a little smaller than the stencil, so no edge looks out. */}
          <View
            style={{
              position: "absolute",
              top: 2,
              left: 2,
              right: 2,
              bottom: 2,
              overflow: "hidden",
              backgroundColor: "#2a221b",
            }}
          >
            <Animated.View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                transform: [
                  {
                    translateY: level.interpolate({
                      inputRange: [0, 1],
                      outputRange: [height, -12 * unit],
                    }),
                  },
                ],
              }}
            >
              <Animated.View
                style={{
                  position: "absolute",
                  top: -4 * unit,
                  transform: [drift(-WAVE, 0)],
                }}
              >
                {surface("#8a3d0a", "back", "#a9540f")}
              </Animated.View>
              <Animated.View style={{ transform: [drift(0, -WAVE)] }}>
                {surface("#b8600f", "front", "#f6b755")}
              </Animated.View>
              {BUBBLES.map(([x, size], i) => (
                <Animated.View
                  key={i}
                  style={{
                    position: "absolute",
                    left: x * width,
                    top: 0,
                    width: size,
                    height: size,
                    borderRadius: size,
                    backgroundColor: "rgba(255,240,208,0.85)",
                    opacity: bubbles[i].interpolate({
                      inputRange: [0, 0.15, 0.85, 1],
                      outputRange: [0, 1, 1, 0],
                    }),
                    transform: [
                      {
                        translateY: bubbles[i].interpolate({
                          inputRange: [0, 1],
                          outputRange: [height, 12 * unit],
                        }),
                      },
                    ],
                  }}
                />
              ))}
            </Animated.View>
          </View>
          <Image
            source={imageSource(stencil)}
            onLoad={() => setReady(true)}
            onError={() => done.current()}
            fadeDuration={0}
            style={{ position: "absolute", top: 0, left: 0, width, height }}
          />
        </Animated.View>
        <Animated.View
          style={{
            width: 120,
            height: 1,
            backgroundColor: c.gold,
            transform: [{ scaleX: line }],
          }}
        />
        <Animated.Text
          style={{
            fontSize: 12,
            letterSpacing: 4,
            color: c.gold,
            fontFamily: sansW("800"),
            opacity: line,
          }}
        >
          PARFEMI · DEKANTI
        </Animated.Text>
      </Pressable>
    </Animated.View>
  );
}
