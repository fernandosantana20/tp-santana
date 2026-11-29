import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Ionicons } from '@expo/vector-icons';
import { CountdownOverlay } from '@/components/prompter/CountdownOverlay';
import { PrompterViewport } from '@/components/prompter/PrompterViewport';
import { VoiceStatusPill } from '@/components/prompter/VoiceStatusPill';
import { AppButton } from '@/components/ui/AppButton';
import {
  AVAILABLE_QUALITIES,
  formatRecordingTimer,
  toExpoCameraVideoQuality,
} from '@/core/camera/cameraCapabilities';
import { createRecording } from '@/db/recordingsRepo';
import { getScriptById, toggleScriptRecorded } from '@/db/scriptsRepo';
import { usePermissions } from '@/hooks/usePermissions';
import { usePrompterSession } from '@/hooks/usePrompterSession';
import { useSettings } from '@/store/SettingsContext';
import { radii } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { CameraFacing, Script, VideoQuality } from '@/types';
import { heavyTap, lightTap, mediumTap, selectionTap } from '@/utils/haptics';

const OVERLAY_SIZES = [
  { label: 'Compacto', height: '32%' as const },
  { label: 'Médio', height: '45%' as const },
  { label: 'Grande', height: '58%' as const },
];

export default function VideoRecordScreen() {
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { settings, updateGeneral, updateReading } = useSettings();
  const { reading, general } = settings;

  const {
    status: permStatus,
    requestCamera,
    requestMicrophone,
    openSystemSettings,
  } = usePermissions();

  const cameraRef = useRef<CameraView | null>(null);
  const [script, setScript] = useState<Script | null>(null);
  const [loading, setLoading] = useState(true);
  const [facing, setFacing] = useState<CameraFacing>(general.defaultCamera);
  const [quality, setQuality] = useState<VideoQuality>(general.videoQuality);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [countdownVisible, setCountdownVisible] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [prompterCollapsed, setPrompterCollapsed] = useState(false);
  const [overlaySizeIdx, setOverlaySizeIdx] = useState(1);
  const [isLandscape, setIsLandscape] = useState(
    general.defaultOrientation === 'landscape'
  );

  const recordingStartTsRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!id) return;
    getScriptById(id).then((found) => {
      if (!found) {
        Alert.alert('Roteiro não encontrado');
        router.back();
        return;
      }
      setScript(found);
      setLoading(false);
    });
  }, [id, router]);

  useEffect(() => {
    const unlock = async () => {
      try {
        if (general.defaultOrientation === 'landscape') {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        } else if (general.defaultOrientation === 'portrait') {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        } else {
          await ScreenOrientation.unlockAsync();
        }
      } catch {
        // Ignore
      }
    };
    void unlock();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      void ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, [general.defaultOrientation]);

  const session = usePrompterSession({
    scriptId: script?.id ?? '',
    content: script?.content ?? '',
    initialWordIndex: script?.lastWordIndex ?? 0,
    coexistWithCamera: true,
  });

  const startTimer = () => {
    recordingStartTsRef.current = Date.now();
    setRecordingMs(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setRecordingMs(Date.now() - recordingStartTsRef.current);
    }, 250);
  };

  const stopTimer = (): number => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return recordingStartTsRef.current > 0
      ? Date.now() - recordingStartTsRef.current
      : recordingMs;
  };

  const beginCapture = useCallback(async () => {
    if (!cameraRef.current || !script) return;
    setIsRecording(true);
    setHudVisible(false); // Hide all chrome once recording starts so only text remains
    startTimer();

    // Start speech-synchronized teleprompter simultaneously with camera capture
    await session.start();

    try {
      const result = await cameraRef.current.recordAsync({
        maxDuration: 3600,
      });

      const elapsedMs = stopTimer();
      setIsRecording(false);
      setHudVisible(true);
      await session.pause();

      if (result?.uri) {
        const saved = await createRecording({
          scriptId: script.id,
          scriptTitle: script.title,
          fileUri: result.uri,
          durationMs: elapsedMs,
          resolution: quality,
          fps: general.videoFps,
          cameraFacing: facing,
        });
        await toggleScriptRecorded(script.id, true);
        router.replace(`/recording/${saved.id}`);
      }
    } catch (err) {
      stopTimer();
      setIsRecording(false);
      setHudVisible(true);
      await session.pause();
      Alert.alert(
        'Erro na gravação',
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a gravação. Tente outra resolução (ex: 1080p).'
      );
    }
  }, [facing, general.videoFps, quality, router, script, session]);

  const handleRecordPress = () => {
    if (isRecording) {
      heavyTap();
      cameraRef.current?.stopRecording();
      return;
    }
    heavyTap();
    if (reading.countdownSeconds > 0) {
      setCountdownVisible(true);
    } else {
      void beginCapture();
    }
  };

  const handleCountdownComplete = useCallback(() => {
    setCountdownVisible(false);
    void beginCapture();
  }, [beginCapture]);

  const cycleQuality = () => {
    if (isRecording) return;
    const idx = AVAILABLE_QUALITIES.indexOf(quality);
    const next = AVAILABLE_QUALITIES[(idx + 1) % AVAILABLE_QUALITIES.length]!;
    setQuality(next);
    updateGeneral({ videoQuality: next });
  };

  const toggleOrientation = async () => {
    if (isRecording) return;
    try {
      if (isLandscape) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        setIsLandscape(false);
      } else {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        setIsLandscape(true);
      }
    } catch {
      // Ignore
    }
  };

  const hasCameraAndMic =
    permStatus.camera === 'granted' && permStatus.microphone === 'granted';

  if (loading || !script) {
    return (
      <View style={[styles.center, { backgroundColor: '#000000' }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!hasCameraAndMic) {
    return (
      <SafeAreaView style={[styles.permScreen, { backgroundColor: colors.bg }]}>
        <Ionicons name="videocam-outline" size={48} color={colors.accent} />
        <Text style={[styles.permTitle, { color: colors.text }]}>
          Permissão de Câmera e Microfone
        </Text>
        <Text style={[styles.permDesc, { color: colors.textSecondary }]}>
          Para gravar vídeos com o teleprompter sobreposto e sincronização por voz, o TP
          SANTANA precisa de acesso à câmera e ao microfone. O texto do roteiro não aparece
          no vídeo final.
        </Text>
        <View style={styles.permButtons}>
          {permStatus.camera === 'denied' || permStatus.microphone === 'denied' ? (
            <AppButton
              label="Abrir Ajustes do Aparelho"
              icon="settings-outline"
              onPress={openSystemSettings}
            />
          ) : (
            <AppButton
              label="Permitir Câmera e Microfone"
              icon="checkmark-circle-outline"
              onPress={async () => {
                await requestCamera();
                await requestMicrophone();
              }}
            />
          )}
          <AppButton label="Voltar" variant="ghost" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      {/* Live Camera Feed — recorded video contains ONLY this feed + original audio */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        mode="video"
        videoQuality={toExpoCameraVideoQuality(quality)}
      />

      {/* Fullscreen tap target to bring HUD controls back when hidden during recording */}
      {!hudVisible ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            lightTap();
            setHudVisible(true);
          }}
        >
          {isRecording ? (
            <View style={[styles.stealthRecDot, { top: Math.max(12, insets.top + 4) }]} />
          ) : null}
        </Pressable>
      ) : null}

      {/* Top HUD (auto-hides once recording starts so nothing distracts the speaker) */}
      {hudVisible ? (
        <SafeAreaView style={styles.topHud} pointerEvents="box-none">
          <View style={styles.topRow}>
            <Pressable
              onPress={() => {
                if (isRecording) {
                  Alert.alert(
                    'Gravação em andamento',
                    'Deseja encerrar e salvar a gravação atual?',
                    [
                      { text: 'Continuar gravando', style: 'cancel' },
                      {
                        text: 'Encerrar e salvar',
                        style: 'destructive',
                        onPress: () => cameraRef.current?.stopRecording(),
                      },
                    ]
                  );
                  return;
                }
                lightTap();
                void session.pause();
                router.back();
              }}
              style={styles.hudBtn}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>

            <View style={styles.centerTopStack}>
              {isRecording ? (
                <View style={styles.recPill}>
                  <View style={styles.recDot} />
                  <Text style={styles.recTime}>{formatRecordingTimer(recordingMs)}</Text>
                </View>
              ) : null}
              <VoiceStatusPill
                voiceSyncEnabled={session.voiceSyncEnabled}
                isPlaying={session.isPlaying}
                status={session.speechStatus}
              />
            </View>

            <View style={styles.topRight}>
              {isRecording ? (
                <Pressable
                  onPress={() => {
                    lightTap();
                    setHudVisible(false);
                  }}
                  style={styles.hudBtn}
                >
                  <Ionicons name="eye-off-outline" size={18} color="#FFFFFF" />
                </Pressable>
              ) : (
                <Pressable onPress={cycleQuality} style={styles.badgeBtn}>
                  <Text style={styles.badgeText}>
                    {quality.toUpperCase()} · {general.videoFps}
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => setPrompterCollapsed((v) => !v)}
                style={styles.hudBtn}
              >
                <Ionicons
                  name={prompterCollapsed ? 'chevron-down' : 'chevron-up'}
                  size={18}
                  color="#FFFFFF"
                />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      ) : null}

      {/* Translucent Teleprompter Overlay — hugs the top edge near the front camera lens when HUD is hidden */}
      {!prompterCollapsed ? (
        <View
          style={[
            styles.prompterOverlayBox,
            {
              top: hudVisible ? Math.max(108, insets.top + 58) : Math.max(4, insets.top + 2),
              height: OVERLAY_SIZES[overlaySizeIdx]?.height ?? '45%',
            },
          ]}
        >
          {hudVisible ? (
            <View style={styles.overlayProgressTrack}>
              <View
                style={[
                  styles.overlayProgressFill,
                  { width: `${Math.round(Math.max(0, Math.min(1, session.progress)) * 100)}%` },
                ]}
              />
            </View>
          ) : null}
          <PrompterViewport
            tokens={session.tokens}
            currentWordIndex={session.currentWordIndex}
            reading={reading}
            overlayMode
            frontCameraTopAnchor={facing === 'front'}
            onBackgroundPress={() => {
              if (!hudVisible) {
                lightTap();
                setHudVisible(true);
              }
            }}
            onSelectWord={(idx) => {
              if (!hudVisible) {
                lightTap();
                setHudVisible(true);
                return;
              }
              session.jumpToWord(idx);
            }}
          />
        </View>
      ) : null}

      {/* Bottom Camera & Prompter Controls (auto-hides during recording, returns on tap) */}
      {hudVisible ? (
        <SafeAreaView edges={['bottom']} style={styles.bottomHud} pointerEvents="box-none">
        <View style={styles.quickStrip}>
          <Pressable
            onPress={() => {
              selectionTap();
              void session.toggleVoiceSync();
            }}
            style={[
              styles.chip,
              session.voiceSyncEnabled
                ? { backgroundColor: 'rgba(16, 185, 129, 0.28)', borderColor: '#10B981' }
                : undefined,
            ]}
          >
            <Ionicons
              name={session.voiceSyncEnabled ? 'mic' : 'mic-off'}
              size={14}
              color="#FFFFFF"
            />
            <Text style={styles.chipText}>
              {session.voiceSyncEnabled ? 'Voz ON' : 'Voz OFF'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              lightTap();
              setOverlaySizeIdx((prev) => (prev + 1) % OVERLAY_SIZES.length);
            }}
            style={styles.chip}
          >
            <Ionicons name="resize-outline" size={14} color="#FFFFFF" />
            <Text style={styles.chipText}>{OVERLAY_SIZES[overlaySizeIdx]?.label}</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              lightTap();
              updateReading({ fontSize: Math.max(20, reading.fontSize - 2) });
            }}
            style={styles.chip}
          >
            <Text style={styles.chipText}>A-</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              lightTap();
              updateReading({ fontSize: Math.min(64, reading.fontSize + 2) });
            }}
            style={styles.chip}
          >
            <Text style={styles.chipText}>A+</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              selectionTap();
              updateReading({ mirrorHorizontal: !reading.mirrorHorizontal });
            }}
            style={[
              styles.chip,
              reading.mirrorHorizontal ? { borderColor: '#38BDF8' } : undefined,
            ]}
          >
            <Ionicons name="swap-horizontal" size={14} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => {
              lightTap();
              void toggleOrientation();
            }}
            style={styles.chip}
          >
            <Ionicons name="phone-landscape-outline" size={14} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => {
              lightTap();
              router.push('/reading-settings');
            }}
            style={styles.chip}
          >
            <Ionicons name="options-outline" size={14} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.shutterRow}>
          <Pressable
            onPress={() => {
              mediumTap();
              void session.restart();
            }}
            style={styles.sideAction}
          >
            <Ionicons name="refresh" size={22} color="#FFFFFF" />
            <Text style={styles.sideLabel}>Início</Text>
          </Pressable>

          <Pressable
            onPress={handleRecordPress}
            style={[
              styles.shutterOuter,
              { borderColor: isRecording ? '#EF4444' : '#FFFFFF' },
            ]}
          >
            <View
              style={[
                styles.shutterInner,
                isRecording ? styles.shutterStop : styles.shutterRecord,
              ]}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              if (isRecording) return;
              mediumTap();
              const next: CameraFacing = facing === 'front' ? 'back' : 'front';
              setFacing(next);
              updateGeneral({ defaultCamera: next });
            }}
            style={[styles.sideAction, { opacity: isRecording ? 0.35 : 1 }]}
          >
            <Ionicons name="camera-reverse-outline" size={24} color="#FFFFFF" />
            <Text style={styles.sideLabel}>
              {facing === 'front' ? 'Frontal' : 'Traseira'}
            </Text>
          </Pressable>
        </View>
        </SafeAreaView>
      ) : null}

      <CountdownOverlay
        seconds={reading.countdownSeconds}
        visible={countdownVisible}
        onComplete={handleCountdownComplete}
        onCancel={() => {
          lightTap();
          setCountdownVisible(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  permScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 14,
  },
  permTitle: { fontSize: 21, fontWeight: '800', textAlign: 'center' },
  permDesc: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  permButtons: { width: '100%', gap: 10, marginTop: 12 },
  topHud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 25,
    paddingHorizontal: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hudBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(10, 12, 18, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: 'rgba(10, 12, 18, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  recPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(185, 28, 28, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  stealthRecDot: {
    position: 'absolute',
    right: 16,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
    opacity: 0.9,
    zIndex: 30,
  },
  recTime: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  centerTopStack: { alignItems: 'center', gap: 5 },
  overlayProgressTrack: {
    height: 3,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  overlayProgressFill: {
    height: 3,
    backgroundColor: '#38BDF8',
  },
  prompterOverlayBox: {
    position: 'absolute',
    top: 108,
    left: 12,
    right: 12,
    height: '45%',
    borderRadius: radii.xl,
    overflow: 'hidden',
    zIndex: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  bottomHud: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    zIndex: 25,
    paddingHorizontal: 16,
    gap: 14,
  },
  quickStrip: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
    backgroundColor: 'rgba(10, 12, 18, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  chipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 6,
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  shutterInner: {},
  shutterRecord: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EF4444',
  },
  shutterStop: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#EF4444',
  },
  sideAction: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 64,
    gap: 4,
  },
  sideLabel: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '600',
  },
});
