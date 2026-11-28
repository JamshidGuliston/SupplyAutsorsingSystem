import React, { useEffect, useState } from 'react';
import { RefreshControl, View, StyleSheet } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { HeroScreen } from '../components/HeroScreen';
import { Hero } from '../components/Hero';
import { AppText } from '../components/AppText';
import { Pill } from '../components/Pill';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Banner } from '../components/Banner';
import { Skeleton } from '../components/Skeleton';
import { Segmented, SegmentedOption } from '../components/Segmented';
import { MenuDayView } from '../components/menu/MenuDayView';
import { LoadFailed } from '../components/childrenCount/LoadFailed';
import { ClockIcon } from '../components/icons/ClockIcon';
import { MenuIcon } from '../components/icons/MenuIcon';
import { useMenu, MENU_KEY, MenuResponse } from '../api/menu';
import { userFacingError } from '../api/errors';
import {
  isMenuHiddenNow,
  msUntilMenuVisible,
  relDayLabel,
  applyStaleGuard,
  menuLayout,
} from '../lib/menuView';
import { tashkentDateKey, tashkentHHMM } from '../lib/uzTime';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

type Tab = 'actual' | 'estimate';

// Oyna tugagandan biroz keyin so'raymiz — server soati bir oz orqada bo'lsa ham menyu ochiq bo'lsin.
const WINDOW_END_SLACK_MS = 1000;

// "Menyu" tabi (spets §7, maket 01-menyu.html): bugungi haqiqiy va keyingi ish kuni taxminiy menyusi.
export function MenuScreen() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch, dataUpdatedAt } = useMenu();
  const [tab, setTab] = useState<Tab | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Oyna tugaganda qayta chizish uchun: `now` har chizishda yangidan olinadi.
  const [, setTick] = useState(0);

  const now = new Date();
  const msLeft = msUntilMenuVisible(now);

  // Ertalabki oyna (06:00–09:30) tugaganda ekranni qayta chizamiz va menyuni qayta so'raymiz.
  // Taymer har chizishda va ekran yopilganda tozalanadi.
  useEffect(() => {
    if (msLeft === null) return undefined;
    const t = setTimeout(() => {
      setTick((n) => n + 1);
      qc.invalidateQueries({ queryKey: MENU_KEY });
    }, msLeft + WINDOW_END_SLACK_MS);
    return () => clearTimeout(t);
  }, [msLeft, qc]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: MENU_KEY });
    } finally {
      setRefreshing(false);
    }
  }, [qc]);

  const today = tashkentDateKey(now);
  // Eski kesh himoyasi: kun o'zgargan bo'lsa kechagi haqiqiy menyu (va kechagi "yashirin") tashlanadi.
  const guarded = data ? applyStaleGuard(data, today) : undefined;
  // Ertalabki oyna boshqa barcha holatlardan ustun (kesh bo'lsa ham).
  const hidden = Boolean(guarded?.hidden) || isMenuHiddenNow(now);

  return (
    <HeroScreen
      hero={<MenuHero kindgarden={data?.kindgarden.name} />}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.brand]} />
      }
    >
      {hidden ? (
        <StateCard
          tone="warn"
          title="Menyular tayyorlanmoqda"
          body="Bolalar soni aniqlangach, 09:30 dan keyin bugungi haqiqiy va keyingi ish kuni taxminiy menyusi shu yerda chiqadi."
          testID="menu-hidden"
        />
      ) : !guarded ? (
        isLoading ? (
          <MenuSkeleton />
        ) : (
          <LoadFailed message={userFacingError(error)} onRetry={() => void refetch()} />
        )
      ) : (
        <MenuBody
          d={guarded}
          today={today}
          tab={tab}
          onTab={setTab}
          offlineAt={error ? tashkentHHMM(new Date(dataUpdatedAt)) : null}
        />
      )}
    </HeroScreen>
  );
}

function MenuBody({
  d,
  today,
  tab,
  onTab,
  offlineAt,
}: {
  d: MenuResponse;
  today: string;
  tab: Tab | null;
  onTab: (t: Tab) => void;
  offlineAt: string | null;
}) {
  const layout = menuLayout(d);
  const current: Tab = layout.segments ? tab ?? layout.defaultTab : 'estimate';

  const options: SegmentedOption<Tab>[] = [
    { value: 'actual', label: 'Haqiqiy · Bugun' },
    {
      value: 'estimate',
      label: d.estimate ? `Taxminiy · ${relDayLabel(d.estimate.date, today)}` : 'Taxminiy',
      tone: 'warn',
    },
  ];

  let content: React.ReactNode;
  if (current === 'actual') {
    content = d.actual ? (
      <MenuDayView key={`a-${d.actual.date}`} day={d.actual} kind="actual" />
    ) : d.day_opened ? (
      <StateCard
        tone="neutral"
        title="Bugun bog'changiz uchun menyu yo'q"
        body="Texnologga murojaat qiling."
      />
    ) : (
      <StateCard
        tone="warn"
        title="Bugungi menyu hali tayyor emas"
        body="Texnolog kunni ochgandan keyin shu yerda chiqadi. Hozircha taxminiy menyuni ko'rishingiz mumkin."
      />
    );
  } else {
    content = d.estimate ? (
      <MenuDayView key={`e-${d.estimate.date}`} day={d.estimate} kind="estimate" />
    ) : (
      <StateCard
        tone="neutral"
        title="Keyingi ish kuni menyusi hali tuzilmagan"
        body="Texnolog menyuni tuzgach shu yerda chiqadi."
      />
    );
  }

  return (
    <View>
      {offlineAt ? (
        <Banner tone="warn" message={`Internet yo'q · ${offlineAt} dagi menyu`} testID="menu-offline" />
      ) : null}
      {layout.segments ? (
        <View style={styles.segments}>
          <Segmented options={options} value={current} onChange={onTab} testID="menu-tabs" />
        </View>
      ) : null}
      {content}
    </View>
  );
}

function MenuHero({ kindgarden }: { kindgarden?: string }) {
  return (
    <Hero minHeight={120}>
      <AppText variant="heroTitle" color={colors.onHero} style={styles.title}>
        Menyu
      </AppText>
      {kindgarden ? (
        <View style={styles.pill}>
          <Pill
            tone="onHero"
            icon={<MenuIcon size={12} color={colors.onHero} />}
            label={kindgarden}
          />
        </View>
      ) : null}
    </Hero>
  );
}

// Ekran holati kartasi (maket, 4-telefon): soat ikonkasi, sarlavha va izoh.
function StateCard({
  tone,
  title,
  body,
  testID,
}: {
  tone: 'warn' | 'neutral';
  title: string;
  body: string;
  testID?: string;
}) {
  return (
    <Card style={styles.state} testID={testID}>
      <EmptyState
        icon={<ClockIcon size={24} color={tone === 'warn' ? colors.warn : colors.inkMuted} />}
        tone={tone}
        size={52}
        title={title}
        body={body}
      />
    </Card>
  );
}

function MenuSkeleton() {
  return (
    <View testID="menu-skeleton">
      <Skeleton width="100%" height={36} />
      {[0, 1].map((i) => (
        <Card key={i} style={styles.skeletonCard}>
          <Skeleton width="50%" height={14} />
          <Skeleton width="85%" height={12} />
          <Skeleton width="70%" height={12} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.xs },
  pill: { marginTop: 10 },
  segments: { marginBottom: spacing.md },
  state: { paddingVertical: 22 },
  skeletonCard: { marginTop: spacing.md, gap: 10 },
});
