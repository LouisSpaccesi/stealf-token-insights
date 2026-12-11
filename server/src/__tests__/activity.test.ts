import { describe, expect, it } from "vitest";
import { parseHolders, parseTrades } from "../activity";
import { lastFullWeek } from "../market";

const MINT = "G5W6LwkLeoj6rZqBP1y3KT8k6Cz6rXGJmMNU3TArXtXw";
const SOL = "So11111111111111111111111111111111111111112";

describe("holders and trades", () => {
  it("keeps the top holders with their share of supply", () => {
    const out = parseHolders({
      data: { attributes: { last_updated_at: null, holders: [{ rank: 1, address: "A", label: null, percentage: "20", value: "100" }] } },
    });
    expect(out).toEqual({ available: true, updatedAt: null, holders: [{ rank: 1, address: "A", label: null, percentage: 20, valueUsd: 100 }] });
  });

  it("reads each trade from the token's side and drops dust", () => {
    const row = (kind: string, usd: string) => ({
      attributes: {
        kind, volume_in_usd: usd, tx_hash: `t${usd}`, block_timestamp: "2026-12-09T00:00:00Z", tx_from_address: "x", pool_dex: "meteora",
        from_token_address: kind === "buy" ? SOL : MINT, to_token_address: kind === "buy" ? MINT : SOL,
        from_token_amount: kind === "buy" ? "1" : "500", to_token_amount: kind === "buy" ? "1000" : "0.5",
        price_from_in_usd: kind === "buy" ? "130" : "0.0001", price_to_in_usd: kind === "buy" ? "0.0001" : "130",
      },
    });
    const out = parseTrades({ data: [row("buy", "151"), row("sell", "0.001")] }, MINT);
    expect(out.available && out.trades.map((t) => [t.kind, t.tokenAmount])).toEqual([["buy", 1000]]);
  });
});

describe("weekly recap window", () => {
  it("is the last complete Monday-to-Monday week in UTC", () => {
    const w = lastFullWeek(new Date("2026-12-10T18:00:00Z"));
    expect([w.start.toISOString(), w.end.toISOString()]).toEqual(["2026-11-30T00:00:00.000Z", "2026-12-07T00:00:00.000Z"]);
  });
});
