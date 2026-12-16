import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_BUFFER_MINUTES,
  getBlockedInterval,
  getBookingBlockedInterval,
  hasActiveBlockingOverlap,
  intervalsOverlap,
  isBookingActiveHold,
  normalizeBufferMinutes,
} from "../lib/services/booking-intervals.ts";

const at = (time) => new Date(`2026-12-16T${time}:00.000Z`);
const NOW = at("08:00");

const activeBooking = (overrides = {}) => ({
  startsAt: at("09:00"),
  endsAt: at("09:30"),
  bufferMinutesSnapshot: 0,
  status: "CONFIRMED",
  holdExpiresAt: null,
  ...overrides,
});

test("normalizeBufferMinutes keeps only non-negative integers bounded by the lookback cap", () => {
  assert.equal(normalizeBufferMinutes(0), 0);
  assert.equal(normalizeBufferMinutes(undefined), 0);
  assert.equal(normalizeBufferMinutes(-10), 0);
  assert.equal(normalizeBufferMinutes(Number.NaN), 0);
  assert.equal(normalizeBufferMinutes(15.9), 15);
  assert.equal(normalizeBufferMinutes(MAX_BUFFER_MINUTES + 500), MAX_BUFFER_MINUTES);
});

test("zero buffer keeps adjacent bookings allowed and overlapping intervals blocked", () => {
  const existing = activeBooking();
  const blockedExisting = getBookingBlockedInterval(existing);
  assert.equal(blockedExisting.endsAt.getTime(), at("09:30").getTime());

  const adjacentCandidate = getBlockedInterval(at("09:30"), at("10:00"), 0);
  assert.equal(
    hasActiveBlockingOverlap([existing], adjacentCandidate, NOW),
    false,
  );

  const overlappingCandidate = getBlockedInterval(at("09:29"), at("09:59"), 0);
  assert.equal(
    hasActiveBlockingOverlap([existing], overlappingCandidate, NOW),
    true,
  );
});

test("non-zero buffer extends a booking after its service end", () => {
  const existing = activeBooking({ bufferMinutesSnapshot: 15 });
  const blocked = getBookingBlockedInterval(existing);
  assert.equal(blocked.startsAt.getTime(), at("09:00").getTime());
  assert.equal(blocked.endsAt.getTime(), at("09:45").getTime());

  // Starts within the trailing buffer -> blocked.
  const withinBuffer = getBlockedInterval(at("09:30"), at("10:00"), 0);
  assert.equal(hasActiveBlockingOverlap([existing], withinBuffer, NOW), true);

  // Starts exactly when the buffer ends -> allowed (half-open intervals).
  const adjacentAfterBuffer = getBlockedInterval(at("09:45"), at("10:15"), 0);
  assert.equal(hasActiveBlockingOverlap([existing], adjacentAfterBuffer, NOW), false);
});

test("a new booking's own buffer blocks a following booking", () => {
  const following = activeBooking({ startsAt: at("09:45"), endsAt: at("10:15") });

  const candidateWithBuffer = getBlockedInterval(at("09:00"), at("09:30"), 15);
  assert.equal(candidateWithBuffer.endsAt.getTime(), at("09:45").getTime());
  assert.equal(hasActiveBlockingOverlap([following], candidateWithBuffer, NOW), false);

  const candidateBufferOverlaps = getBlockedInterval(at("09:00"), at("09:35"), 15);
  assert.equal(candidateBufferOverlaps.endsAt.getTime(), at("09:50").getTime());
  assert.equal(hasActiveBlockingOverlap([following], candidateBufferOverlaps, NOW), true);
});

test("existing bookings use their persisted buffer snapshot, not the current policy", () => {
  const createdUnderOldPolicy = activeBooking({ bufferMinutesSnapshot: 30 });
  const blocked = getBookingBlockedInterval(createdUnderOldPolicy);
  assert.equal(blocked.endsAt.getTime(), at("10:00").getTime());

  // Policy changes to 0 later: the old booking still blocks until 10:00.
  const candidateAtOldBoundary = getBlockedInterval(at("09:45"), at("10:15"), 0);
  assert.equal(
    hasActiveBlockingOverlap([createdUnderOldPolicy], candidateAtOldBoundary, NOW),
    true,
  );

  // A newly created booking with policy buffer 0 only blocks until its service end.
  const newBooking = getBlockedInterval(at("09:00"), at("09:30"), 0);
  assert.equal(newBooking.endsAt.getTime(), at("09:30").getTime());
});

test("interval overlap uses half-open boundaries", () => {
  assert.equal(intervalsOverlap(at("09:00"), at("09:30"), at("09:30"), at("10:00")), false);
  assert.equal(intervalsOverlap(at("09:00"), at("09:30"), at("09:29"), at("10:00")), true);
  assert.equal(intervalsOverlap(at("09:30"), at("10:00"), at("09:00"), at("09:30")), false);
});

test("only active booking statuses block availability", () => {
  assert.equal(isBookingActiveHold({ status: "CONFIRMED", holdExpiresAt: null }, NOW), true);
  assert.equal(isBookingActiveHold({ status: "AWAITING_CONFIRMATION", holdExpiresAt: null }, NOW), true);
  assert.equal(
    isBookingActiveHold({ status: "PENDING_PAYMENT", holdExpiresAt: new Date(NOW.getTime() + 1) }, NOW),
    true,
  );
  assert.equal(
    isBookingActiveHold({ status: "PENDING_PAYMENT", holdExpiresAt: new Date(NOW.getTime()) }, NOW),
    false,
  );
  assert.equal(isBookingActiveHold({ status: "PENDING_PAYMENT", holdExpiresAt: null }, NOW), false);
  for (const status of ["REJECTED", "COMPLETED", "CANCELLED"]) {
    assert.equal(isBookingActiveHold({ status, holdExpiresAt: null }, NOW), false);
  }
});

test("expired soft-lock and inactive bookings do not block slots even with buffer", () => {
  const expiredHold = activeBooking({
    status: "PENDING_PAYMENT",
    holdExpiresAt: new Date(NOW.getTime() - 1),
    bufferMinutesSnapshot: 15,
  });
  const cancelled = activeBooking({ status: "CANCELLED", bufferMinutesSnapshot: 15 });
  const candidate = getBlockedInterval(at("09:30"), at("10:00"), 0);
  assert.equal(hasActiveBlockingOverlap([expiredHold, cancelled], candidate, NOW), false);
});

test("slot at 09:30 with buffer 15 is blocked when a booking starts at 09:40 in the buffer window", () => {
  const laterBooking = activeBooking({ startsAt: at("09:40"), endsAt: at("10:10"), bufferMinutesSnapshot: 0 });
  const candidateSlot = getBlockedInterval(at("09:30"), at("10:00"), 15);
  assert.equal(hasActiveBlockingOverlap([laterBooking], candidateSlot, NOW), true);
});
