import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { Camera } from 'expo-camera';
import * as MediaLibrary from 'expo-media-library';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export interface PermissionsSnapshot {
  camera: PermissionState;
  microphone: PermissionState;
  speech: PermissionState;
  mediaLibrary: PermissionState;
}

function toState(granted: boolean, canAskAgain?: boolean): PermissionState {
  if (granted) return 'granted';
  if (canAskAgain === false) return 'denied';
  return 'undetermined';
}

export function usePermissions() {
  const [status, setStatus] = useState<PermissionsSnapshot>({
    camera: 'undetermined',
    microphone: 'undetermined',
    speech: 'undetermined',
    mediaLibrary: 'undetermined',
  });

  const refresh = useCallback(async () => {
    try {
      const [cam, mic, speech, media] = await Promise.all([
        Camera.getCameraPermissionsAsync(),
        Camera.getMicrophonePermissionsAsync(),
        ExpoSpeechRecognitionModule.getPermissionsAsync(),
        MediaLibrary.getPermissionsAsync(),
      ]);

      setStatus({
        camera: toState(cam.granted, cam.canAskAgain),
        microphone: toState(mic.granted, mic.canAskAgain),
        speech: toState(speech.granted, speech.canAskAgain),
        mediaLibrary: toState(media.granted, media.canAskAgain),
      });
    } catch {
      // Keep current status on platforms where a check is unavailable
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const requestCamera = useCallback(async (): Promise<boolean> => {
    const res = await Camera.requestCameraPermissionsAsync();
    await refresh();
    return res.granted;
  }, [refresh]);

  const requestMicrophone = useCallback(async (): Promise<boolean> => {
    const res = await Camera.requestMicrophonePermissionsAsync();
    await refresh();
    return res.granted;
  }, [refresh]);

  const requestSpeech = useCallback(async (): Promise<boolean> => {
    const res = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    await refresh();
    return res.granted;
  }, [refresh]);

  const requestMediaLibrary = useCallback(async (): Promise<boolean> => {
    const res = await MediaLibrary.requestPermissionsAsync();
    await refresh();
    return res.granted;
  }, [refresh]);

  const openSystemSettings = useCallback(() => {
    void Linking.openSettings();
  }, []);

  return {
    status,
    refresh,
    requestCamera,
    requestMicrophone,
    requestSpeech,
    requestMediaLibrary,
    openSystemSettings,
  };
}
