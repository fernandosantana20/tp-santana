import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatDuration } from '@/core/alignment/tokenizer';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { Script } from '@/types';
import { selectionTap, successNotify } from '@/utils/haptics';

interface ScriptCardProps {
  script: Script;
  onPress: () => void;
  onLongPress?: () => void;
  onPrompter: () => void;
  onRecord: () => void;
  onToggleRecorded?: () => void;
  onMore?: () => void;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ScriptCard({
  script,
  onPress,
  onLongPress,
  onPrompter,
  onRecord,
  onToggleRecorded,
  onMore,
  selectionMode = false,
  selected = false,
  onToggleSelect,
}: ScriptCardProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={selectionMode && onToggleSelect ? onToggleSelect : onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.bgElevated,
          borderColor: selected
            ? colors.primary
            : script.isRecorded
              ? 'rgba(16, 185, 129, 0.45)'
              : colors.border,
          borderWidth: selected ? 2 : 1,
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.leftHeader}>
          {selectionMode ? (
            <Ionicons
              name={selected ? 'checkbox' : 'square-outline'}
              size={22}
              color={selected ? colors.primary : colors.textMuted}
              style={{ marginRight: 6 }}
            />
          ) : null}
          <View style={[styles.categoryPill, { backgroundColor: colors.bgSubtle }]}>
            <Text style={[styles.categoryText, { color: colors.accent }]}>
              {script.category}
            </Text>
          </View>
        </View>

        <View style={styles.rightHeader}>
          {!selectionMode && onToggleRecorded ? (
            <Pressable
              onPress={() => {
                if (!script.isRecorded) successNotify();
                else selectionTap();
                onToggleRecorded();
              }}
              hitSlop={6}
              style={[
                styles.checkPill,
                {
                  backgroundColor: script.isRecorded
                    ? 'rgba(16, 185, 129, 0.16)'
                    : colors.bgSurface,
                  borderColor: script.isRecorded ? colors.success : colors.border,
                },
              ]}
            >
              <Ionicons
                name={script.isRecorded ? 'checkbox' : 'square-outline'}
                size={15}
                color={script.isRecorded ? colors.success : colors.textMuted}
              />
              <Text
                style={[
                  styles.checkText,
                  { color: script.isRecorded ? colors.success : colors.textSecondary },
                ]}
              >
                {script.isRecorded ? 'Gravado' : 'Gravar'}
              </Text>
            </Pressable>
          ) : null}

          {!selectionMode && onMore ? (
            <Pressable onPress={onMore} hitSlop={10} style={styles.moreBtn}>
              <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        {script.title}
      </Text>

      <Text style={[styles.preview, { color: colors.textSecondary }]} numberOfLines={2}>
        {script.content.replace(/\s+/g, ' ').trim() || 'Roteiro vazio...'}
      </Text>

      <View style={styles.metaRow}>
        <Text style={[styles.metaText, { color: colors.textMuted }]}>
          {script.wordCount} palavras · {formatDuration(script.estimatedSeconds)}
        </Text>
        <Text style={[styles.metaText, { color: colors.textMuted }]}>
          {formatDate(script.updatedAt)}
        </Text>
      </View>

      {!selectionMode ? (
        <View style={[styles.actionsRow, { borderTopColor: colors.border }]}>
          <Pressable
            onPress={onPrompter}
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: colors.bgSurface, opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Ionicons name="document-text-outline" size={15} color={colors.accent} />
            <Text style={[styles.actionText, { color: colors.text }]}>Teleprompter</Text>
          </Pressable>

          <Pressable
            onPress={onRecord}
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: colors.record, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Ionicons name="videocam" size={15} color="#FFFFFF" />
            <Text style={[styles.actionText, { color: '#FFFFFF' }]}>Gravar Vídeo</Text>
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  leftHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
  },
  checkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  checkText: {
    fontSize: 11,
    fontWeight: '700',
  },
  moreBtn: {
    padding: 2,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  preview: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radii.sm,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
