import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { openExternal } from '@/src/lib/openExternal';
import { P, PIcons, PText } from '@/src/design-system/p';
import { INSIGHTS_ENABLED } from '../flag';
import { useTokenSafety, useWalletPnl } from '../hooks/useInsights';
import { tokenPnlRow, walletPnlSummary, type PnlTone } from '../lib/pnlView';
import { safetyView, type SafetyTone } from '../lib/safetyView';

const SAFETY_COLOR: Record<SafetyTone, string> = {
  good: P.gain,
  neutral: P.ink2,
  warn: '#E0B15A',
  bad: P.loss,
};
const PNL_COLOR: Record<PnlTone, string> = {
  gain: P.gain,
  loss: P.loss,
  flat: P.ink2,
};

const ATTRIBUTION_URL =
  'https://www.coingecko.com/en/api/?utm_source=stealf&utm_medium=referral';

/** Required by CoinGecko's attribution guide, next to the data. */
export function CoinGeckoAttribution({ slop = 8 }: { slop?: number }) {
  return (
    <Pressable
      onPress={() => void openExternal(ATTRIBUTION_URL)}
      accessibilityRole="link"
      hitSlop={slop}
    >
      <PText variant="caption" color="ink3">
        Powered by CoinGecko API
      </PText>
    </Pressable>
  );
}

function Dot({ color }: { color: string }) {
  return (
    <View
      style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }}
    />
  );
}

/** Token page: the safety verdict and its reasons, data from CoinGecko. */
export function TokenSafetySection({ mint }: { mint: string }) {
  const safety = useTokenSafety(INSIGHTS_ENABLED ? mint : null);
  if (!INSIGHTS_ENABLED || !safety.data) return null;
  const view = safetyView(safety.data);
  const color = SAFETY_COLOR[view.tone];
  return (
    <View
      style={{
        marginTop: 16,
        padding: 16,
        borderRadius: 20,
        backgroundColor: P.card,
        gap: 10,
      }}
      accessibilityLabel={`Safety check: ${view.label}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <PText variant="body" style={{ flex: 1 }}>
          Safety check
        </PText>
        <Dot color={color} />
        <PText variant="caption" style={{ color }}>
          {view.label}
        </PText>
      </View>
      {view.details.map((line) => (
        <PText key={line} variant="caption" color="ink2">
          {line}
        </PText>
      ))}
      <CoinGeckoAttribution />
    </View>
  );
}

/** Token page: what this token made or lost for the wallet. */
export function TokenPnlSection({
  mint,
  hidden,
}: {
  mint: string;
  hidden: boolean;
}) {
  const pnl = useWalletPnl();
  const row = tokenPnlRow(pnl.data, mint);
  if (!INSIGHTS_ENABLED || !row) return null;
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: P.hairline,
        paddingVertical: 14,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <PText variant="body">Profit / loss</PText>
        <PText variant="caption" color="ink2" numberOfLines={1}>
          {hidden ? 'Hidden' : `${row.sub} · via CoinGecko`}
        </PText>
      </View>
      <PText variant="body" style={{ color: PNL_COLOR[row.tone] }}>
        {hidden ? '••••' : row.value}
      </PText>
    </View>
  );
}

/** Balance screen: unrealized and realized PnL across the wallet. */
export function WalletPnlCard({ hidden }: { hidden: boolean }) {
  const pnl = useWalletPnl();
  const sum = walletPnlSummary(pnl.data);
  if (!INSIGHTS_ENABLED || !sum) return null;
  return (
    <View
      style={{
        marginTop: 12,
        padding: 16,
        borderRadius: 20,
        backgroundColor: P.card,
        gap: 12,
      }}
    >
      <PText variant="body">Profit and loss</PText>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <PText variant="caption" color="ink2">
            On what you hold
          </PText>
          <PText variant="body" style={{ color: PNL_COLOR[sum.tone] }}>
            {hidden ? '••••' : sum.unrealized}
          </PText>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <PText variant="caption" color="ink2">
            On what you sold
          </PText>
          <PText variant="body">{hidden ? '••••' : sum.realized}</PText>
        </View>
      </View>
      <CoinGeckoAttribution />
    </View>
  );
}

/** Swap screen: one quiet line on the riskier unlisted token, tapping through to its full card; `fallback` shows until the verdict lands. */
export function SwapSafetyNotice({
  mint,
  unverified,
  fallback,
  onOpen,
}: {
  mint: string | null;
  unverified: boolean;
  fallback: ReactNode;
  onOpen: () => void;
}) {
  const safety = useTokenSafety(INSIGHTS_ENABLED ? mint : null);
  if (!INSIGHTS_ENABLED || !safety.data || safety.data.level === 'trusted')
    return <>{fallback}</>;
  const view = safetyView(safety.data);
  return (
    <View style={{ marginTop: 6, alignItems: 'center', gap: 10 }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Safety check: ${view.label}, ${view.headline}. Open details`}
        hitSlop={{ top: 10, bottom: 4, left: 12, right: 12 }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <Dot color={SAFETY_COLOR[view.tone]} />
        <PText variant="caption" color="ink" numberOfLines={1}>
          {`${view.label}: ${view.headline}`}
        </PText>
        <PIcons.chevronRight size={12} color={P.ink2} />
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {unverified ? (
          <PText variant="caption" color="ink3">
            Not verified by Jupiter ·{' '}
          </PText>
        ) : null}
        <CoinGeckoAttribution slop={0} />
      </View>
    </View>
  );
}

/** Review sheet row for the same verdict, or null. */
export function useSwapSafetyRow(
  mint: string | null,
): { label: string; value: string; sub?: string } | null {
  const safety = useTokenSafety(INSIGHTS_ENABLED ? mint : null);
  if (!INSIGHTS_ENABLED || !safety.data || safety.data.level === 'trusted')
    return null;
  const view = safetyView(safety.data);
  return {
    label: 'Safety check',
    value: view.label,
    sub: view.details[0],
  };
}
