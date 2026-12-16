/**
 * Editable transactional notification templates and event matrix.
 * Pure module: no database, network or server-only imports so templates can be
 * rendered in tests and from server code.
 */

export const NOTIFICATION_EVENTS = [
  'booking_created',
  'payment_proof_received',
  'booking_confirmed',
  'booking_rejected',
  'booking_cancelled',
  'booking_completed',
  'payment_verified',
  'payment_rejected',
  'hold_expired',
] as const;

export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];

export type NotificationRecipientKind = 'customer' | 'admin';

export type NotificationTemplateData = {
  bookingId: string;
  businessName: string;
  branchName: string;
  branchTimezone: string;
  barberName: string;
  customerName: string;
  startsAt: string;
  serviceNames: string;
  totalFormatted: string;
  currency: string;
  statusLabel: string;
  appUrl: string;
};

export type RenderedNotification = {
  subject: string;
  text: string;
};

export const NOTIFICATION_EVENT_MATRIX: Record<
  NotificationEvent,
  {
    recipients: NotificationRecipientKind[];
    description: string;
  }
> = {
  booking_created: {
    recipients: ['customer', 'admin'],
    description:
      'Booking dibuat (PENDING_PAYMENT). Customer menerima ringkasan jika memiliki email; admin menerima notifikasi operasional jika email admin dikonfigurasi.',
  },
  payment_proof_received: {
    recipients: ['admin'],
    description:
      'Customer/guest mengunggah bukti pembayaran manual. Admin meninjau dan memverifikasi.',
  },
  booking_confirmed: {
    recipients: ['customer'],
    description:
      'Booking dikonfirmasi (pembayaran cash dipilih atau admin memverifikasi bukti).',
  },
  booking_rejected: {
    recipients: ['customer'],
    description: 'Admin menolak booking setelah bukti pembayaran ditolak.',
  },
  booking_cancelled: {
    recipients: ['customer'],
    description:
      'Admin membatalkan booking atau hold kedaluwarsa (hold_expired dikirim untuk expiry otomatis).',
  },
  booking_completed: {
    recipients: ['customer'],
    description: 'Admin menyelesaikan layanan.',
  },
  payment_verified: {
    recipients: ['customer'],
    description:
      'Pembayaran terverifikasi (termasuk settlement cash saat booking selesai).',
  },
  payment_rejected: {
    recipients: ['customer'],
    description: 'Bukti pembayaran ditolak oleh admin.',
  },
  hold_expired: {
    recipients: ['customer'],
    description:
      'Hold PENDING_PAYMENT kedaluwarsa dan dibatalkan otomatis; guest tanpa email tidak dikirimi email.',
  },
};

const SUBJECTS: Record<NotificationEvent, string> = {
  booking_created: 'Booking diterima',
  payment_proof_received: 'Bukti pembayaran baru menunggu verifikasi',
  booking_confirmed: 'Booking dikonfirmasi',
  booking_rejected: 'Booking ditolak',
  booking_cancelled: 'Booking dibatalkan',
  booking_completed: 'Booking selesai',
  payment_verified: 'Pembayaran terverifikasi',
  payment_rejected: 'Pembayaran ditolak',
  hold_expired: 'Hold booking kedaluwarsa',
};

export function notificationIdempotencyKey(input: {
  event: NotificationEvent;
  bookingId: string;
  paymentId?: string | null;
  recipientKind: NotificationRecipientKind;
  recipient: string;
}): string {
  return [
    input.event,
    input.bookingId,
    input.paymentId ?? 'booking',
    input.recipientKind,
    input.recipient.trim().toLowerCase(),
  ].join(':');
}

/**
 * Renders a plain-text transactional notification. Buyers can edit the subject
 * and body copy here; placeholders are replaced deterministically.
 */
export function renderNotificationTemplate(
  event: NotificationEvent,
  data: NotificationTemplateData,
): RenderedNotification {
  const business = data.businessName || 'Barbershop';
  const subject = `[${business}] ${SUBJECTS[event]}`;
  const lines = [
    `Halo ${data.customerName || 'Pelanggan'},`,
    '',
    `Status booking: ${data.statusLabel}`,
    `Cabang: ${data.branchName}`,
    `Capster: ${data.barberName}`,
    `Waktu (${data.branchTimezone}): ${data.startsAt}`,
    `Layanan: ${data.serviceNames}`,
    `Total: ${data.totalFormatted}`,
    '',
    event === 'booking_created'
      ? 'Selesaikan pembayaran sebelum batas hold agar slot tidak dilepas.'
      : event === 'payment_proof_received'
        ? 'Admin akan memverifikasi bukti pembayaran Anda.'
        : event === 'hold_expired'
          ? 'Batas waktu pembayaran telah lewat sehingga booking dibatalkan. Silakan buat booking baru.'
          : 'Terima kasih telah menggunakan layanan kami.',
    '',
    `Detail booking: ${data.appUrl}/account`,
    '',
    'Email ini dikirim otomatis. Jangan membalas email ini.',
  ];
  return { subject, text: lines.join('\n') };
}

export const NOTIFICATION_EMAIL_BODY_MAX_CHARS = 20_000;
