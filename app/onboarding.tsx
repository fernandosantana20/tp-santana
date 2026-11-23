import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/ui/AppButton';
import { usePermissions, PermissionState } from '@/hooks/usePermissions';
import { useSettings } from '@/store/SettingsContext';
import { radii, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { updateGeneral } = useSettings();
  const {
    status,
    requestCamera,
    requestMicrophone,
    requestSpeech,
    openSystemSettings,
  } = usePermissions();

  const finishOnboarding = () => {
    updateGeneral({ onboardingCompleted: true });
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={[styles.badge, { backgroundColor: colors.bgSubtle }]}>
            <Ionicons name="sparkles" size={14} color={colors.accent} />
            <Text style={[styles.badgeText, { color: colors.accent }]}>
              SINCRONIZAÇÃO PALAVRA POR PALAVRA
            </Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            Bem-vindo ao TP SANTANA
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            O texto acompanha a velocidade real da sua voz, pausa automaticamente quando você
            para de falar e grava vídeos profissionais sem exibir o roteiro no arquivo final.
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          PERMISSÕES E PRIVACIDADE
        </Text>
        <Text style={[styles.privacyNote, { color: colors.textSecondary }]}>
          Seus roteiros e gravações ficam salvos localmente no seu aparelho. Você pode
          conceder as permissões agora ou apenas quando for utilizar cada recurso.
        </Text>

        <PermissionCard
          icon="mic-outline"
          title="Microfone"
          description="Necessário para ouvir sua leitura em tempo real e captar o áudio das gravações."
          state={status.microphone}
          onRequest={() => void requestMicrophone()}
          onSettings={openSystemSettings}
        />

        <PermissionCard
          icon="chatbubble-ellipses-outline"
          title="Reconhecimento de Fala"
          description="Usa o serviço nativo do sistema (Apple Speech / Android) para alinhar cada palavra falada ao roteiro."
          state={status.speech}
          onRequest={() => void requestSpeech()}
          onSettings={openSystemSettings}
        />

        <PermissionCard
          icon="videocam-outline"
          title="Câmera"
          description="Permite gravar vídeos com a câmera frontal ou traseira enquanto acompanha o roteiro."
          state={status.camera}
          onRequest={() => void requestCamera()}
          onSettings={openSystemSettings}
        />

        <View style={styles.footer}>
          <AppButton
            label="Começar a Usar"
            icon="arrow-forward"
            onPress={finishOnboarding}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PermissionCard({
  icon,
  title,
  description,
  state,
  onRequest,
  onSettings,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  state: PermissionState;
  onRequest: () => void;
  onSettings: () => void;
}) {
  const { colors } = useTheme();
  const granted = state === 'granted';
  const denied = state === 'denied';

  return (
    <View
      style={[
        styles.permCard,
        { backgroundColor: colors.bgElevated, borderColor: colors.border },
      ]}
    >
      <View style={[styles.permIcon, { backgroundColor: colors.bgSurface }]}>
        <Ionicons
          name={icon}
          size={22}
          color={granted ? colors.success : colors.accent}
        />
      </View>
      <View style={styles.permBody}>
        <View style={styles.permTop}>
          <Text style={[styles.permTitle, { color: colors.text }]}>{title}</Text>
          {granted ? (
            <View style={[styles.statusTag, { backgroundColor: 'rgba(16,185,129,0.16)' }]}>
              <Ionicons name="checkmark-circle" size={14} color={colors.success} />
              <Text style={[styles.statusTagText, { color: colors.success }]}>Autorizado</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.permDesc, { color: colors.textSecondary }]}>
          {description}
        </Text>
        {!granted ? (
          <View style={styles.permAction}>
            <AppButton
              label={denied ? 'Abrir Ajustes' : 'Permitir'}
              variant={denied ? 'ghost' : 'secondary'}
              compact
              onPress={denied ? onSettings : onRequest}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  hero: {
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  privacyNote: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  permCard: {
    flexDirection: 'row',
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: 12,
  },
  permIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBody: {
    flex: 1,
  },
  permTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  permTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  permDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  permAction: {
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  statusTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    marginTop: spacing.lg,
  },
});
