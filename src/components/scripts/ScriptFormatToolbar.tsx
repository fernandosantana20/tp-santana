import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { INLINE_COLOR_MAP } from '@/core/alignment/tokenizer';
import { stripProductionMarkers } from '@/core/importers/scriptSplitter';
import { radii } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { lightTap, selectionTap } from '@/utils/haptics';

interface SelectionRange {
  start: number;
  end: number;
}

interface ScriptFormatToolbarProps {
  content: string;
  selection: SelectionRange;
  onChangeContent: (next: string) => void;
}

const COLOR_CHIPS: { key: string; hex: string }[] = [
  { key: 'amarelo', hex: INLINE_COLOR_MAP.amarelo! },
  { key: 'ciano', hex: INLINE_COLOR_MAP.ciano! },
  { key: 'verde', hex: INLINE_COLOR_MAP.verde! },
  { key: 'vermelho', hex: INLINE_COLOR_MAP.vermelho! },
  { key: 'laranja', hex: INLINE_COLOR_MAP.laranja! },
];

export function ScriptFormatToolbar({
  content,
  selection,
  onChangeContent,
}: ScriptFormatToolbarProps) {
  const { colors } = useTheme();

  const wrapSelection = (prefix: string, suffix: string, placeholder: string) => {
    selectionTap();
    const start = Math.max(0, Math.min(selection.start, content.length));
    const end = Math.max(start, Math.min(selection.end, content.length));
    const selected = content.slice(start, end);
    const body = selected.length > 0 ? selected : placeholder;
    const next = `${content.slice(0, start)}${prefix}${body}${suffix}${content.slice(end)}`;
    onChangeContent(next);
  };

  const applyHeadingToCurrentLine = () => {
    selectionTap();
    const start = Math.max(0, Math.min(selection.start, content.length));
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEndRaw = content.indexOf('\n', start);
    const lineEnd = lineEndRaw === -1 ? content.length : lineEndRaw;
    const line = content.slice(lineStart, lineEnd);

    if (/^\s*#\s+/.test(line)) {
      const stripped = line.replace(/^\s*#\s+/, '');
      onChangeContent(content.slice(0, lineStart) + stripped + content.slice(lineEnd));
    } else if (line.trim().length > 0) {
      onChangeContent(content.slice(0, lineStart) + `# ${line.trim()}` + content.slice(lineEnd));
    } else {
      wrapSelection('# ', '', 'TEMA EM DESTAQUE');
    }
  };

  const handleCleanTakes = () => {
    lightTap();
    const cleaned = stripProductionMarkers(content);
    onChangeContent(cleaned);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      <Pressable
        onPress={applyHeadingToCurrentLine}
        style={[
          styles.btn,
          { backgroundColor: colors.bgElevated, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.headingIcon, { color: colors.accent }]}>H1</Text>
        <Text style={[styles.btnText, { color: colors.text }]}>Tema Grande</Text>
      </Pressable>

      <Pressable
        onPress={() => wrapSelection('**', '**', 'destaque')}
        style={[
          styles.btn,
          { backgroundColor: colors.bgElevated, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.boldIcon, { color: colors.text }]}>B</Text>
        <Text style={[styles.btnText, { color: colors.text }]}>Negrito</Text>
      </Pressable>

      <View
        style={[
          styles.colorGroup,
          { backgroundColor: colors.bgElevated, borderColor: colors.border },
        ]}
      >
        {COLOR_CHIPS.map((chip) => (
          <Pressable
            key={chip.key}
            onPress={() => wrapSelection(`[${chip.key}]`, `[/${chip.key}]`, 'texto')}
            style={[styles.colorDot, { backgroundColor: chip.hex }]}
            hitSlop={4}
          />
        ))}
      </View>

      <Pressable
        onPress={handleCleanTakes}
        style={[
          styles.btn,
          { backgroundColor: colors.bgElevated, borderColor: colors.border },
        ]}
      >
        <Ionicons name="sparkles-outline" size={14} color={colors.warning} />
        <Text style={[styles.btnText, { color: colors.text }]}>Limpar TAKEs</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    marginBottom: 8,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  headingIcon: {
    fontSize: 12,
    fontWeight: '900',
  },
  boldIcon: {
    fontSize: 13,
    fontWeight: '900',
  },
  btnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  colorGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  colorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
});
