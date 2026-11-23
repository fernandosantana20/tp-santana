import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SpeechManagerStatus } from '@/core/speech/types';
import { radii } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface VoiceStatusPillProps {
  voiceSyncEnabled: boolean;
  isPlaying: boolean;
  status: SpeechManagerStatus;
}

export function VoiceStatusPill({
  voiceSyncEnabled,
  isPlaying,
  status,
}: VoiceStatusPillProps) {
  const { colors } = useTheme();

  let label = 'Pronto';
  let dotColor = colors.textMuted;
  let icon: keyof typeof Ionicons.glyphMap = 'mic-outline';

  if (!voiceSyncEnabled) {
    icon = 'speedometer-outline';
    label = isPlaying ? 'Rolagem Auxiliar' : 'Modo Manual';
    dotColor = isPlaying ? colors.accent : colors.textMuted;
  } else if (!isPlaying) {
    icon = 'mic-outline';
    label = 'Voz em Espera';
    dotColor = colors.textMuted;
  } else {
    switch (status.state) {
      case 'speaking':
        icon = 'mic';
        label = 'Sincronizando Voz';
        dotColor = colors.success;
        break;
      case 'listening':
      case 'starting':
        icon = 'mic';
        label = 'Ouvindo...';
        dotColor = colors.accent;
        break;
      case 'paused_silence':
        icon = 'pause-circle-outline';
        label = 'Pausa (Silêncio)';
        dotColor = colors.warning;
        break;
      case 'reconnecting':
        icon = 'refresh';
        label = 'Reconectando...';
        dotColor = colors.warning;
        break;
      case 'error':
      case 'unavailable':
        icon = 'alert-circle-outline';
        label = 'Voz Indisponível';
        dotColor = colors.danger;
        break;
      default:
        label = 'Voz Ativa';
        dotColor = colors.accent;
    }
  }

  const meterWidth = Math.max(4, Math.round(status.audioLevel * 28));

  return (
    <View style={[styles.pill, { backgroundColor: 'rgba(12, 15, 22, 0.84)', borderColor: colors.border }]}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Ionicons name={icon} size={13} color="#F8FAFC" />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {voiceSyncEnabled && isPlaying ? (
        <View style={styles.meterTrack}>
          <View style={[styles.meterFill, { width: meterWidth, backgroundColor: dotColor }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  meterTrack: {
    width: 28,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  meterFill: {
    height: 4,
    borderRadius: 2,
  },
});
