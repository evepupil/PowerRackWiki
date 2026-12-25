import { IntlMessageFormat } from "intl-messageformat";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "./locales";

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
]);

function rightRotate(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/**
 * 纯 JS 同步 FIPS 180-4 SHA-256（浏览器与 Node 零依赖、结果与 node:crypto 逐位一致）。
 */
function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15] ?? 0;
      const w2 = w[i - 2] ?? 0;
      const w16 = w[i - 16] ?? 0;
      const w7 = w[i - 7] ?? 0;
      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
      w[i] = (w16 + s0 + w7 + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const s1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + (SHA256_K[i] ?? 0) + (w[i] ?? 0)) >>> 0;
      const s0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7].map((part) => part.toString(16).padStart(8, "0")).join("");
}

export type MessageValues = Record<string, string | number | boolean | Date | null | undefined>;
export type MessageDictionary = Record<string, string>;

export interface MessageFormatter {
  readonly locale: Locale;
  readonly format: (key: string, values?: MessageValues) => string;
  readonly hasKey: (key: string) => boolean;
}

export interface TranslationAuditReport {
  readonly locale: Locale;
  readonly missingKeys: readonly string[];
  readonly extraKeys: readonly string[];
  readonly emptyKeys: readonly string[];
  readonly staleSourceKeys: readonly string[];
  readonly forbiddenTermHits: readonly { readonly key: string; readonly term: string }[];
  readonly isComplete: boolean;
}

const FORBIDDEN_COPY_PATTERNS: readonly { readonly label: string; readonly regex: RegExp }[] = [
  { label: "App", regex: /\bApp\b/ },
];

export function hashSourceMessage(text: string): string {
  return sha256Hex(text).slice(0, 12);
}

/**
 * 创建带编译缓存的 ICU 消息格式化器；缺键时可安全回退到 fallback 词典或原 key。
 */
export function createMessageFormatter(
  locale: Locale,
  messages: MessageDictionary,
  fallbackMessages?: MessageDictionary,
): MessageFormatter {
  const cache = new Map<string, IntlMessageFormat>();

  const getCompiled = (key: string, template: string): IntlMessageFormat => {
    const cacheKey = `${locale}::${key}::${template}`;
    const cached = cache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }
    const compiled = new IntlMessageFormat(template, locale);
    cache.set(cacheKey, compiled);
    return compiled;
  };

  return {
    locale,
    hasKey: (key: string): boolean => Object.prototype.hasOwnProperty.call(messages, key),
    format: (key: string, values?: MessageValues): string => {
      const template = messages[key] ?? fallbackMessages?.[key];
      if (template === undefined) {
        return key;
      }
      const compiled = getCompiled(key, template);
      const formatted = compiled.format(values);
      if (typeof formatted === "string") {
        return formatted;
      }
      if (Array.isArray(formatted)) {
        return formatted.map((part) => String(part)).join("");
      }
      return String(formatted);
    },
  };
}

/**
 * 校验目标语种词典相对英语基准词典的缺失键、多余键、空值、源文变更键及禁用词（如 "App"）。
 */
export function auditTranslations(
  baseMessages: MessageDictionary,
  targetLocale: Locale,
  targetMessages: MessageDictionary,
  targetSourceHashes?: Record<string, string>,
): TranslationAuditReport {
  const baseKeys = Object.keys(baseMessages).sort();
  const baseKeySet = new Set(baseKeys);
  const targetKeys = Object.keys(targetMessages).sort();
  const targetKeySet = new Set(targetKeys);

  const missingKeys: string[] = [];
  const extraKeys: string[] = [];
  const emptyKeys: string[] = [];
  const staleSourceKeys: string[] = [];
  const forbiddenTermHits: { readonly key: string; readonly term: string }[] = [];

  for (const key of baseKeys) {
    if (!targetKeySet.has(key)) {
      missingKeys.push(key);
      continue;
    }
    const targetValue = targetMessages[key];
    if (targetValue === undefined || targetValue.trim().length === 0) {
      emptyKeys.push(key);
    }
    if (targetLocale !== DEFAULT_LOCALE && targetSourceHashes !== undefined) {
      const recordedHash = targetSourceHashes[key];
      const baseValue = baseMessages[key] ?? "";
      if (recordedHash !== undefined && recordedHash !== hashSourceMessage(baseValue)) {
        staleSourceKeys.push(key);
      }
    }
  }

  for (const key of targetKeys) {
    if (!baseKeySet.has(key)) {
      extraKeys.push(key);
    }
    const value = targetMessages[key];
    if (value !== undefined) {
      for (const pattern of FORBIDDEN_COPY_PATTERNS) {
        if (pattern.regex.test(value)) {
          forbiddenTermHits.push({ key, term: pattern.label });
        }
      }
    }
  }

  return {
    locale: targetLocale,
    missingKeys,
    extraKeys,
    emptyKeys,
    staleSourceKeys,
    forbiddenTermHits,
    isComplete:
      missingKeys.length === 0 &&
      emptyKeys.length === 0 &&
      staleSourceKeys.length === 0 &&
      forbiddenTermHits.length === 0,
  };
}

export function auditAllLocales(
  dictionaries: Record<Locale, MessageDictionary>,
  sourceHashesByLocale?: Partial<Record<Locale, Record<string, string>>>,
): TranslationAuditReport[] {
  const base = dictionaries[DEFAULT_LOCALE];
  return LOCALES.map((locale) => auditTranslations(base, locale, dictionaries[locale], sourceHashesByLocale?.[locale]));
}
