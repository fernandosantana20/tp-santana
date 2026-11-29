import React, { useMemo, useState } from 'react';
import {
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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { ScriptFormatToolbar } from '@/components/scripts/ScriptFormatToolbar';
import {
  countWords,
  estimateReadingSeconds,
  formatDuration,
} from '@/core/alignment/tokenizer';
import { pickAndImportDocument } from '@/core/importers/documentImporter';
import { createScript } from '@/db/scriptsRepo';
import { DEFAULT_CATEGORIES, radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export default function NewScriptScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [category, setCategory] = useState<string>('Geral');
  const [saving, setSaving] = useState(false);

  const wordCount = useMemo(() => countWords(content), [content]);
  const estimatedSecs = useMemo(() => estimateReadingSeconds(wordCount), [wordCount]);

  const handlePaste = async () => {
    const text = await Clipboard.getStringAsync();
    if (!text.trim()) {
      Alert.alert('Área de transferência vazia', 'Copie um texto antes de colar.');
      return;
    }
    setContent((prev) => (prev.trim() ? `${prev}\n\n${text}` : text));
  };

  const handleImport = async () => {
    try {
      const doc = await pickAndImportDocument();
      if (!doc) return;
      if (!title.trim()) setTitle(doc.title);
      setContent(doc.content);
    } catch (err) {
      Alert.alert(
        'Erro ao importar',
        err instanceof Error ? err.message : 'Falha ao importar o documento.'
      );
    }
  };

  const handleSave = async (nextAction: 'back' | 'prompter' | 'record') => {
    if (!title.trim() && !content.trim()) {
      Alert.alert('Roteiro vazio', 'Digite um título ou o texto do roteiro para salvar.');
      return;
    }
    setSaving(true);
    try {
      const created = await createScript({
        title: title.trim() || 'Novo Roteiro',
        content,
        category,
      });
      if (nextAction === 'prompter') {
        router.replace(`/prompter/${created.id}`);
      } else if (nextAction === 'record') {
        router.replace(`/record/${created.id}`);
      } else {
        router.back();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top bar */}
        <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Criar Roteiro</Text>
          <Pressable
            onPress={() => void handleSave('back')}
            disabled={saving}
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.saveBtnText}>{saving ? '...' : 'Salvar'}</Text>
          </Pressable>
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

          {/* Category picker */}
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

          {/* Import / Paste helpers */}
          <View style={styles.toolbar}>
            <Pressable
              onPress={() => void handleImport()}
              style={[
                styles.toolBtn,
                { backgroundColor: colors.bgElevated, borderColor: colors.border },
              ]}
            >
              <Ionicons name="document-attach-outline" size={16} color={colors.accent} />
              <Text style={[styles.toolText, { color: colors.text }]}>
                Importar TXT/PDF/DOCX
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handlePaste()}
              style={[
                styles.toolBtn,
                { backgroundColor: colors.bgElevated, borderColor: colors.border },
              ]}
            >
              <Ionicons name="clipboard-outline" size={16} color={colors.accent} />
              <Text style={[styles.toolText, { color: colors.text }]}>Colar</Text>
            </Pressable>
          </View>

          <ScriptFormatToolbar
            content={content}
            selection={selection}
            onChangeContent={setContent}
          />

          {/* Script body */}
          <TextInput
            value={content}
            onChangeText={setContent}
            onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
            placeholder="Escreva ou cole seu roteiro aqui..."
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

          <View style={styles.statsBar}>
            <Text style={[styles.statsText, { color: colors.textSecondary }]}>
              {wordCount} palavras · Tempo estimado: {formatDuration(estimatedSecs)}
            </Text>
          </View>

          <View style={styles.launchRow}>
            <Pressable
              onPress={() => void handleSave('prompter')}
              style={[
                styles.launchBtn,
                { backgroundColor: colors.bgSurface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.accent} />
              <Text style={[styles.launchText, { color: colors.text }]}>
                Salvar e Ler
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSave('record')}
              style={[styles.launchBtn, { backgroundColor: colors.record, borderWidth: 0 }]}
            >
              <Ionicons name="videocam" size={18} color="#FFFFFF" />
              <Text style={[styles.launchText, { color: '#FFFFFF' }]}>
                Salvar e Gravar
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  backBtn: { padding: 6 },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radii.sm },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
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
  toolbar: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.sm,
    borderWidth: 1,
  },
  toolText: { fontSize: 12, fontWeight: '600' },
  editor: {
    minHeight: 280,
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    fontSize: 16,
    lineHeight: 24,
  },
  statsBar: { marginTop: 10, marginBottom: spacing.lg },
  statsText: { fontSize: 12, fontWeight: '600' },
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
