import assert from "node:assert/strict";
import test from "node:test";
import "./support/ts-alias-loader.mjs";

const {
  NOTIFICATION_EVENTS,
  NOTIFICATION_EVENT_MATRIX,
  notificationIdempotencyKey,
  renderNotificationTemplate,
} = await import("../lib/notifications/templates.ts");
const {
  dispatchNotification,
  resolveRecipients,
  sanitizeNotificationError,
} = await import("../lib/notifications/dispatcher.ts");
const {
  readNotificationConfig,
  createNotificationEmailAdapter,
} = await import("../lib/notifications/config.ts");

const templateData = {
  bookingId: "11111111-1111-4111-8111-111111111111",
  businessName: "Dhens Barbershop",
  branchName: "Menteng",
  branchTimezone: "Asia/Jakarta",
  barberName: "Alex Rivera",
  customerName: "Ari Wibowo",
  startsAt: "Dec 16, 2026, 10:00",
  serviceNames: "Haircut",
  totalFormatted: "IDR 50,000",
  currency: "IDR",
  statusLabel: "Confirmed",
  appUrl: "http://localhost:3000",
};

function memoryStore() {
  const rows = new Map();
  let claimCalls = 0;
  return {
    rows,
    get claimCalls() {
      return claimCalls;
    },
    async claim(input) {
      claimCalls += 1;
      if (rows.has(input.idempotencyKey)) return "duplicate";
      rows.set(input.idempotencyKey, { ...input, status: "PENDING" });
      return "claimed";
    },
    async markSent(key, provider) {
      rows.get(key).status = "SENT";
      rows.get(key).provider = provider;
    },
    async markSkipped(key, provider) {
      rows.get(key).status = "SKIPPED";
      rows.get(key).provider = provider;
    },
    async markFailed(key, provider, error) {
      rows.get(key).status = "FAILED";
      rows.get(key).provider = provider;
      rows.get(key).error = error;
    },
  };
}

test("notification event matrix covers every event with recipients and descriptions", () => {
  for (const event of NOTIFICATION_EVENTS) {
    const row = NOTIFICATION_EVENT_MATRIX[event];
    assert.ok(row, `missing matrix entry for ${event}`);
    assert.ok(row.recipients.length > 0);
    assert.ok(row.description.length > 10);
  }
  assert.deepEqual(NOTIFICATION_EVENT_MATRIX.payment_proof_received.recipients, ["admin"]);
});

test("templates render deterministic English plain text for every event", () => {
  for (const event of NOTIFICATION_EVENTS) {
    const rendered = renderNotificationTemplate(event, templateData);
    assert.ok(rendered.subject.includes("Dhens Barbershop"), event);
    assert.ok(rendered.text.includes("Menteng"), event);
    assert.ok(rendered.text.includes("IDR 50,000"), event);
    assert.ok(rendered.text.includes("Asia/Jakarta"), event);
    assert.ok(rendered.text.includes(`${templateData.appUrl}/booking`), event);
  }
});

test("idempotency key normalizes recipients and includes event/booking/payment", () => {
  const key = notificationIdempotencyKey({
    event: "booking_confirmed",
    bookingId: "b1",
    paymentId: "p1",
    recipientKind: "customer",
    recipient: " Demo@Example.com ",
  });
  assert.equal(key, "booking_confirmed:b1:p1:customer:demo@example.com");
  assert.notEqual(
    key,
    notificationIdempotencyKey({
      event: "booking_confirmed",
      bookingId: "b1",
      paymentId: "p1",
      recipientKind: "customer",
      recipient: "other@example.com",
    }),
  );
});

test("duplicate dispatch for a retried transition does not send twice", async () => {
  const store = memoryStore();
  let sends = 0;
  const adapter = {
    provider: "test-adapter",
    async send() {
      sends += 1;
      return { status: "sent", provider: "test-adapter" };
    },
  };
  const input = {
    event: "booking_confirmed",
    bookingId: templateData.bookingId,
    paymentId: "payment-1",
    recipientKind: "customer",
    recipient: "customer@example.com",
    from: "no-reply@example.com",
    templateData,
    adapter,
    store,
  };

  const first = await dispatchNotification(input);
  const second = await dispatchNotification(input);
  assert.equal(first.status, "sent");
  assert.equal(second.status, "duplicate");
  assert.equal(sends, 1);
  assert.equal(store.rows.size, 1);
  assert.equal([...store.rows.values()][0].status, "SENT");
});

test("adapter failure is captured and never thrown to booking flow", async () => {
  const store = memoryStore();
  const result = await dispatchNotification({
    event: "payment_verified",
    bookingId: templateData.bookingId,
    recipientKind: "customer",
    recipient: "customer@example.com",
    from: "no-reply@example.com",
    templateData,
    adapter: {
      provider: "webhook",
      async send() {
        throw new Error("token=super-secret failed");
      },
    },
    store,
  });
  assert.equal(result.status, "failed");
  assert.doesNotMatch(result.error, /super-secret/);
  const row = [...store.rows.values()][0];
  assert.equal(row.status, "FAILED");
  assert.doesNotMatch(row.error, /super-secret/);
});

test("store failure during claim is isolated and returns failure", async () => {
  const result = await dispatchNotification({
    event: "booking_created",
    bookingId: templateData.bookingId,
    recipientKind: "admin",
    recipient: "admin@example.com",
    from: "no-reply@example.com",
    templateData,
    adapter: { provider: "noop", async send() { return { status: "skipped", provider: "noop" }; } },
    store: {
      async claim() { throw new Error("database offline"); },
      async markSent() {},
      async markSkipped() {},
      async markFailed() {},
    },
  });
  assert.equal(result.status, "failed");
  assert.match(result.error, /database offline/);
});

test("missing recipient skips claim and send", async () => {
  const store = memoryStore();
  let sends = 0;
  const result = await dispatchNotification({
    event: "hold_expired",
    bookingId: templateData.bookingId,
    recipientKind: "customer",
    recipient: null,
    from: "no-reply@example.com",
    templateData,
    adapter: { provider: "noop", async send() { sends += 1; return { status: "skipped", provider: "noop" }; } },
    store,
  });
  assert.equal(result.status, "no_recipient");
  assert.equal(store.claimCalls, 0);
  assert.equal(sends, 0);
});

test("recipient resolution follows the event matrix and ignores missing emails", () => {
  assert.deepEqual(
    resolveRecipients({
      event: "booking_created",
      customerEmail: "Customer@Example.com",
      adminEmail: "Admin@Example.com",
    }),
    [
      { kind: "customer", email: "customer@example.com" },
      { kind: "admin", email: "admin@example.com" },
    ],
  );
  assert.deepEqual(
    resolveRecipients({
      event: "hold_expired",
      customerEmail: null,
      adminEmail: "admin@example.com",
    }),
    [],
  );
  assert.deepEqual(
    resolveRecipients({
      event: "payment_proof_received",
      customerEmail: "customer@example.com",
      adminEmail: null,
    }),
    [],
  );
});

test("local/test notification mode defaults to noop and sends no external request", async () => {
  const config = readNotificationConfig({});
  assert.equal(config.provider, "noop");
  let called = 0;
  const adapter = createNotificationEmailAdapter(config, async () => {
    called += 1;
    return new Response(null, { status: 200 });
  });
  const result = await adapter.send({
    to: "customer@example.com",
    from: "no-reply@example.com",
    subject: "Test",
    text: "Body",
    idempotencyKey: "k1",
  });
  assert.equal(result.status, "skipped");
  assert.equal(called, 0);
});

test("webhook adapter posts message and bearer token without exposing token in errors", async () => {
  process.env.NOTIFICATION_EMAIL_WEBHOOK_URL = "https://mailer.example.com/hook";
  const config = readNotificationConfig({
    NOTIFICATION_EMAIL_PROVIDER: "webhook",
    NOTIFICATION_EMAIL_WEBHOOK_URL: "https://mailer.example.com/hook",
    NOTIFICATION_EMAIL_WEBHOOK_TOKEN: "secret-token-value",
    NOTIFICATION_FROM_EMAIL: "no-reply@example.com",
  });
  let captured;
  const adapter = createNotificationEmailAdapter(config, async (url, init) => {
    captured = { url, init };
    return new Response(null, { status: 202 });
  });
  const sent = await adapter.send({
    to: "customer@example.com",
    from: "no-reply@example.com",
    subject: "Hello",
    text: "World",
    idempotencyKey: "key-1",
  });
  assert.equal(sent.status, "sent");
  assert.equal(captured.url, "https://mailer.example.com/hook");
  assert.equal(captured.init.headers.authorization, "Bearer secret-token-value");
  assert.equal(JSON.parse(captured.init.body).idempotencyKey, "key-1");

  const failing = createNotificationEmailAdapter(config, async () => new Response(null, { status: 500 }));
  await assert.rejects(
    failing.send({
      to: "customer@example.com",
      from: "no-reply@example.com",
      subject: "Hello",
      text: "World",
      idempotencyKey: "key-2",
    }),
    /status 500/,
  );
});

test("invalid provider configuration fails closed and never uses plaintext non-local webhook", () => {
  assert.throws(
    () => readNotificationConfig({ NOTIFICATION_EMAIL_PROVIDER: "smtp" }),
    /noop.*webhook/,
  );
  assert.throws(
    () => readNotificationConfig({ NOTIFICATION_EMAIL_PROVIDER: "webhook" }),
    /WEBHOOK_URL/,
  );
  assert.throws(
    () =>
      readNotificationConfig({
        NOTIFICATION_EMAIL_PROVIDER: "webhook",
        NOTIFICATION_EMAIL_WEBHOOK_URL: "http://mailer.example.com/hook",
      }),
    /https/,
  );
  assert.doesNotThrow(() =>
    readNotificationConfig({
      NOTIFICATION_EMAIL_PROVIDER: "webhook",
      NOTIFICATION_EMAIL_WEBHOOK_URL: "http://localhost:9999/hook",
    }),
  );
});

test("error sanitizer redacts credentials and URLs", () => {
  const clean = sanitizeNotificationError(
    new Error("Authorization: Bearer abc token=xyz https://user:pass@example.com/hook"),
  );
  assert.doesNotMatch(clean, /abc|xyz|pass/);
});
