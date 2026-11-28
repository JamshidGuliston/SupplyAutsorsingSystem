import React, { useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { AppText } from '../AppText';
import { MenuFoodCard, MenuFoodColumns } from './MenuFoodCard';
import type { MenuDay, MenuGroup } from '../../api/menu';
import { formatTotal, formatPerUnit } from '../../lib/menuView';
import { uzDateLabelForKey } from '../../lib/uzTime';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';

type Kind = 'actual' | 'estimate';

const CHILD_COLUMNS: MenuFoodColumns = { name: 'Mahsulot', perUnit: '1 bola', total: 'Jami' };
const WORKER_COLUMNS: MenuFoodColumns = { name: 'Mahsulot', perUnit: '1 xodim', total: 'Jami' };
const DAY_TOTAL_COLUMNS: MenuFoodColumns = { name: 'Bolalar + xodimlar', total: 'Jami' };

// Son va birlik; birlik bo'sh bo'lsa oxirida bo'sh joy qoldirmaymiz.
const withUnit = (value: string, unit: string): string => (unit ? `${value} ${unit}` : value);

// Jami: serverdagi qiymat aynan `precision` xona bilan + birlik; null bo'lsa birliksiz "—".
const totalLabel = (v: number | null, unit: string, precision: 2 | 3): string =>
  v === null ? formatTotal(v, precision) : withUnit(formatTotal(v, precision), unit);

// Bir kunlik menyu ro'yxati (maket 01-menyu.html, 1–3-telefonlar): belgi kartasi, guruh tugmalari,
// ma'lumot qatori, ovqat vaqtlari va taomlar (doim ochiq), xodimlar ovqati, kun bo'yi jami.
// Tanlangan guruh shu komponent ichida saqlanadi.
export function MenuDayView({ day, kind }: { day: MenuDay; kind: Kind }) {
  const [ageId, setAgeId] = useState<number | null>(null);
  const group = day.groups.find((g) => g.age_range.id === ageId) ?? day.groups[0];
  const multi = day.groups.length > 1;

  return (
    <View>
      <MarkCard kind={kind} date={day.date} />

      {multi && group ? (
        <View style={styles.ages}>
          {day.groups.map((g) => {
            const on = g.age_range.id === group.age_range.id;
            return (
              <Pressable
                key={g.age_range.id}
                testID={`menu-age-${g.age_range.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                hitSlop={AGE_HIT_SLOP}
                onPress={() => setAgeId(g.age_range.id)}
                style={[styles.age, on && styles.ageOn]}
              >
                <AppText variant="pill" color={on ? colors.onHero : colors.inkSoft}>
                  {g.age_range.name}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {group ? <GroupBody group={group} multi={multi} precision={day.precision} /> : null}

      {day.day_total.length > 0 ? (
        <View>
          <SectionLabel>Kun bo'yi jami · ombordan olish</SectionLabel>
          <AppText variant="small" color={colors.inkMuted} style={styles.note}>
            Barcha guruhlar, bolalar va xodimlar
          </AppText>
          <MenuFoodCard
            columns={DAY_TOTAL_COLUMNS}
            rows={day.day_total.map((p, i) => ({
              key: `${p.id}-${i}`,
              name: p.name,
              total: totalLabel(p.total, p.unit, day.precision),
            }))}
          />
        </View>
      ) : null}
    </View>
  );
}

function MarkCard({ kind, date }: { kind: Kind; date: string }) {
  const label = uzDateLabelForKey(date);
  if (kind === 'estimate') {
    return (
      <View testID="menu-mark-estimate" style={[styles.mark, styles.markEstimate]}>
        <AppText variant="markLg" color={colors.warnStrong}>
          TAXMINIY MENYU
        </AppText>
        <AppText variant="small" color={colors.warnInk}>
          {`${label} uchun. Haqiqiy menyu shu kuni tasdiqlanadi.`}
        </AppText>
      </View>
    );
  }
  return (
    <View testID="menu-mark-actual" style={[styles.mark, styles.markActual]}>
      <AppText variant="mark" color={colors.ok}>
        HAQIQIY MENYU
      </AppText>
      <AppText variant="small" color={colors.okInk}>
        {label}
      </AppText>
    </View>
  );
}

function GroupBody({ group, multi, precision }: { group: MenuGroup; multi: boolean; precision: 2 | 3 }) {
  const info = [
    ...(multi ? [] : [group.age_range.name]),
    `${group.children_count} bola`,
    `${group.workers_count} xodim`,
  ];
  const workers = group.workers;

  return (
    <View>
      <View style={styles.info}>
        {info.map((t, i) => (
          <View key={i} style={styles.infoChip}>
            <AppText variant="smallStrong" color={colors.inkSoft}>
              {t}
            </AppText>
          </View>
        ))}
      </View>

      {group.meals.map((meal) => (
        <View key={meal.id}>
          <SectionLabel>{meal.name}</SectionLabel>
          {meal.foods.map((food) => (
            <MenuFoodCard
              key={food.id}
              title={food.name}
              columns={CHILD_COLUMNS}
              rows={food.products.map((p, i) => ({
                key: `${p.id}-${i}`,
                name: p.name,
                perUnit: withUnit(formatPerUnit(p.per_child), p.per_child_unit),
                total: totalLabel(p.total, p.unit, precision),
              }))}
            />
          ))}
        </View>
      ))}

      {workers ? (
        <View>
          <SectionLabel>{`Xodimlar ovqati · ${group.workers_count} kishi`}</SectionLabel>
          <MenuFoodCard
            title={workers.foods.map((f) => f.name).join(', ') || undefined}
            columns={WORKER_COLUMNS}
            rows={workers.products.map((p, i) => ({
              key: `${p.id}-${i}`,
              name: p.name,
              perUnit: withUnit(formatPerUnit(p.per_person), p.per_child_unit),
              total: totalLabel(p.total, p.unit, precision),
            }))}
          />
        </View>
      ) : null}
    </View>
  );
}

// Ovqat vaqti / bo'lim sarlavhasi: marjon rang, katta harf (typography.mealTime ichida textTransform).
function SectionLabel({ children }: { children: string }) {
  return (
    <AppText variant="mealTime" color={colors.brand} style={styles.section}>
      {children}
    </AppText>
  );
}

const AGE_HIT_SLOP = { top: 8, bottom: 8 };

const styles = StyleSheet.create({
  mark: {
    borderRadius: radius.card,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    marginBottom: 10,
  },
  markEstimate: { backgroundColor: colors.warnBg, borderColor: colors.warnBorder },
  markActual: { backgroundColor: colors.okBg, borderColor: colors.okBorder },
  ages: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  age: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.outlineBorder,
    backgroundColor: colors.surface,
  },
  ageOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  info: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginHorizontal: 2, marginBottom: 10 },
  infoChip: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.trackBg,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
  },
  section: { marginTop: spacing.xs, marginHorizontal: spacing.xs, marginBottom: 6 },
  note: { marginTop: -2, marginHorizontal: spacing.xs, marginBottom: 6 },
});
