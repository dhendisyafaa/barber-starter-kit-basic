import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  formatInTimeZone,
  getDayBounds,
  getLocalDateKey,
  getLocalDateTimeParts,
  getLocalTimeKey,
  getLocalWeekday,
  isValidDateKey,
  isValidTimeKey,
  isValidTimeZone,
  normalizeTimeZone,
  resolveLocalDateTime,
  tryResolveLocalDateTime,
} from "../lib/timezone.ts";

test("validates and canonicalizes IANA timezone identifiers", () => {
  assert.equal(DEFAULT_TIMEZONE, "Asia/Jakarta");
  assert.equal(isValidTimeZone("Asia/Jakarta"), true);
  assert.equal(isValidTimeZone("America/New_York"), true);
  assert.equal(isValidTimeZone("UTC"), true);
  assert.equal(normalizeTimeZone("asia/jakarta"), "Asia/Jakarta");
  assert.equal(normalizeTimeZone("  Asia/Jakarta  "), null);

  // Fixed offset strings are rejected; only IANA names are stored.
  assert.equal(isValidTimeZone("+07:00"), false);
  assert.equal(isValidTimeZone("UTC+7"), false);
  assert.equal(isValidTimeZone("Mars/Olympus"), false);
  assert.equal(isValidTimeZone(""), false);
  assert.equal(normalizeTimeZone("+07:00"), null);
});

test("validates calendar date keys and time keys", () => {
  assert.equal(isValidDateKey("2026-12-16"), true);
  assert.equal(isValidDateKey("2026-02-30"), false);
  assert.equal(isValidDateKey("16-12-2026"), false);
  assert.equal(isValidTimeKey("00:00"), true);
  assert.equal(isValidTimeKey("23:59"), true);
  assert.equal(isValidTimeKey("24:00"), false);
  assert.equal(isValidTimeKey("9:00"), false);
  assert.equal(addDaysToDateKey("2026-12-31", 1), "2027-01-01");
  assert.equal(getLocalWeekday("2026-12-16"), 3);
});

test("Asia/Jakarta day bounds and local resolution use UTC+7 without assuming Bandung", () => {
  const bounds = getDayBounds("2026-12-16", "Asia/Jakarta");
  assert.equal(bounds.start.toISOString(), "2026-12-15T17:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2026-12-16T17:00:00.000Z");
  assert.equal(bounds.end.getTime() - bounds.start.getTime(), 24 * 60 * 60 * 1000);

  assert.equal(
    resolveLocalDateTime("2026-12-16", "10:00", "Asia/Jakarta").toISOString(),
    "2026-12-16T03:00:00.000Z",
  );
  assert.deepEqual(
    getLocalDateTimeParts(new Date("2026-12-16T18:05:00.000Z"), "Asia/Jakarta"),
    { date: "2026-12-17", time: "01:05" },
  );
});

test("UTC-5 zone day bounds, local time and calendar date are timezone-aware", () => {
  const bounds = getDayBounds("2026-12-16", "America/Bogota");
  assert.equal(bounds.start.toISOString(), "2026-12-16T05:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2026-12-17T05:00:00.000Z");
  assert.equal(bounds.end.getTime() - bounds.start.getTime(), 24 * 60 * 60 * 1000);

  assert.equal(
    resolveLocalDateTime("2026-12-16", "10:00", "America/Bogota").toISOString(),
    "2026-12-16T15:00:00.000Z",
  );
  assert.equal(
    getLocalDateKey(new Date("2026-12-16T02:00:00.000Z"), "America/Bogota"),
    "2026-12-15",
  );
  assert.equal(
    getLocalTimeKey(new Date("2026-12-16T15:00:00.000Z"), "America/Bogota"),
    "10:00",
  );
});

test("DST spring-forward day has 23 hours and nonexistent local times are rejected", () => {
  const bounds = getDayBounds("2026-03-08", "America/New_York");
  assert.equal(bounds.start.toISOString(), "2026-03-08T05:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2026-03-09T04:00:00.000Z");
  assert.equal(bounds.end.getTime() - bounds.start.getTime(), 23 * 60 * 60 * 1000);

  assert.throws(
    () => resolveLocalDateTime("2026-03-08", "02:30", "America/New_York"),
    RangeError,
  );
  assert.equal(
    tryResolveLocalDateTime("2026-03-08", "02:30", "America/New_York"),
    null,
  );
  // 01:59 and 03:00 exist and round-trip to the expected instants.
  assert.equal(
    resolveLocalDateTime("2026-03-08", "01:59", "America/New_York").toISOString(),
    "2026-03-08T06:59:00.000Z",
  );
  assert.equal(
    resolveLocalDateTime("2026-03-08", "03:00", "America/New_York").toISOString(),
    "2026-03-08T07:00:00.000Z",
  );
});

test("DST fall-back day has 25 hours and ambiguous times resolve to the earlier instant", () => {
  const bounds = getDayBounds("2026-11-01", "America/New_York");
  assert.equal(bounds.start.toISOString(), "2026-11-01T04:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2026-11-02T05:00:00.000Z");
  assert.equal(bounds.end.getTime() - bounds.start.getTime(), 25 * 60 * 60 * 1000);

  // 01:30 occurs twice; resolve deterministically to the earlier (EDT, UTC-4).
  assert.equal(
    resolveLocalDateTime("2026-11-01", "01:30", "America/New_York").toISOString(),
    "2026-11-01T05:30:00.000Z",
  );
  assert.equal(
    resolveLocalDateTime("2026-11-01", "02:30", "America/New_York").toISOString(),
    "2026-11-01T07:30:00.000Z",
  );
});

test("formatInTimeZone formats the instant in the branch timezone", () => {
  const instant = new Date("2026-03-08T07:00:00.000Z");
  const formatted = formatInTimeZone(instant, "America/New_York", "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  assert.equal(formatted, "03:00");
});
