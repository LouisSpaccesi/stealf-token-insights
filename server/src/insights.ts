import { assessTokenInfo, notIndexedSafety, trustedSafety, type TokenSafety } from "./assess";
import { TtlCache } from "./cache";
import { onchainGet, type CoinGeckoConfig } from "./coingecko";
import { safetyView, type SafetyView } from "./explain";

/** Tokens Stealf lists in its swap picker: reviewed by us, shown as "Listed by Stealf". */
export const LISTED_MINTS = new Set([
  "So11111111111111111111111111111111111111112", // SOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH", // USDG
  "G5W6LwkLeoj6rZqBP1y3KT8k6Cz6rXGJmMNU3TArXtXw", // STEALF
]);

export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SAFETY_TTL_MS = 30 * 60_000;
const NOT_INDEXED_TTL_MS = 10 * 60_000;
const PNL_TTL_MS = 2 * 60_000;

export type SafetyReport = TokenSafety & { explanation: SafetyView };

const safetyCache = new TtlCache<SafetyReport>();
const pnlCache = new TtlCache<WalletPnl>();

export class UpstreamUnavailable extends Error {}

/** Token Info (security + holders) and the token's pools (liquidity, age, 24 h flow), in plain language. */
export async function getTokenSafety(mint: string, cfg: CoinGeckoConfig, now = new Date()): Promise<SafetyReport> {
  const cached = safetyCache.get(mint);
  if (cached) return cached;
  let safety: TokenSafety;
  let ttl = SAFETY_TTL_MS;
  if (LISTED_MINTS.has(mint)) {
    safety = trustedSafety(mint, now);
  } else {
    const info = await onchainGet(`/networks/solana/tokens/${mint}/info`, cfg);
    if (info.ok) {
      const pools = await onchainGet(`/networks/solana/tokens/${mint}/pools?page=1`, cfg);
      safety = assessTokenInfo(mint, info.body, now, pools.ok ? pools.body : null);
    } else if (info.reason === "not_found") {
      safety = notIndexedSafety(mint, now);
      ttl = NOT_INDEXED_TTL_MS;
    } else {
      throw new UpstreamUnavailable(info.reason);
    }
  }
  const report = { ...safety, explanation: safetyView(safety, now.getTime()) };
  safetyCache.set(mint, report, ttl);
  return report;
}

export interface TokenPnl {
  mint: string;
  symbol: string | null;
  name: string | null;
  realizedUsd: number | null;
  unrealizedUsd: number | null;
  averageBuyUsd: number | null;
  totalBuyUsd: number | null;
  totalSellUsd: number | null;
}

export type WalletPnl =
  | { available: false }
  | { available: true; realizedUsd: number; unrealizedUsd: number; tokens: TokenPnl[]; updatedAt: string };

function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

export function parseWalletPnl(body: unknown, now: Date): WalletPnl {
  const a = (body as { data?: { attributes?: Record<string, unknown> } })?.data?.attributes;
  if (!a) return { available: false };
  const stats = (Array.isArray(a.token_stats) ? a.token_stats : []) as Record<string, unknown>[];
  return {
    available: true,
    realizedUsd: num(a.total_realized_pnl_usd) ?? 0,
    unrealizedUsd: num(a.total_unrealized_pnl_usd) ?? 0,
    tokens: stats
      .filter((t) => !t.network || t.network === "solana")
      .slice(0, 50)
      .map((t) => ({
        mint: String(t.address ?? ""),
        symbol: typeof t.symbol === "string" ? t.symbol : null,
        name: typeof t.name === "string" ? t.name : null,
        realizedUsd: num(t.realized_pnl_usd),
        unrealizedUsd: num(t.unrealized_pnl_usd),
        averageBuyUsd: num(t.average_buy_price_usd),
        totalBuyUsd: num(t.total_buy_usd),
        totalSellUsd: num(t.total_sell_usd),
      }))
      .filter((t) => t.mint.length > 0),
    updatedAt: now.toISOString(),
  };
}

/** Realized / unrealized PnL of a Solana wallet (CoinGecko "PnL by Wallet Address", Analyst plan and above). */
export async function getWalletPnl(wallet: string, cfg: CoinGeckoConfig, now = new Date()): Promise<WalletPnl> {
  const cached = pnlCache.get(wallet);
  if (cached) return cached;
  const res = await onchainGet(
    `/wallets/${wallet}/pnl?networks=solana&sort=unrealized_pnl_usd_desc&per_page=100`,
    cfg,
  );
  let pnl: WalletPnl;
  if (res.ok) pnl = parseWalletPnl(res.body, now);
  else if (res.reason === "plan") pnl = { available: false };
  else if (res.reason === "not_found")
    pnl = { available: true, realizedUsd: 0, unrealizedUsd: 0, tokens: [], updatedAt: now.toISOString() };
  else throw new UpstreamUnavailable(res.reason);
  pnlCache.set(wallet, pnl, PNL_TTL_MS);
  return pnl;
}
