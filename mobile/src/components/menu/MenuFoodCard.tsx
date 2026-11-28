import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AppText } from '../AppText';
import { Card } from '../Card';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

export type MenuFoodColumns = { name: string; perUnit?: string; total: string };
export type MenuFoodRow = { key: string; name: string; perUnit?: string; total: string };

// Bitta jadval kartasi (maket 01-menyu.html): taom, xodimlar ovqati yoki kun bo'yi jami.
// Sarlavha ixtiyoriy; "1 bola / 1 xodim" ustuni faqat `columns.perUnit` berilsa chiziladi.
export function MenuFoodCard({
  title,
  columns,
  rows,
  testID,
}: {
  title?: string;
  columns: MenuFoodColumns;
  rows: MenuFoodRow[];
  testID?: string;
}) {
  const withPerUnit = columns.perUnit !== undefined;
  return (
    <Card testID={testID} style={styles.card}>
      {title ? <AppText variant="dishTitle">{title}</AppText> : null}
      <View style={[styles.head, title ? styles.headAfterTitle : null]}>
        <AppText variant="colHeader" color={colors.inkFaint} style={styles.name}>
          {columns.name}
        </AppText>
        {withPerUnit ? (
          <AppText variant="colHeader" color={colors.inkFaint} style={styles.perUnit}>
            {columns.perUnit}
          </AppText>
        ) : null}
        <AppText variant="colHeader" color={colors.inkFaint} style={styles.total}>
          {columns.total}
        </AppText>
      </View>
      {rows.map((r, i) => (
        <View key={r.key} style={[styles.row, i < rows.length - 1 && styles.rowDivider]}>
          <AppText variant="caption" style={styles.name}>
            {r.name}
          </AppText>
          {withPerUnit ? (
            <AppText variant="small" color={colors.inkMuted} numberOfLines={1} style={styles.perUnit}>
              {r.perUnit ?? ''}
            </AppText>
          ) : null}
          <AppText variant="cellStrong" numberOfLines={1} style={styles.total}>
            {r.total}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 10, paddingHorizontal: spacing.md, paddingBottom: 6, marginBottom: 10 },
  head: {
    flexDirection: 'row',
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardDivider,
  },
  headAfterTitle: { marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'baseline', paddingVertical: 5 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.rowDivider },
  name: { flex: 1 },
  // Raqam ustunlari o'ngga tekislanadi; uzun birlik ("45,00 дона") sig'masa ustun kengayadi.
  perUnit: { minWidth: 52, paddingLeft: 6, textAlign: 'right' },
  total: { minWidth: 62, paddingLeft: 6, textAlign: 'right' },
});
