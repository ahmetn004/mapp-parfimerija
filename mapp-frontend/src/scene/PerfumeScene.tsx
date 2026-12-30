// The live 3D picture in the home hero. Drag sideways to turn the bottles (they come back when let
// go), tap to pour again.
// It draws only while it can be seen, and shows the photo instead when WebGL is not available.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Image,
  PanResponder,
  PixelRatio,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { Asset } from "expo-asset";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { imageSource } from "../data/catalog";
import photo from "../images/hero.jpg";
import bottle from "../images/scene-bottle.jpg";
import labels from "../images/scene-labels.png";
import { isReduced, tween, useScrollY } from "../components/motion";
import { createScene, SETTLED } from "./renderer";

/** At most 3 pixels per point: the full sharpness of an iPhone, so the labels are easy to read. */
const shrink = Math.min(1, 3 / PixelRatio.get());

/** Phones always have OpenGL; a browser may have it turned off, and GLView would crash there. */
const supported = () =>
  Platform.OS !== "web" || !!document.createElement("canvas").getContext("webgl");

/** A picture as WebGL wants it: a local file on the phone, a loaded image on the web. */
async function loadPicture(source: number): Promise<unknown> {
  const asset = await Asset.fromModule(source).downloadAsync();
  if (Platform.OS !== "web") return { localUri: asset.localUri };
  const image = new window.Image();
  image.src = asset.localUri ?? asset.uri;
  await image.decode();
  return image;
}

export function PerfumeScene({
  width,
  height,
  top,
  bottom,
  play,
}: {
  width: number;
  height: number;
  /** The part of the hero that is free of text, from its top edge. */
  top: number;
  bottom: number;
  /** False while something covers the scene: it waits with its opening until it can be seen. */
  play: boolean;
}) {
  const scrollY = useScrollY();
  const [failed, setFailed] = useState(() => !supported());
  const shown = useRef(new Animated.Value(0)).current;
  const draw = useRef<ReturnType<typeof createScene> | null>(null);
  const frame = useRef(0);
  const alive = useRef(true);
  const visible = useRef(true);
  const playing = useRef(play);
  const active = useRef(AppState.currentState !== "background");
  const time = useRef({ now: 0, last: 0, pour: -1.6 });
  const turn = useRef({ angle: 0, speed: 0, held: false, from: 0 });
  const size = useRef({ width, height, top, bottom });

  const loop = useRef(() => {});
  const start = () => {
    if (frame.current || !draw.current || !alive.current) return;
    time.current.last = 0;
    frame.current = requestAnimationFrame(() => loop.current());
  };
  useEffect(() => {
    size.current = { width, height, top, bottom };
    playing.current = play;
    loop.current = () => {
      frame.current = 0;
      if (!alive.current || !draw.current || !visible.current || !active.current) return;
      if (!playing.current) return;
      const clock = time.current;
      const now = performance.now() / 1000;
      // A pause (another app, a slow frame) must not make the bottles jump.
      const step = clock.last ? Math.min(now - clock.last, 0.1) : 0.016;
      clock.last = now;
      clock.now += step;
      clock.pour += step;
      const t = turn.current;
      if (!t.held) {
        t.angle += t.speed * step;
        t.speed *= Math.exp(-step * 2.2);
        t.angle *= Math.exp(-step * 0.9);
      }
      const still = isReduced();
      try {
        draw.current({
          time: still ? SETTLED : clock.now,
          pour: still ? SETTLED : Math.max(0, clock.pour),
          spin: t.angle,
          ...size.current,
        });
      } catch {
        draw.current = null;
        setFailed(true);
        return;
      }
      // With reduced motion only the finger moves the picture.
      if (!still || t.held || Math.abs(t.speed) > 0.01 || Math.abs(t.angle) > 0.01)
        frame.current = requestAnimationFrame(() => loop.current());
    };
    start();
  });

  useEffect(() => {
    alive.current = true;
    const app = AppState.addEventListener("change", (state) => {
      active.current = state === "active";
      if (active.current) start();
    });
    const id = scrollY?.addListener(({ value }) => {
      visible.current = value < size.current.height * 0.95;
      if (visible.current) start();
    });
    return () => {
      alive.current = false;
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      app.remove();
      if (id) scrollY?.removeListener(id);
    };
  }, [scrollY]);

  async function prepare(gl: ExpoWebGLRenderingContext) {
    try {
      const [texts, photograph] = await Promise.all([loadPicture(labels), loadPicture(bottle)]);
      if (!alive.current) return;
      draw.current = createScene(gl, texts, photograph);
      start();
      tween(shown, 1, 900).start();
    } catch (e) {
      console.warn("3D scene is not available:", e);
      if (alive.current) setFailed(true);
    }
  }

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only sideways: up and down still scrolls the page.
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          turn.current = {
            ...turn.current,
            held: true,
            from: turn.current.angle,
            speed: 0,
          };
          start();
        },
        onPanResponderMove: (_, g) => {
          turn.current.angle = turn.current.from + g.dx * 0.012;
        },
        onPanResponderRelease: (_, g) => {
          turn.current.held = false;
          turn.current.speed = Math.max(-9, Math.min(9, g.vx * 9));
          start();
        },
        onPanResponderTerminate: () => {
          turn.current.held = false;
        },
      }),
    [],
  );

  if (failed)
    return <Image source={imageSource(photo)} resizeMode="cover" style={{ width, height }} />;
  return (
    <View {...pan.panHandlers} style={{ width, height }}>
      <Animated.View style={{ width, height, opacity: shown }}>
        <GLView
          style={{
            width: width * shrink,
            height: height * shrink,
            transformOrigin: "top left",
            transform: [{ scale: 1 / shrink }],
          }}
          msaaSamples={4}
          onContextCreate={(gl) => void prepare(gl)}
        />
      </Animated.View>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel="3D prikaz parfema Angels' Share i dekanata od 10 i 5 ml. Dodirni za ponovno pretakanje."
        onPress={() => {
          if (time.current.pour > 7) time.current.pour = 0;
        }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
