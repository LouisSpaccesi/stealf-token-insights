/** `/api/tokens/:mint/safety` and `/api/wallet/pnl` (backend: TOKEN_SAFETY.md, WALLET_PNL.md). */
import { z } from 'zod';
import { apiGet } from '@/src/services/api/client';

export const insightQueries = {
  safety: (mint: string) => ['insights', 'safety', mint] as const,
  pnl: (wallet: string) => ['insights', 'pnl', wallet] as const,
  holders: (mint: string) => ['insights', 'holders', mint] as const,
  trades: (mint: string) => ['insights', 'trades', mint] as const,
  trending: () => ['insights', 'market', 'trending'] as const,
  movers: () => ['insights', 'market', 'movers'] as const,
  recap: (wallet: string) => ['insights', 'recap', wallet] as const,
};

const n = z.number().nullable();

export const TokenSafetySchema = z.object({
  mint: z.string(),
  level: z.enum(['trusted', 'ok', 'caution', 'danger', 'unknown']),
  flags: z.array(z.string()),
  score: n,
  verified: z.boolean(),
  holders: n,
  top10Percent: n,
  devHoldingPercent: n,
  mintAuthority: z.boolean().nullable(),
  freezeAuthority: z.boolean().nullable(),
  honeypot: z.boolean().nullable(),
  liquidityUsd: n.optional().default(null),
  firstPoolAt: z.string().nullable().optional().default(null),
  buys24h: n.optional().default(null),
  sells24h: n.optional().default(null),
});
export type TokenSafety = z.infer<typeof TokenSafetySchema>;

const TokenPnlSchema = z.object({
  mint: z.string(),
  symbol: z.string().nullable(),
  realizedUsd: n,
  unrealizedUsd: n,
  averageBuyUsd: n,
});
export const WalletPnlSchema = z.union([
  z.object({ available: z.literal(false) }),
  z.object({
    available: z.literal(true),
    realizedUsd: z.number(),
    unrealizedUsd: z.number(),
    tokens: z.array(TokenPnlSchema),
  }),
]);
export type WalletPnl = z.infer<typeof WalletPnlSchema>;
export type TokenPnl = z.infer<typeof TokenPnlSchema>;

export async function fetchTokenSafety(
  token: string,
  mint: string,
): Promise<TokenSafety> {
  return TokenSafetySchema.parse(
    await apiGet(`/api/tokens/${mint}/safety`, token),
  );
}

export async function fetchWalletPnl(token: string): Promise<WalletPnl> {
  return WalletPnlSchema.parse(await apiGet('/api/wallet/pnl', token));
}

export const TokenHoldersSchema = z.union([
  z.object({ available: z.literal(false) }),
  z.object({
    available: z.literal(true),
    updatedAt: z.string().nullable(),
    holders: z.array(
      z.object({
        rank: z.number(),
        address: z.string(),
        label: z.string().nullable(),
        percentage: z.number(),
        valueUsd: n,
      }),
    ),
  }),
]);
export type TokenHolders = z.infer<typeof TokenHoldersSchema>;

export const TokenTradesSchema = z.union([
  z.object({ available: z.literal(false) }),
  z.object({
    available: z.literal(true),
    trades: z.array(
      z.object({
        kind: z.enum(['buy', 'sell']),
        volumeUsd: z.number(),
        tokenAmount: z.number(),
        priceUsd: n,
        at: z.string(),
        txHash: z.string(),
        trader: z.string(),
        dex: z.string().nullable(),
      }),
    ),
  }),
]);
export type TokenTrades = z.infer<typeof TokenTradesSchema>;
export type TokenTrade = Extract<
  TokenTrades,
  { available: true }
>['trades'][number];

export async function fetchTokenHolders(
  token: string,
  mint: string,
): Promise<TokenHolders> {
  return TokenHoldersSchema.parse(
    await apiGet(`/api/tokens/${mint}/holders`, token),
  );
}

export async function fetchTokenTrades(
  token: string,
  mint: string,
): Promise<TokenTrades> {
  return TokenTradesSchema.parse(
    await apiGet(`/api/tokens/${mint}/trades`, token),
  );
}

const MarketTokenSchema = z.object({
  mint: z.string(),
  symbol: z.string(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  priceUsd: n,
  changePercent: n,
});
export type MarketToken = z.infer<typeof MarketTokenSchema>;

export const TrendingSchema = z.union([
  z.object({ available: z.literal(false) }),
  z.object({
    available: z.literal(true),
    tokens: z.array(
      MarketTokenSchema.extend({ liquidityUsd: n, safety: z.string() }),
    ),
  }),
]);
export type Trending = z.infer<typeof TrendingSchema>;

export const MoversSchema = z.union([
  z.object({ available: z.literal(false) }),
  z.object({
    available: z.literal(true),
    top: z.array(MarketTokenSchema),
    bottom: z.array(MarketTokenSchema),
    universe: z.number(),
  }),
]);
export type Movers = z.infer<typeof MoversSchema>;

export const WeeklyRecapSchema = z.union([
  z.object({ available: z.literal(false) }),
  z.object({
    available: z.literal(true),
    weekStart: z.string(),
    weekEnd: z.string(),
    valueUsd: z.number(),
    weekChangeUsd: n,
    trades: z.object({
      buys: z.number(),
      sells: z.number(),
      boughtUsd: z.number(),
      soldUsd: z.number(),
      list: z.array(
        z.object({
          kind: z.enum(['buy', 'sell']),
          symbol: z.string(),
          amount: z.number(),
          volumeUsd: z.number(),
          at: z.string(),
        }),
      ),
    }),
    sent: z.object({ count: z.number(), valueUsd: z.number() }),
    received: z.object({ count: z.number(), valueUsd: z.number() }),
    tokens: z.array(
      z.object({
        mint: z.string(),
        symbol: z.string(),
        balance: z.number(),
        valueUsd: z.number(),
        weekChangeUsd: n,
        weekChangePercent: n,
      }),
    ),
    movers: MoversSchema,
  }),
]);
export type WeeklyRecap = z.infer<typeof WeeklyRecapSchema>;

export async function fetchTrending(token: string): Promise<Trending> {
  return TrendingSchema.parse(
    await apiGet('/api/tokens/market/trending', token),
  );
}

export async function fetchMovers(token: string): Promise<Movers> {
  return MoversSchema.parse(await apiGet('/api/tokens/market/movers', token));
}

export async function fetchWeeklyRecap(token: string): Promise<WeeklyRecap> {
  return WeeklyRecapSchema.parse(
    await apiGet('/api/wallet/weekly-recap', token),
  );
}
