import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  addMoney,
  assertMinorAmount,
  formatMoney,
  getCurrencyPrecision,
  isValidCurrency,
  isValidLocale,
  multiplyMoney,
  normalizeCurrency,
  normalizeLocale,
  parseMajorToMinor,
  subtractMoney,
  sumMoney,
  toMajorString,
} from "../lib/money.ts";

test("validates ISO 4217 currency codes and normalizes casing", () => {
  assert.equal(DEFAULT_CURRENCY, "IDR");
  assert.equal(DEFAULT_LOCALE, "en-US");
  assert.equal(isValidCurrency("IDR"), true);
  assert.equal(isValidCurrency("USD"), true);
  assert.equal(isValidCurrency("JPY"), true);
  assert.equal(isValidCurrency("KWD"), true);
  assert.equal(isValidCurrency("CLF"), true);
  assert.equal(isValidCurrency("usd"), false);
  assert.equal(isValidCurrency("US"), false);
  assert.equal(isValidCurrency("ZZZ"), false);
  assert.equal(isValidCurrency(""), false);
  assert.equal(normalizeCurrency(" usd "), "USD");
  assert.equal(normalizeCurrency("ZZZ"), null);
});

test("validates and canonicalizes BCP 47 locales", () => {
  assert.equal(isValidLocale("id-ID"), true);
  assert.equal(isValidLocale("en-US"), true);
  assert.equal(isValidLocale("id"), true);
  assert.equal(normalizeLocale("id-id"), "id-ID");
  assert.equal(normalizeLocale(" en-us "), "en-US");
  assert.equal(normalizeLocale("not_a_locale"), null);
  assert.equal(normalizeLocale(""), null);
});

test("minor-unit precision follows Intl for 0, 2, 3 and 4 decimal currencies", () => {
  assert.equal(getCurrencyPrecision("IDR", "id-ID"), 0);
  assert.equal(getCurrencyPrecision("JPY", "en-US"), 0);
  assert.equal(getCurrencyPrecision("USD", "en-US"), 2);
  assert.equal(getCurrencyPrecision("KWD", "en-US"), 3);
  assert.equal(getCurrencyPrecision("BHD", "en-US"), 3);
  assert.equal(getCurrencyPrecision("CLF", "en-US"), 4);
});

test("converts exact minor units to major decimal strings without floats", () => {
  assert.equal(toMajorString(50000, "IDR"), "50000");
  assert.equal(toMajorString(1234, "USD"), "12.34");
  assert.equal(toMajorString(5, "USD"), "0.05");
  assert.equal(toMajorString(1234, "KWD"), "1.234");
  assert.equal(toMajorString(12345, "CLF"), "1.2345");
  assert.equal(toMajorString(-1234, "USD"), "-12.34");
});

test("parses major decimal strings into exact minor units and rejects excess precision", () => {
  assert.equal(parseMajorToMinor("50000", "IDR"), 50000);
  assert.equal(parseMajorToMinor("12.34", "USD"), 1234);
  assert.equal(parseMajorToMinor("12.3", "USD"), 1230);
  assert.equal(parseMajorToMinor("0.05", "USD"), 5);
  assert.equal(parseMajorToMinor("-12.34", "USD"), -1234);
  assert.equal(parseMajorToMinor("12.3400", "USD"), 1234);
  assert.equal(parseMajorToMinor("1.234", "KWD"), 1234);
  assert.equal(parseMajorToMinor("1.2345", "CLF"), 12345);
  assert.equal(parseMajorToMinor("1000", "JPY"), 1000);

  assert.throws(() => parseMajorToMinor("12.345", "USD"), RangeError);
  assert.throws(() => parseMajorToMinor("12.5", "IDR"), RangeError);
  assert.throws(() => parseMajorToMinor("abc", "USD"), RangeError);
  assert.throws(
    () => parseMajorToMinor("9007199254740991", "USD"),
    RangeError,
  );
});

test("formats money with currency-aware precision and locale", () => {
  const idr = formatMoney(50000, "IDR", "id-ID");
  assert.match(idr, /Rp/);
  assert.match(idr, /50\.000/);
  assert.equal(formatMoney(1234, "USD", "en-US"), "$12.34");
  assert.equal(formatMoney(-1234, "USD", "en-US"), "-$12.34");

  const kwd = formatMoney(1234, "KWD", "en-US");
  assert.match(kwd, /KWD/);
  assert.match(kwd, /1\.234/);

  const clf = formatMoney(12345, "CLF", "en-US");
  assert.match(clf, /CLF/);
  assert.match(clf, /1\.2345/);

  assert.match(formatMoney(1000, "JPY", "en-US"), /¥1,000/);
});

test("money arithmetic uses safe integer minor units and rejects fractions/overflow", () => {
  assert.equal(addMoney(10, 20, 30), 60);
  assert.equal(sumMoney([50000, 25000, 10000]), 85000);
  assert.equal(subtractMoney(50000, 12500), 37500);
  assert.equal(multiplyMoney(1234, 3), 3702);
  assert.equal(addMoney(), 0);
  assert.equal(sumMoney([]), 0);

  assert.throws(() => addMoney(1.5, 2), RangeError);
  assert.throws(() => multiplyMoney(100, 1.5), RangeError);
  assert.throws(() => assertMinorAmount(Number.NaN), RangeError);
  assert.throws(() => assertMinorAmount(Number.MAX_SAFE_INTEGER + 1), RangeError);
  assert.throws(() => addMoney(Number.MAX_SAFE_INTEGER, 1), RangeError);
  assert.throws(() => multiplyMoney(Number.MAX_SAFE_INTEGER, 2), RangeError);
});

test("invalid currency is rejected by precision, parsing and formatting helpers", () => {
  assert.throws(() => getCurrencyPrecision("ZZZ"), RangeError);
  assert.throws(() => parseMajorToMinor("10", "ZZZ"), RangeError);
  assert.throws(() => formatMoney(100, "ZZZ"), RangeError);
});
