import 'server-only';
import { db } from '@/src/prisma/db';
import { logServerError } from '@/lib/api/logging';
import { DEFAULT_CURRENCY, formatMoney, normalizeCurrency } from '@/lib/money';
import { formatInTimeZone, normalizeTimeZone, DEFAULT_TIMEZONE } from '@/lib/timezone';
import {
  createNotificationEmailAdapter,
  readNotificationConfig,
} from './config';
import {
  dispatchNotification,
  resolveRecipients,
  type NotificationDeliveryStore,
} from './dispatcher';
import type {
  NotificationEvent,
  NotificationTemplateData,
} from './templates';

const SITE_SETTINGS_FALLBACK = {
  businessName: 'Demo Barbershop',
  contactEmail: null as string | null,
  currency: DEFAULT_CURRENCY,
};

export function createPrismaDeliveryStore(): NotificationDeliveryStore {
  return {
    async claim(input) {
      try {
        await db.orm.public.NotificationDelivery.create({
          idempotencyKey: input.idempotencyKey,
          event: input.event,
          bookingId: input.bookingId,
          recipient: input.recipient,
          provider: input.provider,
          status: 'PENDING',
          attempts: 1,
        });
        return 'claimed';
      } catch (error) {
        const record = error as { code?: unknown; driverCode?: unknown };
        if (record?.code === '23505' || record?.driverCode === '23505') {
          return 'duplicate';
        }
        throw error;
      }
    },
    async markSent(idempotencyKey, provider, sentAt) {
      await db.orm.public.NotificationDelivery
        .where({ idempotencyKey })
        .update({ status: 'SENT', provider, sentAt });
    },
    async markSkipped(idempotencyKey, provider) {
      await db.orm.public.NotificationDelivery
        .where({ idempotencyKey })
        .update({ status: 'SKIPPED', provider });
    },
    async markFailed(idempotencyKey, provider, error) {
      await db.orm.public.NotificationDelivery
        .where({ idempotencyKey })
        .update({ status: 'FAILED', provider, lastError: error });
    },
  };
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING_PAYMENT: 'Menunggu pembayaran',
    AWAITING_CONFIRMATION: 'Menunggu verifikasi pembayaran',
    CONFIRMED: 'Terkonfirmasi',
    REJECTED: 'Ditolak',
    COMPLETED: 'Selesai',
    CANCELLED: 'Dibatalkan',
  };
  return labels[status] ?? status;
}

type BookingNotificationRow = Awaited<ReturnType<typeof loadBooking>>;

async function loadBooking(bookingId: string) {
  return db.orm.public.Booking
    .where({ id: bookingId })
    .include('branch')
    .include('barber')
    .include('customer')
    .include('items')
    .include('transaction', (transaction) =>
      transaction.include('payments', (payments) =>
        payments.orderBy((payment) => payment.createdAt.desc()),
      ),
    )
    .first();
}

function buildTemplateData(
  booking: NonNullable<BookingNotificationRow>,
  businessName: string,
  currency: string,
): NotificationTemplateData {
  const timeZone = normalizeTimeZone(booking.branch.timezone) ?? DEFAULT_TIMEZONE;
  const totalMinor = booking.items.reduce(
    (total, item) => total + item.unitPriceMinorSnapshot,
    0,
  );
  const locale = 'id-ID';
  const startsAt = formatInTimeZone(booking.startsAt, timeZone, locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return {
    bookingId: booking.id,
    businessName,
    branchName: booking.branch.name,
    branchTimezone: timeZone,
    barberName: booking.barber.name,
    customerName: booking.customer?.name ?? booking.guestName ?? 'Pelanggan',
    startsAt,
    serviceNames: booking.items.map((item) => item.serviceNameSnapshot).join(', '),
    totalFormatted: formatMoney(totalMinor, currency, locale),
    currency,
    statusLabel: statusLabel(booking.status),
    appUrl: (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  };
}

/**
 * Dispatches one transactional event. This function is failure-isolated: any
 * error (configuration, database, provider) is logged safely and swallowed so
 * the already-committed booking/payment operation is never corrupted.
 */
export async function notifyBookingEvent(input: {
  event: NotificationEvent;
  bookingId: string;
  paymentId?: string | null;
}): Promise<void> {
  try {
    const [booking, settings] = await Promise.all([
      loadBooking(input.bookingId),
      db.orm.public.SiteSetting.first({ id: 'default' }),
    ]);
    if (!booking) return;

    const config = readNotificationConfig();
    const adapter = createNotificationEmailAdapter(config);
    const businessName = settings?.businessName?.trim() || SITE_SETTINGS_FALLBACK.businessName;
    const currency = normalizeCurrency(settings?.currency ?? '') ?? SITE_SETTINGS_FALLBACK.currency;
    const adminEmail = config.adminEmail ?? settings?.contactEmail ?? null;
    const recipients = resolveRecipients({
      event: input.event,
      customerEmail: booking.customer?.email ?? null,
      adminEmail,
    });
    if (recipients.length === 0) return;

    const templateData = buildTemplateData(booking, businessName, currency);
    const store = createPrismaDeliveryStore();

    for (const recipient of recipients) {
      await dispatchNotification({
        event: input.event,
        bookingId: booking.id,
        paymentId: input.paymentId ?? booking.transaction?.id ?? null,
        recipientKind: recipient.kind,
        recipient: recipient.email,
        from: config.fromEmail,
        templateData,
        adapter,
        store,
      });
    }
  } catch (error) {
    logServerError('[Notification dispatch failed]', error);
  }
}

/**
 * Maps an Admin booking status transition to the notification event matrix.
 * Duplicate/retried transitions are ignored before this function is called;
 * unique delivery keys also protect against duplicate sends.
 */
export async function notifyBookingStatusChange(input: {
  bookingId: string;
  toStatus: string;
  paymentId?: string | null;
}): Promise<void> {
  const events: NotificationEvent[] = [];
  switch (input.toStatus) {
    case 'CONFIRMED':
      events.push('booking_confirmed', 'payment_verified');
      break;
    case 'REJECTED':
      events.push('booking_rejected', 'payment_rejected');
      break;
    case 'CANCELLED':
      events.push('booking_cancelled');
      break;
    case 'COMPLETED':
      events.push('booking_completed', 'payment_verified');
      break;
    default:
      break;
  }
  for (const event of events) {
    await notifyBookingEvent({
      event,
      bookingId: input.bookingId,
      paymentId: input.paymentId ?? null,
    });
  }
}
