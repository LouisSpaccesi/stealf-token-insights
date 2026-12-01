/** `/api/tokens/:mint/safety` and `/api/wallet/pnl` (backend: TOKEN_SAFETY.md, WALLET_PNL.md). */
import { z } from 'zod';
import { apiGet } from '@/src/services/api/client';

export const insightQueries = {
  safety: (mint: string) => ['insights', 'safety', mint] as const,
  pnl: (wallet: string) => ['insights', 'pnl', wallet] as const,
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
