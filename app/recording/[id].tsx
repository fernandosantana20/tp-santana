import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/ui/AppButton';
import { formatRecordingTimer } from '@/core/camera/cameraCapabilities';
import {
  deleteRecording,
  formatFileSize,
  getRecordingById,
  markRecordingSavedToGallery,
} from '@/db/recordingsRepo';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { Recording } from '@/types';

export default function VideoPlaybackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const [recording, setRecording] = useState<Recording | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingGallery, setSavingGallery] = useState(false);

  useEffect(() => {
    if (!id) return;
    getRecordingById(id).then((found) => {
      if (!found) {
        Alert.alert('Gravação não encontrada');
        router.back();
        return;
      }
      setRecording(found);
      setLoading(false);
    });
  }, [id, router]);

  const player = useVideoPlayer(recording?.fileUri ?? '', (p) => {
    p.loop = false;
  });

  const handleSaveToGallery = async () => {
    if (!recording) return;
    setSavingGallery(true);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permissão necessária',
          'Permita acesso à galeria nas configurações para salvar o vídeo.'
        );
        return;
      }
      await MediaLibrary.saveToLibraryAsync(recording.fileUri);
      await markRecordingSavedToGallery(recording.id);
      setRecording({ ...recording, savedToGallery: true });
      Alert.alert('Salvo na Galeria', 'Seu vídeo foi salvo com sucesso na galeria.');
    } catch {
      Alert.alert('Erro', 'Não foi possível salvar o vídeo na galeria.');
    } finally {
      setSavingGallery(false);
    }
  };

  const handleShare = async () => {
    if (!recording) return;
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert('Indisponível', 'Compartilhamento não disponível neste dispositivo.');
        return;
      }
      await Sharing.shareAsync(recording.fileUri, {
        mimeType: 'video/mp4',
        dialogTitle: recording.scriptTitle,
      });
    } catch {
      Alert.alert('Erro', 'Não foi possível compartilhar o arquivo.');
    }
  };

  const handleDelete = () => {
    if (!recording) return;
    Alert.alert('Excluir vídeo?', 'O arquivo será removido permanentemente do app.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          await deleteRecording(recording.id);
          router.back();
        },
      },
    ]);
  };

  if (loading || !recording) {
    return (
      <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {recording.scriptTitle}
        </Text>
        <Pressable onPress={handleDelete} hitSlop={8}>
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
        </Pressable>
      </View>

      <View style={styles.playerWrap}>
        <VideoView
          player={player}
          style={styles.video}
          allowsFullscreen
          allowsPictureInPicture
          contentFit="contain"
        />
      </View>

      <View style={[styles.infoCard, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>Duração</Text>
          <Text style={[styles.metaVal, { color: colors.text }]}>
            {formatRecordingTimer(recording.durationMs)}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>Qualidade</Text>
          <Text style={[styles.metaVal, { color: colors.text }]}>
            {recording.resolution.toUpperCase()} · {recording.fps} fps (
            {recording.cameraFacing === 'front' ? 'Frontal' : 'Traseira'})
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: colors.textSecondary }]}>Tamanho</Text>
          <Text style={[styles.metaVal, { color: colors.text }]}>
            {formatFileSize(recording.fileSizeBytes)}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton
          label={recording.savedToGallery ? 'Salvo na Galeria' : 'Salvar na Galeria'}
          icon={recording.savedToGallery ? 'checkmark-circle' : 'download-outline'}
          loading={savingGallery}
          onPress={() => void handleSaveToGallery()}
          style={{ flex: 1 }}
        />
        <AppButton
          label="Compartilhar"
          variant="secondary"
          icon="share-social-outline"
          onPress={() => void handleShare()}
          style={{ flex: 1 }}
        />
      </View>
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
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center', marginHorizontal: 10 },
  playerWrap: {
    flex: 1,
    backgroundColor: '#000000',
    margin: spacing.md,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  video: { flex: 1 },
  infoCard: {
    marginHorizontal: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: { fontSize: 13 },
  metaVal: { fontSize: 13, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    gap: 10,
    padding: spacing.md,
  },
});
