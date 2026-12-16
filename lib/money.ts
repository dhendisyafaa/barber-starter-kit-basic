/**
 * Currency-aware money helpers.
 *
 * Money is stored and calculated as safe integer minor units (for example
 * IDR 50,000 -> 50000 with precision 0, USD 12.34 -> 1234 with precision 2).
 * Arithmetic never uses floating-point fractions; parsing and formatting are
 * exact string/BigInt operations.
 */
export const DEFAULT_CURRENCY = 'IDR';
export const DEFAULT_LOCALE = 'id-ID';

const SUPPORTED_CURRENCIES = new Set([
  ...Intl.supportedValuesOf('currency'),
  // ISO 4217 codes omitted by Intl.supportedValuesOf in some runtimes but
  // accepted by Intl.NumberFormat. Includes 4-decimal CLF and ISO fund/metal
  // codes.
  'CLF',
  'CHE',
  'CHW',
  'MXV',
  'USN',
  'UYI',
  'XAG',
  'XAU',
  'XBA',
  'XBB',
  'XBC',
  'XBD',
  'XDR',
  'XPD',
  'XPT',
  'XSU',
  'XTS',
  'XUA',
]);
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const LOCALE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const MAJOR_AMOUNT_PATTERN = /^-?\d+(?:\.\d+)?$/;
const MAX_SAFE_INTEGER_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

export function isValidCurrency(value: string): boolean {
  return (
    typeof value === 'string' &&
    CURRENCY_PATTERN.test(value) &&
    SUPPORTED_CURRENCIES.has(value)
  );
}

export function normalizeCurrency(value: string): string | null {
  if (typeof value !== 'string') return null;
  const candidate = value.trim().toUpperCase();
  return isValidCurrency(candidate) ? candidate : null;
}

export function normalizeLocale(value: string): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !LOCALE_PATTERN.test(trimmed)) return null;
  try {
    const canonical = Intl.getCanonicalLocales(trimmed)[0];
    if (!canonical) return null;
    // Ensure Intl formatting accepts the locale.
    new Intl.NumberFormat(canonical);
    return canonical;
  } catch {
    return null;
  }
}

export function isValidLocale(value: string): boolean {
  return normalizeLocale(value) !== null;
}

function resolveLocale(locale: string | undefined): string {
  if (!locale) return DEFAULT_LOCALE;
  return normalizeLocale(locale) ?? DEFAULT_LOCALE;
}

function assertCurrency(currency: string): void {
  if (!isValidCurrency(currency)) {
    throw new RangeError(`Kode mata uang ISO 4217 tidak valid: ${currency}`);
  }
}

export function assertMinorAmount(value: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new RangeError(
      'Nilai uang harus berupa bilangan bulat minor yang aman (safe integer)',
    );
  }
  return value;
}

/**
 * Returns the number of minor-unit decimal places for an ISO 4217 currency,
 * for example IDR/JPY = 0, USD = 2, KWD = 3, CLF = 4.
 */
export function getCurrencyPrecision(
  currency: string,
  locale: string = DEFAULT_LOCALE,
): number {
  assertCurrency(currency);
  const resolvedLocale = resolveLocale(locale);
  const options = new Intl.NumberFormat(resolvedLocale, {
    style: 'currency',
    currency,
  }).resolvedOptions();
  const precision = options.maximumFractionDigits;
  if (typeof precision !== 'number' || precision < 0 || precision > 6) {
    throw new RangeError(`Presisi mata uang tidak didukung: ${currency}`);
  }
  return precision;
}

export function toMajorString(
  minor: number,
  currency: string,
  locale: string = DEFAULT_LOCALE,
): string {
  assertMinorAmount(minor);
  const precision = getCurrencyPrecision(currency, locale);
  const negative = minor < 0;
  const absolute = BigInt(minor) < BigInt(0) ? -BigInt(minor) : BigInt(minor);
  const digits = absolute.toString();
  if (precision === 0) {
    return `${negative ? '-' : ''}${digits}`;
  }
  const padded = digits.padStart(precision + 1, '0');
  const whole = padded.slice(0, -precision);
  const fraction = padded.slice(-precision);
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

/**
 * Exact decimal major-unit string (e.g. "50000" or "12.34") to integer minor
 * units. More fractional digits than the currency precision are rejected
 * unless the extra digits are zeros.
 */
export function parseMajorToMinor(
  input: string,
  currency: string,
  locale: string = DEFAULT_LOCALE,
): number {
  assertCurrency(currency);
  if (typeof input !== 'string') {
    throw new RangeError('Nominal uang harus berupa teks desimal');
  }
  const raw = input.trim();
  if (!MAJOR_AMOUNT_PATTERN.test(raw)) {
    throw new RangeError('Format nominal uang tidak valid');
  }
  const precision = getCurrencyPrecision(currency, locale);
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  const [whole, rawFraction = ''] = unsigned.split('.');
  let fraction = rawFraction;
  if (fraction.length > precision) {
    const extra = fraction.slice(precision);
    if (/^0+$/.test(extra)) {
      fraction = fraction.slice(0, precision);
    } else {
      throw new RangeError(
        `Mata uang ${currency} hanya mendukung ${precision} angka desimal`,
      );
    }
  }
  const paddedFraction = precision > 0 ? fraction.padEnd(precision, '0') : '';
  const scale = BigInt(10) ** BigInt(precision);
  const minorBig =
    BigInt(whole) * scale + (paddedFraction ? BigInt(paddedFraction) : BigInt(0));
  const signed = negative && minorBig !== BigInt(0) ? -minorBig : minorBig;
  if (signed > MAX_SAFE_INTEGER_BIGINT || signed < -MAX_SAFE_INTEGER_BIGINT) {
    throw new RangeError('Nominal uang melebihi batas bilangan aman');
  }
  return Number(signed);
}

function safeBigIntToNumber(value: bigint): number {
  if (value > MAX_SAFE_INTEGER_BIGINT || value < -MAX_SAFE_INTEGER_BIGINT) {
    throw new RangeError('Hasil perhitungan uang melebihi batas bilangan aman');
  }
  return Number(value);
}

export function addMoney(...amounts: number[]): number {
  let total = BigInt(0);
  for (const amount of amounts) {
    assertMinorAmount(amount);
    total += BigInt(amount);
  }
  return safeBigIntToNumber(total);
}

export function sumMoney(amounts: readonly number[]): number {
  let total = BigInt(0);
  for (const amount of amounts) {
    assertMinorAmount(amount);
    total += BigInt(amount);
  }
  return safeBigIntToNumber(total);
}

export function subtractMoney(left: number, right: number): number {
  assertMinorAmount(left);
  assertMinorAmount(right);
  return safeBigIntToNumber(BigInt(left) - BigInt(right));
}

export function multiplyMoney(amount: number, quantity: number): number {
  assertMinorAmount(amount);
  if (!Number.isSafeInteger(quantity)) {
    throw new RangeError('Kuantitas harus berupa bilangan bulat yang aman');
  }
  return safeBigIntToNumber(BigInt(amount) * BigInt(quantity));
}

/**
 * Locale-aware currency formatting with exact minor-unit fraction digits.
 * Uses Intl.NumberFormat.formatToParts for currency placement, grouping and
 * negative signs, then injects the exact fractional digits from the integer
 * minor amount so no floating-point fraction is ever introduced.
 */
export function formatMoney(
  minor: number,
  currency: string,
  locale: string = DEFAULT_LOCALE,
): string {
  assertMinorAmount(minor);
  const resolvedLocale = resolveLocale(locale);
  const precision = getCurrencyPrecision(currency, resolvedLocale);
  const majorString = toMajorString(minor, currency, resolvedLocale);
  const negative = majorString.startsWith('-');
  const unsigned = negative ? majorString.slice(1) : majorString;
  const [whole, fraction = ''] = unsigned.split('.');
  const majorNumber = Number(whole);
  if (!Number.isSafeInteger(majorNumber)) {
    throw new RangeError('Nominal uang melebihi batas bilangan aman');
  }

  const formatter = new Intl.NumberFormat(resolvedLocale, {
    style: 'currency',
    currency,
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
  const parts = formatter.formatToParts(
    negative && majorNumber === 0 ? -0 : negative ? -majorNumber : majorNumber,
  );
  const hasFraction = parts.some((part) => part.type === 'fraction');

  return parts
    .map((part) => {
      if (part.type === 'fraction') {
        return fraction.padEnd(precision, '0');
      }
      return part.value;
    })
    .join('') || (hasFraction ? fraction : '');
}
