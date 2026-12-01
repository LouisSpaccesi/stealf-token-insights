import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/src/features/onboarding/context/AuthContext';
import {
  fetchTokenSafety,
  fetchWalletPnl,
  insightQueries,
  type TokenSafety,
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
