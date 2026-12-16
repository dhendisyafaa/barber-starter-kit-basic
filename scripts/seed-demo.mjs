#!/usr/bin/env node
/**
 * Deterministic fictional demo seed for Basic Core data.
 *
 * Usage:
 *   npm run seed:demo
 *   npm run seed:demo -- --reset     # requires DEMO_SEED_CONFIRM=RESET_DEMO_DATA
 *
 * Safety:
 * - Refuses to run when NODE_ENV or VERCEL_ENV is production.
 * - --reset additionally requires DEMO_SEED_CONFIRM=RESET_DEMO_DATA and refuses
 *   a production-looking database/host. Non-local resets require
 *   ALLOW_NON_LOCAL_DEMO_DATABASE=true.
 * - Never creates Auth users, Admin accounts or default passwords. Use
 *   `npm run seed:admin` with your own strong ADMIN_PASSWORD for first admin.
 */
import 'dotenv/config';
import { pathToFileURL } from 'node:url';

export const DEMO_EMAIL_DOMAIN = 'demo.example';
export const DEMO_BRANCH_SLUGS = ['demo-menteng', 'demo-brooklyn'];
export const DEMO_SERVICE_NAMES = [
  'Demo Classic Cut',
  'Demo Skin Fade',
  'Demo Beard Trim',
  'Demo Hair Wash & Styling',
  'Demo Kids Cut',
  'Demo Hot Towel Shave',
];
export const DEMO_PAYMENT_LABELS = {
  CASH: 'Demo Cash at Branch',
  BANK_TRANSFER: 'Demo Bank Transfer',
};
export const DEMO_NOTE_PREFIX = '[demo-seed:v1]';

function isLocalHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local')
  );
}

function looksProduction(value) {
  return /(^|[^a-z])(prod|production)([^a-z]|$)/i.test(value ?? '');
}

/**
 * Pure guard so safety rules can be unit-tested without a database.
 * Returns { reset } or throws an Error with a user-safe message.
 */
export function assertDemoSeedGuard({
  argv = process.argv.slice(2),
  env = process.env,
} = {}) {
  if (env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production') {
    throw new Error('Demo seed refuses to run in production environments.');
  }

  const rawUrl = env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error('DATABASE_URL is required for demo seed.');
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid connection URL.');
  }

  const reset = argv.includes('--reset');
  const dbName = parsed.pathname.replace(/^\//, '');
  if (looksProduction(dbName) || looksProduction(parsed.hostname)) {
    throw new Error(
      'Refusing demo seed: database name or host looks like production.',
    );
  }

  if (reset) {
    if (env.DEMO_SEED_CONFIRM !== 'RESET_DEMO_DATA') {
      throw new Error(
        '--reset requires DEMO_SEED_CONFIRM=RESET_DEMO_DATA to confirm demo-only data deletion.',
      );
    }
    if (!isLocalHost(parsed.hostname) && env.ALLOW_NON_LOCAL_DEMO_DATABASE !== 'true') {
      throw new Error(
        'Refusing non-local demo reset without ALLOW_NON_LOCAL_DEMO_DATABASE=true.',
      );
    }
  }

  return { reset };
}

function isMainModule() {
  return process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
}

async function loadRuntime() {
  const [{ db }, { contractFromJson }, contractJsonModule, timezone] =
    await Promise.all([
      import('../src/prisma/db.ts'),
      import('@prisma/orm-postgres/static'),
      import('../src/prisma/contract.json', { with: { type: 'json' } }),
      import('../lib/timezone.ts'),
    ]);
  return {
    db,
    contract: contractFromJson(contractJsonModule.default),
    timezone,
  };
}

function dateKeyOffset(daysAhead, timeZone) {
  const shifted = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(shifted);
}

async function findOrCreate(model, where, createData) {
  const existing = await model.first(where);
  if (existing) return existing;
  return model.create(createData);
}

async function upsertDemo({ db, timezone }, reset) {
  const deleteOrder = async () => {
    const bookings = await db.orm.public.Booking.all();
    for (const booking of bookings) {
      const isDemo =
        (booking.note ?? '').startsWith(DEMO_NOTE_PREFIX) ||
        DEMO_BRANCH_SLUGS.includes(
          (await db.orm.public.Branch.first({ id: booking.branchId }))?.slug ?? '',
        );
      if (!isDemo) continue;
      const transaction = await db.orm.public.Transaction.first({ bookingId: booking.id });
      if (transaction) {
        const payments = await db.orm.public.Payment.where({ transactionId: transaction.id }).all();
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

    const demoBranches = [];
    for (const slug of DEMO_BRANCH_SLUGS) {
      const branch = await db.orm.public.Branch.first({ slug });
      if (branch) demoBranches.push(branch);
    }
    for (const branch of demoBranches) {
      const barbers = await db.orm.public.Barber.where({ branchId: branch.id }).all();
      for (const barber of barbers) {
        await db.orm.public.BarberTimeOff.where({ barberId: barber.id }).deleteAll();
        await db.orm.public.BarberSchedule.where({ barberId: barber.id }).deleteAll();
        await db.orm.public.Booking.where({ barberId: barber.id }).deleteAll();
      }
      await db.orm.public.Barber.where({ branchId: branch.id }).deleteAll();
      await db.orm.public.BranchSchedule.where({ branchId: branch.id }).deleteAll();
      await db.orm.public.Branch.where({ id: branch.id }).deleteAll();
    }

    for (const label of Object.values(DEMO_PAYMENT_LABELS)) {
      const option = await db.orm.public.PaymentOption.first({ label });
      if (!option) continue;
      const remaining = await db.orm.public.Payment
        .where({ paymentOptionId: option.id })
        .aggregate((aggregate) => ({ total: aggregate.count() }));
      if (remaining.total === 0) {
        await db.orm.public.PaymentOption.where({ id: option.id }).deleteAll();
      }
    }

    for (const name of DEMO_SERVICE_NAMES) {
      const service = await db.orm.public.Service.first({ name });
      if (!service) continue;
      const [bookingItems, transactionItems] = await Promise.all([
        db.orm.public.BookingItem
          .where({ serviceId: service.id })
          .aggregate((aggregate) => ({ total: aggregate.count() })),
        db.orm.public.TransactionItem
          .where({ serviceId: service.id })
          .aggregate((aggregate) => ({ total: aggregate.count() })),
      ]);
      if (bookingItems.total === 0 && transactionItems.total === 0) {
        await db.orm.public.Service.where({ id: service.id }).deleteAll();
      }
    }

    const customers = await db.orm.public.Customer.all();
    for (const customer of customers) {
      if (!(customer.email ?? '').toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`)) continue;
      const transactions = await db.orm.public.Transaction.where({ customerId: customer.id }).all();
      for (const transaction of transactions) {
        const payments = await db.orm.public.Payment.where({ transactionId: transaction.id }).all();
        for (const payment of payments) {
          await db.orm.public.PaymentStatusEvent.where({ paymentId: payment.id }).deleteAll();
        }
        await db.orm.public.Payment.where({ transactionId: transaction.id }).deleteAll();
        await db.orm.public.TransactionItem.where({ transactionId: transaction.id }).deleteAll();
        await db.orm.public.Transaction.where({ id: transaction.id }).deleteAll();
      }
      const remainingBookings = await db.orm.public.Booking
        .where({ customerId: customer.id })
        .aggregate((aggregate) => ({ total: aggregate.count() }));
      if (remainingBookings.total === 0) {
        await db.orm.public.Customer.where({ id: customer.id }).deleteAll();
      }
    }
  };

  if (reset) await deleteOrder();

  // Site settings (neutral demo brand).
  const siteSettings = {
    businessName: 'Demo Barbershop',
    tagline: 'Fictional demo booking starter',
    description:
      'Fictional barbershop demo content for Barber Starter Kit Basic. Replace in Admin > Site Settings.',
    currency: 'IDR',
    locale: 'id-ID',
    primaryColor: '#d72f3f',
    accentColor: '#f5b942',
    contactPhone: '+62 21 0000 0000',
    contactEmail: `hello@${DEMO_EMAIL_DOMAIN}`,
    instagramUrl: 'https://example.com/demo/instagram',
    tiktokUrl: 'https://example.com/demo/tiktok',
    facebookUrl: 'https://example.com/demo/facebook',
    whatsappPhone: '+62 812 0000 0000',
  };
  const existingSettings = await db.orm.public.SiteSetting.first({ id: 'default' });
  if (existingSettings) {
    await db.orm.public.SiteSetting.where({ id: 'default' }).update(siteSettings);
  } else {
    await db.orm.public.SiteSetting.create({ id: 'default', ...siteSettings });
  }

  const policy = await db.orm.public.BookingPolicy.first({ id: 'default' });
  if (policy) {
    await db.orm.public.BookingPolicy.where({ id: 'default' }).update({
      bufferMinutes: 10,
      softLockMinutes: 15,
    });
  } else {
    await db.orm.public.BookingPolicy.create({
      id: 'default',
      bufferMinutes: 10,
      softLockMinutes: 15,
    });
  }

  // Payment options (manual only; QRIS can be enabled in Admin after upload).
  const cashOption = await findOrCreate(
    db.orm.public.PaymentOption,
    { label: DEMO_PAYMENT_LABELS.CASH },
    {
      method: 'CASH',
      label: DEMO_PAYMENT_LABELS.CASH,
      instructions: 'Fictional demo: pay cash at the branch.',
      isActive: true,
      sortOrder: 0,
    },
  );
  const bankOption = await findOrCreate(
    db.orm.public.PaymentOption,
    { label: DEMO_PAYMENT_LABELS.BANK_TRANSFER },
    {
      method: 'BANK_TRANSFER',
      label: DEMO_PAYMENT_LABELS.BANK_TRANSFER,
      bankName: 'Demo Bank',
      accountNumber: '000-000-0000',
      accountHolder: 'Demo Barbershop',
      instructions: 'Fictional demo bank account. Upload payment proof after transfer.',
      isActive: true,
      sortOrder: 1,
    },
  );

  const services = [];
  const serviceDefs = [
    ['Demo Classic Cut', 75000, 30],
    ['Demo Skin Fade', 95000, 45],
    ['Demo Beard Trim', 45000, 20],
    ['Demo Hair Wash & Styling', 65000, 30],
    ['Demo Kids Cut', 55000, 25],
    ['Demo Hot Towel Shave', 85000, 30],
  ];
  for (const [index, [name, priceMinor, durationMinutes]] of serviceDefs.entries()) {
    services.push(
      await findOrCreate(
        db.orm.public.Service,
        { name },
        {
          name,
          description: `Fictional demo service: ${name}`,
          priceMinor,
          durationMinutes,
          isActive: true,
          sortOrder: index,
        },
      ),
    );
  }

  const branches = [];
  const branchDefs = [
    {
      name: 'Demo Branch Menteng',
      slug: DEMO_BRANCH_SLUGS[0],
      address: 'Jl. Demo Contoh No. 1 (fictional)',
      city: 'Jakarta',
      phone: '+62 21 0000 0001',
      timezone: 'Asia/Jakarta',
      mapsUrl: 'https://example.com/demo/maps/menteng',
    },
    {
      name: 'Demo Branch Brooklyn',
      slug: DEMO_BRANCH_SLUGS[1],
      address: '100 Demo Street (fictional)',
      city: 'Brooklyn',
      phone: '+1 555 010 0002',
      timezone: 'America/New_York',
      mapsUrl: 'https://example.com/demo/maps/brooklyn',
    },
  ];
  for (const def of branchDefs) {
    const branch = await findOrCreate(db.orm.public.Branch, { slug: def.slug }, def);
    branches.push(branch);
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
      const schedule = await db.orm.public.BranchSchedule.first({
        branchId: branch.id,
        dayOfWeek,
      });
      const data =
        dayOfWeek === 0
          ? { openMinute: 600, closeMinute: 1080 }
          : { openMinute: 540, closeMinute: 1200 };
      if (schedule) {
        await db.orm.public.BranchSchedule.where({ id: schedule.id }).update(data);
      } else {
        await db.orm.public.BranchSchedule.create({
          branchId: branch.id,
          dayOfWeek,
          ...data,
        });
      }
    }
  }

  const barbers = [];
  const barberDefs = [
    [0, 'Demo Barber Alex', 'Fictional demo barber in Menteng.'],
    [0, 'Demo Barber Bima', 'Fictional demo barber in Menteng.'],
    [1, 'Demo Barber Casey', 'Fictional demo barber in Brooklyn.'],
    [1, 'Demo Barber Drew', 'Fictional demo barber in Brooklyn.'],
  ];
  for (const [branchIndex, name, bio] of barberDefs) {
    const branch = branches[branchIndex];
    const barber = await findOrCreate(
      db.orm.public.Barber,
      { name, branchId: branch.id },
      { name, branchId: branch.id, bio, isActive: true },
    );
    barbers.push(barber);
    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
      const schedule = await db.orm.public.BarberSchedule.first({
        barberId: barber.id,
        dayOfWeek,
      });
      const data = {
        startMinute: 600,
        endMinute: 1140,
        breakStartMinute: dayOfWeek === 0 ? null : 720,
        breakEndMinute: dayOfWeek === 0 ? null : 780,
      };
      if (schedule) {
        await db.orm.public.BarberSchedule.where({ id: schedule.id }).update(data);
      } else {
        await db.orm.public.BarberSchedule.create({
          barberId: barber.id,
          dayOfWeek,
          ...data,
        });
      }
    }
  }

  // Fictional customers without Supabase Auth accounts (login requires Google).
  const customers = [];
  for (const [index, name] of [
    'Demo Customer One',
    'Demo Customer Two',
    'Demo Customer Three',
  ].entries()) {
    const email = `demo.customer${index + 1}@${DEMO_EMAIL_DOMAIN}`;
    customers.push(
      await findOrCreate(
        db.orm.public.Customer,
        { email },
        {
          profileId: null,
          name,
          email,
          phone: `+62 812-0000-10${index + 1}`,
        },
      ),
    );
  }

  // Deterministic demo bookings marked with a note prefix for safe idempotency.
  const bookingDefs = [
    {
      key: 'confirmed-menteng',
      customerId: customers[0].id,
      branch: branches[0],
      barber: barbers[0],
      service: services[0],
      dayOffset: 2,
      time: '10:00',
      status: 'CONFIRMED',
      paymentMethod: 'CASH',
      paymentOption: cashOption,
      paymentStatus: 'VERIFIED',
      transactionStatus: 'PAID',
    },
    {
      key: 'completed-menteng',
      customerId: customers[1].id,
      branch: branches[0],
      barber: barbers[1],
      service: services[1],
      dayOffset: -3,
      time: '11:00',
      status: 'COMPLETED',
      paymentMethod: 'BANK_TRANSFER',
      paymentOption: bankOption,
      paymentStatus: 'VERIFIED',
      transactionStatus: 'PAID',
    },
    {
      key: 'pending-brooklyn',
      customerId: null,
      guestName: 'Demo Guest',
      guestPhone: '+1 555 010 0199',
      branch: branches[1],
      barber: barbers[2],
      service: services[2],
      dayOffset: 3,
      time: '14:00',
      status: 'PENDING_PAYMENT',
      paymentMethod: null,
      paymentOption: null,
      paymentStatus: null,
      transactionStatus: null,
    },
  ];

  for (const def of bookingDefs) {
    const note = `${DEMO_NOTE_PREFIX} ${def.key}`;
    const existing = await db.orm.public.Booking.first({ note });
    if (existing) continue;

    const dateKey = dateKeyOffset(def.dayOffset, def.branch.timezone);
    const startsAt = timezone.resolveLocalDateTime(dateKey, def.time, def.branch.timezone);
    const endsAt = new Date(startsAt.getTime() + def.service.durationMinutes * 60_000);
    const isPending = def.status === 'PENDING_PAYMENT';
    const booking = await db.orm.public.Booking.create({
      customerId: def.customerId,
      branchId: def.branch.id,
      barberId: def.barber.id,
      guestName: def.guestName ?? null,
      guestPhone: def.guestPhone ?? null,
      startsAt,
      endsAt,
      bufferMinutesSnapshot: 10,
      currency: 'IDR',
      status: def.status,
      holdExpiresAt: isPending ? new Date(Date.now() + 15 * 60_000) : null,
      note,
      items: (items) =>
        items.create({
          serviceId: def.service.id,
          serviceNameSnapshot: def.service.name,
          unitPriceMinorSnapshot: def.service.priceMinor,
          durationMinutesSnapshot: def.service.durationMinutes,
          sortOrder: 0,
        }),
      statusEvents: (events) =>
        events.create({
          fromStatus: null,
          toStatus: isPending ? 'PENDING_PAYMENT' : 'CONFIRMED',
          note: 'Seed demo',
        }),
    });

    if (!isPending) {
      const payment = await db.orm.public.Payment.create({
        transactionId: (
          await db.orm.public.Transaction.create({
            bookingId: booking.id,
            customerId: def.customerId,
            branchId: def.branch.id,
            status: def.transactionStatus,
            totalAmountMinor: def.service.priceMinor,
            currency: 'IDR',
            note: `${note} transaction`,
            items: (items) =>
              items.create({
                serviceId: def.service.id,
                nameSnapshot: def.service.name,
                quantity: 1,
                unitPriceMinorSnapshot: def.service.priceMinor,
              }),
          })
        ).id,
        paymentOptionId: def.paymentOption.id,
        method: def.paymentMethod,
        methodLabelSnapshot: def.paymentOption.label,
        destinationSnapshot:
          def.paymentMethod === 'CASH'
            ? 'Tunai di cabang saat layanan selesai'
            : 'Demo Bank - 000-000-0000 a.n. Demo Barbershop',
        status: def.paymentStatus,
        amountMinor: def.service.priceMinor,
        currency: 'IDR',
        verifiedAt: def.paymentStatus === 'VERIFIED' ? new Date() : null,
        reference: `DEMO-${def.key.toUpperCase()}`,
        statusEvents: (events) =>
          events.create({
            fromStatus: def.paymentStatus === 'VERIFIED' ? 'PENDING' : null,
            toStatus: def.paymentStatus,
            note: 'Seed demo',
          }),
      });
      await db.orm.public.BookingStatusEvent.create({
        bookingId: booking.id,
        fromStatus: 'CONFIRMED',
        toStatus: def.status,
        note: 'Seed demo',
      });
      void payment;
    }
  }

  return {
    branches: branches.length,
    barbers: barbers.length,
    services: services.length,
    paymentOptions: 2,
    customers: customers.length,
    bookings: bookingDefs.length,
  };
}

async function main() {
  try {
    const { reset } = assertDemoSeedGuard();
    const runtime = await loadRuntime();
    try {
      const summary = await upsertDemo(runtime, reset);
      console.log(
        `${reset ? 'Reset and seeded' : 'Seeded'} fictional Basic demo data:`,
        JSON.stringify(summary),
      );
      console.log(
        'No admin user or default password was created. Provision an admin with npm run seed:admin using your own strong ADMIN_PASSWORD.',
      );
    } finally {
      await runtime.db.close();
    }
  } catch (error) {
    console.error('Demo seed failed:', error instanceof Error ? error.message : 'Unknown error');
    process.exitCode = 1;
  }
}

if (isMainModule()) {
  await main();
}

export { upsertDemo };
