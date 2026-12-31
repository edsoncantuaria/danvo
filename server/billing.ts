import { Hono } from "hono";
import { all, nowIso, one, run } from "./db.js";
import type { SubscriptionRow } from "./db.js";
import {
  createMercadoPagoCheckout, createStripeCheckout, fetchMercadoPagoPayment,
  verifyMercadoPagoSignature, verifyStripeSignature,
} from "./providers.js";
import { planById } from "../shared/core.js";
import { currentUser } from "./session.js";

export const billing = new Hono();

/** Só booleanos saem daqui: a tela avisa como simular o pagamento quando a credencial é de teste. */
function testMode() {
  return {
    stripe: /^(sk|pk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? ""),
    mercadopago: (process.env.MERCADO_PAGO_ACCESS_TOKEN ?? "").startsWith("TEST-"),
  };
}

billing.get("/api/billing", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const subs = all<SubscriptionRow>("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC", user.id)
    .map((s) => ({ id: s.id, plan: s.plan, status: s.status, provider: s.provider, installments: s.installments, totalCents: s.total_cents, paidCents: s.paid_cents, createdAt: s.created_at }));
  return c.json({
    plan: user.plan, subscriptions: subs,
    providers: { stripe: Boolean(process.env.STRIPE_SECRET_KEY), mercadopago: Boolean(process.env.MERCADO_PAGO_ACCESS_TOKEN) },
    testMode: testMode(),
  });
});

billing.post("/api/billing/checkout", async (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const body = await c.req.json<{ plan?: string; provider?: string; installments?: number; payNowCents?: number; subscriptionId?: number }>().catch((): { plan?: string; provider?: string; installments?: number; payNowCents?: number; subscriptionId?: number } => ({}));
  const installments = Math.min(12, Math.max(1, Math.floor(body.installments ?? 1)));
  const provider = body.provider === "mercadopago" ? "mercadopago" : "stripe";
  let sub: SubscriptionRow | undefined;
  let amount: number;
  if (body.subscriptionId) {
    sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ? AND user_id = ?", body.subscriptionId, user.id);
    if (!sub || sub.status === "canceled" || sub.paid_cents >= sub.total_cents) return c.json({ error: "nothing-due" }, 400);
    amount = Math.min(body.payNowCents ?? sub.total_cents - sub.paid_cents, sub.total_cents - sub.paid_cents);
  } else {
    const plan = planById(body.plan ?? "");
    if (plan.id === "free") return c.json({ error: "invalid-plan" }, 400);
    amount = Math.min(body.payNowCents ?? plan.priceCentsYear, plan.priceCentsYear);
    if (amount < 100) return c.json({ error: "invalid-amount" }, 400);
    const id = run(`INSERT INTO subscriptions (user_id, plan, status, provider, installments, total_cents, created_at)
      VALUES (?, ?, 'pending', ?, ?, ?, ?)`, user.id, plan.id, provider, installments, plan.priceCentsYear, nowIso());
    sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ?", id);
  }
  if (!sub || amount < 100) return c.json({ error: "invalid-amount" }, 400);
  try {
    const input = { planName: planById(sub.plan).name, amountCents: amount, installments, email: user.email, reference: `danvo-sub-${sub.id}-${amount}` };
    const url = provider === "stripe" ? await createStripeCheckout(input) : await createMercadoPagoCheckout(input);
    run("UPDATE subscriptions SET provider = ?, installments = ? WHERE id = ?", provider, installments, sub.id);
    return c.json({ url, subscriptionId: sub.id, amountCents: amount });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "provider-error";
    return c.json({ error: msg === "provider-not-configured" ? "provider-not-configured" : "provider-error", detail: msg }, 503);
  }
});

/** Encerra o pedido; o plano da conta volta ao último pedido quitado que sobrar, ou ao Livre. Sem estorno. */
billing.post("/api/billing/subscriptions/:id/cancel", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ? AND user_id = ?", Number(c.req.param("id")), user.id);
  if (!sub || sub.status === "canceled") return c.json({ error: "not-found" }, 404);
  run("UPDATE subscriptions SET status = 'canceled' WHERE id = ?", sub.id);
  let plan = user.plan;
  if (sub.status === "paid") {
    plan = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE user_id = ? AND status = 'paid' ORDER BY id DESC", user.id)?.plan ?? "free";
    run("UPDATE users SET plan = ? WHERE id = ?", plan, user.id);
  }
  return c.json({ ok: true, plan });
});

function applyPayment(reference: string, amountCents: number): void {
  const match = /^danvo-sub-(\d+)-(\d+)$/.exec(reference);
  if (!match) return;
  const sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ?", Number(match[1]));
  if (!sub) return;
  // reentrega de um pedido já quitado e depois cancelado não reativa o plano
  if (sub.status === "canceled" && sub.paid_cents >= sub.total_cents) return;
  const paid = Math.min(sub.total_cents, sub.paid_cents + amountCents);
  const status = paid >= sub.total_cents ? "paid" : "partial";
  run("UPDATE subscriptions SET paid_cents = ?, status = ? WHERE id = ?", paid, status, sub.id);
  if (status === "paid") run("UPDATE users SET plan = ? WHERE id = ?", sub.plan, sub.user_id);
}

billing.post("/api/webhooks/stripe", async (c) => {
  const payload = await c.req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!verifyStripeSignature(payload, c.req.header("stripe-signature"), secret)) return c.json({ error: "bad-signature" }, 400);
  const event = JSON.parse(payload) as { type?: string; data?: { object?: { client_reference_id?: string; amount_total?: number } } };
  if (event.type === "checkout.session.completed" && event.data?.object?.client_reference_id) {
    applyPayment(event.data.object.client_reference_id, event.data.object.amount_total ?? 0);
  }
  return c.json({ received: true });
});

billing.post("/api/webhooks/mercadopago", async (c) => {
  const body = await c.req.json<{ data?: { id?: string } }>().catch((): { data?: { id?: string } } => ({}));
  const dataId = String(body.data?.id ?? c.req.query("data.id") ?? "");
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET ?? "";
  if (!verifyMercadoPagoSignature(c.req.header("x-signature"), c.req.header("x-request-id"), dataId, secret)) {
    return c.json({ error: "bad-signature" }, 400);
  }
  const payment = await fetchMercadoPagoPayment(dataId);
  if (payment.status === "approved") applyPayment(payment.externalReference, payment.amountCents);
  return c.json({ received: true });
});
