/**
 * PostgreSQL integration tests for Issue #5 (concurrent booking creation).
 *
 * These tests need an isolated PostgreSQL database with the app migrations
 * applied. They are skipped unless TEST_DATABASE_URL is set, and they never
 * fall back to DATABASE_URL so a developer/production database cannot be
 * modified accidentally.
 *
 * Run:
 *   $env:TEST_DATABASE_URL="postgresql://user:pass@localhost:5432/barber_test"
 *   node --test tests/booking-concurrency.integration.test.mjs
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import "./support/ts-alias-loader.mjs";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = testDatabaseUrl ? false : "TEST_DATABASE_URL tidak diset; integration test dilewati";

let db;
let createBooking;
let AppError;
let fixture;
let previousPolicy;
let createdPolicy = false;
let timeZone = "Asia/Jakarta";
let resolveLocalDateTime;
let getLocalWeekday;

function localDateString(daysAhead) {
  const shifted = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted);
}

let localTime = () => {
  throw new Error("Timezone helpers are loaded in before()");
};

function bookingInput(time) {
  return {
    branchId: fixture.branch.id,
    barberId: fixture.barber.id,
    serviceIds: [fixture.service.id],
    startsAt: localTime(fixture.date, time).toISOString(),
    guestName: "Integration Guest",
    guestPhone: "081200000000",
  };
}

before(async () => {
  if (!testDatabaseUrl) return;
  process.env.DATABASE_URL = testDatabaseUrl;

  const dbModule = await import("@/src/prisma/db");
  db = dbModule.db;
  const bookingModule = await import("@/lib/services/booking.service");
  createBooking = bookingModule.createBooking;
  const errorsModule = await import("@/lib/api/errors");
  AppError = errorsModule.AppError;
  const timezoneModule = await import("@/lib/timezone");
  resolveLocalDateTime = timezoneModule.resolveLocalDateTime;
  getLocalWeekday = timezoneModule.getLocalWeekday;
  localTime = (date, time) =>
    resolveLocalDateTime(date, time, timeZone);

  const suffix = randomUUID().slice(0, 8);
  const date = localDateString(14);
  const dayOfWeek = getLocalWeekday(date);

  const branch = await db.orm.public.Branch.create({
    name: `Integration Branch ${suffix}`,
    slug: `integration-${suffix}`,
    address: "Integration Test Address",
    city: "Jakarta",
    timezone: timeZone,
  });
  const barber = await db.orm.public.Barber.create({
    branchId: branch.id,
    name: `Integration Barber ${suffix}`,
  });
  const service = await db.orm.public.Service.create({
    name: `Integration Service ${suffix}`,
    priceMinor: 50000,
    durationMinutes: 30,
  });
  await db.orm.public.BranchSchedule.create({
    branchId: branch.id,
    dayOfWeek,
    openMinute: 0,
    closeMinute: 1440,
  });
  await db.orm.public.BarberSchedule.create({
    barberId: barber.id,
    dayOfWeek,
    startMinute: 0,
    endMinute: 1440,
  });

  fixture = { branch, barber, service, date };

  previousPolicy = await db.orm.public.BookingPolicy.first({ id: "default" });
  if (previousPolicy) {
    await db.orm.public.BookingPolicy.where({ id: "default" }).update({
      bufferMinutes: 15,
      softLockMinutes: 15,
    });
  } else {
    createdPolicy = true;
    await db.orm.public.BookingPolicy.create({
      id: "default",
      bufferMinutes: 15,
      softLockMinutes: 15,
    });
  }
});

after(async () => {
  if (!testDatabaseUrl || !db) return;
  try {
    if (fixture) {
      const bookings = await db.orm.public.Booking
        .where({ barberId: fixture.barber.id })
        .select("id")
        .all();
      for (const booking of bookings) {
        await db.orm.public.BookingStatusEvent.where({ bookingId: booking.id }).deleteAll();
        await db.orm.public.BookingItem.where({ bookingId: booking.id }).deleteAll();
      }
      await db.orm.public.Booking.where({ barberId: fixture.barber.id }).deleteAll();
      await db.orm.public.BarberSchedule.where({ barberId: fixture.barber.id }).deleteAll();
      await db.orm.public.BranchSchedule.where({ branchId: fixture.branch.id }).deleteAll();
      await db.orm.public.Barber.where({ id: fixture.barber.id }).deleteAll();
      await db.orm.public.Service.where({ id: fixture.service.id }).deleteAll();
      await db.orm.public.Branch.where({ id: fixture.branch.id }).deleteAll();
    }
    if (previousPolicy) {
      await db.orm.public.BookingPolicy.where({ id: "default" }).update({
        bufferMinutes: previousPolicy.bufferMinutes,
        softLockMinutes: previousPolicy.softLockMinutes,
      });
    } else if (createdPolicy) {
      await db.orm.public.BookingPolicy.where({ id: "default" }).deleteAll();
    }
  } finally {
    await db.close();
  }
});

test("concurrent overlapping requests create at most one active booking", { skip }, async () => {
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, () => createBooking(bookingInput("10:00"), null)),
  );

  const fulfilled = results.filter((result) => result.status === "fulfilled");
  const rejected = results.filter((result) => result.status === "rejected");

  assert.equal(fulfilled.length, 1, "exactly one concurrent request must win");
  assert.equal(rejected.length, 5);
  for (const result of rejected) {
    assert.ok(result.reason instanceof AppError, "rejections must be domain errors");
    assert.ok(
      result.reason.code === "CONFLICT" || result.reason.code === "UNPROCESSABLE",
      `unexpected rejection code: ${result.reason.code}`,
    );
  }

  const activeBookings = await db.orm.public.Booking
    .where({ barberId: fixture.barber.id, startsAt: localTime(fixture.date, "10:00") })
    .select("id", "status")
    .all();
  assert.equal(activeBookings.length, 1, "only the winning booking row may exist");
});

test("concurrent bookings that overlap only through buffer cannot both succeed", { skip }, async () => {
  // 11:00-11:30 + 15m buffer overlaps 11:30-12:00.
  const results = await Promise.allSettled([
    createBooking(bookingInput("11:00"), null),
    createBooking(bookingInput("11:30"), null),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);

  const bookings = await db.orm.public.Booking
    .where({ barberId: fixture.barber.id })
    .select("id", "startsAt")
    .all();
  const overlapping = bookings.filter((booking) => {
    const start = booking.startsAt.getTime();
    return start === localTime(fixture.date, "11:00").getTime() ||
      start === localTime(fixture.date, "11:30").getTime();
  });
  assert.equal(overlapping.length, 1);
});

test("non-overlapping concurrent requests both succeed", { skip }, async () => {
  const results = await Promise.allSettled([
    createBooking(bookingInput("14:00"), null),
    createBooking(bookingInput("16:00"), null),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 2);
});

test("an expired PENDING_PAYMENT hold does not block a new booking", { skip }, async () => {
  // 08:00 is disjoint from every slot used by earlier tests (10:00, 11:00/11:30,
  // 14:00, 16:00) regardless of which concurrent request won, including buffer.
  const startsAt = localTime(fixture.date, "08:00");
  const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
  await db.orm.public.Booking.create({
    branchId: fixture.branch.id,
    barberId: fixture.barber.id,
    startsAt,
    endsAt,
    bufferMinutesSnapshot: 15,
    status: "PENDING_PAYMENT",
    holdExpiresAt: new Date(Date.now() - 60_000),
    guestName: "Expired Hold",
    guestPhone: "081200000001",
  });

  const created = await createBooking(bookingInput("08:00"), null);
  assert.equal(created.status, "PENDING_PAYMENT");
  assert.equal(created.startsAt.getTime(), startsAt.getTime());
});
