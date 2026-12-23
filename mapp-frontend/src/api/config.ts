import Constants from "expo-constants";
import { Platform } from "react-native";

// EXPO_PUBLIC_API_URL from .env (see .env.example) wins. Without it, the web preview uses
// localhost and a phone in Expo Go uses the computer that serves the bundle, on port 3000.
function fallback() {
  if (Platform.OS === "web") return "http://localhost:3000";
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  return host ? `http://${host}:3000` : "http://localhost:3000";
}

/** Backend origin without a trailing slash or /api, e.g. http://192.168.1.21:3000 */
export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || fallback())
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");
export const API_BASE = `${API_ORIGIN}/api`;

export const TIMEOUT_MS = 15_000;
export const UPLOAD_TIMEOUT_MS = 60_000;
