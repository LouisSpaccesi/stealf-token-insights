import "dotenv/config";
import { configFromEnv } from "./coingecko";
import { getTokenSafety, getWalletPnl, SOLANA_ADDRESS } from "./insights";
import { signedUsd } from "./pnlView";

/** npm run check -- <token mint>        → safety check
 *  npm run check -- --pnl <wallet>      → wallet PnL */
const args = process.argv.slice(2);
const cfg = configFromEnv();

async function main() {
  if (args[0] === "--pnl") {
    const wallet = args[1] ?? "";
    if (!SOLANA_ADDRESS.test(wallet)) throw new Error("Usage: npm run check -- --pnl <wallet address>");
    const pnl = await getWalletPnl(wallet, cfg);
    if (!pnl.available) return console.log("PnL needs a CoinGecko Analyst key (or above).");
    console.log(`Unrealized ${signedUsd(pnl.unrealizedUsd)}   Realized ${signedUsd(pnl.realizedUsd)}`);
    for (const t of pnl.tokens.slice(0, 10)) {
      console.log(
        `  ${(t.symbol ?? t.mint.slice(0, 6)).padEnd(10)} unrealized ${signedUsd(t.unrealizedUsd ?? 0).padStart(12)}   realized ${signedUsd(t.realizedUsd ?? 0).padStart(12)}`,
      );
    }
    return;
  }
  const mint = args[0] ?? "";
  if (!SOLANA_ADDRESS.test(mint)) throw new Error("Usage: npm run check -- <token mint address>");
  const s = await getTokenSafety(mint, cfg);
  console.log(`${s.explanation.label}: ${s.explanation.summary}`);
  for (const line of s.explanation.details) console.log(`  - ${line}`);
  console.log("Powered by CoinGecko API");
}

main().catch((err) => {
  console.error((err as Error).message);
  process.exit(1);
});
