/** Token safety + PnL (CoinGecko). Off in store builds until decided; the hackathon demo build sets EXPO_PUBLIC_INSIGHTS=1. */
export const INSIGHTS_ENABLED = process.env.EXPO_PUBLIC_INSIGHTS === '1';
