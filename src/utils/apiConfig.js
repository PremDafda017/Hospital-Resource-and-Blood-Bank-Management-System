/**
 * HemoCare 2.0 Unified API & Real-Time Socket Configuration
 * Enforces environment isolation and attaches verified Clerk session Bearer tokens.
 */

const isLocal =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

export const API_BASE_URL =
  process.env.REACT_APP_API_URL ||
  (isLocal
    ? "http://127.0.0.1:5000"
    : "https://hospital-resource-and-blood-bank.onrender.com");

export const SOCKET_URL = API_BASE_URL;

const LEGACY_RENDER_ORIGIN = "https://hospital-resource-and-blood-bank.onrender.com";

let tokenProviderFn = null;
let bridgeInstalled = false;
const nativeFetch = typeof window !== "undefined" ? window.fetch.bind(window) : fetch;

/**
 * Registers Clerk's session `getToken` provider once inside App.js / Auth bridge.
 */
export function setAuthTokenProvider(fn) {
  tokenProviderFn = typeof fn === "function" ? fn : null;
}

export async function getAuthToken() {
  try {
    if (tokenProviderFn) {
      const token = await tokenProviderFn();
      if (token) return token;
    }
    if (typeof window !== "undefined" && window.Clerk?.session?.getToken) {
      return await window.Clerk.session.getToken();
    }
  } catch (_) {}
  return null;
}

/**
 * Fetch helper with automatic Bearer token injection and strict environment isolation.
 */
export async function apiFetch(endpoint, options = {}) {
  let url = endpoint.startsWith("http") ? endpoint : `${API_BASE_URL}${endpoint}`;
  if (url.startsWith(`${LEGACY_RENDER_ORIGIN}/api`) && API_BASE_URL !== LEGACY_RENDER_ORIGIN) {
    url = url.replace(LEGACY_RENDER_ORIGIN, API_BASE_URL);
  }

  const token = await getAuthToken();

  const headers = {
    ...(options.headers || {}),
  };
  if (token && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const finalOptions = { ...options, headers };

  try {
    return await nativeFetch(url, finalOptions);
  } catch (err) {
    if (
      process.env.REACT_APP_ALLOW_REMOTE_FALLBACK === "true" &&
      (url.includes("127.0.0.1:5000") || url.includes("localhost:5000"))
    ) {
      const fallbackUrl = url.replace(
        /http:\/\/127\.0\.0\.1:5000|http:\/\/localhost:5000/,
        LEGACY_RENDER_ORIGIN
      );
      try {
        return await nativeFetch(fallbackUrl, finalOptions);
      } catch (_) {}
    }
    throw err;
  }
}

/**
 * Ensures any legacy component calling `fetch('.../api/...')` obeys environment
 * isolation and attaches the verified Clerk Bearer JWT automatically.
 */
export function installLegacyApiBridge() {
  if (bridgeInstalled || typeof window === "undefined") return;
  bridgeInstalled = true;

  window.fetch = async (input, init = {}) => {
    const rawUrl = typeof input === "string" ? input : input?.url || "";
    const isHemoCareApi =
      rawUrl.startsWith(`${LEGACY_RENDER_ORIGIN}/api`) ||
      rawUrl.startsWith("http://127.0.0.1:5000/api") ||
      rawUrl.startsWith("http://localhost:5000/api") ||
      rawUrl.startsWith(`${API_BASE_URL}/api`) ||
      rawUrl.startsWith("/api/");

    if (!isHemoCareApi) {
      return nativeFetch(input, init);
    }

    let rewrittenUrl = rawUrl;
    if (rawUrl.startsWith(`${LEGACY_RENDER_ORIGIN}/api`) && API_BASE_URL !== LEGACY_RENDER_ORIGIN) {
      rewrittenUrl = rawUrl.replace(LEGACY_RENDER_ORIGIN, API_BASE_URL);
    }

    const token = await getAuthToken();
    const headers = new Headers(
      init?.headers || (typeof input !== "string" && input?.headers ? input.headers : {})
    );
    if (token && !headers.has("Authorization") && !headers.has("authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    return nativeFetch(rewrittenUrl, { ...init, headers });
  };
}
