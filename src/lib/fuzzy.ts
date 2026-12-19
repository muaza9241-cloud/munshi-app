/**
 * Lightweight zero-dependency fuzzy matcher for customer names and kiryana items
 * (supports Roman Urdu, Urdu script -> Roman transliteration, and English partial/typo queries).
 */

const URDU_WORD_ALIASES: Record<string, string> = {
  // Common Pakistani customer names & shop terms
  عمران: "imran",
  ورکشاپ: "workshop",
  بلال: "bilal",
  چائے: "chai tea",
  ہوٹل: "hotel",
  حاجی: "haji",
  عبدالرحمن: "abdul rehman",
  عبدالرحمٰن: "abdul rehman",
  عبد: "abdul",
  رحمن: "rehman",
  رحمٰن: "rehman",
  سلمی: "salma",
  سلمیٰ: "salma",
  بی: "bi",
  طارق: "tariq",
  ٹیلر: "tailor",
  اسٹور: "store",
  کریانہ: "kiryana",
  علی: "ali",
  حسین: "hussain",
  رضا: "raza",
  احمد: "ahmad",
  محمد: "muhammad",
  رشید: "rashid",
  سلمان: "salman",
  عثمان: "usman",
  اکبر: "akbar",
  مدینہ: "madina",
  // Kiryana items
  چینی: "cheeni sugar",
  آٹا: "atta",
  چکی: "chakki",
  گھی: "ghee",
  بناسپتی: "banaspati",
  دودھ: "doodh milk",
  تازہ: "fresh",
  انڈے: "eggs",
  دیسی: "desi",
  ٹپال: "tapal",
  دانے: "dane",
  دار: "dar",
  پتی: "patti",
  کولڈ: "cold",
  ڈرنک: "drink",
  دال: "daal",
  چاول: "chawal",
};

const URDU_CHAR_MAP: Record<string, string> = {
  ا: "a",
  آ: "a",
  أ: "a",
  ب: "b",
  پ: "p",
  ت: "t",
  ٹ: "t",
  ث: "s",
  ج: "j",
  چ: "ch",
  ح: "h",
  خ: "kh",
  د: "d",
  ڈ: "d",
  ذ: "z",
  ر: "r",
  ڑ: "r",
  ز: "z",
  ژ: "zh",
  س: "s",
  ش: "sh",
  ص: "s",
  ض: "z",
  ط: "t",
  ظ: "z",
  ع: "i",
  غ: "gh",
  ف: "f",
  ق: "q",
  ک: "k",
  گ: "g",
  ل: "l",
  م: "m",
  ن: "n",
  ں: "n",
  و: "o",
  ہ: "h",
  ھ: "h",
  ء: "",
  ی: "i",
  ے: "e",
  ئ: "i",
};

/**
 * Converts Urdu script words into Roman/English equivalents using word aliases
 * first, then character-level transliteration for unseen words.
 */
export function transliterateUrduToRoman(input: string): string {
  if (!/[\u0600-\u06FF]/.test(input)) return input;

  const cleaned = input.replace(/[\u064B-\u065F\u0670]/g, "");
  const tokens = cleaned.split(/\s+/).filter(Boolean);

  return tokens
    .map((token) => {
      if (URDU_WORD_ALIASES[token]) {
        return URDU_WORD_ALIASES[token];
      }
      let out = "";
      for (const ch of token) {
        out += URDU_CHAR_MAP[ch] ?? ch;
      }
      return out;
    })
    .join(" ")
    .trim();
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function scoreFuzzyMatch(queryRaw: string, candidateRaw: string): number {
  const q = normalize(queryRaw);
  const c = normalize(candidateRaw);
  if (!q || !c) return 0;

  if (c === q) return 1;
  if (c.startsWith(q)) return 0.94;
  if (c.includes(q)) return 0.88;

  const qTokens = q.split(" ").filter(Boolean);
  const cTokens = c.split(" ").filter(Boolean);

  let tokenHits = 0;
  for (const qt of qTokens) {
    let bestTokenScore = 0;
    for (const ct of cTokens) {
      if (ct === qt) {
        bestTokenScore = 1;
        break;
      }
      if (ct.startsWith(qt) || ct.includes(qt)) {
        bestTokenScore = Math.max(bestTokenScore, 0.85);
      } else {
        const maxLen = Math.max(qt.length, ct.length);
        if (maxLen >= 3) {
          const dist = levenshtein(qt, ct);
          const sim = 1 - dist / maxLen;
          if (sim >= 0.55) {
            bestTokenScore = Math.max(bestTokenScore, sim * 0.84);
          }
        }
      }
    }
    tokenHits += bestTokenScore;
  }

  const tokenScore = qTokens.length > 0 ? tokenHits / qTokens.length : 0;
  const maxFullLen = Math.max(q.length, c.length);
  const fullSim = maxFullLen > 0 ? 1 - levenshtein(q, c) / maxFullLen : 0;

  return Math.max(tokenScore, fullSim * 0.75);
}

export function fuzzySearch<T>(
  items: T[],
  queryOrQueries: string | string[],
  getTextFields: (item: T) => (string | null | undefined)[],
  options: { threshold?: number; limit?: number } = {}
): { item: T; score: number }[] {
  const { threshold = 0.42, limit = 5 } = options;

  const rawList = Array.isArray(queryOrQueries) ? queryOrQueries : [queryOrQueries];
  const expandedQueries = new Set<string>();
  for (const raw of rawList) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    expandedQueries.add(trimmed);
    const roman = transliterateUrduToRoman(trimmed);
    if (roman && roman !== trimmed) {
      expandedQueries.add(roman);
    }
  }

  if (expandedQueries.size === 0) return [];

  const scored: { item: T; score: number }[] = [];
  for (const item of items) {
    const fields = getTextFields(item).filter((f): f is string => Boolean(f));
    let best = 0;
    for (const q of expandedQueries) {
      for (const field of fields) {
        best = Math.max(best, scoreFuzzyMatch(q, field));
      }
    }
    if (best >= threshold) {
      scored.push({ item, score: best });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}
