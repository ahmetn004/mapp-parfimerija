import { API_BASE, TIMEOUT_MS } from "./config";
import { ApiError, type FieldError } from "./errors";
import type { ApiEnvelope, ApiFailure } from "./types";

/**
 * How requests get a token. App.tsx registers these with the stored session; while
 * signed out an "auth: required" call fails with 401 locally.
 */
export type AuthHandlers = {
  /** Current access token, or null when signed out. */
  token: () => string | null;
  /** Gets a new access token with the refresh token; null or a 4xx ApiError ends the session. */
  refresh: () => Promise<string | null>;
  /** Called once a session can no longer be refreshed. */
  expired: () => void;
};
let handlers: AuthHandlers | null = null;
export const setAuthHandlers = (h: AuthHandlers | null) => {
  handlers = h;
};
// The backend rotates refresh tokens, so parallel 401s must share one refresh call.
// Only a rejected refresh token ends the session (null); no network or a server error
// rethrows, so a phone that is offline for a moment stays signed in.
let refreshing: Promise<string | null> | null = null;
const refreshOnce = (h: AuthHandlers) =>
  (refreshing ??= h
    .refresh()
    .catch((e: unknown) => {
      if (e instanceof ApiError && e.kind === "http" && e.status < 500) return null;
      throw e;
    })
    .finally(() => {
      refreshing = null;
    }));

type Query = Record<string, string | number | boolean | null | undefined>;
export type RequestOptions = {
  query?: Query;
  /** JSON body. */
  body?: unknown;
  /** Multipart body (image uploads); Content-Type is left to fetch. */
  form?: FormData;
  /** none: no token; optional: token if signed in; required: fail with 401 when signed out. */
  auth?: "none" | "optional" | "required";
  /** Sends exactly this token, without refresh (sign-out after the session is cleared). */
  token?: string;
  timeoutMs?: number;
  /** Extra attempts after a network error, timeout or 5xx. Only GET retries by default. */
  retries?: number;
  signal?: AbortSignal;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function url(path: string, query?: Query) {
  const params = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return `${API_BASE}${path}${params.length ? `?${params.join("&")}` : ""}`;
}

async function once<T>(method: string, path: string, o: RequestOptions, token: string | null) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, o.timeoutMs ?? TIMEOUT_MS);
  const cancel = () => controller.abort();
  o.signal?.addEventListener("abort", cancel);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (o.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(url(path, o.query), {
      method,
      headers,
      body: o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined),
      signal: controller.signal,
    });
  } catch (e) {
    if (o.signal?.aborted) throw e;
    throw new ApiError(timedOut ? "timeout" : "network", 0, String((e as Error)?.message ?? e));
  } finally {
    clearTimeout(timer);
    o.signal?.removeEventListener("abort", cancel);
  }
  let json: ApiEnvelope<T> | ApiFailure | null = null;
  try {
    json = (await res.json()) as ApiEnvelope<T> | ApiFailure;
  } catch {
    // Not JSON (proxy page, crash): handled below by status.
  }
  if (res.ok && json?.success) return json.data;
  const failure = json && !json.success ? json : null;
  throw new ApiError(
    "http",
    res.status,
    failure?.message ?? `HTTP ${res.status}`,
    (failure?.errors as FieldError[] | undefined) ?? [],
  );
}

/**
 * Calls mapp-backend and returns the `data` of `{ success: true, data }`.
 * Throws ApiError with a Bosnian message on any failure.
 */
export async function request<T>(method: string, path: string, o: RequestOptions = {}): Promise<T> {
  const mode = o.auth ?? "none";
  let token = o.token ?? (mode === "none" ? null : (handlers?.token() ?? null));
  if (mode === "required" && !token) throw new ApiError("http", 401, "Authentication required");

  const retries = o.retries ?? (method === "GET" ? 2 : 0);
  for (let attempt = 0; ; attempt++) {
    try {
      return await once<T>(method, path, o, token);
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      // An expired access token: refresh once and repeat the same request.
      if (e.status === 401 && token && handlers && !o.token) {
        // Another request may have refreshed while this one was in flight: reuse its token.
        const current = handlers.token();
        const fresh = current && current !== token ? current : await refreshOnce(handlers);
        if (!fresh) {
          handlers.expired();
          throw e;
        }
        token = fresh;
        return await once<T>(method, path, o, token);
      }
      if (attempt < retries && e.retryable && !o.signal?.aborted) {
        await sleep(400 * 2 ** attempt);
        continue;
      }
      throw e;
    }
  }
}

export const get = <T>(path: string, o?: RequestOptions) => request<T>("GET", path, o);
export const post = <T>(path: string, body?: unknown, o?: RequestOptions) =>
  request<T>("POST", path, { ...o, body });
export const put = <T>(path: string, body?: unknown, o?: RequestOptions) =>
  request<T>("PUT", path, { ...o, body });
export const patch = <T>(path: string, body?: unknown, o?: RequestOptions) =>
  request<T>("PATCH", path, { ...o, body });
export const del = <T>(path: string, o?: RequestOptions) => request<T>("DELETE", path, o);
