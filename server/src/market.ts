/**
 * Trending Solana tokens, weekly movers and a wallet's weekly recap (CoinGecko API).
 * Same logic as the Stealf backend (MARKET_INSIGHTS.md there), with an in-memory cache.
 */
import { onchainGet as baseOnchainGet, COINGECKO_PRO_BASE, COINGECKO_DEMO_BASE, type CoinGeckoConfig } from "./coingecko";
import { getTokenSafety as baseSafety } from "./insights";

let CFG: CoinGeckoConfig;
export function initMarket(cfg: CoinGeckoConfig) {
  CFG = cfg;
}
const env = {
  get COINGECKO_API_KEY() { return CFG.apiKey; },
  get COINGECKO_API_PLAN() { return CFG.plan; },
};
const store = new Map<string, { at: number; value: unknown }>();
const CacheService = {
  async get<T>(key: string): Promise<T | null> {
    const hit = store.get(key);
    return hit && hit.at > Date.now() ? (hit.value as T) : null;
  },
  async set(key: string, value: unknown, ttl: number) {
    store.set(key, { at: Date.now() + ttl * 1000, value });
  },
  async getOrSet<T>(key: string, ttl: number, fetcher: () => Promise<T>): Promise<T> {
    const hit = await CacheService.get<T>(key);
    if (hit !== null) return hit;
    const value = await fetcher();
    await CacheService.set(key, value, ttl);
    return value;
  },
};
async function onchainGet(path: string, _opts?: { requireKey?: boolean }) {
  const res = await baseOnchainGet(path, CFG);
  if (!res.ok && res.reason === "rate_limited") return { ...res, reason: "unavailable" as const };
  return res;
}
async function getTokenSafety(mint: string) {
  return baseSafety(mint, CFG);
}


/**
 * Market cards for beginners, from CoinGecko (MARKET_INSIGHTS.md):
 * - trending: Solana tokens people trade most today, CoinGecko-listed only, with a safety level;
 * - movers: the week's top 5 and bottom 5 among the biggest real Solana tokens;
 * - weekly recap: one wallet's last full week (Monday to Monday, UTC).
 * Every route answers `{ available: false }` without an Analyst key.
 */

export type MarketToken = {
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  priceUsd: number | null;
  changePercent: number | null;
};

export type Trending =
  | { available: false }
  | { available: true; tokens: (MarketToken & { liquidityUsd: number | null; safety: string })[] };

export type Movers =
  | { available: false }
  | { available: true; top: MarketToken[]; bottom: MarketToken[]; universe: number };

const num = (v: unknown): number | null => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

export async function coreGet(path: string): Promise<unknown | null> {
  const key = env.COINGECKO_API_KEY;
  if (!key) return null;
  const demo = env.COINGECKO_API_PLAN === "demo";
  const res = await fetch(`${demo ? COINGECKO_DEMO_BASE : COINGECKO_PRO_BASE}${path}`, {
    headers: { accept: "application/json", [demo ? "x-cg-demo-api-key" : "x-cg-pro-api-key"]: key },
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`coingecko ${res.status}`);
  return res.json();
}

export const SOL_MINT = "So11111111111111111111111111111111111111112";

/** Every CoinGecko coin with a Solana address: [id, mint, native]. Native = Solana is its first listed platform, so bridged copies (STRK, WLFI…) are not. */
export async function solanaCoins(): Promise<[string, string, boolean][]> {
  const rows = await CacheService.getOrSet("cg:solana-coins", 24 * 3600, async () => {
    const list = (await coreGet("/coins/list?include_platform=true")) as
      | { id: string; platforms?: Record<string, string | null> }[]
      | null;
    const out: [string, string, boolean][] = [["solana", SOL_MINT, true]];
    for (const c of list ?? []) {
      const mint = c.platforms?.solana;
      if (typeof mint !== "string" || !mint) continue;
      out.push([c.id, mint, Object.keys(c.platforms!)[0] === "solana"]);
    }
    return out;
  });
  return rows ?? [];
}

async function solanaMints(): Promise<Map<string, string>> {
  return new Map((await solanaCoins()).filter(([, , native]) => native).map(([id, mint]) => [id, mint]));
}

const MOVERS_UNIVERSE = 100;
const STABLE_SYMBOLS = new Set(["usdc", "usdt", "pyusd", "usdg", "usds", "usde", "dai", "eurc", "fdusd", "usd1"]);

export async function getMovers(): Promise<Movers> {
  if (!env.COINGECKO_API_KEY) return { available: false };
  return (
    (await CacheService.getOrSet("cg:movers:7d", 30 * 60, async () => {
      const [markets, mints] = await Promise.all([
        coreGet(
          "/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1&price_change_percentage=7d",
        ) as Promise<Record<string, unknown>[] | null>,
        solanaMints(),
      ]);
      if (!markets) return { available: false } as Movers;
      const real: MarketToken[] = [];
      for (const m of markets) {
        const mint = mints.get(String(m.id));
        const change = num(m.price_change_percentage_7d_in_currency);
        if (!mint || change === null || STABLE_SYMBOLS.has(String(m.symbol).toLowerCase())) continue;
        real.push({
          mint,
          symbol: String(m.symbol).toUpperCase(),
          name: String(m.name),
          imageUrl: typeof m.image === "string" ? m.image : null,
          priceUsd: num(m.current_price),
          changePercent: change,
        });
        if (real.length >= MOVERS_UNIVERSE) break;
      }
      const sorted = [...real].sort((a, b) => b.changePercent! - a.changePercent!);
      return {
        available: true,
        top: sorted.slice(0, 5),
        bottom: sorted.slice(-5).reverse(),
        universe: real.length,
      } as Movers;
    })) ?? { available: false }
  );
}

const TRENDING_MIN_LIQUIDITY = 50_000;

export async function getTrending(): Promise<Trending> {
  if (!env.COINGECKO_API_KEY) return { available: false };
  return (
    (await CacheService.getOrSet("cg:trending:solana", 10 * 60, async () => {
      const res = await onchainGet(
        "/networks/solana/trending_pools?include=base_token&duration=24h",
        { requireKey: true },
      );
      if (!res.ok) {
        if (res.reason === "plan") return { available: false } as Trending;
        throw new Error("trending unavailable");
      }
      const body = res.body as {
        data?: { attributes: Record<string, unknown>; relationships: { base_token: { data: { id: string } } } }[];
        included?: { id: string; attributes: Record<string, unknown> }[];
      };
      const tokens = new Map((body.included ?? []).map((t) => [t.id, t.attributes]));
      const out: (MarketToken & { liquidityUsd: number | null; safety: string })[] = [];
      const seen = new Set<string>();
      for (const pool of body.data ?? []) {
        const t = tokens.get(pool.relationships.base_token.data.id);
        const mint = typeof t?.address === "string" ? t.address : null;
        const liquidity = num(pool.attributes.reserve_in_usd);
        // CoinGecko-listed and liquid: no anonymous launch makes the list.
        if (!t || !mint || !t.coingecko_coin_id || seen.has(mint)) continue;
        if (liquidity === null || liquidity < TRENDING_MIN_LIQUIDITY) continue;
        seen.add(mint);
        const change = (pool.attributes.price_change_percentage as Record<string, unknown> | undefined)?.h24;
        out.push({
          mint,
          symbol: String(t.symbol),
          name: String(t.name),
          imageUrl: typeof t.image_url === "string" && t.image_url !== "missing.png" ? t.image_url : null,
          priceUsd: num(pool.attributes.base_token_price_usd),
          changePercent: num(change),
          liquidityUsd: liquidity,
          safety: "unknown",
        });
        if (out.length >= 8) break;
      }
      await Promise.all(
        out.map(async (t) => {
          t.safety = await getTokenSafety(t.mint).then((s) => s.level).catch(() => "unknown");
        }),
      );
      // A token the safety check calls dangerous never shows as "popular".
      return { available: true, tokens: out.filter((t) => t.safety !== "danger") } as Trending;
    })) ?? { available: false }
  );
}


/** One wallet's last full week (Monday 00:00 UTC to Monday 00:00 UTC), from CoinGecko wallet data. */

export type RecapToken = {
  mint: string;
  symbol: string;
  balance: number;
  valueUsd: number;
  weekChangeUsd: number | null;
  weekChangePercent: number | null;
};

export type RecapTrade = {
  kind: "buy" | "sell";
  symbol: string;
  amount: number;
  volumeUsd: number;
  at: string;
};

export type WeeklyRecap =
  | { available: false }
  | {
      available: true;
      weekStart: string;
      weekEnd: string;
      valueUsd: number;
      weekChangeUsd: number | null;
      trades: { buys: number; sells: number; boughtUsd: number; soldUsd: number; list: RecapTrade[] };
      sent: { count: number; valueUsd: number };
      received: { count: number; valueUsd: number };
      tokens: RecapToken[];
      unlisted: { count: number; valueUsd: number };
      movers: Movers;
    };


/** The Monday that opens the last complete week before `now`. */
export function lastFullWeek(now: Date): { start: Date; end: Date } {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const back = (end.getUTCDay() + 6) % 7;
  end.setUTCDate(end.getUTCDate() - back);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 7);
  return { start, end };
}

const iso = (d: Date) => d.toISOString().slice(0, 16);

type Balance = { address: string; coinId: string | null; symbol: string; balance: number; priceUsd: number | null; valueUsd: number };

/** Native SOL is listed as the system program; trades name it by the wrapped mint. */
const NATIVE_SOL = "11111111111111111111111111111111";
const WSOL = "So11111111111111111111111111111111111111112";

async function balances(wallet: string): Promise<Balance[] | null> {
  const res = await onchainGet(`/wallets/${wallet}/balances?networks=solana`, { requireKey: true });
  if (!res.ok) {
    if (res.reason === "plan" || res.reason === "not_found") return null;
    throw new Error("balances unavailable");
  }
  const rows = (res.body as { data?: { attributes?: { balances?: Record<string, unknown>[] } } }).data?.attributes?.balances ?? [];
  return rows
    .map((b) => ({
      address: b.address === NATIVE_SOL ? WSOL : String(b.address),
      coinId: typeof b.coingecko_coin_id === "string" ? b.coingecko_coin_id : null,
      symbol: String(b.symbol ?? ""),
      balance: num(b.balance) ?? 0,
      priceUsd: num(b.price_usd),
      valueUsd: num(b.value_usd) ?? 0,
    }))
    .filter((b) => b.valueUsd >= 0.01);
}

/** The token's price when the week started: CoinGecko's coin history, else its onchain daily candle. */
async function priceAt(mint: string, day: Date, id: string | null): Promise<number | null> {
  return CacheService.getOrSet(`cg:open:${mint}:${iso(day).slice(0, 10)}`, 24 * 3600, async () => {
    if (id) {
      const [y, m, d] = iso(day).slice(0, 10).split("-");
      const h = (await coreGet(`/coins/${id}/history?date=${d}-${m}-${y}&localization=false`).catch(() => null)) as
        | { market_data?: { current_price?: { usd?: number } } }
        | null;
      const usd = h?.market_data?.current_price?.usd;
      if (typeof usd === "number") return usd;
    }
    const before = Math.floor(day.getTime() / 1000) + 86400;
    const res = await onchainGet(
      `/networks/solana/tokens/${mint}/ohlcv/day?limit=1&before_timestamp=${before}&currency=usd`,
      { requireKey: true },
    );
    if (!res.ok) return null;
    const list = (res.body as { data?: { attributes?: { ohlcv_list?: number[][] } } }).data?.attributes?.ohlcv_list;
    return list?.[0]?.[4] ?? null;
  });
}

async function pages<T>(path: string, pick: (row: Record<string, unknown>) => T | null, max = 4): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < max; i++) {
    const res = await onchainGet(`${path}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { requireKey: true });
    if (!res.ok) break;
    const body = res.body as { data?: { attributes: Record<string, unknown> }[]; meta?: { next_cursor?: string | null } };
    for (const row of body.data ?? []) {
      const v = pick(row.attributes);
      if (v !== null) out.push(v);
    }
    cursor = body.meta?.next_cursor ?? null;
    if (!cursor) break;
  }
  return out;
}

export async function getWeeklyRecap(wallet: string, now = new Date()): Promise<WeeklyRecap> {
  if (!env.COINGECKO_API_KEY) return { available: false };
  const { start, end } = lastFullWeek(now);
  const key = `cg:recap2:${wallet}:${iso(start)}`;
  const cached = await CacheService.get<WeeklyRecap>(key);
  if (cached) return cached;

  const all = await balances(wallet);
  if (all === null) return { available: false };
  // Airdropped spam is never listed on CoinGecko: keep it out of the totals and the list.
  const held = all.filter((b) => b.coinId);
  const spam = all.filter((b) => !b.coinId);
  const priceBy = new Map(held.map((b) => [b.address, b]));
  const range = `from=${iso(start)}&to=${iso(end)}`;

  const [tradeRows, transferRows, movers] = await Promise.all([
    pages(`/networks/solana/wallets/${wallet}/trades?per_page=100&${range}`, (a) => {
      const kind = a.kind === "buy" || a.kind === "sell" ? a.kind : null;
      const volumeUsd = num(a.volume_in_usd);
      if (!kind || volumeUsd === null || a.is_anomalous === true) return null;
      // Seen from the wallet: a buy receives the "to" token.
      const side = kind === "buy" ? "to" : "from";
      const mint = String(a[`${side}_token_address`]);
      return {
        kind,
        symbol: priceBy.get(mint)?.symbol || mint.slice(0, 4),
        amount: num(a[`${side}_token_amount`]) ?? 0,
        volumeUsd,
        at: String(a.block_timestamp),
      } as RecapTrade;
    }),
    pages(`/networks/solana/wallets/${wallet}/transfers?per_page=100&${range}`, (a) => {
      const amount = num(a.amount);
      const price = priceBy.get(String(a.token_address))?.priceUsd ?? null;
      if (amount === null) return null;
      return { direction: a.direction === "out" ? "out" : "in", valueUsd: price === null ? 0 : amount * price };
    }),
    getMovers(),
  ]);

  const tokens: RecapToken[] = await Promise.all(
    held.map(async (b) => {
      const [open, close] = await Promise.all([
        priceAt(b.address, start, b.coinId).catch(() => null),
        priceAt(b.address, end, b.coinId).catch(() => null),
      ]);
      // What the week's price move did to what the wallet holds now.
      const change = open !== null && close !== null ? b.balance * (close - open) : null;
      return {
        mint: b.address,
        symbol: b.symbol,
        balance: b.balance,
        valueUsd: b.valueUsd,
        weekChangeUsd: change,
        weekChangePercent: open && close !== null ? ((close - open) / open) * 100 : null,
      };
    }),
  );
  tokens.sort((a, b) => b.valueUsd - a.valueUsd);
  const known = tokens.filter((t) => t.weekChangeUsd !== null);
  const buys = tradeRows.filter((t) => t.kind === "buy");
  const sells = tradeRows.filter((t) => t.kind === "sell");
  const sum = (xs: { volumeUsd?: number; valueUsd?: number }[], k: "volumeUsd" | "valueUsd") =>
    xs.reduce((a, x) => a + (x[k] ?? 0), 0);
  const out = transferRows.filter((t) => t.direction === "out");
  const inn = transferRows.filter((t) => t.direction === "in");

  const recap: WeeklyRecap = {
    available: true,
    weekStart: start.toISOString(),
    weekEnd: end.toISOString(),
    valueUsd: held.reduce((a, b) => a + b.valueUsd, 0),
    weekChangeUsd: known.length ? known.reduce((a, t) => a + t.weekChangeUsd!, 0) : null,
    trades: {
      buys: buys.length,
      sells: sells.length,
      boughtUsd: sum(buys, "volumeUsd"),
      soldUsd: sum(sells, "volumeUsd"),
      list: tradeRows.slice(0, 20),
    },
    sent: { count: out.length, valueUsd: sum(out, "valueUsd") },
    received: { count: inn.length, valueUsd: sum(inn, "valueUsd") },
    tokens,
    unlisted: { count: spam.length, valueUsd: spam.reduce((a, b) => a + b.valueUsd, 0) },
    movers,
  };
  await CacheService.set(key, recap, 6 * 3600);
  return recap;
}
