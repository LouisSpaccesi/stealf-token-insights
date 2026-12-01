# App integration

The token safety and PnL feature as it ships in the Stealf app (React Native, Expo). It follows the app's layers: `api/` (fetch + Zod parse), `hooks/` (React Query), `components/` (UI), `lib/` (pure view logic, unit-tested in the app repo).

These files import Stealf's design system and auth context, so they do not build on their own: they are here to show exactly what was added to the app. `stealf-app-wiring.diff` is the full set of lines added to the existing swap, token and balance screens.

The app calls the Stealf backend, never CoinGecko directly: the API key stays on the server.
