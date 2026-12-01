/**
 * CoinGecko API client for the onchain (GeckoTerminal) endpoints.
 * The key stays on the server: it is read from COINGECKO_API_KEY and sent as a
 * header, never put in a URL or shipped to a browser or app.
 */
export const COINGECKO_PRO_BASE = "https://pro-api.coingecko.com/api/v3";
export const COINGECKO_DEMO_BASE = "https://api.coingecko.com/api/v3";
const TIMEOUT_MS = 8_000;

export type OnchainResult =
  | { ok: true; body: unknown }
  | { ok: false; status: number | null; reason: "not_found" | "plan" | "rate_limited" | "unavailable" };

export interface CoinGeckoConfig {
  apiKey: string;
  plan: "pro" | "demo";
  fetch?: typeof fetch;
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): CoinGeckoConfig {
  const apiKey = env.COINGECKO_API_KEY?.trim();
  if (!apiKey) throw new Error("COINGECKO_API_KEY is missing: copy .env.example to .env and set it");
  return { apiKey, plan: env.COINGECKO_API_PLAN === "demo" ? "demo" : "pro" };
}

export async function onchainGet(path: string, cfg: CoinGeckoConfig): Promise<OnchainResult> {
  const base = cfg.plan === "demo" ? COINGECKO_DEMO_BASE : COINGECKO_PRO_BASE;
  const header = cfg.plan === "demo" ? "x-cg-demo-api-key" : "x-cg-pro-api-key";
  const fetchFn = cfg.fetch ?? fetch;
  try {
    const res = await fetchFn(`${base}/onchain${path}`, {
      headers: { accept: "application/json", [header]: cfg.apiKey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return { ok: false, status: 404, reason: "not_found" };
    if (res.status === 429) return { ok: false, status: 429, reason: "rate_limited" };
    if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, reason: "plan" };
    if (!res.ok) return { ok: false, status: res.status, reason: "unavailable" };
    return { ok: true, body: await res.json() };
  } catch {
    return { ok: false, status: null, reason: "unavailable" };
  }
}
