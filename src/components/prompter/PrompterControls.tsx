import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { lightTap, mediumTap, selectionTap } from '@/utils/haptics';

interface PrompterControlsProps {
  isPlaying: boolean;
  voiceSyncEnabled: boolean;
  mirrorHorizontal: boolean;
  mirrorVertical: boolean;
  fontSize: number;
  progress: number;
  onTogglePlay: () => void;
  onRestart: () => void;
  onRewind: () => void;
  onForward: () => void;
  onToggleVoice: () => void;
  onDecreaseFont: () => void;
  onIncreaseFont: () => void;
  onToggleMirrorH: () => void;
  onToggleMirrorV: () => void;
  onToggleOrientation: () => void;
  onOpenSettings: () => void;
}

export function PrompterControls({
  isPlaying,
  voiceSyncEnabled,
  mirrorHorizontal,
  mirrorVertical,
  fontSize,
  progress,
  onTogglePlay,
  onRestart,
  onRewind,
  onForward,
  onToggleVoice,
  onDecreaseFont,
  onIncreaseFont,
  onToggleMirrorH,
  onToggleMirrorV,
  onToggleOrientation,
  onOpenSettings,
}: PrompterControlsProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.panel, { backgroundColor: 'rgba(11, 14, 21, 0.92)', borderColor: colors.border }]}>
      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`,
              backgroundColor: colors.accent,
            },
          ]}
        />
      </View>

      {/* Primary transport controls */}
      <View style={styles.transportRow}>
        <IconBtn
          icon="refresh"
          label="Reiniciar"
          onPress={() => {
            mediumTap();
            onRestart();
          }}
        />
        <IconBtn
          icon="play-back"
          label="-5"
          onPress={() => {
            lightTap();
            onRewind();
          }}
        />

        <Pressable
          onPress={() => {
            mediumTap();
            onTogglePlay();
          }}
          style={({ pressed }) => [
            styles.playButton,
            {
              backgroundColor: isPlaying ? colors.warning : colors.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={24} color="#FFFFFF" />
        </Pressable>

        <IconBtn
          icon="play-forward"
          label="+5"
          onPress={() => {
            lightTap();
            onForward();
          }}
        />
        <IconBtn
          icon={voiceSyncEnabled ? 'mic' : 'mic-off'}
          label="Voz"
          active={voiceSyncEnabled}
          activeColor={colors.success}
          onPress={() => {
            selectionTap();
            onToggleVoice();
          }}
        />
      </View>

      {/* Secondary quick tools */}
      <View style={styles.toolsRow}>
        <View style={styles.fontGroup}>
          <Pressable
            onPress={() => {
              lightTap();
              onDecreaseFont();
            }}
            style={styles.smallChip}
          >
            <Text style={styles.chipText}>A-</Text>
          </Pressable>
          <Text style={styles.fontValue}>{fontSize}</Text>
          <Pressable
            onPress={() => {
              lightTap();
              onIncreaseFont();
            }}
            style={styles.smallChip}
          >
            <Text style={styles.chipText}>A+</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            selectionTap();
            onToggleMirrorH();
          }}
          style={[
            styles.smallChip,
            mirrorHorizontal ? { backgroundColor: colors.primary } : undefined,
          ]}
        >
          <Ionicons name="swap-horizontal" size={14} color="#F8FAFC" />
          <Text style={styles.chipText}>Esp. H</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            selectionTap();
            onToggleMirrorV();
          }}
          style={[
            styles.smallChip,
            mirrorVertical ? { backgroundColor: colors.primary } : undefined,
          ]}
        >
          <Ionicons name="swap-vertical" size={14} color="#F8FAFC" />
          <Text style={styles.chipText}>Esp. V</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            lightTap();
            onToggleOrientation();
          }}
          style={styles.smallChip}
        >
          <Ionicons name="phone-landscape-outline" size={14} color="#F8FAFC" />
        </Pressable>

        <Pressable
          onPress={() => {
            lightTap();
            onOpenSettings();
          }}
          style={styles.smallChip}
        >
          <Ionicons name="options-outline" size={15} color="#F8FAFC" />
        </Pressable>
      </View>
    </View>
  );
}

function IconBtn({
  icon,
  label,
  active,
  activeColor,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active?: boolean;
  activeColor?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.65 : 1 }]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={active && activeColor ? activeColor : '#E2E8F0'}
      />
      <Text
        style={[
          styles.iconLabel,
          { color: active && activeColor ? activeColor : '#94A3B8' },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: radii.xl,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 12,
    marginHorizontal: spacing.md,
    gap: 10,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: 3,
    borderRadius: 2,
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  playButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 46,
    gap: 2,
  },
  iconLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  toolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  fontGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fontValue: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
    minWidth: 22,
    textAlign: 'center',
  },
  smallChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  chipText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '600',
  },
});
