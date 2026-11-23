import { VoiceActivityDetector } from '@/core/speech/vad';

describe('VoiceActivityDetector (VAD)', () => {
  test('ignores short natural breaths within pauseToleranceMs', () => {
    const vad = new VoiceActivityDetector({ pauseToleranceMs: 1200 });
    const t0 = 10_000;
    vad.reset(t0);

    // Active speech
    const s1 = vad.pushAudioLevel(0.65, t0 + 100);
    expect(s1.isSpeaking).toBe(true);
    expect(s1.isPausedBySilence).toBe(false);

    // Short breath silence (500ms < 1200ms tolerance)
    const s2 = vad.pushAudioLevel(0.02, t0 + 600);
    expect(s2.isPausedBySilence).toBe(false);

    // Prolonged pause (1500ms >= 1200ms tolerance)
    const s3 = vad.pushAudioLevel(0.02, t0 + 1600);
    expect(s3.isPausedBySilence).toBe(true);
    expect(s3.isSpeaking).toBe(false);
  });

  test('immediately resumes active state when speech returns after a pause', () => {
    const vad = new VoiceActivityDetector({ pauseToleranceMs: 1000 });
    const t0 = 20_000;
    vad.reset(t0);

    // Silence past tolerance
    expect(vad.evaluate(t0 + 1500).isPausedBySilence).toBe(true);

    // Speech transcript arrives
    const resumed = vad.notifySpeechTranscript(t0 + 1700);
    expect(resumed.isSpeaking).toBe(true);
    expect(resumed.isPausedBySilence).toBe(false);
  });
});
