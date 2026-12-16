/**
 * Pure notification dispatcher with idempotency and failure isolation.
 * It accepts an injected delivery store and email adapter so tests can verify
 * retries/duplicates/failures without a database or real email provider.
 */

import {
  NOTIFICATION_EVENT_MATRIX,
  notificationIdempotencyKey,
  renderNotificationTemplate,
  type NotificationEvent,
  type NotificationRecipientKind,
  type NotificationTemplateData,
} from './templates';

export type EmailMessage = {
  to: string;
  from: string;
  subject: string;
  text: string;
  idempotencyKey: string;
};

export type EmailSendResult = {
  status: 'sent' | 'skipped';
  provider: string;
};

export type NotificationEmailAdapter = {
  provider: string;
  send(message: EmailMessage): Promise<EmailSendResult>;
};

export type DeliveryClaim = 'claimed' | 'duplicate';

export type NotificationDeliveryStore = {
  claim(input: {
    idempotencyKey: string;
    event: NotificationEvent;
    bookingId: string;
    recipient: string;
    provider: string;
  }): Promise<DeliveryClaim>;
  markSent(idempotencyKey: string, provider: string, sentAt: Date): Promise<void>;
  markSkipped(idempotencyKey: string, provider: string): Promise<void>;
  markFailed(idempotencyKey: string, provider: string, error: string): Promise<void>;
};

export type DispatchNotificationInput = {
  event: NotificationEvent;
  bookingId: string;
  paymentId?: string | null;
  recipientKind: NotificationRecipientKind;
  recipient: string | null | undefined;
  from: string;
  templateData: NotificationTemplateData;
  adapter: NotificationEmailAdapter;
  store: NotificationDeliveryStore;
  now?: Date;
  maxAttempts?: number;
};

export type DispatchNotificationResult =
  | { status: 'sent' | 'skipped'; idempotencyKey: string; provider: string }
  | { status: 'duplicate'; idempotencyKey: string }
  | { status: 'no_recipient' }
  | { status: 'failed'; idempotencyKey: string; provider: string; error: string };

export function sanitizeNotificationError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/\bauthorization\b\s*[:=]\s*(?:bearer\s+)?[^\s,;]+/gi, 'authorization=[redacted]')
    .replace(/\b(password|passwd|secret|token|api[_-]?key)\b\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
    .replace(/(https?:\/\/[^:\s/@]+:)[^@\s/]+@/gi, '$1[redacted]@')
    .slice(0, 300);
}

export async function dispatchNotification(
  input: DispatchNotificationInput,
): Promise<DispatchNotificationResult> {
  const recipient = input.recipient?.trim().toLowerCase();
  if (!recipient) return { status: 'no_recipient' };

  const idempotencyKey = notificationIdempotencyKey({
    event: input.event,
    bookingId: input.bookingId,
    paymentId: input.paymentId ?? null,
    recipientKind: input.recipientKind,
    recipient,
  });

  const provider = input.adapter.provider;
  let claim: DeliveryClaim;
  try {
    claim = await input.store.claim({
      idempotencyKey,
      event: input.event,
      bookingId: input.bookingId,
      recipient,
      provider,
    });
  } catch (error) {
    // A store outage must never fail the booking/payment operation.
    return {
      status: 'failed',
      idempotencyKey,
      provider,
      error: sanitizeNotificationError(error),
    };
  }
  if (claim === 'duplicate') return { status: 'duplicate', idempotencyKey };

  try {
    const rendered = renderNotificationTemplate(input.event, input.templateData);
    const result = await input.adapter.send({
      to: recipient,
      from: input.from,
      subject: rendered.subject,
      text: rendered.text,
      idempotencyKey,
    });
    if (result.status === 'skipped') {
      await input.store.markSkipped(idempotencyKey, result.provider);
      return { status: 'skipped', idempotencyKey, provider: result.provider };
    }
    await input.store.markSent(
      idempotencyKey,
      result.provider,
      input.now ?? new Date(),
    );
    return { status: 'sent', idempotencyKey, provider: result.provider };
  } catch (error) {
    const safeError = sanitizeNotificationError(error);
    try {
      await input.store.markFailed(idempotencyKey, provider, safeError);
    } catch {
      // Swallow cleanup failure as well: notification failures are isolated.
    }
    return { status: 'failed', idempotencyKey, provider, error: safeError };
  }
}

/** Resolves recipients per the documented event matrix. */
export function resolveRecipients(input: {
  event: NotificationEvent;
  customerEmail: string | null | undefined;
  adminEmail: string | null | undefined;
}): { kind: NotificationRecipientKind; email: string }[] {
  const recipients: { kind: NotificationRecipientKind; email: string }[] = [];
  for (const kind of NOTIFICATION_EVENT_MATRIX[input.event].recipients) {
    const email = kind === 'customer' ? input.customerEmail : input.adminEmail;
    if (email && email.trim()) {
      recipients.push({ kind, email: email.trim().toLowerCase() });
    }
  }
  return recipients;
}
