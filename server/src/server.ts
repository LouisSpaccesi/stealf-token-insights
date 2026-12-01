import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configFromEnv } from "./coingecko";
import { getTokenSafety, getWalletPnl, SOLANA_ADDRESS, UpstreamUnavailable } from "./insights";

const cfg = configFromEnv();
const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));

app.get("/api/tokens/:mint/safety", async (req, res) => {
  const mint = req.params.mint.trim();
  if (!SOLANA_ADDRESS.test(mint)) return res.status(400).json({ error: "Not a Solana token address" });
  try {
    return res.json(await getTokenSafety(mint, cfg));
  } catch (err) {
    if (err instanceof UpstreamUnavailable) return res.status(503).json({ error: "CoinGecko API unavailable, try again" });
    throw err;
  }
});

app.get("/api/wallets/:address/pnl", async (req, res) => {
  const address = req.params.address.trim();
  if (!SOLANA_ADDRESS.test(address)) return res.status(400).json({ error: "Not a Solana wallet address" });
  try {
    return res.json(await getWalletPnl(address, cfg));
  } catch (err) {
    if (err instanceof UpstreamUnavailable) return res.status(503).json({ error: "CoinGecko API unavailable, try again" });
    throw err;
  }
});

app.use(express.static(path.join(here, "..", "public")));

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => {
  console.log(`Stealf token insights on http://localhost:${port}`);
});
