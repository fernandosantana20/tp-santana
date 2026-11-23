import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'record';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  compact = false,
  style,
}: AppButtonProps) {
  const { colors } = useTheme();

  const bgMap: Record<Variant, string> = {
    primary: colors.primary,
    secondary: colors.bgSurface,
    ghost: 'transparent',
    danger: colors.danger,
    record: colors.record,
  };

  const fgMap: Record<Variant, string> = {
    primary: colors.primaryText,
    secondary: colors.text,
    ghost: colors.textSecondary,
    danger: '#FFFFFF',
    record: '#FFFFFF',
  };

  const borderColor =
    variant === 'secondary'
      ? colors.border
      : variant === 'ghost'
        ? colors.border
        : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        {
          backgroundColor: bgMap[variant],
          borderColor,
          borderWidth: variant === 'secondary' || variant === 'ghost' ? 1 : 0,
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fgMap[variant]} />
      ) : (
        <>
          {icon ? (
            <Ionicons
              name={icon}
              size={compact ? 16 : 19}
              color={fgMap[variant]}
              style={styles.icon}
            />
          ) : null}
          <Text
            style={[
              styles.label,
              compact ? styles.compactLabel : undefined,
              { color: fgMap[variant] },
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
  },
  regular: {
    paddingVertical: 13,
    paddingHorizontal: spacing.lg,
  },
  compact: {
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
  },
  icon: {
    marginRight: 7,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  compactLabel: {
    fontSize: 13,
  },
});
