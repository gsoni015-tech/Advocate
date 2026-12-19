// Devanagari -> Roman transliteration & phonetic normalization so users can
// search or voice-speak advocate names in Hindi OR English/Hinglish effortlessly.

const DEVANAGARI_DIGITS: Record<string, string> = {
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

const CONSONANTS: Record<string, string> = {
  क: 'k',
  ख: 'kh',
  ग: 'g',
  घ: 'gh',
  ङ: 'n',
  च: 'ch',
  छ: 'chh',
  ज: 'j',
  झ: 'jh',
  ञ: 'n',
  ट: 't',
  ठ: 'th',
  ड: 'd',
  ढ: 'dh',
  ण: 'n',
  त: 't',
  थ: 'th',
  द: 'd',
  ध: 'dh',
  न: 'n',
  प: 'p',
  फ: 'ph',
  ब: 'b',
  भ: 'bh',
  म: 'm',
  य: 'y',
  र: 'r',
  ल: 'l',
  व: 'v',
  श: 'sh',
  ष: 'sh',
  स: 's',
  ह: 'h',
  क़: 'q',
  ख़: 'kh',
  ग़: 'g',
  ज़: 'z',
  ड़: 'd',
  ढ़: 'dh',
  फ़: 'f',
};

const VOWELS: Record<string, string> = {
  अ: 'a',
  आ: 'a',
  इ: 'i',
  ई: 'i',
  उ: 'u',
  ऊ: 'u',
  ऋ: 'ri',
  ए: 'e',
  ऐ: 'ai',
  ओ: 'o',
  औ: 'au',
  ऑ: 'o',
};

const MATRAS: Record<string, string> = {
  'ा': 'a',
  'ि': 'i',
  'ी': 'i',
  'ु': 'u',
  'ू': 'u',
  'ृ': 'ri',
  'े': 'e',
  'ै': 'ai',
  'ो': 'o',
  'ौ': 'au',
  'ॉ': 'o',
};

const VIRAMA = '्';
const ANUSVARA = 'ं';
const CHANDRABINDU = 'ँ';
const VISARGA = 'ः';
const NUKTA = '़';
const ABBREV = '०';

export function convertDevanagariDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] ?? d);
}

export function transliterateDevanagari(input: string): string {
  const s = input.replace(/क्ष/g, 'ksh').replace(/त्र/g, 'tr').replace(/ज्ञ/g, 'gy').replace(/श्र/g, 'shr');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const next = s[i + 1];

    if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
      continue;
    }
    if (ch === NUKTA || ch === ABBREV) {
      continue;
    }
    if (ch === ANUSVARA || ch === CHANDRABINDU) {
      out += 'n';
      continue;
    }
    if (ch === VISARGA) {
      out += 'h';
      continue;
    }
    if (VOWELS[ch]) {
      out += VOWELS[ch];
      continue;
    }
    if (CONSONANTS[ch]) {
      const base = CONSONANTS[ch];
      if (next === VIRAMA) {
        out += base;
        i++;
      } else if (next && MATRAS[next]) {
        out += base + MATRAS[next];
        i++;
      } else if (next && next !== ' ' && next !== '/' && next !== '-' && next !== ',' && next !== '.') {
        out += base + 'a';
      } else {
        out += base;
      }
      continue;
    }
    if (MATRAS[ch]) {
      out += MATRAS[ch];
      continue;
    }
    out += ch;
  }
  return out;
}

// Common Hindi surname/name English spelling variations for instant fuzzy match
export function phoneticNormalize(text: string): string {
  return convertDevanagariDigits(text)
    .toLowerCase()
    .replace(/['"`.,()\-/]/g, ' ')
    .replace(/shrivastav[a]?|srivastav[a]?|shriwastav[a]?/g, 'srivastav')
    .replace(/chourasia|chaurasia|chourasiya|chaurasiya|chorasiya|chourasiy/g, 'chaurasia')
    .replace(/vishwakarma|vishvakarma|biswakarma|bishwakarma/g, 'vishwakarma')
    .replace(/agrawal|agarwal/g, 'agrawal')
    .replace(/patail|patel/g, 'patel')
    .replace(/tiwari|tewari/g, 'tiwari')
    .replace(/dube[y]?/g, 'dubey')
    .replace(/pande[y]?/g, 'pandey')
    .replace(/chaube[y]?|choube[y]?/g, 'choubey')
    .replace(/vajpayee|bajpai|bajpayee/g, 'bajpai')
    .replace(/rajpoot|rajput/g, 'rajput')
    .replace(/ahirwar|ahirwal/g, 'ahirwal')
    .replace(/verma|varma/g, 'varm')
    .replace(/\b(shri|shree|shrimati|smt|kumari|km|advocate|adv|vakil|saheb|sahab|ji)\b/g, ' ')
    .replace(/sh/g, 's')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ae/g, 'e')
    .replace(/ai/g, 'e')
    .replace(/au/g, 'o')
    .replace(/ou/g, 'o')
    .replace(/ck/g, 'k')
    .replace(/chh/g, 'ch')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/(.)\1+/g, '$1')
    .replace(/\b([a-z]{3,})a\b/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const HINDI_NUMBER_WORDS: Record<string, string> = {
  शून्य: '0',
  जीरो: '0',
  zero: '0',
  एक: '1',
  one: '1',
  दो: '2',
  two: '2',
  तीन: '3',
  three: '3',
  चार: '4',
  four: '4',
  पांच: '5',
  पाँच: '5',
  five: '5',
  छह: '6',
  छै: '6',
  six: '6',
  सात: '7',
  seven: '7',
  आठ: '8',
  eight: '8',
  नौ: '9',
  nine: '9',
};

// Normalizes voice queries like "नौ चार दो पाँच" or "9425 09" into searchable digits
export function normalizeVoiceQuery(raw: string): string {
  const cleaned = convertDevanagariDigits(raw.trim());
  const tokens = cleaned.split(/\s+/);
  const mapped = tokens.map((t) => HINDI_NUMBER_WORDS[t.toLowerCase()] ?? t);
  const allDigits = mapped.every((t) => /^\d+$/.test(t));
  if (allDigits && mapped.length >= 2) {
    return mapped.join('');
  }
  return cleaned
    .replace(/श्री\s+/g, '')
    .replace(/एडवोकेट|वकील|साहब|जी|का नंबर|नंबर बताओ|मोबाइल नंबर|फोन नंबर|call|phone|number|advocate/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `${digits.slice(0, 1)} ${digits.slice(1, 6)} ${digits.slice(6)}`;
  }
  return phone;
}

export function cleanTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function isValidIndianMobile(phone: string): boolean {
  return /^[6-9][0-9]{9}$/.test(phone.trim());
}
