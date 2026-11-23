import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ActionRow,
  SectionHeader,
  SegmentedRow,
  SliderRow,
  SwitchRow,
} from '@/components/ui/SettingRow';
import { usePermissions } from '@/hooks/usePermissions';
import { isSupabaseConfigured } from '@/services/supabase/client';
import { useSettings } from '@/store/SettingsContext';
import { radii, spacing, SUPPORTED_LANGUAGES } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import {
  CameraFacing,
  OrientationPreference,
  RecognitionSensitivity,
  VideoFps,
  VideoQuality,
} from '@/types';

export default function GeneralSettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { settings, updateGeneral, updateReading } = useSettings();
  const { status, requestCamera, requestMicrophone, requestSpeech, openSystemSettings } =
    usePermissions();

  const { general, reading } = settings;

  const currentLangLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === general.language)?.label ?? general.language;

  const cycleLanguage = () => {
    Alert.alert(
      'Idioma do Reconhecimento',
      'Selecione o idioma padrão para o reconhecimento de fala:',
      [
        ...SUPPORTED_LANGUAGES.map((lang) => ({
          text: lang.label,
          onPress: () => updateGeneral({ language: lang.code }),
        })),
        { text: 'Cancelar', style: 'cancel' as const },
      ]
    );
  };

  const permLabel = (state: string) =>
    state === 'granted' ? 'Autorizada' : state === 'denied' ? 'Negada' : 'Pendente';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Configurações</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SectionHeader title="Reconhecimento de Fala" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <ActionRow
            label="Idioma do reconhecimento"
            value={currentLangLabel}
            icon="language-outline"
            onPress={cycleLanguage}
          />
          <SegmentedRow<RecognitionSensitivity>
            label="Sensibilidade do alinhamento"
            value={general.sensitivity}
            options={[
              { label: 'Conservadora', value: 'low' },
              { label: 'Equilibrada', value: 'balanced' },
              { label: 'Sensível', value: 'high' },
            ]}
            onChange={(val) => updateGeneral({ sensitivity: val })}
          />
          <SliderRow
            label="Tolerância de pausas (respiração)"
            valueLabel={`${(general.pauseToleranceMs / 1000).toFixed(1)}s`}
            value={general.pauseToleranceMs}
            minimumValue={500}
            maximumValue={3000}
            step={100}
            onValueChange={(val) => updateGeneral({ pauseToleranceMs: val })}
          />
        </View>

        <SectionHeader title="Leitura e Teleprompter" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <SliderRow
            label="Tamanho padrão da fonte"
            valueLabel={`${reading.fontSize} pt`}
            value={reading.fontSize}
            minimumValue={20}
            maximumValue={68}
            step={2}
            onValueChange={(val) => updateReading({ fontSize: val })}
          />
          <SliderRow
            label="Velocidade auxiliar (modo manual)"
            valueLabel={`${reading.auxiliarySpeedWpm} ppm`}
            value={reading.auxiliarySpeedWpm}
            minimumValue={80}
            maximumValue={240}
            step={5}
            onValueChange={(val) => updateReading({ auxiliarySpeedWpm: val })}
          />
          <ActionRow
            label="Personalização avançada de leitura"
            value="Cores, margens, espelho"
            icon="color-palette-outline"
            onPress={() => router.push('/reading-settings')}
          />
        </View>

        <SectionHeader title="Câmera e Gravação" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <SegmentedRow<CameraFacing>
            label="Câmera padrão"
            value={general.defaultCamera}
            options={[
              { label: 'Frontal', value: 'front' },
              { label: 'Traseira', value: 'back' },
            ]}
            onChange={(val) => updateGeneral({ defaultCamera: val })}
          />
          <SegmentedRow<VideoQuality>
            label="Qualidade de vídeo"
            value={general.videoQuality}
            options={[
              { label: '720p', value: '720p' },
              { label: '1080p', value: '1080p' },
              { label: '4K', value: '4k' },
            ]}
            onChange={(val) => updateGeneral({ videoQuality: val })}
          />
          <SegmentedRow<VideoFps>
            label="Taxa de quadros (FPS)"
            value={general.videoFps}
            options={[
              { label: '24 fps', value: 24 },
              { label: '30 fps', value: 30 },
              { label: '60 fps', value: 60 },
            ]}
            onChange={(val) => updateGeneral({ videoFps: val })}
          />
        </View>

        <SectionHeader title="Interface e Orientação" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <SwitchRow
            label="Tema escuro"
            description="Recomendado para estúdio e menor consumo de bateria em telas OLED."
            value={general.theme === 'dark'}
            onValueChange={(dark) => updateGeneral({ theme: dark ? 'dark' : 'light' })}
          />
          <SegmentedRow<OrientationPreference>
            label="Orientação padrão do teleprompter"
            value={general.defaultOrientation}
            options={[
              { label: 'Automática', value: 'auto' },
              { label: 'Vertical', value: 'portrait' },
              { label: 'Horizontal', value: 'landscape' },
            ]}
            onChange={(val) => updateGeneral({ defaultOrientation: val })}
          />
        </View>

        <SectionHeader title="Permissões e Privacidade" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <ActionRow
            label="Câmera"
            value={permLabel(status.camera)}
            icon="videocam-outline"
            onPress={() =>
              status.camera === 'denied' ? openSystemSettings() : void requestCamera()
            }
          />
          <ActionRow
            label="Microfone"
            value={permLabel(status.microphone)}
            icon="mic-outline"
            onPress={() =>
              status.microphone === 'denied' ? openSystemSettings() : void requestMicrophone()
            }
          />
          <ActionRow
            label="Reconhecimento de fala"
            value={permLabel(status.speech)}
            icon="chatbubble-outline"
            onPress={() =>
              status.speech === 'denied' ? openSystemSettings() : void requestSpeech()
            }
          />
          <ActionRow
            label="Sincronização em nuvem (Supabase)"
            value={isSupabaseConfigured() ? 'Pronto (opcional)' : '100% Local (SQLite)'}
            icon="cloud-offline-outline"
            onPress={() =>
              Alert.alert(
                'Privacidade Local',
                'Por padrão, todos os roteiros e gravações permanecem exclusivamente no seu aparelho (SQLite). A integração opcional com Supabase pode ser ativada via variáveis de ambiente.'
              )
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: 26, fontWeight: '800' },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
