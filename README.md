# Stealf Token Insights

**Know what you're buying, and what you've made.** Plain-language token checks, live market activity and a weekly wallet recap, built into [Stealf](https://stealf.xyz), a privacy-first Solana wallet, and powered by the CoinGecko API. Made for people who are new to crypto.

Long Tail hackathon (CoinGecko API × Superteam), **Consumer Apps** track.

- **Try it in the app (Android):** [stealf-insights-hackathon.apk](https://github.com/LouisSpaccesi/stealf-token-insights/releases/latest/download/stealf-insights-hackathon.apk), the real Stealf app on mainnet with every insight switched on and the Monday recap unlocked any day. It shares the Play Store package id, so uninstall Stealf from Google Play first if you have it.
- **Live app:** Stealf on [Google Play](https://play.google.com/store/apps/details?id=com.stealf.app) and [TestFlight](https://testflight.apple.com/join/TXbFmeER) (the store builds don't have the insights switched on yet)
- **Live web demo:** https://web-production-cb696b96.up.railway.app (or run it locally in two minutes, see [Run it](#run-it))
- **Demo video (2 min):** https://youtu.be/EsZK8y5nLkU

## The problem

Most people who lose money on Solana don't lose it to a hack. They swap into a token whose issuer can freeze their balance, a honeypot they can't sell, a pool with $6 of liquidity, or a coin that 10 wallets own. The data to spot this exists, spread across explorers and dashboards that a newcomer will never open.

Then, once they hold tokens, wallets show a balance but not the one number people actually ask: _am I up or down on this?_

## What we built

**1. Safety check, before every swap.** When you pick a token that Stealf doesn't list itself, the swap screen shows a one-line verdict in plain English, and the review sheet repeats it:

| Verdict | When |
| --- | --- |
| 🔴 **High risk** | The issuer can freeze your balance, or the token is flagged as a honeypot |
| 🟡 **Use caution** | The issuer can still mint, low trust score, very few holders, top 10 wallets hold over 50%, the creator holds over 20%, under $10K of liquidity, trading for less than 2 days, or sells outnumber buys 2 to 1 over 24 h |
| 🟢 **Low risk** | Data present and none of the above |
| ⚪ **Unknown** | CoinGecko has no data on the token yet |

The token page shows the full card: trust score, holders, top-10 share, liquidity, how long it has traded, 24 h buys and sells. No jargon: "The issuer can freeze your balance", not "freeze_authority: true".

Two rules keep it honest. Regulated stablecoins (EURC, PYUSD) keep a freeze authority by design, so on a token CoinGecko itself lists it is a caution, not a red alarm. And tokens Stealf lists in its own picker (SOL, USDC, USDT, USDG, STEALF) show "Listed by Stealf" without a lookup.

**2. Profit and loss.** The public balance screen shows unrealized and realized PnL for the whole wallet. Each token page adds a "Profit / loss" row: unrealized PnL, realized PnL and the average buy price. Balances can be hidden with one tap, and the PnL hides with them.

**3. Quick look, on every token page.** Four questions a beginner actually asks, answered in one sentence each, with a colored dot:

| Question | Answer, for example | From |
| --- | --- | --- |
| Is it safe? | "Be careful. Started trading less than 2 days ago." | token info + pools |
| What are people doing? | "More people are selling than buying right now." | buy vs sell volume of the latest trades |
| Who owns it? | "A few wallets own most of it, so the price can swing a lot." | top holders' share of supply |
| How am I doing? | "You're up $20.33 on what you hold." | wallet PnL |

Everything else is behind **See details**, one tap away: the full safety card, the **latest trades live** (buys and sells across every pool, refreshed every 20 s, each linked to Solscan) and the **top 10 holders** with their share of the supply.

**4. Weekly recap, every Monday.** On Monday the recap opens on its own, once; after that it stays on Home, one tap away. In plain words: how much the wallet went up or down last week, trades, what was sent and received, how each held token moved, and the **top 5 and bottom 5 of the week**, picked only among the 100 biggest Solana-native tokens (bridged copies like STRK or WLFI and stablecoins are left out).

**5. Popular on Solana today.** The tokens people trade most today, only CoinGecko-listed ones with at least $50K of liquidity, each with a safety badge; a token the check rates dangerous never makes the list.

## Screenshots

In the Stealf app: swap check on a 1-day-old token, its Quick look, live trades and top holders, the weekly recap, popular tokens today.

![Stealf app tour](docs/screenshots/app-tour.png)

| Web demo: Quick look, safety, live trades, top holders | Web demo: weekly recap, top/bottom 5, PnL |
| --- | --- |
| ![Token check](docs/screenshots/web-token.png) | ![Weekly recap](docs/screenshots/web-wallet.png) |

## How CoinGecko API is used

All calls are made server side with the key in the `x-cg-pro-api-key` header (onchain endpoints on `network = solana`):

| Endpoint | What we read | Used for |
| --- | --- | --- |
| `GET /onchain/networks/solana/tokens/{address}/info` | `gt_score`, `mint_authority`, `freeze_authority`, `is_honeypot`, `holders.count`, `holders.distribution_percentage.top_10`, `developer_holding_percentage`, `gt_verified`, `coingecko_coin_id` | The verdict and most of its reasons |
| `GET /onchain/networks/solana/tokens/{address}/pools` | `reserve_in_usd`, `pool_created_at`, `transactions.h24.buys/sells`, `volume_usd.h24` | Liquidity, token age, 24 h sell pressure |
| `GET /onchain/wallets/{address}/pnl?networks=solana` (Analyst) | `total_realized_pnl_usd`, `total_unrealized_pnl_usd`, `token_stats[]` | Wallet and per-token PnL, "How am I doing?" |
| `GET /onchain/networks/solana/tokens/{address}/top_holders` (Analyst) | `holders[].address/label/percentage/value` | Top holders, "Who owns it?" |
| `GET /onchain/networks/solana/tokens/{address}/trades` (Analyst) | `kind`, `volume_in_usd`, token amounts and prices, `block_timestamp`, `is_anomalous` | Live trades feed, "What are people doing?" |
| `GET /onchain/networks/solana/trending_pools?include=base_token` | pool liquidity, 24 h change, base token `coingecko_coin_id` | Popular on Solana today |
| `GET /coins/markets?category=solana-ecosystem&price_change_percentage=7d` + `GET /coins/list?include_platform=true` | market cap rank, 7 d change, platforms | Top 5 / bottom 5 of the week, Solana-native only |
| `GET /onchain/wallets/{address}/balances?networks=solana` (Analyst) | balances, prices, `coingecko_coin_id` | Weekly recap: what the wallet holds |
| `GET /onchain/networks/solana/wallets/{address}/trades` and `/transfers` with `from`/`to` (Analyst) | the week's trades and transfers | Weekly recap: activity |
| `GET /coins/{id}/history`, `GET /onchain/networks/solana/tokens/{address}/ohlcv/day` (Analyst) | price at the start and end of the week | Weekly recap: each token's move |

The data drives the product: every line of the verdict comes from these fields, and the rules are in one pure function ([`server/src/assess.ts`](server/src/assess.ts)) with tests. Results are cached per token (30 min) and per wallet (2 min), so a busy swap screen costs one call per token per half hour. Every screen that shows the data carries "Powered by CoinGecko API", linked as the [attribution guide](https://brand.coingecko.com/resources/attribution-guide) asks.

## How Solana is used

- **The product is a Solana wallet.** Stealf holds the user's Solana keys (Turnkey) and swaps through Jupiter. The safety check sits between "pick a token" and "sign the swap", where it can still stop a bad trade.
- **Solana-specific risks.** Mint and freeze authority are SPL token properties: they are what makes a Solana token risky in ways a price chart can't show.
- **Solana onchain data.** Pools, liquidity, trades and holders all come from Solana DEXes through CoinGecko's onchain API, and the PnL is computed from the wallet's Solana trades.
- **Wallet connection in the web demo.** "Connect Phantom" reads the connected Solana wallet's address and shows its PnL.

## What was built from 1 December

Stealf existed before the hackathon (a self-custodial Solana wallet with a private balance, swaps, card top-ups and gift cards). Everything below is new, built from 1 December 2026:

- the safety verdict engine and its rules (`assess.ts`), with liquidity, pool age and sell-pressure signals;
- the CoinGecko client, cache and routes: token safety, wallet PnL, top holders, latest trades, trending tokens, weekly movers and the weekly recap;
- in the Stealf app: the swap-screen notice and review-sheet row, the token page's Quick look with its details (safety card, live trades, top holders), the PnL row and balance-screen PnL card, the weekly recap with its Monday opening and Home card, the Popular screen, and the attribution;
- this standalone server, CLI and web demo, so judges can run the engine without the app.

Dated commit lists: [`docs/commits-app.txt`](docs/commits-app.txt) (Stealf app) and [`docs/commits-backend.txt`](docs/commits-backend.txt) (Stealf backend), all from 1 December 2026.

The Stealf app and backend themselves are closed source. [`app-integration/`](app-integration/) holds the React Native code of the feature as it ships in the app, plus the exact lines that wire it into the existing screens ([`stealf-app-wiring.diff`](app-integration/stealf-app-wiring.diff)).

## Run it

Requirements: Node 20 or later, a CoinGecko API key (the hackathon Analyst key; a free Demo key also works for the safety check and trending, not for PnL, holders, trades or the recap).

```bash
cd server
cp .env.example .env        # then set COINGECKO_API_KEY
npm install
npm start                   # http://localhost:8787
```

Open http://localhost:8787. The web demo has the same three parts as the app:

- **Check a token**: META loads first. Read the Quick look, then **See details** for the safety card, the live trades (refreshed every 20 s) and the top holders. Paste any new pump.fun mint to see a caution.
- **Popular today**: tokens people trade most on Solana today, with safety badges; click one to check it.
- **My wallet**: **Connect Phantom**, paste any address, or try toly's wallet (Solana co-founder), to see the weekly recap (activity, each token's move, top 5 / bottom 5 of the week) and the PnL.

From the terminal:

```bash
npm run check -- METAwkXcqyXKy1AtsSgJ8JiUHwGCafnZL38n3vYmeta      # safety check
npm run check -- --pnl DkWyPddS42yfpWWf3sbHffATcv1HKSvBtYxFmkgvvS8g # wallet PnL
npm test                                                           # verdict, client and PnL tests
```

API:

```
GET /api/tokens/:mint/safety     → { level, flags, score, holders, top10Percent, liquidityUsd, firstPoolAt, buys24h, sells24h, …, explanation: { label, summary, details } }
GET /api/wallets/:address/pnl    → { available, realizedUsd, unrealizedUsd, tokens: [{ mint, symbol, realizedUsd, unrealizedUsd, averageBuyUsd, … }] }
GET /api/tokens/:mint/holders    → { available, holders: [{ rank, address, label, percentage, valueUsd }] }
GET /api/tokens/:mint/trades     → { available, trades: [{ kind, volumeUsd, tokenAmount, priceUsd, at, txHash, trader, dex }] }
GET /api/market/trending         → { available, tokens: [{ mint, symbol, name, priceUsd, changePercent, liquidityUsd, safety }] }
GET /api/market/movers           → { available, top: [...5], bottom: [...5], universe }
GET /api/wallets/:address/weekly-recap → { available, weekStart, weekEnd, valueUsd, weekChangeUsd, trades, sent, received, tokens, movers }
```

## Repository

```
server/            Express + TypeScript: CoinGecko client, verdict engine, PnL, holders, trades, market, recap, web demo, CLI, tests
app-integration/   The feature's React Native code as it ships in Stealf, and its wiring diff
docs/screenshots/  Screenshots used above
```

The API key never leaves the server: it is read from `.env` (git-ignored) and sent as a header. `.env.example` holds no real key.

## License

MIT
