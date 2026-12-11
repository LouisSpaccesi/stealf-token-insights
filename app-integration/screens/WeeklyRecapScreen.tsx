import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { P, PText } from '@/src/design-system/p';
import { PNavHeader } from '@/src/design-system/p/PNavHeader';
import { useSafeRouter } from '@/src/lib/useSafeRouter';
import { CoinGeckoAttribution } from '../components/TokenInsights';
import { TONE_COLOR, TokenMoveRow } from '../components/MarketCards';
import { useWeeklyRecap } from '../hooks/useInsights';
import {
  percent,
  recapHeadline,
  toneOf,
  tradesLine,
  usd,
  weekLabel,
} from '../lib/recapView';

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        padding: 16,
        borderRadius: 20,
        backgroundColor: P.card,
        gap: 14,
      }}
    >
      <PText variant="bodyStrong">{title}</PText>
      {children}
    </View>
  );
}

function Line({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View
      style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}
    >
      <PText variant="caption" color="ink2">
        {label}
      </PText>
      <PText variant="caption" style={color ? { color } : undefined}>
        {value}
      </PText>
    </View>
  );
}

/** Last week in the wallet, in plain words: value, activity, each token, and the market's best and worst. */
export function WeeklyRecapScreen() {
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();
  const q = useWeeklyRecap();
  const r = q.data?.available ? q.data : null;
  return (
    <View style={{ flex: 1, backgroundColor: P.bg }}>
      <View style={{ paddingTop: insets.top + 6 }}>
        <PNavHeader
          title="Weekly recap"
          subtitle={r ? weekLabel(r.weekStart, r.weekEnd) : undefined}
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
        {!r ? (
          <PText variant="caption" color="ink2" align="center">
            {q.isPending
              ? 'Preparing your recap…'
              : 'Your recap is not available right now.'}
          </PText>
        ) : (
          <>
            <View style={{ gap: 6, paddingVertical: 8 }}>
              <PText variant="title">{recapHeadline(r.weekChangeUsd)}</PText>
              <PText variant="caption" color="ink2">
                Your wallet is worth {usd(r.valueUsd)} today.
              </PText>
            </View>

            <Section title="Your activity">
              <Line
                label="Trades"
                value={`${tradesLine(r.trades.buys, r.trades.sells)}`}
              />
              {r.trades.buys ? (
                <Line label="Bought" value={usd(r.trades.boughtUsd)} />
              ) : null}
              {r.trades.sells ? (
                <Line label="Sold" value={usd(r.trades.soldUsd)} />
              ) : null}
              <Line
                label="Sent"
                value={
                  r.sent.count
                    ? `${usd(r.sent.valueUsd)} · ${r.sent.count}×`
                    : 'Nothing sent'
                }
              />
              <Line
                label="Received"
                value={
                  r.received.count
                    ? `${usd(r.received.valueUsd)} · ${r.received.count}×`
                    : 'Nothing received'
                }
              />
            </Section>

            {r.tokens.length ? (
              <Section title="Your tokens last week">
                {r.tokens.map((t) => {
                  const tone = toneOf(t.weekChangeUsd);
                  return (
                    <View
                      key={t.mint}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <PText variant="bodyStrong">{t.symbol}</PText>
                        <PText variant="caption" color="ink2">
                          {usd(t.valueUsd)} held
                        </PText>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 2 }}>
                        <PText
                          variant="bodyStrong"
                          style={{ color: TONE_COLOR[tone] }}
                        >
                          {t.weekChangeUsd === null
                            ? '—'
                            : usd(t.weekChangeUsd, true)}
                        </PText>
                        <PText variant="caption" color="ink3">
                          {percent(t.weekChangePercent)}
                        </PText>
                      </View>
                    </View>
                  );
                })}
              </Section>
            ) : null}

            {r.movers.available ? (
              <>
                <Section title="Top 5 of the week">
                  <PText variant="caption" color="ink2">
                    The biggest gains among the {r.movers.universe} largest
                    Solana tokens.
                  </PText>
                  {r.movers.top.map((t) => (
                    <TokenMoveRow
                      key={t.mint}
                      token={t}
                      onPress={() => router.push(`/token/${t.mint}`)}
                    />
                  ))}
                </Section>
                <Section title="Bottom 5 of the week">
                  <PText variant="caption" color="ink2">
                    The biggest drops among the same tokens.
                  </PText>
                  {r.movers.bottom.map((t) => (
                    <TokenMoveRow
                      key={t.mint}
                      token={t}
                      onPress={() => router.push(`/token/${t.mint}`)}
                    />
                  ))}
                </Section>
              </>
            ) : null}
            <View style={{ alignItems: 'center', paddingTop: 4 }}>
              <CoinGeckoAttribution />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
