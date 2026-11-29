import React, { useCallback, useState } from 'react';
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
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ScriptCard } from '@/components/scripts/ScriptCard';
import { pickAndImportDocument } from '@/core/importers/documentImporter';
import {
  createScript,
  deleteScript,
  duplicateScript,
  listScriptCategories,
  listScripts,
} from '@/db/scriptsRepo';
import { DEFAULT_CATEGORIES, radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { Script } from '@/types';

export default function ScriptsLibraryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [scripts, setScripts] = useState<Script[]>([]);
  const [categories, setCategories] = useState<string[]>(['Todas']);
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [search, setSearch] = useState('');

  const loadScripts = useCallback(async () => {
    const [items, dbCats] = await Promise.all([
      listScripts({ search, category: selectedCategory }),
      listScriptCategories(),
    ]);
    setScripts(items);
    const merged = Array.from(new Set(['Todas', ...DEFAULT_CATEGORIES, ...dbCats]));
    setCategories(merged);
  }, [search, selectedCategory]);

  useFocusEffect(
    useCallback(() => {
      void loadScripts();
    }, [loadScripts])
  );

  const handleImport = async () => {
    try {
      const doc = await pickAndImportDocument();
      if (!doc) return;
      const created = await createScript({
        title: doc.title,
        content: doc.content,
        category: selectedCategory === 'Todas' ? 'Geral' : selectedCategory,
      });
      await loadScripts();
      router.push(`/script/${created.id}`);
    } catch (err) {
      Alert.alert(
        'Erro ao importar',
        err instanceof Error ? err.message : 'Falha ao importar arquivo.'
      );
    }
  };

  const handleScriptMenu = (script: Script) => {
    Alert.alert(script.title, 'Escolha uma ação para este roteiro:', [
      {
        text: 'Editar / Renomear',
        onPress: () => router.push(`/script/${script.id}`),
      },
      {
        text: 'Duplicar',
        onPress: async () => {
          await duplicateScript(script.id);
          await loadScripts();
        },
      },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Excluir roteiro?', 'Esta ação não pode ser desfeita.', [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Excluir',
              style: 'destructive',
              onPress: async () => {
                await deleteScript(script.id);
                await loadScripts();
              },
            },
          ]);
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Roteiros</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/import-batch')}
            style={[
              styles.batchBtn,
              { backgroundColor: colors.bgElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="layers-outline" size={17} color={colors.accent} />
            <Text style={[styles.batchBtnText, { color: colors.text }]}>Lote</Text>
          </Pressable>
          <Pressable
            onPress={() => void handleImport()}
            style={[
              styles.iconBtn,
              { backgroundColor: colors.bgElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="cloud-upload-outline" size={20} color={colors.accent} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/script/new')}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Novo</Text>
          </Pressable>
        </View>
      </View>

      {/* Search bar */}
      <View
        style={[
          styles.searchBox,
          { backgroundColor: colors.bgElevated, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Pesquisar roteiros..."
          placeholderTextColor={colors.textMuted}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {search.length > 0 ? (
          <Pressable onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Categories */}
      <View style={styles.categoriesWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesContent}
        >
          {categories.map((cat) => {
            const active = cat === selectedCategory;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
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

      <FlatList
        data={scripts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <ScriptCard
            script={item}
            onPress={() => router.push(`/script/${item.id}`)}
            onPrompter={() => router.push(`/prompter/${item.id}`)}
            onRecord={() => router.push(`/record/${item.id}`)}
            onMore={() => handleScriptMenu(item)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="document-outline" size={38} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              Nenhum roteiro encontrado.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  batchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 40,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  batchBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: radii.md,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: spacing.lg,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  categoriesWrap: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  categoriesContent: {
    paddingHorizontal: spacing.lg,
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  catText: {
    fontSize: 12,
    fontWeight: '600',
  },
  list: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
  },
});
