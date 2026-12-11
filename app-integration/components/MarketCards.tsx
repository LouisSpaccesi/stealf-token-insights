import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { P, PIcons, PRadius, PText } from '@/src/design-system/p';
import { TokenAvatar } from '@/src/design-system/p/TokenRow';
import { useSafeRouter } from '@/src/lib/useSafeRouter';
import type { MarketToken } from '../api/insights';
import { useEffect } from 'react';
import { useAuth } from '@/src/features/onboarding/context/AuthContext';
import { loadRecapShown, rememberRecapShown } from '../api/recapSeen';
import { INSIGHTS_ENABLED, RECAP_PREVIEW_MONDAY } from '../flag';
import { useTrending, useWeeklyRecap } from '../hooks/useInsights';
import {
  isRecapDay,
  percent,
  shouldAutoOpenRecap,
  recapHeadline,
  safetyBadge,
  toneOf,
  weekLabel,
} from '../lib/recapView';

export const TONE_COLOR = { gain: P.gain, loss: P.loss, flat: P.ink2 } as const;
// A static function: the React Compiler mis-memoizes inline Pressable style render-props.
const PRESS = ({ pressed }: { pressed: boolean }) => ({
  opacity: pressed ? 0.8 : 1,
});
const BADGE_COLOR = { good: P.gain, warn: '#E0B15A', neutral: P.ink3 } as const;

function HomeCard({
  icon,
  title,
  subtitle,
  badge,
  onPress,
  style,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${subtitle}`}
        style={PRESS}
      >
        <View
          style={{
            minHeight: 64,
            paddingVertical: 12,
            paddingLeft: 16,
            paddingRight: 12,
            borderRadius: PRadius.md,
            backgroundColor: P.card,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: P.avatar,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <PText variant="bodyStrong">{title}</PText>
              {badge ? (
                <View
                  style={{
                    paddingHorizontal: 6,
                    paddingVertical: 1,
                    borderRadius: 6,
                    backgroundColor: `${P.gain}33`,
                  }}
                >
                  <PText variant="caption" style={{ color: P.gain }}>
                    {badge}
                  </PText>
                </View>
              ) : null}
            </View>
            <PText variant="caption" color="ink2" numberOfLines={1}>
              {subtitle}
            </PText>
          </View>
          <PIcons.chevronRight size={16} color={P.ink2} />
        </View>
      </Pressable>
    </View>
  );
}

/** Home: last week's recap, flagged "New" on Mondays. */
export function HomeRecapCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useSafeRouter();
  const q = useWeeklyRecap();
  if (!INSIGHTS_ENABLED || !q.data?.available) return null;
  const r = q.data;
  return (
    <HomeCard
      style={style}
      icon={<PIcons.clock size={18} color={P.silver} />}
      title="Your weekly recap"
      subtitle={`${weekLabel(r.weekStart, r.weekEnd)} · ${recapHeadline(r.weekChangeUsd)}`}
      badge={isRecapDay(new Date(), RECAP_PREVIEW_MONDAY) ? 'New' : undefined}
      onPress={() => router.push('/weekly-recap')}
    />
  );
}

/** Monday: opens the week's recap once on its own; the Home card keeps it one tap away after. */
export function RecapAutoOpen() {
  const router = useSafeRouter();
  const wallet = useAuth().user?.bankWallet ?? null;
  const q = useWeeklyRecap();
  const weekStart = q.data?.available ? q.data.weekStart : null;
  useEffect(() => {
    if (!INSIGHTS_ENABLED || !wallet || !weekStart) return;
    let cancelled = false;
    void loadRecapShown(wallet).then((shown) => {
      if (cancelled) return;
      if (
        !shouldAutoOpenRecap(weekStart, shown, new Date(), RECAP_PREVIEW_MONDAY)
      )
        return;
      void rememberRecapShown(wallet, weekStart);
      router.push('/weekly-recap');
    });
    return () => {
      cancelled = true;
    };
  }, [wallet, weekStart, router]);
  return null;
}

/** Home: what people trade on Solana today, CoinGecko-listed and safety-checked. */
export function HomePopularCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const router = useSafeRouter();
  const q = useTrending();
  if (!INSIGHTS_ENABLED || !q.data?.available || q.data.tokens.length === 0)
    return null;
  return (
    <HomeCard
      style={style}
      icon={<PIcons.earn size={18} color={P.silver} />}
      title="Popular on Solana today"
      subtitle={q.data.tokens
        .slice(0, 3)
        .map((t) => t.symbol)
        .join(' · ')}
      onPress={() => router.push('/popular')}
    />
  );
}

/** One token row with its move, used by the recap and the market lists. */
export function TokenMoveRow({
  token,
  safety,
  onPress,
}: {
  token: MarketToken;
  safety?: string;
  onPress?: () => void;
}) {
  const tone = toneOf(token.changePercent);
  const badge = safety ? safetyBadge(safety) : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${token.symbol}, ${percent(token.changePercent)}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
    >
      <TokenAvatar
        source={token.imageUrl ? { uri: token.imageUrl } : null}
        symbol={token.symbol}
        size={36}
      />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <PText variant="bodyStrong" numberOfLines={1}>
          {token.symbol}
        </PText>
        {badge ? (
          <PText variant="caption" style={{ color: BADGE_COLOR[badge.tone] }}>
            {badge.label}
          </PText>
        ) : (
          <PText variant="caption" color="ink2" numberOfLines={1}>
            {token.name}
          </PText>
        )}
      </View>
      <PText variant="bodyStrong" style={{ color: TONE_COLOR[tone] }}>
        {percent(token.changePercent)}
      </PText>
    </Pressable>
  );
}
