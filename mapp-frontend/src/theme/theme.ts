import { CormorantGaramond_500Medium } from "@expo-google-fonts/cormorant-garamond/500Medium";
import { CormorantGaramond_500Medium_Italic } from "@expo-google-fonts/cormorant-garamond/500Medium_Italic";
import { CormorantGaramond_700Bold } from "@expo-google-fonts/cormorant-garamond/700Bold";
import { Manrope_400Regular } from "@expo-google-fonts/manrope/400Regular";
import { Manrope_500Medium } from "@expo-google-fonts/manrope/500Medium";
import { Manrope_600SemiBold } from "@expo-google-fonts/manrope/600SemiBold";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { StyleSheet } from "react-native";

export const c = {
  bg: "#0a0908",
  surface: "#131110",
  raised: "#1b1816",
  line: "#2a2623",
  text: "#f4eee7",
  muted: "#9b918a",
  faint: "#655d57",
  gold: "#d8b47c",
  goldSoft: "rgba(216,180,124,0.13)",
  goldLine: "rgba(216,180,124,0.38)",
  onGold: "#1a140c",
  danger: "#ef8f92",
  ok: "#94caa1",
  info: "#94b7e2",
  violet: "#bba6e6",
  teal: "#8fcbc4",
};
/**
 * Fonts loaded by expo-font in native.ts, on the phone and in the web preview.
 * iOS and Android pick a custom font by file, not by fontWeight, so each weight
 * is its own family: use sansW("700") instead of fontWeight.
 */
export const fonts = {
  CormorantGaramond_500Medium,
  CormorantGaramond_500Medium_Italic,
  CormorantGaramond_700Bold,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
};
export const serif = "CormorantGaramond_500Medium";
export const serifItalic = "CormorantGaramond_500Medium_Italic";
/** Only for the name "Dekantce": the same letters as in the opening (src/components/splash.tsx). */
export const serifBold = "CormorantGaramond_700Bold";
export const sans = "Manrope_400Regular";
const sansWeights = {
  "400": "Manrope_400Regular",
  "500": "Manrope_500Medium",
  "600": "Manrope_600SemiBold",
  "700": "Manrope_700Bold",
  "800": "Manrope_800ExtraBold",
} as const;
export const sansW = (weight: keyof typeof sansWeights) => sansWeights[weight];
export const PAD = 20;
/** Height of the tab bar at the bottom. */
export const TAB_BAR = 74;

export const t = StyleSheet.create({
  display: {
    fontFamily: serif,
    color: c.text,
    fontSize: 46,
    lineHeight: 50,
    letterSpacing: -0.9,
  },
  h1: {
    fontFamily: serif,
    color: c.text,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -0.6,
  },
  h2: {
    fontFamily: serif,
    color: c.text,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  h3: { fontFamily: serif, color: c.text, fontSize: 21, lineHeight: 25 },
  body: { fontFamily: sans, color: c.text, fontSize: 15, lineHeight: 23 },
  sub: { fontFamily: sans, color: c.muted, fontSize: 14, lineHeight: 21 },
  small: { fontFamily: sans, color: c.muted, fontSize: 12.5, lineHeight: 17 },
  label: { color: c.text, fontSize: 14, fontFamily: sansW("600") },
  eyebrow: {
    color: c.gold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 2.2,
    fontFamily: sansW("700"),
    textTransform: "uppercase",
  },
  price: { color: c.text, fontSize: 15, fontFamily: sansW("700") },
  accent: { fontFamily: serifItalic, color: c.gold },
});

/** Keyed by the backend's orders.status. */
export const statusColor: Record<string, string> = {
  pending: c.gold,
  confirmed: c.info,
  processing: c.teal,
  shipped: c.violet,
  delivered: c.ok,
  cancelled: c.danger,
  refunded: c.muted,
};

export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
