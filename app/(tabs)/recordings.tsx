import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { formatRecordingTimer } from '@/core/camera/cameraCapabilities';
import {
  deleteRecording,
  formatFileSize,
  listRecordings,
} from '@/db/recordingsRepo';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { Recording } from '@/types';

export default function RecordingsLibraryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [recordings, setRecordings] = useState<Recording[]>([]);

  const load = useCallback(async () => {
    const items = await listRecordings();
    setRecordings(items);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const handleShare = async (rec: Recording) => {
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert('Indisponível', 'Compartilhamento não disponível neste aparelho.');
        return;
      }
      await Sharing.shareAsync(rec.fileUri, {
        mimeType: 'video/mp4',
        dialogTitle: rec.scriptTitle,
      });
    } catch {
      Alert.alert('Erro', 'Não foi possível compartilhar o vídeo.');
    }
  };

  const handleDelete = (rec: Recording) => {
    Alert.alert('Excluir gravação?', 'O arquivo de vídeo será removido deste aparelho.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await deleteRecording(rec.id);
          await load();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Gravações</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {recordings.length} {recordings.length === 1 ? 'vídeo' : 'vídeos'}
        </Text>
      </View>

      <FlatList
        data={recordings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/recording/${item.id}`)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.bgElevated,
                borderColor: colors.border,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <View style={[styles.thumb, { backgroundColor: colors.bgSurface }]}>
              <Ionicons name="play-circle" size={34} color={colors.accent} />
              <Text style={styles.durationTag}>
                {formatRecordingTimer(item.durationMs)}
              </Text>
            </View>

            <View style={styles.body}>
              <Text style={[styles.recTitle, { color: colors.text }]} numberOfLines={1}>
                {item.scriptTitle}
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>
                {item.resolution.toUpperCase()} · {item.fps} fps ·{' '}
                {item.cameraFacing === 'front' ? 'Frontal' : 'Traseira'}
              </Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {formatFileSize(item.fileSizeBytes)} ·{' '}
                {new Date(item.createdAt).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
              {item.savedToGallery ? (
                <View style={styles.savedRow}>
                  <Ionicons name="checkmark-circle" size={13} color={colors.success} />
                  <Text style={[styles.savedText, { color: colors.success }]}>
                    Salvo na galeria
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.actions}>
              <Pressable onPress={() => void handleShare(item)} hitSlop={8}>
                <Ionicons name="share-outline" size={20} color={colors.textSecondary} />
              </Pressable>
              <Pressable onPress={() => handleDelete(item)} hitSlop={8}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </Pressable>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="videocam-off-outline" size={40} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Nenhuma gravação ainda
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
              Abra um roteiro e toque em "Gravar Vídeo" para começar sua produção.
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
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  title: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 13, fontWeight: '600' },
  list: { padding: spacing.lg, paddingTop: 4, paddingBottom: spacing.xxl },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: 12,
    marginBottom: spacing.md,
    gap: 12,
  },
  thumb: {
    width: 76,
    height: 76,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationTag: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    backgroundColor: 'rgba(0,0,0,0.72)',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  body: { flex: 1, gap: 3 },
  recTitle: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12 },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  savedText: { fontSize: 11, fontWeight: '600' },
  actions: { gap: 16, paddingLeft: 4 },
  empty: { alignItems: 'center', paddingVertical: 72, gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyDesc: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
});
