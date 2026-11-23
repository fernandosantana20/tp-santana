import { Platform } from 'react-native';
import { VideoFps, VideoQuality } from '@/types';

/**
 * Maps our app's VideoQuality preference to expo-camera's videoQuality prop values.
 * Note: 4K ("2160p") is gracefully downgraded if the hardware does not support it.
 */
export function toExpoCameraVideoQuality(quality: VideoQuality): '720p' | '1080p' | '2160p' {
  switch (quality) {
    case '4k':
      return '2160p';
    case '1080p':
      return '1080p';
    case '720p':
    default:
      return '720p';
  }
}

export function getQualityLabel(quality: VideoQuality): string {
  switch (quality) {
    case '4k':
      return '4K UHD (2160p)';
    case '1080p':
      return 'Full HD (1080p)';
    case '720p':
    default:
      return 'HD (720p)';
  }
}

/**
 * Returns a human-readable platform hint regarding simultaneous video recording
 * and speech recognition audio session coordination.
 */
export function getSimultaneousAudioNote(): string {
  if (Platform.OS === 'ios') {
    return 'iOS usa AVAudioSession (playAndRecord + mixWithOthers) para gravação e reconhecimento simultâneos.';
  }
  return 'Android prioriza o microfone compartilhado; em alguns aparelhos mais antigos, o sistema pode limitar o reconhecimento durante a gravação.';
}

export function formatRecordingTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export const AVAILABLE_QUALITIES: VideoQuality[] = ['720p', '1080p', '4k'];
export const AVAILABLE_FPS: VideoFps[] = [24, 30, 60];
