/** Token safety + PnL (CoinGecko). Off in store builds until decided; the hackathon demo build sets EXPO_PUBLIC_INSIGHTS=1. */
export const INSIGHTS_ENABLED = process.env.EXPO_PUBLIC_INSIGHTS === '1';

/** Demo builds only: every day behaves like Monday, so the recap opens on launch. */
export const RECAP_PREVIEW_MONDAY =
  process.env.EXPO_PUBLIC_RECAP_MONDAY === '1';
