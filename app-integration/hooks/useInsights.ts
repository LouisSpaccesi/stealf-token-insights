import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/src/features/onboarding/context/AuthContext';
import {
  fetchMovers,
  fetchTrending,
  fetchWeeklyRecap,
  type Movers,
  type Trending,
  type WeeklyRecap,
  fetchTokenHolders,
  fetchTokenSafety,
  fetchTokenTrades,
  fetchWalletPnl,
  insightQueries,
  type TokenHolders,
  type TokenSafety,
  type TokenTrades,
  type WalletPnl,
} from '../api/insights';
import { INSIGHTS_ENABLED } from '../flag';

/** Safety verdict for one mint; the backend caches it 30 min for everyone. */
export function useTokenSafety(mint: string | null) {
  const { session } = useAuth();
  const token = session?.sessionToken;
  return useQuery<TokenSafety>({
    queryKey: insightQueries.safety(mint ?? ''),
    queryFn: () => fetchTokenSafety(token!, mint!),
    enabled: INSIGHTS_ENABLED && Boolean(token && mint),
    staleTime: 10 * 60_000,
    retry: 1,
  });
}

/** The caller's PnL; `{available:false}` once the CoinGecko plan is gone (the UI hides). */
export function useWalletPnl() {
  const { session, user } = useAuth();
  const token = session?.sessionToken;
  const wallet = user?.bankWallet ?? '';
  return useQuery<WalletPnl>({
    queryKey: insightQueries.pnl(wallet),
    queryFn: () => fetchWalletPnl(token!),
    enabled: INSIGHTS_ENABLED && Boolean(token && wallet),
    staleTime: 2 * 60_000,
    retry: 1,
  });
}

/** Top 10 holders; the backend caches them 10 min per mint. */
export function useTokenHolders(mint: string | null) {
  const { session } = useAuth();
  const token = session?.sessionToken;
  return useQuery<TokenHolders>({
    queryKey: insightQueries.holders(mint ?? ''),
    queryFn: () => fetchTokenHolders(token!, mint!),
    enabled: INSIGHTS_ENABLED && Boolean(token && mint),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/** Latest buys and sells, refreshed every 20 s while the token page is open. */
export function useTokenTrades(mint: string | null) {
  const { session } = useAuth();
  const token = session?.sessionToken;
  return useQuery<TokenTrades>({
    queryKey: insightQueries.trades(mint ?? ''),
    queryFn: () => fetchTokenTrades(token!, mint!),
    enabled: INSIGHTS_ENABLED && Boolean(token && mint),
    staleTime: 15_000,
    refetchInterval: 20_000,
    retry: 1,
  });
}

/** Solana tokens people trade most today, CoinGecko-listed, with a safety level. */
export function useTrending() {
  const { session } = useAuth();
  const token = session?.sessionToken;
  return useQuery<Trending>({
    queryKey: insightQueries.trending(),
    queryFn: () => fetchTrending(token!),
    enabled: INSIGHTS_ENABLED && Boolean(token),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/** The week's top and bottom 5 among the biggest Solana tokens. */
export function useMovers() {
  const { session } = useAuth();
  const token = session?.sessionToken;
  return useQuery<Movers>({
    queryKey: insightQueries.movers(),
    queryFn: () => fetchMovers(token!),
    enabled: INSIGHTS_ENABLED && Boolean(token),
    staleTime: 15 * 60_000,
    retry: 1,
  });
}

/** The caller's last full week, Monday to Monday. */
export function useWeeklyRecap() {
  const { session, user } = useAuth();
  const token = session?.sessionToken;
  const wallet = user?.bankWallet ?? '';
  return useQuery<WeeklyRecap>({
    queryKey: insightQueries.recap(wallet),
    queryFn: () => fetchWeeklyRecap(token!),
    enabled: INSIGHTS_ENABLED && Boolean(token && wallet),
    staleTime: 30 * 60_000,
    retry: 1,
  });
}
