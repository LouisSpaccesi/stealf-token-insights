import { describe, expect, it, vi } from "vitest";
import { assessTokenInfo } from "../assess";
import { safetyView } from "../explain";
import { getTokenSafety, getWalletPnl, parseWalletPnl } from "../insights";

const NOW = new Date("2026-12-01T18:00:00Z");
const MINT = "Dfh5DzRgSvvCFDoYc2ciTkMrbDfRKybA4SoFbPmApump";

const info = (over: Record<string, unknown> = {}) => ({
  data: {
    attributes: {
      gt_score: 72.7,
      gt_verified: true,
      holders: { count: 19901, distribution_percentage: { top_10: "32.95" } },
      mint_authority: "no",
      freeze_authority: "no",
      is_honeypot: "unknown",
      developer_holding_percentage: "0.0",
      ...over,
    },
  },
});
const pools = (reserve: string, created: string, buys: number, sells: number) => ({
  data: [{ attributes: { reserve_in_usd: reserve, pool_created_at: created, transactions: { h24: { buys, sells } }, volume_usd: { h24: "1000" } } }],
});

function fakeFetch(routes: Record<string, { status?: number; body: unknown }>) {
  return vi.fn(async (url: string, init: RequestInit) => {
    expect((init.headers as Record<string, string>)["x-cg-pro-api-key"]).toBe("test-key");
    const hit = Object.entries(routes).find(([k]) => url.includes(k));
    return new Response(JSON.stringify(hit?.[1].body ?? {}), { status: hit ? (hit[1].status ?? 200) : 404 });
  }) as unknown as typeof fetch;
}

describe("verdict", () => {
  it("is low risk for an established token", () => {
    const s = assessTokenInfo(MINT, info(), NOW, pools("1670293", "2025-08-11T00:00:00Z", 156, 98));
    expect(s.level).toBe("ok");
    expect(safetyView(s, NOW.getTime()).details).toContain("Trading for 15 months");
  });

  it("is high risk when the issuer can freeze balances", () => {
    const s = assessTokenInfo(MINT, info({ freeze_authority: "yes" }), NOW);
    const v = safetyView(s);
    expect(v.label).toBe("High risk");
    expect(v.summary).toBe("The issuer can freeze your balance. Swapping into it is risky.");
  });

  it("flags a fresh, thin pool that everyone is selling", () => {
    const s = assessTokenInfo(MINT, info(), NOW, pools("3100", "2026-12-01T09:00:00Z", 4, 60));
    expect(s.level).toBe("caution");
    expect(s.flags).toEqual(["low_liquidity", "new_pool", "heavy_selling"]);
  });
});

describe("getTokenSafety", () => {
  it("calls Token Info then the token's pools, with the key in a header", async () => {
    const f = fakeFetch({
      [`/onchain/networks/solana/tokens/${MINT}/info`]: { body: info({ mint_authority: "yes" }) },
      [`/onchain/networks/solana/tokens/${MINT}/pools`]: { body: pools("50000", "2026-01-01T00:00:00Z", 10, 10) },
    });
    const s = await getTokenSafety(MINT, { apiKey: "test-key", plan: "pro", fetch: f }, NOW);
    expect(s.level).toBe("caution");
    expect(s.explanation.summary).toBe("The issuer can still mint more tokens. Check the token before you swap.");
    expect(f).toHaveBeenCalledTimes(2);
    expect((f as unknown as { mock: { calls: string[][] } }).mock.calls[0][0]).toMatch(/^https:\/\/pro-api\.coingecko\.com\/api\/v3\/onchain\//);
  });
});

describe("wallet PnL", () => {
  it("parses totals and per-token rows", () => {
    const p = parseWalletPnl(
      {
        data: {
          attributes: {
            total_realized_pnl_usd: "712.65",
            total_unrealized_pnl_usd: "48.74",
            token_stats: [{ network: "solana", address: "G5W6", symbol: "STEALF", realized_pnl_usd: "454.97", unrealized_pnl_usd: "47.59", average_buy_price_usd: "0.000163" }],
          },
        },
      },
      NOW,
    );
    expect(p).toMatchObject({ available: true, realizedUsd: 712.65, unrealizedUsd: 48.74 });
    if (p.available) expect(p.tokens[0]).toMatchObject({ symbol: "STEALF", realizedUsd: 454.97, averageBuyUsd: 0.000163 });
  });

  it("degrades to unavailable when the plan does not include it", async () => {
    const f = fakeFetch({ "/pnl": { status: 403, body: {} } });
    expect(await getWalletPnl("DkWyPddS42yfpWWf3sbHffATcv1HKSvBtYxFmkgvvS8g", { apiKey: "test-key", plan: "pro", fetch: f })).toEqual({ available: false });
  });
});
