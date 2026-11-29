import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/ui/AppButton';
import { formatDuration } from '@/core/alignment/tokenizer';
import { pickAndImportDocument } from '@/core/importers/documentImporter';
import {
  splitMultiScriptDocument,
  SplitMode,
  SplitScriptCandidate,
} from '@/core/importers/scriptSplitter';
import { createScript } from '@/db/scriptsRepo';
import { DEFAULT_CATEGORIES, radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { lightTap, selectionTap, successNotify } from '@/utils/haptics';

const SPLIT_MODES: { label: string; value: SplitMode }[] = [
  { label: 'Automático', value: 'auto' },
  { label: 'Separador / Página', value: 'divider' },
  { label: 'Por Blocos', value: 'paragraphs' },
];

export default function BatchImportScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const [sourceName, setSourceName] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');
  const [splitMode, setSplitMode] = useState<SplitMode>('auto');
  const [cleanMarkers, setCleanMarkers] = useState(true);
  const [category, setCategory] = useState<string>('Reels / Shorts');
  const [candidates, setCandidates] = useState<SplitScriptCandidate[]>([]);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);

  const runSplit = (text: string, mode: SplitMode, baseTitle: string, clean = cleanMarkers) => {
    const items = splitMultiScriptDocument(text, mode, baseTitle || 'Roteiro', clean);
    setCandidates(items);
  };

  const handlePickFile = async () => {
    if (importing) return;
    lightTap();
    setImporting(true);
    try {
      const doc = await pickAndImportDocument();
      if (!doc) return;
      setSourceName(`${doc.title}.${doc.format}`);
      setRawText(doc.content);
      runSplit(doc.content, splitMode, doc.title);
    } catch (err) {
      Alert.alert(
        'Erro ao importar arquivo',
        err instanceof Error ? err.message : 'Não foi possível ler o documento.'
      );
    } finally {
      setImporting(false);
    }
  };

  const handlePasteBatch = async () => {
    lightTap();
    const pasted = await Clipboard.getStringAsync();
    if (!pasted.trim()) {
      Alert.alert(
        'Área de transferência vazia',
        'Copie um texto contendo seus roteiros antes de colar.'
      );
      return;
    }
    setSourceName('Texto colado');
    setRawText(pasted);
    runSplit(pasted, splitMode, 'Roteiro');
  };

  const handleModeChange = (nextMode: SplitMode) => {
    selectionTap();
    setSplitMode(nextMode);
    if (rawText.trim()) {
      const base = sourceName.replace(/\.[^.]+$/, '') || 'Roteiro';
      runSplit(rawText, nextMode, base);
    }
  };

  const toggleSelect = (id: string) => {
    selectionTap();
    setCandidates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const updateCandidateTitle = (id: string, title: string) => {
    setCandidates((prev) =>
      prev.map((item) => (item.id === id ? { ...item, title } : item))
    );
  };

  const selectedCount = useMemo(
    () => candidates.filter((c) => c.selected).length,
    [candidates]
  );

  const handleSaveAll = async () => {
    const chosen = candidates.filter((c) => c.selected);
    if (chosen.length === 0) {
      Alert.alert('Nenhum roteiro selecionado', 'Selecione pelo menos 1 roteiro para importar.');
      return;
    }

    setSaving(true);
    try {
      // Save in reverse so the first script ends up at the top (most recent) of the list
      for (let i = chosen.length - 1; i >= 0; i--) {
        const item = chosen[i]!;
        await createScript({
          title: item.title.trim() || `Roteiro ${i + 1}`,
          content: item.content,
          category,
        });
      }
      successNotify();
      Alert.alert(
        'Roteiros importados!',
        `${chosen.length} ${chosen.length === 1 ? 'roteiro foi criado' : 'roteiros foram criados'} na categoria "${category}".`,
        [{ text: 'Ver Roteiros', onPress: () => router.replace('/(tabs)/scripts') }]
      );
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar os roteiros no banco local.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Importar Vários Roteiros
        </Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Source buttons */}
      <View style={styles.sourceRow}>
        <AppButton
          label={importing ? 'Lendo...' : 'PDF / DOCX / TXT'}
          icon="document-attach-outline"
          loading={importing}
          onPress={() => void handlePickFile()}
          style={{ flex: 1 }}
        />
        <AppButton
          label="Colar Texto"
          variant="secondary"
          icon="clipboard-outline"
          disabled={importing}
          onPress={() => void handlePasteBatch()}
          style={{ flex: 1 }}
        />
      </View>

      {candidates.length === 0 ? (
        <View style={styles.guideBox}>
          <View
            style={[
              styles.guideCard,
              { backgroundColor: colors.bgElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="layers-outline" size={34} color={colors.accent} />
            <Text style={[styles.guideTitle, { color: colors.text }]}>
              Separe 10 ou mais roteiros de uma só vez
            </Text>
            <Text style={[styles.guideDesc, { color: colors.textSecondary }]}>
              Envie um arquivo PDF, DOCX ou TXT (ou cole um texto). O TP SANTANA identifica
              automaticamente cada roteiro por títulos como{' '}
              <Text style={{ color: colors.accent, fontWeight: '700' }}>
                ROTEIRO 1, VÍDEO 2, REEL 3, AULA 4
              </Text>
              , por separadores (<Text style={{ fontWeight: '700' }}>---</Text>), por páginas do
              PDF ou por blocos.
            </Text>
          </View>
        </View>
      ) : (
        <>
          {/* Mode selector + Category */}
          <View style={styles.controlsArea}>
            <View style={styles.summaryRow}>
              <Text style={[styles.sourceLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                Arquivo: {sourceName}
              </Text>
              <Text style={[styles.countBadge, { color: colors.accent }]}>
                {candidates.length}{' '}
                {candidates.length === 1 ? 'roteiro detectado' : 'roteiros detectados'}
              </Text>
            </View>

            <View style={[styles.modeTrack, { backgroundColor: colors.bgSubtle }]}>
              {SPLIT_MODES.map((m) => {
                const active = m.value === splitMode;
                return (
                  <Pressable
                    key={m.value}
                    onPress={() => handleModeChange(m.value)}
                    style={[
                      styles.modeBtn,
                      active ? { backgroundColor: colors.primary } : undefined,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                const nextClean = !cleanMarkers;
                selectionTap();
                setCleanMarkers(nextClean);
                if (rawText.trim()) {
                  const base = sourceName.replace(/\.[^.]+$/, '') || 'Roteiro';
                  runSplit(rawText, splitMode, base, nextClean);
                }
              }}
              style={[
                styles.cleanToggle,
                {
                  backgroundColor: cleanMarkers ? 'rgba(16, 185, 129, 0.14)' : colors.bgElevated,
                  borderColor: cleanMarkers ? colors.success : colors.border,
                },
              ]}
            >
              <Ionicons
                name={cleanMarkers ? 'checkbox' : 'square-outline'}
                size={18}
                color={cleanMarkers ? colors.success : colors.textMuted}
              />
              <Text style={[styles.cleanToggleText, { color: colors.text }]}>
                Remover automaticamente TAKEs, CAPA e Objetivo
              </Text>
            </Pressable>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catsRow}
            >
              {DEFAULT_CATEGORIES.map((cat) => {
                const active = cat === category;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => {
                      selectionTap();
                      setCategory(cat);
                    }}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: active ? colors.primary : colors.bgElevated,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Detected scripts preview list */}
          <FlatList
            data={candidates}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item, index }) => (
              <View
                style={[
                  styles.itemCard,
                  {
                    backgroundColor: colors.bgElevated,
                    borderColor: item.selected ? colors.primary : colors.border,
                    opacity: item.selected ? 1 : 0.55,
                  },
                ]}
              >
                <View style={styles.itemHeader}>
                  <Pressable
                    onPress={() => toggleSelect(item.id)}
                    style={styles.checkBtn}
                    hitSlop={8}
                  >
                    <Ionicons
                      name={item.selected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={item.selected ? colors.primary : colors.textMuted}
                    />
                  </Pressable>
                  <TextInput
                    value={item.title}
                    onChangeText={(txt) => updateCandidateTitle(item.id, txt)}
                    placeholder={`Roteiro ${index + 1}`}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.itemTitleInput, { color: colors.text }]}
                  />
                </View>

                <Text
                  style={[styles.itemPreview, { color: colors.textSecondary }]}
                  numberOfLines={3}
                >
                  {item.content.replace(/\s+/g, ' ').trim()}
                </Text>

                <Text style={[styles.itemMeta, { color: colors.textMuted }]}>
                  #{index + 1} · {item.wordCount} palavras · {formatDuration(item.estimatedSeconds)}
                </Text>
              </View>
            )}
          />

          <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
            <AppButton
              label={
                selectedCount === 1
                  ? 'Importar 1 Roteiro'
                  : `Importar ${selectedCount} Roteiros`
              }
              icon="checkmark-done-outline"
              loading={saving}
              disabled={selectedCount === 0}
              onPress={() => void handleSaveAll()}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  sourceRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  guideBox: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  guideCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    gap: 12,
  },
  guideTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  guideDesc: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  controlsArea: {
    paddingHorizontal: spacing.lg,
    gap: 10,
    paddingBottom: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sourceLabel: { fontSize: 12, flex: 1 },
  countBadge: { fontSize: 12, fontWeight: '700' },
  modeTrack: {
    flexDirection: 'row',
    borderRadius: radii.sm,
    padding: 3,
    gap: 3,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: radii.sm - 2,
    alignItems: 'center',
  },
  modeText: { fontSize: 12, fontWeight: '600' },
  cleanToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  cleanToggleText: { fontSize: 12, fontWeight: '600', flex: 1 },
  catsRow: { gap: 8 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  catText: { fontSize: 12, fontWeight: '600' },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: 4,
    paddingBottom: spacing.xl,
  },
  itemCard: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    marginBottom: 10,
    gap: 6,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkBtn: { padding: 2 },
  itemTitleInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    paddingVertical: 2,
  },
  itemPreview: {
    fontSize: 13,
    lineHeight: 18,
  },
  itemMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
