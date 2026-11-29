import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { ScriptFormatToolbar } from '@/components/scripts/ScriptFormatToolbar';
import {
  countWords,
  estimateReadingSeconds,
  formatDuration,
} from '@/core/alignment/tokenizer';
import {
  deleteScript,
  duplicateScript,
  getScriptById,
  updateScript,
} from '@/db/scriptsRepo';
import { DEFAULT_CATEGORIES, radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export default function EditScriptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();

  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [category, setCategory] = useState('Geral');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  const initializedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!id) return;
    getScriptById(id).then((script) => {
      if (!script) {
        Alert.alert('Roteiro não encontrado');
        router.back();
        return;
      }
      setTitle(script.title);
      setContent(script.content);
      setCategory(script.category);
      setLoading(false);
      setTimeout(() => {
        initializedRef.current = true;
      }, 50);
    });
  }, [id, router]);

  // Auto-save with 500ms debounce
  useEffect(() => {
    if (!initializedRef.current || !id) return;
    setSaveState('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void updateScript(id, { title, content, category }).then(() => {
        setSaveState('saved');
      });
    }, 500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [id, title, content, category]);

  const wordCount = useMemo(() => countWords(content), [content]);
  const estimatedSecs = useMemo(() => estimateReadingSeconds(wordCount), [wordCount]);

  const flushSave = async () => {
    if (!id) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    await updateScript(id, { title, content, category });
    setSaveState('saved');
  };

  const handleDuplicate = async () => {
    if (!id) return;
    await flushSave();
    const copy = await duplicateScript(id);
    if (copy) {
      router.replace(`/script/${copy.id}`);
    }
  };

  const handleDelete = () => {
    if (!id) return;
    Alert.alert('Excluir roteiro?', 'Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await deleteScript(id);
          router.back();
        },
      },
    ]);
  };

  const handleCopyAll = async () => {
    await Clipboard.setStringAsync(content);
    Alert.alert('Copiado', 'Texto do roteiro copiado para a área de transferência.');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
          <Pressable
            onPress={async () => {
              await flushSave();
              router.back();
            }}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <View style={styles.titleStatus}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Editar Roteiro</Text>
            <Text style={[styles.saveIndicator, { color: colors.textMuted }]}>
              {saveState === 'saving' ? 'Salvando...' : 'Salvo automaticamente'}
            </Text>
          </View>
          <View style={styles.topActions}>
            <Pressable onPress={() => void handleCopyAll()} hitSlop={8}>
              <Ionicons name="copy-outline" size={20} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={() => void handleDuplicate()} hitSlop={8}>
              <Ionicons name="duplicate-outline" size={20} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={handleDelete} hitSlop={8}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Título do roteiro"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.titleInput,
              { color: colors.text, borderBottomColor: colors.border },
            ]}
          />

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
                  onPress={() => setCategory(cat)}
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

          <ScriptFormatToolbar
            content={content}
            selection={selection}
            onChangeContent={setContent}
          />

          <TextInput
            value={content}
            onChangeText={setContent}
            onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
            placeholder="Escreva seu roteiro..."
            placeholderTextColor={colors.textMuted}
            multiline
            textAlignVertical="top"
            style={[
              styles.editor,
              {
                color: colors.text,
                backgroundColor: colors.bgElevated,
                borderColor: colors.border,
              },
            ]}
          />

          <Text style={[styles.statsText, { color: colors.textSecondary }]}>
            {wordCount} palavras · Tempo estimado: {formatDuration(estimatedSecs)}
          </Text>

          <View style={styles.launchRow}>
            <Pressable
              onPress={async () => {
                await flushSave();
                router.push(`/prompter/${id}`);
              }}
              style={[
                styles.launchBtn,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.accent} />
              <Text style={[styles.launchText, { color: colors.text }]}>Teleprompter</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await flushSave();
                router.push(`/record/${id}`);
              }}
              style={[styles.launchBtn, { backgroundColor: colors.record, borderWidth: 0 }]}
            >
              <Ionicons name="videocam" size={18} color="#FFFFFF" />
              <Text style={[styles.launchText, { color: '#FFFFFF' }]}>Gravar Vídeo</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { padding: 6 },
  titleStatus: { alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  saveIndicator: { fontSize: 11, marginTop: 1 },
  topActions: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  body: { padding: spacing.lg, paddingBottom: spacing.xxl },
  titleInput: {
    fontSize: 22,
    fontWeight: '700',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.md,
  },
  catsRow: { gap: 8, marginBottom: spacing.md },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  catText: { fontSize: 12, fontWeight: '600' },
  editor: {
    minHeight: 300,
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    fontSize: 16,
    lineHeight: 24,
  },
  statsText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 10,
    marginBottom: spacing.lg,
  },
  launchRow: { flexDirection: 'row', gap: 10 },
  launchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  launchText: { fontSize: 14, fontWeight: '700' },
});
