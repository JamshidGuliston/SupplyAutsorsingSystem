import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { AppText } from './AppText';
import { colors } from '../theme/colors';

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  // Tanlangandagi yozuv rangi: 'warn' — taxminiy menyu uchun sariq (maket, 2-telefon).
  tone?: 'warn';
};

// Ikki variantli almashtirgich (maket 01-menyu.html, 2-telefon). Ekran o'quvchi uchun
// tablist/tab rollari va tanlangan variantda accessibilityState.selected.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
  testID?: string;
}) {
  return (
    <View testID={testID} accessibilityRole="tablist" style={styles.track}>
      {options.map((o) => {
        const selected = o.value === value;
        const fg = !selected ? colors.inkSoft : o.tone === 'warn' ? colors.warnStrong : colors.ink;
        return (
          <Pressable
            key={o.value}
            testID={testID ? `${testID}-${o.value}` : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            hitSlop={HIT_SLOP}
            onPress={() => onChange(o.value)}
            style={[styles.option, selected && styles.selected]}
          >
            <AppText variant="segment" color={fg} numberOfLines={1}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

// Maketdagi ixcham balandlikni saqlab, bosish maydonini kengaytiramiz.
const HIT_SLOP = { top: 6, bottom: 6 };

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.trackBg,
    borderRadius: 12,
    padding: 3,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 9,
  },
  selected: {
    backgroundColor: colors.surface,
    elevation: 1,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
});
