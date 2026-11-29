import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ScriptCard } from '@/components/scripts/ScriptCard';
import { pickAndImportDocument } from '@/core/importers/documentImporter';
import { listRecordings } from '@/db/recordingsRepo';
import { createScript, listScripts, toggleScriptRecorded } from '@/db/scriptsRepo';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { Script } from '@/types';

const APP_LOGO = require('../../assets/icon.png');

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [recentScripts, setRecentScripts] = useState<Script[]>([]);
  const [totalScripts, setTotalScripts] = useState(0);
  const [totalRecordings, setTotalRecordings] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const [allScripts, allRecs] = await Promise.all([listScripts(), listRecordings()]);
    setTotalScripts(allScripts.length);
    setTotalRecordings(allRecs.length);
    setRecentScripts(allScripts.slice(0, 4));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleQuickImport = async () => {
    try {
      const doc = await pickAndImportDocument();
      if (!doc) return;
      const created = await createScript({
        title: doc.title,
        content: doc.content,
        category: 'Geral',
      });
      await loadData();
      router.push(`/script/${created.id}`);
    } catch (err) {
      Alert.alert(
        'Erro ao importar',
        err instanceof Error ? err.message : 'Não foi possível ler o documento.'
      );
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={[styles.logoBadge, { borderColor: colors.borderStrong }]}>
              <Image source={APP_LOGO} style={styles.logoImg} resizeMode="cover" />
            </View>
            <View>
              <Text style={[styles.brandEyebrow, { color: colors.accent }]}>
                TELEPROMPTER INTELIGENTE
              </Text>
              <Text style={[styles.brandTitle, { color: colors.text }]}>TP SANTANA</Text>
            </View>
          </View>
          <Pressable
            onPress={() => router.push('/reading-settings')}
            style={[
              styles.headerIconBtn,
              { backgroundColor: colors.bgElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="options-outline" size={20} color={colors.text} />
          </Pressable>
        </View>

        {/* Studio Quick Stats */}
        <View style={styles.statsRow}>
          <Pressable
            onPress={() => router.push('/(tabs)/scripts')}
            style={[
              styles.statCard,
              { backgroundColor: colors.bgElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="document-text-outline" size={20} color={colors.accent} />
            <Text style={[styles.statNumber, { color: colors.text }]}>{totalScripts}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Roteiros</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/recordings')}
            style={[
              styles.statCard,
              { backgroundColor: colors.bgElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="film-outline" size={20} color={colors.record} />
            <Text style={[styles.statNumber, { color: colors.text }]}>{totalRecordings}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Gravações</Text>
          </Pressable>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickGrid}>
          <Pressable
            onPress={() => router.push('/script/new')}
            style={({ pressed }) => [
              styles.quickPrimary,
              { backgroundColor: colors.primary, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Ionicons name="add-circle-outline" size={22} color="#FFFFFF" />
            <Text style={styles.quickPrimaryText}>Novo Roteiro</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/import-batch')}
            style={({ pressed }) => [
              styles.quickSecondary,
              {
                backgroundColor: colors.bgElevated,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="layers-outline" size={20} color={colors.accent} />
            <Text style={[styles.quickSecondaryText, { color: colors.text }]}>
              Importar Lote (PDF)
            </Text>
          </Pressable>
        </View>

        {/* Recent Scripts */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Roteiros Recentes</Text>
          <Pressable onPress={() => router.push('/(tabs)/scripts')}>
            <Text style={[styles.seeAll, { color: colors.accent }]}>Ver todos</Text>
          </Pressable>
        </View>

        {recentScripts.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.bgElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="document-text-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Nenhum roteiro ainda
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
              Crie ou importe um roteiro para começar a ler com sincronização por voz.
            </Text>
          </View>
        ) : (
          recentScripts.map((script) => (
            <ScriptCard
              key={script.id}
              script={script}
              onPress={() => router.push(`/script/${script.id}`)}
              onPrompter={() => router.push(`/prompter/${script.id}`)}
              onRecord={() => router.push(`/record/${script.id}`)}
              onToggleRecorded={async () => {
                const next = !script.isRecorded;
                setRecentScripts((prev) =>
                  prev.map((s) => (s.id === script.id ? { ...s, isRecorded: next } : s))
                );
                await toggleScriptRecorded(script.id, next);
              }}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBadge: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  brandEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: 4,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  quickGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  quickPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radii.md,
  },
  quickPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  quickSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  quickSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  seeAll: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
