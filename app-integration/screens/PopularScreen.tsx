import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { P, PText } from '@/src/design-system/p';
import { PNavHeader } from '@/src/design-system/p/PNavHeader';
import { useSafeRouter } from '@/src/lib/useSafeRouter';
import { CoinGeckoAttribution } from '../components/TokenInsights';
import { TokenMoveRow } from '../components/MarketCards';
import { useTrending } from '../hooks/useInsights';

/** Tokens people trade most on Solana today: CoinGecko-listed, liquid, safety-checked. */
export function PopularScreen() {
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();
  const q = useTrending();
  const tokens = q.data?.available ? q.data.tokens : [];
  return (
    <View style={{ flex: 1, backgroundColor: P.bg }}>
      <View style={{ paddingTop: insets.top + 6 }}>
        <PNavHeader
          title="Popular on Solana"
          subtitle="Today"
          onBack={() => router.back()}
          backIcon="close"
        />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: insets.bottom + 24,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}
      >
        <PText variant="caption" color="ink2">
          The tokens people trade the most on Solana today. Only tokens listed
          on CoinGecko with real liquidity, each with a safety check. Popular
          does not mean safe to buy: always check before you swap.
        </PText>
        {tokens.length === 0 ? (
          <PText variant="caption" color="ink2" align="center">
            {q.isPending ? 'Loading…' : 'Nothing to show right now.'}
          </PText>
        ) : (
          <View
            style={{
              padding: 16,
              borderRadius: 20,
              backgroundColor: P.card,
              gap: 16,
            }}
          >
            {tokens.map((t) => (
              <TokenMoveRow
                key={t.mint}
                token={t}
                safety={t.safety}
                onPress={() => router.push(`/token/${t.mint}`)}
              />
            ))}
          </View>
        )}
        <View style={{ alignItems: 'center', paddingTop: 4 }}>
          <CoinGeckoAttribution />
        </View>
      </ScrollView>
    </View>
  );
}
