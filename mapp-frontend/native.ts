import { registerRootComponent } from "expo";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { createElement, useEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import App from "./src/App";
import { c, fonts } from "./src/theme/theme";
import { applyWebStyles } from "./src/theme/webStyles";

applyWebStyles();
SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const [loaded, error] = useFonts(fonts);
  // If a font fails to load, show the app with system fonts instead of a blank screen.
  const ready = loaded || error !== null;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;
  return createElement(
    SafeAreaProvider,
    null,
    createElement(
      SafeAreaView,
      // On the web the page background frames the app, as in the Vite preview.
      { style: { flex: 1, backgroundColor: Platform.OS === "web" ? "transparent" : c.bg } },
      createElement(App),
    ),
  );
}

registerRootComponent(Root);
