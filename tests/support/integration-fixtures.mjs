/**
 * Deterministic PostgreSQL integration fixture helper.
 * Requires TEST_DATABASE_URL; never falls back to DATABASE_URL.
 */
import { randomUUID } from "node:crypto";

export const testDatabaseUrl = process.env.TEST_DATABASE_URL;
export const integrationSkip = testDatabaseUrl
  ? false
  : "TEST_DATABASE_URL tidak diset; integration test dilewati";

export function localDateKey(daysAhead, timeZone) {
  const shifted = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted);
}

export async function createIntegrationFixture(
  db,
  timezone,
  {
    timeZone = "Asia/Jakarta",
    bufferMinutes = 10,
    softLockMinutes = 15,
    daysAhead = 14,
  } = {},
) {
  process.env.DATABASE_URL = testDatabaseUrl;
  const suffix = randomUUID().slice(0, 8);
  const date = localDateKey(daysAhead, timeZone);
  const dayOfWeek = timezone.getLocalWeekday(date);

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
  const cashOption = await db.orm.public.PaymentOption.create({
    method: "CASH",
    label: `Integration Cash ${suffix}`,
    isActive: true,
  });
  const bankOption = await db.orm.public.PaymentOption.create({
    method: "BANK_TRANSFER",
    label: `Integration Bank ${suffix}`,
    bankName: "Integration Bank",
    accountNumber: "1234567890",
    accountHolder: "Integration Test",
    isActive: true,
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

  const previousPolicy = await db.orm.public.BookingPolicy.first({ id: "default" });
  if (previousPolicy) {
    await db.orm.public.BookingPolicy.where({ id: "default" }).update({
      bufferMinutes,
      softLockMinutes,
    });
  } else {
    await db.orm.public.BookingPolicy.create({
      id: "default",
      bufferMinutes,
      softLockMinutes,
    });
  }

  const actor = await db.orm.public.Profile.create({
    authUserId: `integration-admin-${suffix}`,
    role: "ADMIN",
  });

  const fixture = {
    suffix,
    branch,
    barber,
    service,
    cashOption,
    bankOption,
    actor,
    date,
    dayOfWeek,
    timeZone,
    localTime: (time) => timezone.resolveLocalDateTime(date, time, timeZone),
  };

  fixture.cleanup = async () => {
    const bookings = await db.orm.public.Booking
      .where({ branchId: branch.id })
      .select("id")
      .all();
    for (const booking of bookings) {
      const transaction = await db.orm.public.Transaction.first({ bookingId: booking.id });
      if (transaction) {
        const payments = await db.orm.public.Payment
          .where({ transactionId: transaction.id })
          .select("id")
          .all();
        for (const payment of payments) {
          await db.orm.public.PaymentStatusEvent.where({ paymentId: payment.id }).deleteAll();
        }
        await db.orm.public.Payment.where({ transactionId: transaction.id }).deleteAll();
        await db.orm.public.TransactionItem.where({ transactionId: transaction.id }).deleteAll();
        await db.orm.public.Transaction.where({ id: transaction.id }).deleteAll();
      }
      await db.orm.public.BookingStatusEvent.where({ bookingId: booking.id }).deleteAll();
      await db.orm.public.BookingItem.where({ bookingId: booking.id }).deleteAll();
      await db.orm.public.NotificationDelivery.where({ bookingId: booking.id }).deleteAll();
      await db.orm.public.Booking.where({ id: booking.id }).deleteAll();
    }
    await db.orm.public.BarberTimeOff.where({ barberId: barber.id }).deleteAll();
    await db.orm.public.BarberSchedule.where({ barberId: barber.id }).deleteAll();
    await db.orm.public.Barber.where({ id: barber.id }).deleteAll();
    await db.orm.public.BranchSchedule.where({ branchId: branch.id }).deleteAll();
    await db.orm.public.Service.where({ id: service.id }).deleteAll();
    await db.orm.public.PaymentOption.where({ id: cashOption.id }).deleteAll();
    await db.orm.public.PaymentOption.where({ id: bankOption.id }).deleteAll();
    await db.orm.public.Branch.where({ id: branch.id }).deleteAll();
    await db.orm.public.Profile.where({ id: actor.id }).deleteAll();
    if (previousPolicy) {
      await db.orm.public.BookingPolicy.where({ id: "default" }).update({
        bufferMinutes: previousPolicy.bufferMinutes,
        softLockMinutes: previousPolicy.softLockMinutes,
      });
    } else {
      await db.orm.public.BookingPolicy.where({ id: "default" }).deleteAll();
    }
  };

  return fixture;
}
