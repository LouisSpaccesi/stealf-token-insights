/**
 * Top holders and latest trades of a Solana token (CoinGecko onchain API,
 * Analyst plan endpoints). Same parsing as the Stealf backend.
 */
import { onchainGet, type CoinGeckoConfig } from "./coingecko";
import { UpstreamUnavailable } from "./insights";

export type TopHolder = {
  rank: number;
  address: string;
  label: string | null;
  percentage: number;
  valueUsd: number | null;
};

export type TokenHolders =
  | { available: false }
  | { available: true; holders: TopHolder[]; updatedAt: string | null };

export type TokenTrade = {
  kind: "buy" | "sell";
  volumeUsd: number;
  tokenAmount: number;
  priceUsd: number | null;
  at: string;
  txHash: string;
  trader: string;
  dex: string | null;
};

export type TokenTrades =
  | { available: false }
  | { available: true; trades: TokenTrade[] };

export const HOLDERS_SHOWN = 10;
export const TRADES_SHOWN = 20;
/** Dust under a cent is noise in a feed people read. */
const MIN_TRADE_USD = 0.01;

const num = (v: unknown): number | null => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

export function parseHolders(body: unknown): TokenHolders {
  const a = (body as { data?: { attributes?: Record<string, unknown> } })?.data
    ?.attributes;
  const rows = Array.isArray(a?.holders) ? (a!.holders as Record<string, unknown>[]) : null;
  if (!rows) return { available: false };
  const holders: TopHolder[] = [];
  for (const h of rows.slice(0, HOLDERS_SHOWN)) {
    const percentage = num(h.percentage);
    if (typeof h.address !== "string" || percentage === null) continue;
    holders.push({
      rank: num(h.rank) ?? holders.length + 1,
      address: h.address,
      label: typeof h.label === "string" ? h.label : null,
      percentage,
      valueUsd: num(h.value),
    });
  }
  return {
    available: true,
    holders,
    updatedAt: typeof a?.last_updated_at === "string" ? a.last_updated_at : null,
  };
}

export function parseTrades(body: unknown, mint: string): TokenTrades {
  const rows = (body as { data?: { attributes?: Record<string, unknown> }[] })?.data;
  if (!Array.isArray(rows)) return { available: false };
  const trades: TokenTrade[] = [];
  for (const row of rows) {
    const a = row?.attributes;
    if (!a || a.is_anomalous === true) continue;
    const kind = a.kind === "buy" || a.kind === "sell" ? a.kind : null;
    const volumeUsd = num(a.volume_in_usd);
    if (!kind || volumeUsd === null || volumeUsd < MIN_TRADE_USD) continue;
    if (typeof a.tx_hash !== "string" || typeof a.block_timestamp !== "string") continue;
    // A buy receives the token, a sell gives it away.
    const tokenSide = a.to_token_address === mint ? "to" : "from";
    trades.push({
      kind,
      volumeUsd,
      tokenAmount: num(a[`${tokenSide}_token_amount`]) ?? 0,
      priceUsd: num(a[`price_${tokenSide}_in_usd`]),
      at: a.block_timestamp,
      txHash: a.tx_hash,
      trader: typeof a.tx_from_address === "string" ? a.tx_from_address : "",
      dex: typeof a.pool_dex === "string" ? a.pool_dex : null,
    });
    if (trades.length >= TRADES_SHOWN) break;
  }
  return { available: true, trades };
}


async function read<T>(path: string, cfg: CoinGeckoConfig, parse: (b: unknown) => T): Promise<T | { available: false }> {
  const res = await onchainGet(path, cfg);
  if (res.ok) return parse(res.body);
  if (res.reason === "plan" || res.reason === "not_found") return { available: false };
  throw new UpstreamUnavailable();
}

export function getTokenHolders(mint: string, cfg: CoinGeckoConfig) {
  return read(`/networks/solana/tokens/${mint}/top_holders?holders=${HOLDERS_SHOWN}`, cfg, parseHolders);
}

export function getTokenTrades(mint: string, cfg: CoinGeckoConfig) {
  return read(`/networks/solana/tokens/${mint}/trades?per_page=50`, cfg, (b) => parseTrades(b, mint));
}

export type TokenOverview =
  | { available: false }
  | { available: true; symbol: string; name: string; imageUrl: string | null; priceUsd: number | null; marketCapUsd: number | null };

/** Name, logo, price and market cap for the token header (CoinGecko onchain token data). */
export async function getTokenOverview(mint: string, cfg: CoinGeckoConfig): Promise<TokenOverview> {
  const res = await onchainGet(`/networks/solana/tokens/${mint}`, cfg);
  if (!res.ok) {
    if (res.reason === "not_found" || res.reason === "plan") return { available: false };
    throw new UpstreamUnavailable();
  }
  const a = (res.body as { data?: { attributes?: Record<string, unknown> } }).data?.attributes;
  if (!a) return { available: false };
  const image = typeof a.image_url === "string" && a.image_url !== "missing.png" ? a.image_url : null;
  return {
    available: true,
    symbol: String(a.symbol ?? ""),
    name: String(a.name ?? ""),
    imageUrl: image,
    priceUsd: num(a.price_usd),
    marketCapUsd: num(a.market_cap_usd) ?? num(a.fdv_usd),
  };
}
