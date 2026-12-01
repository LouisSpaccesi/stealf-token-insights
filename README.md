# Stealf Token Insights

**Know what you're buying, and what you've made.** A pre-swap token safety check and a wallet PnL view, built into [Stealf](https://stealf.xyz), a privacy-first Solana wallet, and powered by the CoinGecko API.

Long Tail hackathon (CoinGecko API × Superteam), **Consumer Apps** track.

- **Live app:** Stealf on [Google Play](https://play.google.com/store/apps/details?id=com.stealf.app) and [TestFlight](https://testflight.apple.com/join/TXbFmeER) (the hackathon build with the feature switched on is shown in the video)
- **Web demo of the same engine:** run it locally in two minutes, see [Run it](#run-it)
- **Demo video (3 min):** _link added at submission_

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

## Screenshots

| Safety check: established token | Safety check: brand-new token |
| --- | --- |
| ![Low risk verdict](docs/screenshots/web-token-low-risk.png) | ![Use caution verdict](docs/screenshots/web-token-caution.png) |

| Wallet PnL | In the Stealf app |
| --- | --- |
| ![Wallet PnL](docs/screenshots/web-wallet-pnl.png) | _app screenshots added at submission_ |

## How CoinGecko API is used

Three onchain endpoints, all on Solana (`network = solana`), called from the server with the key in the `x-cg-pro-api-key` header:

| Endpoint | What we read | Used for |
| --- | --- | --- |
| `GET /onchain/networks/solana/tokens/{address}/info` | `gt_score`, `mint_authority`, `freeze_authority`, `is_honeypot`, `holders.count`, `holders.distribution_percentage.top_10`, `developer_holding_percentage`, `gt_verified`, `coingecko_coin_id` | The verdict and most of its reasons |
| `GET /onchain/networks/solana/tokens/{address}/pools` | `reserve_in_usd`, `pool_created_at`, `transactions.h24.buys/sells`, `volume_usd.h24` | Liquidity, token age, 24 h sell pressure |
| `GET /onchain/wallets/{address}/pnl?networks=solana` (Analyst plan) | `total_realized_pnl_usd`, `total_unrealized_pnl_usd`, `token_stats[]` | Wallet and per-token PnL |

The data drives the product: every line of the verdict comes from these fields, and the rules are in one pure function ([`server/src/assess.ts`](server/src/assess.ts)) with tests. Results are cached per token (30 min) and per wallet (2 min), so a busy swap screen costs one call per token per half hour. Every screen that shows the data carries "Powered by CoinGecko API", linked as the [attribution guide](https://brand.coingecko.com/resources/attribution-guide) asks.

## How Solana is used

- **The product is a Solana wallet.** Stealf holds the user's Solana keys (Turnkey) and swaps through Jupiter. The safety check sits between "pick a token" and "sign the swap", where it can still stop a bad trade.
- **Solana-specific risks.** Mint and freeze authority are SPL token properties: they are what makes a Solana token risky in ways a price chart can't show.
- **Solana onchain data.** Pools, liquidity, trades and holders all come from Solana DEXes through CoinGecko's onchain API, and the PnL is computed from the wallet's Solana trades.
- **Wallet connection in the web demo.** "Connect Phantom" reads the connected Solana wallet's address and shows its PnL.

## What was built from 1 December

Stealf existed before the hackathon (a self-custodial Solana wallet with a private balance, swaps, card top-ups and gift cards). Everything below is new, built from 1 December 2026:

- the safety verdict engine and its rules (`assess.ts`), with liquidity, pool age and sell-pressure signals;
- the CoinGecko onchain client, cache and the two API routes (`/api/tokens/:mint/safety`, `/api/wallet/pnl`);
- in the Stealf app: the swap-screen notice and review-sheet row, the token-page safety card and PnL row, the balance-screen PnL card, and the attribution;
- this standalone server, CLI and web demo, so judges can run the engine without the app.

The Stealf app and backend themselves are closed source. [`app-integration/`](app-integration/) holds the React Native code of the feature as it ships in the app, plus the exact lines that wire it into the existing screens ([`stealf-app-wiring.diff`](app-integration/stealf-app-wiring.diff)).

## Run it

Requirements: Node 20 or later, a CoinGecko API key (the hackathon Analyst key; a free Demo key also works for the safety check, not for PnL).

```bash
cd server
cp .env.example .env        # then set COINGECKO_API_KEY
npm install
npm start                   # http://localhost:8787
```

Open http://localhost:8787, click **META** to see a low-risk verdict, paste any new pump.fun mint to see a caution, and paste a wallet address (or **Connect Phantom**) to see its PnL.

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
```

## Repository

```
server/            Express + TypeScript: CoinGecko client, verdict engine, PnL, web demo, CLI, tests
app-integration/   The feature's React Native code as it ships in Stealf, and its wiring diff
docs/screenshots/  Screenshots used above
```

The API key never leaves the server: it is read from `.env` (git-ignored) and sent as a header. `.env.example` holds no real key.

## License

MIT
