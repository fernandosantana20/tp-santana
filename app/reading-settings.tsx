import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '@/components/ui/AppButton';
import {
  SectionHeader,
  SegmentedRow,
  SliderRow,
  SwitchRow,
} from '@/components/ui/SettingRow';
import { useSettings } from '@/store/SettingsContext';
import {
  PROMPTER_COLOR_PRESETS,
  radii,
  resolveFontFamily,
  spacing,
} from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { FontFamilyOption, FontWeightOption } from '@/types';

export default function ReadingSettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { settings, updateReading, resetReadingSettings } = useSettings();
  const { reading } = settings;

  const previewFontFamily = resolveFontFamily(reading.fontFamily);
  const mirrorTransform: ({ scaleX: number } | { scaleY: number })[] = [];
  if (reading.mirrorHorizontal) mirrorTransform.push({ scaleX: -1 });
  if (reading.mirrorVertical) mirrorTransform.push({ scaleY: -1 });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Configurações de Leitura
        </Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Live Preview */}
      <View
        style={[
          styles.previewBox,
          {
            backgroundColor: reading.backgroundColor,
            borderBottomColor: colors.border,
          },
        ]}
      >
        {(reading.guideLineThickness ?? 1) > 0 ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 16,
              right: 16,
              top: '50%',
              height: reading.guideLineThickness ?? 1,
              backgroundColor: reading.highlightColor,
              opacity: Math.min(0.45, 0.14 + (reading.guideLineThickness ?? 1) * 0.08),
            }}
          />
        ) : null}
        <View
          style={[
            {
              width: `${reading.textWidthPercent}%`,
              paddingHorizontal: Math.min(reading.horizontalMargin, 28),
            },
            mirrorTransform.length > 0 ? { transform: mirrorTransform } : undefined,
          ]}
        >
          <Text
            numberOfLines={3}
            style={{
              fontSize: Math.min(reading.fontSize, 36),
              lineHeight: Math.round(Math.min(reading.fontSize, 36) * reading.lineHeightMultiplier),
              fontFamily: previewFontFamily,
              fontWeight:
                reading.fontWeight === 'regular'
                  ? '400'
                  : reading.fontWeight === 'bold'
                    ? '800'
                    : '600',
              color: reading.textColor,
            }}
          >
            <Text style={{ opacity: 0.4 }}>O texto </Text>
            <Text
              style={{
                color: reading.highlightColor,
                backgroundColor: reading.highlightBgColor,
                fontWeight: '800',
              }}
            >
              acompanha
            </Text>
            <Text> a sua fala em tempo real com suavidade.</Text>
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SectionHeader title="Cores do Teleprompter" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.presetsRow}
        >
          {PROMPTER_COLOR_PRESETS.map((preset) => {
            const active =
              preset.backgroundColor === reading.backgroundColor &&
              preset.highlightColor === reading.highlightColor;
            return (
              <Pressable
                key={preset.id}
                onPress={() =>
                  updateReading({
                    backgroundColor: preset.backgroundColor,
                    textColor: preset.textColor,
                    highlightColor: preset.highlightColor,
                    highlightBgColor: preset.highlightBgColor,
                  })
                }
                style={[
                  styles.presetCard,
                  {
                    backgroundColor: preset.backgroundColor,
                    borderColor: active ? colors.accent : colors.border,
                    borderWidth: active ? 2 : 1,
                  },
                ]}
              >
                <Text style={{ color: preset.highlightColor, fontWeight: '800', fontSize: 16 }}>
                  Aa
                </Text>
                <Text
                  style={{ color: preset.textColor, fontSize: 11, fontWeight: '600' }}
                  numberOfLines={1}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <SectionHeader title="Tipografia e Layout" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <SliderRow
            label="Tamanho da fonte"
            valueLabel={`${reading.fontSize} pt`}
            value={reading.fontSize}
            minimumValue={20}
            maximumValue={72}
            step={2}
            onValueChange={(val) => updateReading({ fontSize: val })}
          />
          <SliderRow
            label="Espaçamento entre linhas"
            valueLabel={`${reading.lineHeightMultiplier.toFixed(2)}x`}
            value={reading.lineHeightMultiplier}
            minimumValue={1.15}
            maximumValue={2.0}
            step={0.05}
            onValueChange={(val) =>
              updateReading({ lineHeightMultiplier: Number(val.toFixed(2)) })
            }
          />
          <SliderRow
            label="Largura do texto"
            valueLabel={`${reading.textWidthPercent}%`}
            value={reading.textWidthPercent}
            minimumValue={55}
            maximumValue={100}
            step={5}
            onValueChange={(val) => updateReading({ textWidthPercent: val })}
          />
          <SliderRow
            label="Margens laterais"
            valueLabel={`${reading.horizontalMargin} px`}
            value={reading.horizontalMargin}
            minimumValue={8}
            maximumValue={64}
            step={4}
            onValueChange={(val) => updateReading({ horizontalMargin: val })}
          />
          <SliderRow
            label="Espessura da linha guia"
            valueLabel={
              (reading.guideLineThickness ?? 1) === 0
                ? 'Oculta'
                : `${reading.guideLineThickness ?? 1} px`
            }
            value={reading.guideLineThickness ?? 1}
            minimumValue={0}
            maximumValue={4}
            step={1}
            onValueChange={(val) => updateReading({ guideLineThickness: val })}
          />
          <SegmentedRow<FontWeightOption>
            label="Espessura do texto (peso da fonte)"
            value={reading.fontWeight ?? 'medium'}
            options={[
              { label: 'Fina', value: 'regular' },
              { label: 'Média', value: 'medium' },
              { label: 'Forte', value: 'bold' },
            ]}
            onChange={(val) => updateReading({ fontWeight: val })}
          />
          <SliderRow
            label="Opacidade sobre a câmera"
            valueLabel={`${Math.round(reading.overlayOpacity * 100)}%`}
            value={reading.overlayOpacity}
            minimumValue={0.2}
            maximumValue={0.95}
            step={0.05}
            onValueChange={(val) =>
              updateReading({ overlayOpacity: Number(val.toFixed(2)) })
            }
          />
          <SegmentedRow<FontFamilyOption>
            label="Tipografia"
            value={reading.fontFamily}
            options={[
              { label: 'Padrão', value: 'system' },
              { label: 'Sans', value: 'sans' },
              { label: 'Serifa', value: 'serif' },
              { label: 'Mono', value: 'mono' },
            ]}
            onChange={(val) => updateReading({ fontFamily: val })}
          />
        </View>

        <SectionHeader title="Espelhamento (Rig / Teleprompter Físico)" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <SwitchRow
            label="Espelhamento horizontal"
            description="Inverte apenas o texto horizontalmente para uso com vidro beam-splitter."
            value={reading.mirrorHorizontal}
            onValueChange={(val) => updateReading({ mirrorHorizontal: val })}
          />
          <SwitchRow
            label="Inversão vertical"
            description="Inverte apenas o texto verticalmente, mantendo os controles normais."
            value={reading.mirrorVertical}
            onValueChange={(val) => updateReading({ mirrorVertical: val })}
          />
        </View>

        <SectionHeader title="Controle de Leitura" />
        <View style={[styles.card, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
          <SwitchRow
            label="Sincronização inteligente por voz"
            description="Avança o roteiro palavra por palavra conforme sua fala real."
            value={reading.voiceSyncEnabled}
            onValueChange={(val) => updateReading({ voiceSyncEnabled: val })}
          />
          <SegmentedRow<0 | 3 | 5>
            label="Contagem regressiva antes de iniciar"
            value={reading.countdownSeconds}
            options={[
              { label: 'Desativada', value: 0 },
              { label: '3 seg', value: 3 },
              { label: '5 seg', value: 5 },
            ]}
            onChange={(val) => updateReading({ countdownSeconds: val })}
          />
          <SliderRow
            label="Velocidade auxiliar (quando voz desligada)"
            valueLabel={`${reading.auxiliarySpeedWpm} ppm`}
            value={reading.auxiliarySpeedWpm}
            minimumValue={80}
            maximumValue={240}
            step={5}
            onValueChange={(val) => updateReading({ auxiliarySpeedWpm: val })}
          />
        </View>

        <View style={styles.resetWrap}>
          <AppButton
            label="Restaurar Padrões de Leitura"
            variant="ghost"
            icon="refresh-outline"
            onPress={resetReadingSettings}
          />
        </View>
      </ScrollView>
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
  previewBox: {
    height: 138,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  presetsRow: { gap: 10, paddingVertical: 4 },
  presetCard: {
    width: 104,
    height: 70,
    borderRadius: radii.md,
    padding: 10,
    justifyContent: 'space-between',
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  resetWrap: {
    marginTop: spacing.xl,
  },
});
