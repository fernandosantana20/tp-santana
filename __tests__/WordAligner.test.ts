import { WordAligner } from '@/core/alignment/WordAligner';

const SAMPLE_SCRIPT = `Olá pessoal, sejam muito bem-vindos ao TP SANTANA.
Hoje nós vamos mostrar para o público como gravar vídeos naturais com reconhecimento de voz em tempo real.
Quando você fizer uma pausa para respirar, o texto permanece parado exatamente na posição atual.
Depois disso, basta continuar falando que o teleprompter acompanha automaticamente o seu ritmo.`;

describe('WordAligner', () => {
  test('tracks streaming partial transcripts word-by-word without skipping', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT);
    expect(aligner.getCurrentIndex()).toBe(0);

    const u1 = aligner.processTranscript('olá', false);
    expect(u1?.wordIndex).toBe(0);

    const u2 = aligner.processTranscript('olá pessoal', false);
    expect(u2?.wordIndex).toBe(1);

    const u3 = aligner.processTranscript('olá pessoal sejam muito', false);
    expect(u3?.wordIndex).toBe(3);

    const u4 = aligner.processTranscript('olá pessoal sejam muito bem vindos ao TP Santana', true);
    expect(u4?.wordIndex).toBe(7); // "SANTANA."
  });

  test('handles PT-BR two-word contractions like "pro" -> "para o"', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT);
    // Position at "mostrar" (index 11)
    const tokens = aligner.getTokens();
    const mostrarIdx = tokens.findIndex((t) => t.normalized === 'mostrar');
    expect(mostrarIdx).toBeGreaterThan(0);

    aligner.setPosition(mostrarIdx);
    const u = aligner.processTranscript('pro público', true);
    expect(u).not.toBeNull();
    const publicoIdx = tokens.findIndex((t) => t.normalized === 'publico');
    expect(u?.wordIndex).toBe(publicoIdx);
  });

  test('tolerates omitted words and keeps progressing smoothly', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT);
    // Skip "muito" and say "olá pessoal sejam bem vindos"
    const u = aligner.processTranscript('olá pessoal sejam bem vindos', true);
    expect(u).not.toBeNull();
    expect(aligner.getCurrentIndex()).toBe(4); // "bem-vindos"
  });

  test('tolerates repeated words without jumping backwards erratically', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT);
    aligner.processTranscript('olá pessoal sejam muito', true);
    const before = aligner.getCurrentIndex();
    expect(before).toBe(3);

    // Speaker repeats "sejam muito"
    aligner.processTranscript('sejam muito', true);
    expect(aligner.getCurrentIndex()).toBe(before);
  });

  test('tolerates extra filler words (insertions) without false jumps', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT);
    aligner.processTranscript('olá pessoal', true);
    expect(aligner.getCurrentIndex()).toBe(1);

    // Speaker inserts "então né tipo assim"
    aligner.processTranscript('então tipo assim', true);
    expect(aligner.getCurrentIndex()).toBe(1);

    // Resumes real script
    aligner.processTranscript('sejam muito', true);
    expect(aligner.getCurrentIndex()).toBe(3);
  });

  test('prevents false jumps on lone stopwords appearing later in the script', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT);
    aligner.processTranscript('olá', true);
    expect(aligner.getCurrentIndex()).toBe(0);

    // Uttering a stray stopword like "de" or "o" should not jump far ahead
    aligner.processTranscript('de', true);
    expect(aligner.getCurrentIndex()).toBe(0);
  });

  test('recovers synchronization when speaker skips a sentence and continues reading', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT, { sensitivity: 'balanced' });
    expect(aligner.getCurrentIndex()).toBe(0);

    // Speaker jumps straight to sentence 3 ("Quando você fizer uma pausa para respirar")
    aligner.processTranscript('quando você fizer uma pausa para respirar', true);
    const tokens = aligner.getTokens();
    const respirarIdx = tokens.findIndex((t) => t.normalized === 'respirar');
    expect(aligner.getCurrentIndex()).toBeGreaterThanOrEqual(respirarIdx - 1);
  });

  test('supports manual repositioning and reset without stale history interference', () => {
    const aligner = new WordAligner(SAMPLE_SCRIPT);
    aligner.processTranscript('olá pessoal sejam muito', true);

    const manual = aligner.setPosition(15);
    expect(manual.strategy).toBe('manual');
    expect(aligner.getCurrentIndex()).toBe(15);

    aligner.reset();
    expect(aligner.getCurrentIndex()).toBe(0);
    const u = aligner.processTranscript('olá pessoal', true);
    expect(u?.wordIndex).toBe(1);
  });
});
