/**
 * Server-side notification adapter configuration.
 * No real email is sent in local/test mode: the default provider is `noop`.
 * Secrets are read only from server environment variables and never logged.
 */

import type { EmailMessage, EmailSendResult, NotificationEmailAdapter } from './dispatcher';

export type NotificationProviderName = 'noop' | 'webhook';

export type NotificationConfig = {
  provider: NotificationProviderName;
  fromEmail: string;
  adminEmail: string | null;
  webhookUrl: string | null;
  webhookToken: string | null;
  webhookTimeoutMs: number;
};

export function readNotificationConfig(
  env: Record<string, string | undefined> = process.env,
): NotificationConfig {
  const rawProvider = env.NOTIFICATION_EMAIL_PROVIDER?.trim().toLowerCase() || 'noop';
  if (rawProvider !== 'noop' && rawProvider !== 'webhook') {
    throw new Error(
      'NOTIFICATION_EMAIL_PROVIDER must be "noop" or "webhook"',
    );
  }
  const fromEmail =
    env.NOTIFICATION_FROM_EMAIL?.trim() ||
    env.NOTIFICATION_ADMIN_EMAIL?.trim() ||
    'no-reply@example.invalid';
  const adminEmail = env.NOTIFICATION_ADMIN_EMAIL?.trim() || null;
  const webhookUrl = env.NOTIFICATION_EMAIL_WEBHOOK_URL?.trim() || null;
  const webhookToken = env.NOTIFICATION_EMAIL_WEBHOOK_TOKEN?.trim() || null;

  if (rawProvider === 'webhook') {
    if (!webhookUrl) {
      throw new Error(
        'NOTIFICATION_EMAIL_WEBHOOK_URL is required when NOTIFICATION_EMAIL_PROVIDER=webhook',
      );
    }
    // Never send the webhook token over plaintext HTTP except loopback tests.
    let parsed: URL;
    try {
      parsed = new URL(webhookUrl);
    } catch {
      throw new Error('NOTIFICATION_EMAIL_WEBHOOK_URL must be a valid URL');
    }
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      throw new Error('NOTIFICATION_EMAIL_WEBHOOK_URL must use https');
    }
  }

  return {
    provider: rawProvider,
    fromEmail,
    adminEmail,
    webhookUrl,
    webhookToken,
    webhookTimeoutMs: 10_000,
  };
}

export function createNotificationEmailAdapter(
  config: NotificationConfig,
  fetchImpl: typeof fetch = fetch,
): NotificationEmailAdapter {
  if (config.provider === 'noop') {
    return {
      provider: 'noop',
      async send(): Promise<EmailSendResult> {
        return { status: 'skipped', provider: 'noop' };
      },
    };
  }

  const url = config.webhookUrl;
  if (!url) throw new Error('Webhook URL is not configured');
  return {
    provider: 'webhook',
    async send(message: EmailMessage): Promise<EmailSendResult> {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(config.webhookToken
            ? { authorization: `Bearer ${config.webhookToken}` }
            : {}),
        },
        body: JSON.stringify({
          to: message.to,
          from: message.from,
          subject: message.subject,
          text: message.text,
          idempotencyKey: message.idempotencyKey,
        }),
        signal: AbortSignal.timeout(config.webhookTimeoutMs),
      });
      if (!response.ok) {
        // Do not include response bodies or credentials in the error.
        throw new Error(`Notification webhook failed with status ${response.status}`);
      }
      return { status: 'sent', provider: 'webhook' };
    },
  };
}
