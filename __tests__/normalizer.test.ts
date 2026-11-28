import {
  areContractionEquivalents,
  damerauLevenshtein,
  matchesTwoWordContraction,
  normalizeWord,
  phoneticKeyPtBr,
  wordSimilarity,
} from '@/core/alignment/normalizer';

describe('PT-BR Normalizer & Similarity', () => {
  test('strips diacritics, punctuation, and normalizes case', () => {
    expect(normalizeWord('Atenção!')).toBe('atencao');
    expect(normalizeWord('Olá,')).toBe('ola');
    expect(normalizeWord('“Teleprompter”')).toBe('teleprompter');
    expect(normalizeWord('São-Paulo')).toBe('saopaulo');
  });

  test('recognizes single-word Brazilian Portuguese contractions', () => {
    expect(areContractionEquivalents('pra', 'para')).toBe(true);
    expect(areContractionEquivalents('ta', 'esta')).toBe(true);
    expect(areContractionEquivalents('ce', 'voce')).toBe(true);
    expect(areContractionEquivalents('to', 'estou')).toBe(true);
    expect(areContractionEquivalents('3', 'tres')).toBe(true);
    expect(areContractionEquivalents('10', 'dez')).toBe(true);
    expect(areContractionEquivalents('casa', 'carro')).toBe(false);
  });

  test('recognizes two-word Brazilian Portuguese contractions', () => {
    expect(matchesTwoWordContraction('pro', 'para', 'o')).toBe(true);
    expect(matchesTwoWordContraction('ne', 'nao', 'e')).toBe(true);
    expect(matchesTwoWordContraction('num', 'em', 'um')).toBe(true);
    expect(matchesTwoWordContraction('pro', 'para', 'a')).toBe(false);
  });

  test('computes PT-BR phonetic equivalence for common ASR confusions', () => {
    expect(phoneticKeyPtBr('sessao')).toBe(phoneticKeyPtBr('secao'));
    expect(phoneticKeyPtBr('chave')).toBe(phoneticKeyPtBr('xave'));
    expect(phoneticKeyPtBr('hoje')).toBe(phoneticKeyPtBr('oje'));
  });

  test('computes Damerau-Levenshtein distance accurately', () => {
    expect(damerauLevenshtein('video', 'video')).toBe(0);
    expect(damerauLevenshtein('viedo', 'video')).toBe(1); // transposition
    expect(damerauLevenshtein('gravacao', 'gravacoes')).toBe(3);
  });

  test('gives high similarity for partial prefixes and phonetic matches', () => {
    const partial = wordSimilarity('apresenta', 'apresentacao');
    expect(partial.score).toBeGreaterThanOrEqual(0.8);

    const phonetic = wordSimilarity('secao', 'sessao');
    expect(phonetic.score).toBeGreaterThanOrEqual(0.88);
  });
});
