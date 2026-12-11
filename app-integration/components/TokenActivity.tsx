import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { openExternal } from '@/src/lib/openExternal';
import { P, PText } from '@/src/design-system/p';
import { INSIGHTS_ENABLED } from '../flag';
import {
  useTokenHolders,
  useTokenSafety,
  useTokenTrades,
  useWalletPnl,
} from '../hooks/useInsights';
import { quickLook } from '../lib/quickLook';
import {
  compactAmount,
  compactUsd,
  holderShare,
  holdersSummary,
  shortAddress,
  timeAgo,
  tradesSummary,
} from '../lib/activityView';
import { CoinGeckoAttribution } from './TokenInsights';

const BUY = P.gain;
const SELL = P.loss;

function Card({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        marginTop: 16,
        padding: 16,
        borderRadius: 20,
        backgroundColor: P.card,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <PText variant="body" style={{ flex: 1 }}>
          {title}
        </PText>
        {aside}
      </View>
      {children}
      <CoinGeckoAttribution />
    </View>
  );
}

/** Token page: the 10 biggest wallets and their share of the supply, from CoinGecko. */
export function TokenHoldersSection({ mint }: { mint: string }) {
  const q = useTokenHolders(INSIGHTS_ENABLED ? mint : null);
  if (!INSIGHTS_ENABLED || !q.data?.available || q.data.holders.length === 0)
    return null;
  const { holders } = q.data;
  const top = Math.max(...holders.map((h) => h.percentage), 1);
  const summary = holdersSummary(holders.map((h) => h.percentage));
  return (
    <Card title="Top holders">
      {summary ? (
        <PText variant="caption" color="ink2">
          {summary}
        </PText>
      ) : null}
      {holders.map((h) => (
        <Pressable
          key={h.address}
          onPress={() =>
            void openExternal(`https://solscan.io/account/${h.address}`)
          }
          accessibilityRole="link"
          accessibilityLabel={`Holder ${h.rank}, ${holderShare(h.percentage)} of supply`}
          style={{ gap: 6 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <PText variant="caption" color="ink3" style={{ width: 22 }}>
              {h.rank}
            </PText>
            <PText variant="caption" style={{ flex: 1 }} numberOfLines={1}>
              {h.label ?? shortAddress(h.address)}
            </PText>
            <PText variant="caption" color="ink2">
              {holderShare(h.percentage)}
            </PText>
          </View>
          <View
            style={{
              marginLeft: 32,
              height: 3,
              borderRadius: 2,
              backgroundColor: P.avatar,
            }}
          >
            <View
              style={{
                width: `${(h.percentage / top) * 100}%`,
                height: 3,
                borderRadius: 2,
                backgroundColor: P.ink2,
              }}
            />
          </View>
        </Pressable>
      ))}
    </Card>
  );
}

/** Token page: the latest buys and sells across every pool, refreshed every 20 s. */
export function TokenTradesSection({
  mint,
  symbol,
}: {
  mint: string;
  symbol: string;
}) {
  const q = useTokenTrades(INSIGHTS_ENABLED ? mint : null);
  if (!INSIGHTS_ENABLED || !q.data?.available || q.data.trades.length === 0)
    return null;
  const { trades } = q.data;
  const now = Date.now();
  const summary = tradesSummary(trades);
  return (
    <Card
      title="Latest trades"
      aside={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: BUY,
            }}
          />
          <PText variant="caption" color="ink2">
            Live
          </PText>
        </View>
      }
    >
      {summary ? (
        <PText variant="caption" color="ink2">
          {summary}
        </PText>
      ) : null}
      {trades.slice(0, 10).map((t) => {
        const color = t.kind === 'buy' ? BUY : SELL;
        return (
          <Pressable
            key={t.txHash}
            onPress={() =>
              void openExternal(`https://solscan.io/tx/${t.txHash}`)
            }
            accessibilityRole="link"
            accessibilityLabel={`${t.kind} of ${compactUsd(t.volumeUsd)}, ${timeAgo(t.at, now)} ago`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
          >
            <View
              style={{
                width: 44,
                paddingVertical: 3,
                borderRadius: 8,
                alignItems: 'center',
                backgroundColor: `${color}22`,
              }}
            >
              <PText variant="caption" style={{ color }}>
                {t.kind === 'buy' ? 'Buy' : 'Sell'}
              </PText>
            </View>
            <PText variant="caption" style={{ flex: 1 }} numberOfLines={1}>
              {compactAmount(t.tokenAmount)} {symbol}
            </PText>
            <PText variant="caption">{compactUsd(t.volumeUsd)}</PText>
            <PText
              variant="caption"
              color="ink3"
              style={{ width: 36, textAlign: 'right' }}
            >
              {timeAgo(t.at, now)}
            </PText>
          </Pressable>
        );
      })}
    </Card>
  );
}

const QUICK_COLOR = {
  good: P.gain,
  neutral: P.ink2,
  warn: '#E0B15A',
  bad: P.loss,
} as const;

/** Token page, first thing a beginner reads: four plain answers, details one tap away. */
export function TokenQuickLook({
  mint,
  details,
}: {
  mint: string;
  details: React.ReactNode;
}) {
  const live = INSIGHTS_ENABLED ? mint : null;
  const safety = useTokenSafety(live);
  const trades = useTokenTrades(live);
  const holders = useTokenHolders(live);
  const pnl = useWalletPnl();
  const [open, setOpen] = useState(false);
  if (!INSIGHTS_ENABLED) return null;
  const lines = quickLook({
    mint,
    safety: safety.data,
    trades: trades.data,
    holders: holders.data,
    pnl: pnl.data,
  });
  if (lines.length === 0) return null;
  return (
    <>
      <View
        style={{
          marginTop: 16,
          padding: 16,
          borderRadius: 20,
          backgroundColor: P.card,
          gap: 14,
        }}
      >
        <PText variant="body">Quick look</PText>
        {lines.map((l) => (
          <View
            key={l.key}
            style={{ flexDirection: 'row', gap: 12 }}
            accessibilityLabel={`${l.question} ${l.answer}`}
          >
            <View
              style={{
                marginTop: 6,
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: QUICK_COLOR[l.tone],
              }}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <PText variant="caption" color="ink3">
                {l.question}
              </PText>
              <PText variant="caption">{l.answer}</PText>
            </View>
          </View>
        ))}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <CoinGeckoAttribution />
          <Pressable
            onPress={() => setOpen((v) => !v)}
            accessibilityRole="button"
            hitSlop={8}
          >
            <PText variant="caption" color="ink2">
              {open ? 'Hide details' : 'See details'}
            </PText>
          </Pressable>
        </View>
      </View>
      {open ? details : null}
    </>
  );
}
