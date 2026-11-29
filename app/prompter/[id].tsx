import React, { useCallback, useEffect, useState } from 'react';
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
import { useKeepAwake } from 'expo-keep-awake';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Ionicons } from '@expo/vector-icons';
import { CountdownOverlay } from '@/components/prompter/CountdownOverlay';
import { PrompterControls } from '@/components/prompter/PrompterControls';
import { PrompterViewport } from '@/components/prompter/PrompterViewport';
import { VoiceStatusPill } from '@/components/prompter/VoiceStatusPill';
import { estimateReadingSeconds, formatDuration } from '@/core/alignment/tokenizer';
import { getScriptById, toggleScriptRecorded } from '@/db/scriptsRepo';
import { usePrompterSession } from '@/hooks/usePrompterSession';
import { useSettings } from '@/store/SettingsContext';
import { useTheme } from '@/theme/ThemeContext';
import { Script } from '@/types';
import { lightTap } from '@/utils/haptics';

export default function TeleprompterScreen() {
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { settings, updateReading } = useSettings();
  const { reading, general } = settings;

  const [script, setScript] = useState<Script | null>(null);
  const [loading, setLoading] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [countdownVisible, setCountdownVisible] = useState(false);
  const [isLandscape, setIsLandscape] = useState(
    general.defaultOrientation === 'landscape'
  );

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

  // Apply default orientation preference on enter and restore on exit
  useEffect(() => {
    const applyDefault = async () => {
      try {
        if (general.defaultOrientation === 'landscape') {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        } else if (general.defaultOrientation === 'portrait') {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        } else {
          await ScreenOrientation.unlockAsync();
        }
      } catch {
        // Ignore on unsupported devices
      }
    };
    void applyDefault();

    return () => {
      void ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, [general.defaultOrientation]);

  const session = usePrompterSession({
    scriptId: script?.id ?? '',
    content: script?.content ?? '',
    initialWordIndex: script?.lastWordIndex ?? 0,
    coexistWithCamera: false,
  });

  const handleTogglePlay = useCallback(() => {
    if (session.isPlaying) {
      void session.pause();
      setControlsVisible(true);
    } else if (reading.countdownSeconds > 0) {
      setCountdownVisible(true);
    } else {
      setControlsVisible(false);
      void session.start();
    }
  }, [reading.countdownSeconds, session]);

  const handleCountdownComplete = useCallback(() => {
    setCountdownVisible(false);
    setControlsVisible(false);
    void session.start();
  }, [session]);

  const handleToggleOrientation = async () => {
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

  if (loading || !script) {
    return (
      <View style={[styles.center, { backgroundColor: '#000000' }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: reading.backgroundColor }]}>
      <PrompterViewport
        tokens={session.tokens}
        currentWordIndex={session.currentWordIndex}
        reading={reading}
        onBackgroundPress={() => {
          if (!controlsVisible) {
            lightTap();
            setControlsVisible(true);
          }
        }}
        onSelectWord={(idx) => {
          if (!controlsVisible) {
            lightTap();
            setControlsVisible(true);
            return;
          }
          session.jumpToWord(idx);
        }}
      />

      {/* Top HUD (hidden automatically during active reading for distraction-free focus) */}
      {controlsVisible ? (
        <SafeAreaView style={styles.topOverlay} pointerEvents="box-none">
          <View style={styles.topRow}>
            <Pressable
              onPress={async () => {
                await session.pause();
                router.back();
              }}
              style={styles.hudBtn}
            >
              <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
            </Pressable>

            <View style={styles.centerHud}>
              <VoiceStatusPill
                voiceSyncEnabled={session.voiceSyncEnabled}
                isPlaying={session.isPlaying}
                status={session.speechStatus}
              />
              {session.tokens.length > 0 ? (
                <Text style={styles.remainingText}>
                  {Math.max(0, session.tokens.length - session.currentWordIndex - 1)} pal. ·{' '}
                  {formatDuration(
                    estimateReadingSeconds(
                      Math.max(0, session.tokens.length - session.currentWordIndex - 1),
                      reading.auxiliarySpeedWpm
                    )
                  )}
                </Text>
              ) : null}
            </View>

            <View style={styles.topRightGroup}>
              <Pressable
                onPress={async () => {
                  const next = !script.isRecorded;
                  lightTap();
                  setScript({ ...script, isRecorded: next });
                  await toggleScriptRecorded(script.id, next);
                }}
                style={[
                  styles.hudBtn,
                  script.isRecorded
                    ? { backgroundColor: 'rgba(16, 185, 129, 0.88)' }
                    : undefined,
                ]}
              >
                <Ionicons
                  name={script.isRecorded ? 'checkbox' : 'square-outline'}
                  size={18}
                  color="#FFFFFF"
                />
              </Pressable>
              <Pressable
                onPress={() => {
                  void session.pause();
                  router.replace(`/record/${script.id}`);
                }}
                style={[styles.hudBtn, { backgroundColor: 'rgba(239, 68, 68, 0.85)' }]}
              >
                <Ionicons name="videocam" size={18} color="#FFFFFF" />
              </Pressable>
              <Pressable
                onPress={() => setControlsVisible(false)}
                style={styles.hudBtn}
              >
                <Ionicons name="eye-off-outline" size={18} color="#F8FAFC" />
              </Pressable>
            </View>
          </View>

          {session.speechStatus.lastError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="warning-outline" size={14} color="#FDE68A" />
              <Text style={styles.errorText} numberOfLines={2}>
                {session.speechStatus.lastError}
              </Text>
            </View>
          ) : null}
        </SafeAreaView>
      ) : null}

      {/* Bottom Controls (never mirrored) */}
      {controlsVisible ? (
        <SafeAreaView edges={['bottom']} style={styles.bottomOverlay} pointerEvents="box-none">
          <PrompterControls
            isPlaying={session.isPlaying}
            voiceSyncEnabled={session.voiceSyncEnabled}
            mirrorHorizontal={reading.mirrorHorizontal}
            mirrorVertical={reading.mirrorVertical}
            fontSize={reading.fontSize}
            progress={session.progress}
            onTogglePlay={handleTogglePlay}
            onRestart={() => void session.restart()}
            onRewind={() => session.stepWords(-5)}
            onForward={() => session.stepWords(5)}
            onToggleVoice={() => void session.toggleVoiceSync()}
            onDecreaseFont={() =>
              updateReading({ fontSize: Math.max(20, reading.fontSize - 2) })
            }
            onIncreaseFont={() =>
              updateReading({ fontSize: Math.min(72, reading.fontSize + 2) })
            }
            onToggleMirrorH={() =>
              updateReading({ mirrorHorizontal: !reading.mirrorHorizontal })
            }
            onToggleMirrorV={() =>
              updateReading({ mirrorVertical: !reading.mirrorVertical })
            }
            onToggleOrientation={() => void handleToggleOrientation()}
            onOpenSettings={() => router.push('/reading-settings')}
          />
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
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centerHud: { alignItems: 'center', gap: 3 },
  remainingText: {
    color: 'rgba(248, 250, 252, 0.72)',
    fontSize: 10,
    fontWeight: '600',
    backgroundColor: 'rgba(12, 15, 22, 0.6)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  topRightGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  hudBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(12, 15, 22, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(120, 53, 15, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  errorText: {
    color: '#FEF3C7',
    fontSize: 12,
    flex: 1,
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    zIndex: 20,
  },
});
