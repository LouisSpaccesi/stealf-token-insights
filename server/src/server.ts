import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configFromEnv } from "./coingecko";
import { getTokenSafety, getWalletPnl, SOLANA_ADDRESS, UpstreamUnavailable } from "./insights";
import { getTokenHolders, getTokenOverview, getTokenTrades } from "./activity";
import { getMovers, getTrending, getWeeklyRecap, initMarket } from "./market";
import { TtlCache } from "./cache";

const cfg = configFromEnv();
initMarket(cfg);
const app = express();
app.set("trust proxy", 1);

// A hosted demo shares one CoinGecko key: 60 API calls a minute per visitor is plenty for a person, not for a scraper.
const hits = new Map<string, { n: number; reset: number }>();
app.use("/api", (req, res, next) => {
  const ip = req.ip ?? "unknown";
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) hits.set(ip, { n: 1, reset: now + 60_000 });
  else if (++h.n > 60) return res.status(429).json({ error: "Too many requests, wait a minute" });
  if (hits.size > 10_000) hits.clear();
  next();
});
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


const ACTIVITY_TTL = { holders: 10 * 60_000, trades: 20_000, overview: 5 * 60_000 } as const;
const activityCache = new TtlCache<unknown>();
for (const [name, get] of [["holders", getTokenHolders], ["trades", getTokenTrades], ["overview", getTokenOverview]] as const) {
  app.get(`/api/tokens/:mint/${name}`, async (req, res) => {
    const mint = req.params.mint.trim();
    if (!SOLANA_ADDRESS.test(mint)) return res.status(400).json({ error: "Not a Solana token address" });
    try {
      const key = `${name}:${mint}`;
      const hit = activityCache.get(key);
      if (hit) return res.json(hit);
      const value = await get(mint, cfg);
      activityCache.set(key, value, ACTIVITY_TTL[name]);
      return res.json(value);
    } catch (err) {
      if (err instanceof UpstreamUnavailable) return res.status(503).json({ error: "CoinGecko API unavailable, try again" });
      throw err;
    }
  });
}

const unavailable = (res: express.Response) => res.status(503).json({ error: "CoinGecko API unavailable, try again" });
app.get("/api/market/trending", async (_req, res) => getTrending().then((v) => res.json(v), () => unavailable(res)));
app.get("/api/market/movers", async (_req, res) => getMovers().then((v) => res.json(v), () => unavailable(res)));
app.get("/api/wallets/:address/weekly-recap", async (req, res) => {
  const address = req.params.address.trim();
  if (!SOLANA_ADDRESS.test(address)) return res.status(400).json({ error: "Not a Solana wallet address" });
  return getWeeklyRecap(address).then((v) => res.json(v), () => unavailable(res));
});

app.use(express.static(path.join(here, "..", "public")));

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => {
  console.log(`Stealf token insights on http://localhost:${port}`);
});
