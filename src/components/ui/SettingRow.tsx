import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export function SectionHeader({ title }: { title: string }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>
      {title.toUpperCase()}
    </Text>
  );
}

export function SwitchRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <View style={styles.rowText}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        {description ? (
          <Text style={[styles.description, { color: colors.textMuted }]}>
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.bgSubtle, true: colors.primary }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

export function SliderRow({
  label,
  valueLabel,
  value,
  minimumValue,
  maximumValue,
  step = 1,
  onValueChange,
}: {
  label: string;
  valueLabel: string;
  value: number;
  minimumValue: number;
  maximumValue: number;
  step?: number;
  onValueChange: (val: number) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sliderContainer, { borderBottomColor: colors.border }]}>
      <View style={styles.sliderTop}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.valueBadge, { color: colors.accent }]}>{valueLabel}</Text>
      </View>
      <Slider
        value={value}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        onValueChange={onValueChange}
        minimumTrackTintColor={colors.primary}
        maximumTrackTintColor={colors.bgSubtle}
        thumbTintColor={colors.text}
        style={styles.slider}
      />
    </View>
  );
}

export function ActionRow({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <View style={styles.actionLeft}>
        {icon ? (
          <Ionicons
            name={icon}
            size={18}
            color={colors.textSecondary}
            style={{ marginRight: 10 }}
          />
        ) : null}
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      </View>
      <View style={styles.actionRight}>
        {value ? (
          <Text style={[styles.valueText, { color: colors.textSecondary }]}>
            {value}
          </Text>
        ) : null}
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

export function SegmentedRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { label: string; value: T }[];
  value: T;
  onChange: (val: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmentedContainer, { borderBottomColor: colors.border }]}>
      <Text style={[styles.label, { color: colors.text, marginBottom: 10 }]}>
        {label}
      </Text>
      <View style={[styles.segmentedTrack, { backgroundColor: colors.bgSubtle }]}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={String(opt.value)}
              onPress={() => onChange(opt.value)}
              style={[
                styles.segmentedItem,
                active ? { backgroundColor: colors.primary } : undefined,
              ]}
            >
              <Text
                style={[
                  styles.segmentedText,
                  { color: active ? colors.primaryText : colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: {
    flex: 1,
    paddingRight: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  description: {
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  sliderContainer: {
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sliderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  valueBadge: {
    fontSize: 13,
    fontWeight: '700',
  },
  slider: {
    width: '100%',
    height: 36,
    marginTop: 4,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  actionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  valueText: {
    fontSize: 14,
  },
  segmentedContainer: {
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: radii.sm,
    padding: 3,
    gap: 3,
  },
  segmentedItem: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: radii.sm - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
