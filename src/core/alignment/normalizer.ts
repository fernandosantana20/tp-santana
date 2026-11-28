// Brazilian Portuguese normalization, contraction expansion, phonetic keys,
// and approximate string similarity for real-time teleprompter alignment.

const PT_BR_CONTRACTIONS: Record<string, string[]> = {
  pra: ['para'],
  pro: ['para', 'o'],
  pros: ['para', 'os'],
  pras: ['para', 'as'],
  ta: ['esta'],
  tao: ['estao'],
  to: ['estou'],
  tava: ['estava'],
  tavam: ['estavam'],
  ce: ['voce'],
  ces: ['voces'],
  vc: ['voce'],
  vcs: ['voces'],
  ne: ['nao', 'e'],
  num: ['em', 'um'],
  numa: ['em', 'uma'],
  nuns: ['em', 'uns'],
  numas: ['em', 'umas'],
  no: ['em', 'o'],
  na: ['em', 'a'],
  nos: ['em', 'os'],
  nas: ['em', 'as'],
  do: ['de', 'o'],
  da: ['de', 'a'],
  dos: ['de', 'os'],
  das: ['de', 'as'],
  dum: ['de', 'um'],
  duma: ['de', 'uma'],
  pelo: ['por', 'o'],
  pela: ['por', 'a'],
  pelos: ['por', 'os'],
  pelas: ['por', 'as'],
  que: ['que'],
  q: ['que'],
  pq: ['porque'],
  tb: ['tambem'],
  tbm: ['tambem'],
  eh: ['e'],
  // PT-BR cardinal number equivalences (ASR frequently emits digits while scripts use words or vice-versa)
  '0': ['zero'],
  '1': ['um'],
  '2': ['dois'],
  '3': ['tres'],
  '4': ['quatro'],
  '5': ['cinco'],
  '6': ['seis'],
  '7': ['sete'],
  '8': ['oito'],
  '9': ['nove'],
  '10': ['dez'],
  '11': ['onze'],
  '12': ['doze'],
  '13': ['treze'],
  '14': ['quatorze'],
  '15': ['quinze'],
  '16': ['dezesseis'],
  '17': ['dezessete'],
  '18': ['dezoito'],
  '19': ['dezenove'],
  '20': ['vinte'],
  '30': ['trinta'],
  '40': ['quarenta'],
  '50': ['cinquenta'],
  '100': ['cem'],
  '1000': ['mil'],
  uma: ['1'],
  duas: ['2'],
};

const PT_BR_STOPWORDS = new Set([
  'a',
  'o',
  'as',
  'os',
  'e',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'um',
  'uma',
  'que',
  'se',
  'por',
  'com',
  'para',
  'pra',
  'ao',
  'ou',
  'me',
  'te',
]);

export function stripDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeWord(raw: string): string {
  const lowered = stripDiacritics(raw.toLowerCase());
  return lowered.replace(/[^a-z0-9]/g, '');
}

export function isCommonStopword(normalized: string): boolean {
  return PT_BR_STOPWORDS.has(normalized);
}

/**
 * Normalizes a spoken transcript into an array of normalized tokens,
 * expanding frequent PT-BR spoken contractions when helpful.
 */
export function normalizeSpokenText(transcript: string): string[] {
  const rawTokens = transcript
    .trim()
    .split(/\s+/)
    .map(normalizeWord)
    .filter((w) => w.length > 0);
  return rawTokens;
}

/**
 * Checks if two words are contraction-equivalent in PT-BR
 * (e.g., "pra" <-> "para", "ta" <-> "esta", "ce" <-> "voce").
 */
export function areContractionEquivalents(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const expA = PT_BR_CONTRACTIONS[a];
  if (expA && expA.length === 1 && expA[0] === b) return true;
  const expB = PT_BR_CONTRACTIONS[b];
  if (expB && expB.length === 1 && expB[0] === a) return true;
  return false;
}

/**
 * Checks if a single spoken contraction equals two consecutive script words
 * (e.g., spoken "pro" == script ["para", "o"] or spoken "ne" == script ["nao", "e"]).
 */
export function matchesTwoWordContraction(
  singleWord: string,
  firstWord: string,
  secondWord: string
): boolean {
  const exp = PT_BR_CONTRACTIONS[singleWord];
  if (!exp || exp.length !== 2) return false;
  return exp[0] === firstWord && exp[1] === secondWord;
}

/**
 * Lightweight phonetic key tailored for Brazilian Portuguese speech recognition quirks.
 */
export function phoneticKeyPtBr(normalized: string): string {
  if (!normalized) return '';
  let s = normalized;
  s = s.replace(/^h/, '');
  s = s.replace(/ph/g, 'f');
  s = s.replace(/ch/g, 'x');
  s = s.replace(/sh/g, 'x');
  s = s.replace(/lh/g, 'li');
  s = s.replace(/nh/g, 'ni');
  s = s.replace(/qu([ei])/g, 'k$1');
  s = s.replace(/qu/g, 'ku');
  s = s.replace(/c(ao|oes|a|o|u)?$/g, (m) =>
    m === 'cao' ? 'sao' : m === 'coes' ? 'soes' : m
  );
  s = s.replace(/c([ei])/g, 's$1');
  s = s.replace(/c/g, 'k');
  s = s.replace(/g([ei])/g, 'j$1');
  s = s.replace(/ss/g, 's');
  s = s.replace(/rr/g, 'r');
  s = s.replace(/z/g, 's');
  s = s.replace(/w/g, 'v');
  s = s.replace(/y/g, 'i');
  s = s.replace(/m$/g, 'n');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance.
 */
export function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const d: number[][] = Array.from({ length: la + 1 }, () =>
    new Array<number>(lb + 1).fill(0)
  );

  for (let i = 0; i <= la; i++) d[i]![0] = i;
  for (let j = 0; j <= lb; j++) d[0]![j] = j;

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, d[i - 2]![j - 2]! + cost);
      }
      d[i]![j] = val;
    }
  }

  return d[la]![lb]!;
}

/**
 * Computes similarity score in [0, 1] between a spoken word and a script word,
 * factoring exact match, PT-BR contractions, phonetic similarity, and edit distance.
 */
export function wordSimilarity(
  spokenNorm: string,
  scriptNorm: string,
  scriptPhonetic?: string
): { score: number; strategy: 'exact' | 'fuzzy' | 'phonetic' } {
  if (!spokenNorm || !scriptNorm) {
    return { score: 0, strategy: 'fuzzy' };
  }
  if (spokenNorm === scriptNorm) {
    return { score: 1.0, strategy: 'exact' };
  }
  if (areContractionEquivalents(spokenNorm, scriptNorm)) {
    return { score: 0.96, strategy: 'exact' };
  }

  const maxLen = Math.max(spokenNorm.length, scriptNorm.length);

  // Prefix bonus for streaming partial recognition (e.g., "apresenta" -> "apresentacao")
  if (
    spokenNorm.length >= 4 &&
    scriptNorm.startsWith(spokenNorm) &&
    spokenNorm.length / scriptNorm.length >= 0.6
  ) {
    return { score: 0.86, strategy: 'fuzzy' };
  }

  const dist = damerauLevenshtein(spokenNorm, scriptNorm);
  const editSim = 1 - dist / maxLen;

  const pSpoken = phoneticKeyPtBr(spokenNorm);
  const pScript = scriptPhonetic ?? phoneticKeyPtBr(scriptNorm);

  if (pSpoken.length >= 2 && pSpoken === pScript) {
    return { score: Math.max(0.9, editSim), strategy: 'phonetic' };
  }

  const pMax = Math.max(pSpoken.length, pScript.length);
  const pSim = pMax > 0 ? 1 - damerauLevenshtein(pSpoken, pScript) / pMax : 0;

  if (pSim > editSim + 0.08 && pSim >= 0.72) {
    return { score: pSim * 0.94, strategy: 'phonetic' };
  }

  return { score: editSim, strategy: 'fuzzy' };
}
