import { CATEGORIES, PAYMENT_METHODS, getLocalDateString } from './db.js';

const DEVANAGARI_DIGITS = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const WORD_NUMBERS = new Map([
  // English 0-19
  ['zero', 0], ['one', 1], ['two', 2], ['three', 3], ['four', 4],
  ['five', 5], ['six', 6], ['seven', 7], ['eight', 8], ['nine', 9],
  ['ten', 10], ['eleven', 11], ['twelve', 12], ['thirteen', 13], ['fourteen', 14],
  ['fifteen', 15], ['sixteen', 16], ['seventeen', 17], ['eighteen', 18], ['nineteen', 19],
  // English tens
  ['twenty', 20], ['thirty', 30], ['forty', 40], ['fifty', 50],
  ['sixty', 60], ['seventy', 70], ['eighty', 80], ['ninety', 90],

  // Hindi / Hinglish 1-99 (common variations)
  ['ek', 1], ['do', 2], ['teen', 3], ['char', 4], ['chaar', 4],
  ['paanch', 5], ['panch', 5], ['chhah', 6], ['chhe', 6], ['che', 6],
  ['saat', 7], ['sat', 7], ['aath', 8], ['ath', 8], ['nau', 9],
  ['das', 10], ['gyarah', 11], ['barah', 12], ['terah', 13], ['chaudah', 14],
  ['pandrah', 15], ['pandra', 15], ['solah', 16], ['satrah', 17], ['atharah', 18],
  ['unnees', 19], ['unnis', 19],
  ['bees', 20], ['bis', 20], ['ikkees', 21], ['ikkis', 21], ['baees', 22], ['bais', 22],
  ['tees', 30], ['tis', 30], ['pachees', 25], ['pachis', 25], ['pachchees', 25],
  ['chhabbees', 26], ['chhabis', 26], ['sattaees', 27], ['athhaees', 28],
  ['paintees', 35], ['paintis', 35], ['chalees', 40], ['chalis', 40],
  ['pachaas', 50], ['pachas', 50], ['pachpan', 55],
  ['saath', 60], ['sath', 60], ['sattar', 70], ['pachhattar', 75], ['pachattar', 75],
  ['assi', 80], ['nabbe', 90], ['ninanve', 99],

  // Devanagari Hindi words
  ['एक', 1], ['दो', 2], ['तीन', 3], ['चार', 4], ['पांच', 5], ['पाँच', 5],
  ['छह', 6], ['सात', 7], ['आठ', 8], ['नौ', 9], ['दस', 10],
  ['ग्यारह', 11], ['बारह', 12], ['तेरह', 13], ['चौदह', 14], ['पंद्रह', 15],
  ['सोलह', 16], ['सत्रह', 17], ['अठारह', 18], ['उन्नीस', 19],
  ['बीस', 20], ['इक्कीस', 21], ['बाईस', 22], ['पच्चीस', 25],
  ['तीस', 30], ['पैंतीस', 35], ['चालीस', 40], ['पचास', 50],
  ['पचपन', 55], ['साठ', 60], ['सत्तर', 70], ['पचहत्तर', 75],
  ['अस्सी', 80], ['नब्बे', 90],
]);

const MULTIPLIERS = new Map([
  ['hundred', 100], ['sau', 100], ['so', 100], ['सौ', 100],
  ['thousand', 1000], ['hazaar', 1000], ['hazar', 1000], ['हजार', 1000], ['हज़ार', 1000],
]);

const FRACTIONAL_PREFIXES = new Map([
  ['dedh', { mode: 'exact', value: 1.5 }],
  ['डेढ़', { mode: 'exact', value: 1.5 }],
  ['dhai', { mode: 'exact', value: 2.5 }],
  ['adhaai', { mode: 'exact', value: 2.5 }],
  ['ढाई', { mode: 'exact', value: 2.5 }],
  ['sava', { mode: 'plus', offset: 0.25 }],
  ['सवा', { mode: 'plus', offset: 0.25 }],
  ['saadhe', { mode: 'plus', offset: 0.5 }],
  ['sadhe', { mode: 'plus', offset: 0.5 }],
  ['साढ़े', { mode: 'plus', offset: 0.5 }],
  ['paune', { mode: 'minus', offset: 0.25 }],
  ['पौने', { mode: 'minus', offset: 0.25 }],
]);

const CURRENCY_CONTEXT_WORDS = new Set([
  'rs', 'inr', 'rupee', 'rupees', 'rupaye', 'rupaya', 'rupaiye', 'bucks',
  'रुपये', 'रुपए', 'रुपया', 'का', 'की', 'के', 'ka', 'ki', 'ke',
  'paid', 'spent', 'pay', 'cost', 'worth', 'for', 'diya', 'diye', 'liya', 'kharch',
]);

const PAYMENT_KEYWORDS = {
  UPI: [
    'upi', 'gpay', 'g pay', 'google pay', 'googlepay', 'phonepe', 'phone pe',
    'paytm', 'bhim', 'qr', 'online', 'neft', 'imps', 'यूपीआई', 'गूगल पे', 'फोनपे', 'पेटीएम',
  ],
  card: [
    'card', 'debit', 'credit', 'visa', 'mastercard', 'rupay', 'swipe', 'atm card',
    'कार्ड', 'डेबिट', 'क्रेडिट',
  ],
  cash: [
    'cash', 'nakad', 'naqad', 'chillar', 'notes', 'नकद', 'कैश',
  ],
};

const CATEGORY_KEYWORDS = [
  {
    category: 'Food & Drinks',
    keywords: [
      'roll', 'canteen', 'chai', 'tea', 'coffee', 'samosa', 'snacks', 'snack',
      'lunch', 'dinner', 'breakfast', 'nasta', 'nashta', 'khana', 'roti', 'thali',
      'biryani', 'dosa', 'idli', 'vada', 'juice', 'lassi', 'bakery', 'restaurant',
      'hotel', 'dhaba', 'zomato', 'swiggy', 'pizza', 'burger', 'maggi', 'momo', 'momos',
      'biscuit', 'mithai', 'sweet', 'sweets', 'pani', 'water', 'food', 'meal', 'tiffin',
      'खाना', 'चाय', 'नाश्ता', 'समोसा', 'कॉफी', 'कैंटीन',
    ],
  },
  {
    category: 'Groceries',
    keywords: [
      'grocery', 'groceries', 'kirana', 'ration', 'vegetable', 'vegetables', 'veggies',
      'sabji', 'sabzi', 'atta', 'flour', 'rice', 'chawal', 'dal', 'oil', 'tel',
      'sugar', 'cheeni', 'masala', 'milk', 'doodh', 'curd', 'dahi', 'paneer', 'bread',
      'eggs', 'anda', 'fruit', 'fruits', 'fal', 'supermarket', 'dmart', 'reliance',
      'bigbasket', 'blinkit', 'zepto', 'instamart', 'bazaar', 'market', 'mandi',
      'राशन', 'किराना', 'सब्जी', 'दूध', 'फल', 'ग्रोसरी',
    ],
  },
  {
    category: 'Transport',
    keywords: [
      'auto', 'rickshaw', 'e-rickshaw', 'erickshaw', 'cab', 'taxi', 'uber', 'ola',
      'rapido', 'bus', 'metro', 'train', 'ticket', 'petrol', 'diesel', 'fuel', 'cng',
      'parking', 'toll', 'bike', 'scooter', 'travel', 'commute', 'fare',
      'ऑटो', 'रिक्शा', 'टैक्सी', 'बस', 'मेट्रो', 'ट्रेन', 'पेट्रोल', 'डीजल', 'किराया',
    ],
  },
  {
    category: 'Bills & Recharge',
    keywords: [
      'recharge', 'mobile', 'jio', 'airtel', 'vi', 'bsnl', 'internet', 'wifi', 'broadband',
      'electricity', 'bijli', 'bill', 'gas', 'cylinder', 'lpg', 'water bill', 'rent',
      'dth', 'tata sky', 'subscription', 'रिचार्ज', 'बिजली', 'बिल', 'गैस', 'सिलेंडर',
    ],
  },
  {
    category: 'Shopping',
    keywords: [
      'clothes', 'kapde', 'shirt', 'pant', 'jeans', 'kurta', 'saree', 'shoes', 'chappal',
      'sandal', 'bag', 'amazon', 'flipkart', 'myntra', 'meesho', 'gift', 'stationary',
      'stationery', 'pen', 'notebook', 'book', 'books', 'kitab', 'photocopy', 'xerox', 'print',
      'कपड़े', 'जूते', 'चप्पल', 'किताब', 'कॉपी', 'शॉपिंग',
    ],
  },
  {
    category: 'Health',
    keywords: [
      'medicine', 'medicines', 'dawai', 'dawa', 'pharmacy', 'medical', 'chemist',
      'doctor', 'clinic', 'hospital', 'test', 'checkup', 'tablet', 'tablets', 'syrup',
      'दवा', 'दवाई', 'डॉक्टर', 'अस्पताल', 'मेडिकल',
    ],
  },
  {
    category: 'Entertainment',
    keywords: [
      'movie', 'cinema', 'pvr', 'inox', 'film', 'game', 'outing', 'mela', 'picnic',
      'netflix', 'hotstar', 'spotify', 'फिल्म', 'मूवी', 'सिनेमा',
    ],
  },
];

const DESCRIPTION_STOPWORDS = new Set([
  'i', 'we', 'my', 'me', 'paid', 'pay', 'spent', 'spend', 'bought', 'buy', 'took', 'take',
  'gave', 'give', 'cost', 'for', 'in', 'on', 'by', 'via', 'through', 'using', 'with', 'from',
  'a', 'an', 'the', 'of', 'to', 'and', 'today', 'yesterday',
  'rupee', 'rupees', 'rupaye', 'rupaya', 'rupaiye', 'rs', 'inr', 'bucks',
  'ka', 'ki', 'ke', 'ko', 'se', 'me', 'mein', 'par', 'pe', 'ne',
  'liya', 'liye', 'diya', 'diye', 'kiya', 'kiye', 'kharch', 'hua', 'hue', 'maine', 'mene',
  'aaj', 'kal', 'parson',
  'रुपये', 'रुपए', 'रुपया', 'का', 'की', 'के', 'को', 'से', 'में', 'पर', 'ने',
  'लिया', 'दिया', 'किया', 'खर्च', 'हुआ', 'आज', 'कल', 'परसों', 'मैंने',
]);

/**
 * Checks whether a real Anthropic API key is configured.
 */
export function isAiConfigured() {
  const key = (process.env.ANTHROPIC_API_KEY || '').trim();
  return Boolean(key && key !== 'your_key_here' && key !== 'sk-ant-...');
}

function normalizeText(input) {
  let out = String(input || '').trim();
  out = out.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
  return out;
}

function tokenize(normalizedLower) {
  // Split into tokens while keeping ₹ / numbers separated from letters cleanly
  const cleaned = normalizedLower
    .replace(/₹/g, ' ₹ ')
    .replace(/(\d)([a-z\u0900-\u097f])/gi, '$1 $2')
    .replace(/([a-z\u0900-\u097f])(\d)/gi, '$1 $2')
    .replace(/\/-/g, ' ')
    .replace(/[.,!?;:"'()\[\]{}]/g, ' ');

  return cleaned.split(/\s+/).filter(Boolean);
}

/**
 * Parses numeric and Hindi/English word-number phrases starting at token index `start`.
 * Returns { value, endIndex, isSingleSmallWord } or null.
 */
function parseNumberPhraseAt(tokens, start) {
  const first = tokens[start];

  // 1. Numeric token (e.g. "60", "1,250", "250.50")
  if (/^\d+(,\d{3})*(\.\d+)?$/.test(first.replace(/,/g, ''))) {
    const cleanNum = Number(first.replace(/,/g, ''));
    if (!Number.isFinite(cleanNum)) return null;

    let value = cleanNum;
    let end = start + 1;

    // Handle "60 hundred" or "2 sau" or "5 hazaar"
    if (end < tokens.length && MULTIPLIERS.has(tokens[end])) {
      value *= MULTIPLIERS.get(tokens[end]);
      end += 1;
    }
    return { value, endIndex: end, hasNumeric: true };
  }

  // 2. Fractional Hindi prefix (dhai sau, dedh sau, saadhe teen sau, sava sau, paune do sau)
  if (FRACTIONAL_PREFIXES.has(first)) {
    const frac = FRACTIONAL_PREFIXES.get(first);
    let idx = start + 1;
    let base = null;

    if (frac.mode === 'exact') {
      base = frac.value;
    } else {
      // Look for following integer word or digit (e.g. saadhe + teen, paune + do)
      if (idx < tokens.length && WORD_NUMBERS.has(tokens[idx])) {
        base = WORD_NUMBERS.get(tokens[idx]);
        idx += 1;
      } else if (idx < tokens.length && /^\d+$/.test(tokens[idx])) {
        base = Number(tokens[idx]);
        idx += 1;
      } else {
        // e.g. "sava sau" = 1.25 * 100, "paune sau" = 0.75 * 100
        base = 1;
      }
      base = frac.mode === 'plus' ? base + frac.offset : Math.max(0.25, base - frac.offset);
    }

    if (idx < tokens.length && MULTIPLIERS.has(tokens[idx])) {
      const mult = MULTIPLIERS.get(tokens[idx]);
      idx += 1;
      return { value: base * mult, endIndex: idx, hasNumeric: false };
    }

    // Without multiplier, only treat standalone dedh/dhai if followed by currency word
    if (idx < tokens.length && CURRENCY_CONTEXT_WORDS.has(tokens[idx])) {
      return { value: base, endIndex: idx, hasNumeric: false };
    }
    return null;
  }

  // 3. Word-based numbers (English or Hindi/Hinglish)
  if (!WORD_NUMBERS.has(first) && !MULTIPLIERS.has(first)) {
    return null;
  }

  let total = 0;
  let current = 0;
  let idx = start;
  let consumed = 0;

  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (WORD_NUMBERS.has(tok)) {
      current += WORD_NUMBERS.get(tok);
      idx += 1;
      consumed += 1;
    } else if (MULTIPLIERS.has(tok)) {
      const mult = MULTIPLIERS.get(tok);
      if (current === 0) current = 1;
      current *= mult;
      if (mult >= 1000) {
        total += current;
        current = 0;
      }
      idx += 1;
      consumed += 1;
    } else if (tok === 'and' && idx + 1 < tokens.length && (WORD_NUMBERS.has(tokens[idx + 1]) || MULTIPLIERS.has(tokens[idx + 1]))) {
      idx += 1;
    } else {
      break;
    }
  }

  if (consumed === 0) return null;
  return { value: total + current, endIndex: idx, hasNumeric: false };
}

function extractAmount(tokens) {
  const candidates = [];

  for (let i = 0; i < tokens.length; i++) {
    const parsed = parseNumberPhraseAt(tokens, i);
    if (!parsed || parsed.value <= 0) continue;

    // Score candidate based on nearby currency clues so "1 roll 60 rupees" picks 60
    let score = 0;
    const prev = i > 0 ? tokens[i - 1] : '';
    const next = parsed.endIndex < tokens.length ? tokens[parsed.endIndex] : '';
    const next2 = parsed.endIndex + 1 < tokens.length ? tokens[parsed.endIndex + 1] : '';

    if (prev === '₹' || CURRENCY_CONTEXT_WORDS.has(prev)) score += 4;
    if (CURRENCY_CONTEXT_WORDS.has(next) || CURRENCY_CONTEXT_WORDS.has(next2)) score += 5;
    if (parsed.hasNumeric) score += 2;
    if (parsed.value >= 5) score += 1;

    // Penalize bare "ek" / "one" / "a" when not tied to currency ("ek roll", "one tea")
    if ((tokens[i] === 'ek' || tokens[i] === 'one') && parsed.endIndex === i + 1 && !CURRENCY_CONTEXT_WORDS.has(next) && prev !== '₹') {
      score -= 5;
    }

    candidates.push({
      value: Math.round(parsed.value * 100) / 100,
      start: i,
      end: parsed.endIndex,
      score,
    });

    i = parsed.endIndex - 1;
  }

  if (candidates.length === 0) {
    return { amount: null, start: -1, end: -1 };
  }

  candidates.sort((a, b) => b.score - a.score || b.value - a.value);
  const best = candidates[0];
  if (best.score < 0) {
    return { amount: null, start: -1, end: -1 };
  }
  return { amount: best.value, start: best.start, end: best.end };
}

function detectPaymentMethod(normalizedLower, tokens) {
  const tokenSet = new Set(tokens);

  for (const method of ['UPI', 'card', 'cash']) {
    for (const kw of PAYMENT_KEYWORDS[method]) {
      if (kw.includes(' ')) {
        if (normalizedLower.includes(kw)) return method;
      } else if (tokenSet.has(kw)) {
        return method;
      }
    }
  }
  return 'cash';
}

function detectCategory(normalizedLower, tokens) {
  const tokenSet = new Set(tokens);
  let bestCategory = 'Other';
  let bestHits = 0;

  for (const group of CATEGORY_KEYWORDS) {
    let hits = 0;
    for (const kw of group.keywords) {
      if (kw.includes(' ')) {
        if (normalizedLower.includes(kw)) hits += 2;
      } else if (tokenSet.has(kw)) {
        hits += 1;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestCategory = group.category;
    }
  }

  return bestCategory;
}

function detectDate(normalizedLower, tokens, baseDateStr) {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const baseUtc = new Date(Date.UTC(y, m - 1, d));

  // Explicit YYYY-MM-DD
  const isoMatch = normalizedLower.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const tokenSet = new Set(tokens);
  if (tokenSet.has('parson') || tokenSet.has('परसों') || normalizedLower.includes('day before yesterday')) {
    baseUtc.setUTCDate(baseUtc.getUTCDate() - 2);
    return baseUtc.toISOString().slice(0, 10);
  }
  if (tokenSet.has('yesterday') || normalizedLower.includes('beeta kal') || tokenSet.has('कल')) {
    baseUtc.setUTCDate(baseUtc.getUTCDate() - 1);
    return baseUtc.toISOString().slice(0, 10);
  }
  return baseDateStr;
}

function buildDescription(originalTokens, tokensLower, amountSpan, category) {
  const paymentWords = new Set(
    Object.values(PAYMENT_KEYWORDS).flat().flatMap((k) => k.split(/\s+/))
  );

  // Strip leading/trailing filler & amount/payment tokens while preserving natural inner prepositions
  const kept = [];
  for (let i = 0; i < tokensLower.length; i++) {
    if (amountSpan.start !== -1 && i >= amountSpan.start && i < amountSpan.end) {
      continue;
    }
    const low = tokensLower[i];
    if (low === '₹' || paymentWords.has(low) || DESCRIPTION_STOPWORDS.has(low)) {
      // Keep "at" inside phrases like "roll at the college canteen"
      continue;
    }
    kept.push(originalTokens[i]);
  }

  // Re-check if "at the" etc. makes phrase nicer: let's preserve "at"/"the" only between kept words
  if (kept.length === 0) {
    return category === 'Other' ? 'Expense' : category;
  }

  // Reconstruct from originalTokens keeping interior location connectors like "at", "the", "in"
  const meaningfulIndices = [];
  for (let i = 0; i < tokensLower.length; i++) {
    if (amountSpan.start !== -1 && i >= amountSpan.start && i < amountSpan.end) continue;
    const low = tokensLower[i];
    if (low === '₹' || paymentWords.has(low) || DESCRIPTION_STOPWORDS.has(low)) continue;
    meaningfulIndices.push(i);
  }

  const firstIdx = meaningfulIndices[0];
  const lastIdx = meaningfulIndices[meaningfulIndices.length - 1];
  const interiorPreps = new Set(['at', 'the', 'in', 'on', 'and', 'with']);
  const phraseWords = [];

  for (let i = firstIdx; i <= lastIdx; i++) {
    if (amountSpan.start !== -1 && i >= amountSpan.start && i < amountSpan.end) continue;
    const low = tokensLower[i];
    if (low === '₹' || paymentWords.has(low)) continue;
    if (DESCRIPTION_STOPWORDS.has(low) && !interiorPreps.has(low)) continue;
    phraseWords.push(originalTokens[i]);
  }

  const rawPhrase = (phraseWords.length > 0 ? phraseWords : kept).join(' ').trim();
  if (!rawPhrase) {
    return category === 'Other' ? 'Expense' : category;
  }
  return rawPhrase.charAt(0).toUpperCase() + rawPhrase.slice(1);
}

/**
 * Built-in rule-based parser for English, Hindi, and Hinglish expenses.
 */
export function parseWithRules(text, clientDate) {
  const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(clientDate || '')
    ? clientDate
    : getLocalDateString();

  const normalized = normalizeText(text);
  const normalizedLower = normalized.toLowerCase();
  const originalTokens = tokenize(normalized);
  const tokensLower = tokenize(normalizedLower);

  const amountInfo = extractAmount(tokensLower);
  const paymentMethod = detectPaymentMethod(normalizedLower, tokensLower);
  const category = detectCategory(normalizedLower, tokensLower);
  const date = detectDate(normalizedLower, tokensLower, baseDate);
  const description = buildDescription(originalTokens, tokensLower, amountInfo, category);

  return {
    amount: amountInfo.amount,
    payment_method: paymentMethod,
    category,
    description,
    date,
    raw_text: String(text || '').trim(),
    amountUnclear: amountInfo.amount === null || amountInfo.amount <= 0,
    mode: 'basic',
    aiConfigured: isAiConfigured(),
  };
}

/**
 * LLM-backed parser using Anthropic Messages API when ANTHROPIC_API_KEY is set.
 * Falls back cleanly to rule-based parsing on any error.
 */
export async function parseExpenseText(text, clientDate) {
  const cleanText = String(text || '').trim();
  const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(clientDate || '')
    ? clientDate
    : getLocalDateString();

  if (!cleanText) {
    return {
      amount: null,
      payment_method: 'cash',
      category: 'Other',
      description: '',
      date: baseDate,
      raw_text: '',
      amountUnclear: true,
      mode: isAiConfigured() ? 'ai' : 'basic',
      aiConfigured: isAiConfigured(),
    };
  }

  if (!isAiConfigured()) {
    return parseWithRules(cleanText, baseDate);
  }

  const systemPrompt = [
    'You parse short Indian expense descriptions (English, Hindi, or Hinglish) into strict JSON.',
    `Today's date is ${baseDate}.`,
    `Allowed payment_method values: ${PAYMENT_METHODS.join(', ')}. Default to "cash" only if unspecified.`,
    `Allowed category values: ${CATEGORIES.join(', ')}. Use "Other" if unsure.`,
    'If the amount is missing or unclear, set "amount" to null. Never guess an amount.',
    'Return ONLY a single JSON object with keys: amount (number or null), payment_method, category, description (short string), date (YYYY-MM-DD).',
    'Do not include markdown, code fences, or explanation.',
  ].join(' ');

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-3-5-haiku-latest',
        max_tokens: 256,
        system: systemPrompt,
        messages: [{ role: 'user', content: cleanText }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API returned ${response.status}`);
    }

    const data = await response.json();
    const rawOutput = data?.content?.[0]?.text || '';
    const jsonMatch = rawOutput.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON object in Anthropic response');
    }

    const parsed = JSON.parse(jsonMatch[0]);
    const numericAmount =
      parsed.amount === null || parsed.amount === undefined || parsed.amount === ''
        ? null
        : Number(parsed.amount);
    const validAmount =
      numericAmount !== null && Number.isFinite(numericAmount) && numericAmount > 0
        ? Math.round(numericAmount * 100) / 100
        : null;

    const paymentMethod = PAYMENT_METHODS.includes(parsed.payment_method)
      ? parsed.payment_method
      : 'cash';
    const category = CATEGORIES.includes(parsed.category) ? parsed.category : 'Other';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(parsed.date || '') ? parsed.date : baseDate;
    const description = String(parsed.description || '').trim() || (category === 'Other' ? 'Expense' : category);

    return {
      amount: validAmount,
      payment_method: paymentMethod,
      category,
      description,
      date,
      raw_text: cleanText,
      amountUnclear: validAmount === null,
      mode: 'ai',
      aiConfigured: true,
    };
  } catch (err) {
    console.warn('AI parse failed, falling back to basic parser:', err.message);
    const fallback = parseWithRules(cleanText, baseDate);
    return {
      ...fallback,
      aiFallbackReason: 'AI service unavailable, used basic parsing.',
    };
  }
}
