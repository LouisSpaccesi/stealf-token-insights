/**
 * Turns CoinGecko/GeckoTerminal token info into a verdict the app can show
 * before a swap. Pure. See TOKEN_SAFETY.md for the rules and why.
 */
export type SafetyLevel = "trusted" | "ok" | "caution" | "danger" | "unknown";

export type SafetyFlag =
  | "freeze_authority"
  | "honeypot"
  | "mint_authority"
  | "low_score"
  | "few_holders"
  | "concentrated"
  | "dev_holding"
  | "low_liquidity"
  | "new_pool"
  | "heavy_selling"
  | "not_indexed";

export interface TokenSafety {
  mint: string;
  level: SafetyLevel;
  /** Highest severity first. */
  flags: SafetyFlag[];
  score: number | null;
  verified: boolean;
  holders: number | null;
  top10Percent: number | null;
  devHoldingPercent: number | null;
  mintAuthority: boolean | null;
  freezeAuthority: boolean | null;
  honeypot: boolean | null;
  /** Deepest pool's liquidity, USD. */
  liquidityUsd: number | null;
  /** Oldest pool's creation: how long the token has traded. */
  firstPoolAt: string | null;
  buys24h: number | null;
  sells24h: number | null;
  volume24hUsd: number | null;
  source: "coingecko" | "stealf";
  checkedAt: string;
}

export const LOW_SCORE = 30;
export const FEW_HOLDERS = 100;
export const CONCENTRATED_TOP10 = 50;
export const DEV_HOLDING = 20;
export const LOW_LIQUIDITY_USD = 10_000;
export const NEW_POOL_MS = 48 * 3600_000;
/** Sells at least twice the buys over 24 h, on enough trades to mean something. */
export const HEAVY_SELL_RATIO = 2;
export const HEAVY_SELL_MIN_TRADES = 20;

function yesNo(v: unknown): boolean | null {
  if (v === true || v === "yes") return true;
  if (v === false || v === "no") return false;
  return null;
}

function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

/** For tokens Stealf lists itself (the swap picker): reviewed, no lookup needed. */
export function trustedSafety(mint: string, now: Date): TokenSafety {
  return {
    mint,
    level: "trusted",
    flags: [],
    score: null,
    verified: true,
    holders: null,
    top10Percent: null,
    devHoldingPercent: null,
    mintAuthority: null,
    freezeAuthority: null,
    honeypot: null,
    liquidityUsd: null,
    firstPoolAt: null,
    buys24h: null,
    sells24h: null,
    volume24hUsd: null,
    source: "stealf",
    checkedAt: now.toISOString(),
  };
}

export function notIndexedSafety(mint: string, now: Date): TokenSafety {
  return { ...trustedSafety(mint, now), level: "unknown", flags: ["not_indexed"], verified: false, source: "coingecko" };
}

interface PoolStats {
  liquidityUsd: number | null;
  firstPoolAt: string | null;
  buys24h: number | null;
  sells24h: number | null;
  volume24hUsd: number | null;
}

/** Deepest pool for liquidity and 24 h flow, oldest pool for age. */
export function poolStats(body: unknown): PoolStats {
  const pools = Array.isArray((body as { data?: unknown })?.data)
    ? ((body as { data: { attributes?: Record<string, unknown> }[] }).data)
    : [];
  let deepest: Record<string, unknown> | null = null;
  let deepestUsd = -1;
  let oldest: number | null = null;
  for (const p of pools) {
    const a = p.attributes ?? {};
    const reserve = num(a.reserve_in_usd);
    if (reserve !== null && reserve > deepestUsd) {
      deepestUsd = reserve;
      deepest = a;
    }
    const t = typeof a.pool_created_at === "string" ? Date.parse(a.pool_created_at) : NaN;
    if (Number.isFinite(t) && (oldest === null || t < oldest)) oldest = t;
  }
  const tx = (deepest?.transactions as { h24?: { buys?: unknown; sells?: unknown } } | undefined)?.h24;
  return {
    liquidityUsd: deepest ? Math.round(deepestUsd) : null,
    firstPoolAt: oldest === null ? null : new Date(oldest).toISOString(),
    buys24h: num(tx?.buys),
    sells24h: num(tx?.sells),
    volume24hUsd: deepest ? num((deepest.volume_usd as { h24?: unknown } | undefined)?.h24) : null,
  };
}

export function assessTokenInfo(
  mint: string,
  body: unknown,
  now: Date,
  poolsBody: unknown = null,
): TokenSafety {
  const attrs =
    (body as { data?: { attributes?: Record<string, unknown> } })?.data?.attributes ?? {};
  const holdersObj = (attrs.holders ?? {}) as {
    count?: unknown;
    distribution_percentage?: Record<string, unknown>;
  };
  const score = num(attrs.gt_score);
  const holders = num(holdersObj.count);
  const top10 = num(holdersObj.distribution_percentage?.top_10);
  const dev = num(attrs.developer_holding_percentage);
  const mintAuthority = yesNo(attrs.mint_authority);
  const freezeAuthority = yesNo(attrs.freeze_authority);
  const honeypot = yesNo(attrs.is_honeypot);
  const verified = attrs.gt_verified === true;
  const pools = poolStats(poolsBody);

  const flags: SafetyFlag[] = [];
  if (freezeAuthority) flags.push("freeze_authority");
  if (honeypot) flags.push("honeypot");
  if (mintAuthority) flags.push("mint_authority");
  if (score !== null && score < LOW_SCORE) flags.push("low_score");
  if (holders !== null && holders < FEW_HOLDERS) flags.push("few_holders");
  if (top10 !== null && top10 > CONCENTRATED_TOP10) flags.push("concentrated");
  if (dev !== null && dev > DEV_HOLDING) flags.push("dev_holding");
  if (pools.liquidityUsd !== null && pools.liquidityUsd < LOW_LIQUIDITY_USD) flags.push("low_liquidity");
  if (pools.firstPoolAt !== null && now.getTime() - Date.parse(pools.firstPoolAt) < NEW_POOL_MS) flags.push("new_pool");
  if (
    pools.buys24h !== null &&
    pools.sells24h !== null &&
    pools.buys24h + pools.sells24h >= HEAVY_SELL_MIN_TRADES &&
    pools.sells24h >= HEAVY_SELL_RATIO * Math.max(pools.buys24h, 1)
  )
    flags.push("heavy_selling");

  const nothingKnown = score === null && holders === null && mintAuthority === null && freezeAuthority === null;
  // A freeze authority on a token CoinGecko itself lists (EURC, PYUSD…) is the regulated-issuer norm, not a trap.
  const listedOnCoinGecko = verified && typeof attrs.coingecko_coin_id === "string";
  const danger = flags.some((f) => f === "honeypot" || (f === "freeze_authority" && !listedOnCoinGecko));
  let level: SafetyLevel;
  if (danger) level = "danger";
  else if (flags.length > 0) level = "caution";
  else if (nothingKnown) level = "unknown";
  else level = "ok";

  return {
    mint,
    level,
    flags,
    score: score === null ? null : Math.round(score),
    verified,
    holders,
    top10Percent: top10 === null ? null : Math.round(top10 * 10) / 10,
    devHoldingPercent: dev === null ? null : Math.round(dev * 10) / 10,
    mintAuthority,
    freezeAuthority,
    honeypot,
    ...pools,
    source: "coingecko",
    checkedAt: now.toISOString(),
  };
}
