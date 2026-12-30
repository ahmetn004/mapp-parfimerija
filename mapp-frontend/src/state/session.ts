// Saved sign-in on the phone: tokens in the system keychain/keystore (expo-secure-store).
// The web preview uses session.web.ts, because SecureStore has no web implementation.
import * as SecureStore from "expo-secure-store";
import type { Session, User } from "../api";

// Two keys keep each value small (SecureStore entries should stay under ~2 KB).
const ACCESS = "dekantce.access";
const REFRESH = "dekantce.refresh";
const USER = "dekantce.user";

export type Saved = { session: Session; user: User | null };

export async function loadSession(): Promise<Saved | null> {
  try {
    const [access, refresh, user] = await Promise.all([
      SecureStore.getItemAsync(ACCESS),
      SecureStore.getItemAsync(REFRESH),
      SecureStore.getItemAsync(USER),
    ]);
    if (!access || !refresh) return null;
    return { session: { access, refresh }, user: user ? (JSON.parse(user) as User) : null };
  } catch {
    // Unreadable entry (e.g. keystore reset after a restore): start signed out.
    await clearSession();
    return null;
  }
}

export async function saveSession(session: Session, user?: User | null) {
  await SecureStore.setItemAsync(ACCESS, session.access);
  await SecureStore.setItemAsync(REFRESH, session.refresh);
  if (user !== undefined) {
    if (user) await SecureStore.setItemAsync(USER, JSON.stringify(user));
    else await SecureStore.deleteItemAsync(USER);
  }
}

export async function clearSession() {
  await Promise.all(
    [ACCESS, REFRESH, USER].map((k) => SecureStore.deleteItemAsync(k).catch(() => undefined)),
  );
}
