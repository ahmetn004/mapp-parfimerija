// Web preview only: SecureStore has no web implementation, so the browser's localStorage
// holds the sign-in. The phone app uses session.ts (keychain/keystore).
import type { Session, User } from "../api";

const KEY = "dekantce.session";

export type Saved = { session: Session; user: User | null };

const storage = () => (typeof localStorage === "undefined" ? null : localStorage);

export async function loadSession(): Promise<Saved | null> {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved;
    return saved.session?.access && saved.session.refresh ? saved : null;
  } catch {
    storage()?.removeItem(KEY);
    return null;
  }
}

export async function saveSession(session: Session, user?: User | null) {
  const prev = await loadSession();
  const next: Saved = { session, user: user === undefined ? (prev?.user ?? null) : user };
  storage()?.setItem(KEY, JSON.stringify(next));
}

export async function clearSession() {
  storage()?.removeItem(KEY);
}
