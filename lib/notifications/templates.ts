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
      'Booking created (PENDING_PAYMENT). The customer receives a summary if an email is available; Admin receives an operational notification if an admin email is configured.',
  },
  payment_proof_received: {
    recipients: ['admin'],
    description:
      'The guest uploads manual payment proof. Admin reviews and verifies it.',
  },
  booking_confirmed: {
    recipients: ['customer'],
    description:
      'Booking confirmed (cash payment selected or Admin verified the proof).',
  },
  booking_rejected: {
    recipients: ['customer'],
    description: 'Admin rejected the booking after rejecting the payment proof.',
  },
  booking_cancelled: {
    recipients: ['customer'],
    description:
      'Admin cancelled the booking or the hold expired (hold_expired is sent for automatic expiry).',
  },
  booking_completed: {
    recipients: ['customer'],
    description: 'Admin completed the service.',
  },
  payment_verified: {
    recipients: ['customer'],
    description:
      'Payment verified (including cash settlement when the booking is completed).',
  },
  payment_rejected: {
    recipients: ['customer'],
    description: 'Payment proof rejected by Admin.',
  },
  hold_expired: {
    recipients: ['customer'],
    description:
      'The PENDING_PAYMENT hold expired and was cancelled automatically; guests without an email receive no email.',
  },
};

const SUBJECTS: Record<NotificationEvent, string> = {
  booking_created: 'Booking received',
  payment_proof_received: 'New payment proof awaiting verification',
  booking_confirmed: 'Booking confirmed',
  booking_rejected: 'Booking rejected',
  booking_cancelled: 'Booking cancelled',
  booking_completed: 'Booking completed',
  payment_verified: 'Payment verified',
  payment_rejected: 'Payment rejected',
  hold_expired: 'Booking hold expired',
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
    `Hello ${data.customerName || 'Customer'},`,
    '',
    `Booking status: ${data.statusLabel}`,
    `Branch: ${data.branchName}`,
    `Barber: ${data.barberName}`,
    `Time (${data.branchTimezone}): ${data.startsAt}`,
    `Services: ${data.serviceNames}`,
    `Total: ${data.totalFormatted}`,
    '',
    event === 'booking_created'
      ? 'Complete payment before the hold expires so your slot is not released.'
      : event === 'payment_proof_received'
        ? 'Admin will verify your payment proof.'
        : event === 'hold_expired'
          ? 'The payment window has passed and the booking was cancelled. Please create a new booking.'
          : 'Thank you for choosing our services.',
    '',
    `Booking details: ${data.appUrl}/booking`,
    '',
    'This email was sent automatically. Please do not reply to this email.',
  ];
  return { subject, text: lines.join('\n') };
}

export const NOTIFICATION_EMAIL_BODY_MAX_CHARS = 20_000;
