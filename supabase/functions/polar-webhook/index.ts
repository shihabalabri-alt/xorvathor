// XorVathor: Polar tells this function when someone subscribes, changes plan, cancels or loses access.
// It checks Polar's signature (Standard Webhooks), then writes the person's plan into public.subscriptions.
// Secrets (Supabase project secrets): POLAR_WEBHOOK_SECRET. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY come with every function.

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WH_SECRET = Deno.env.get("POLAR_WEBHOOK_SECRET") ?? "";

const PLAN_BY_PRODUCT: Record<string, string> = {
  "9cc09b8c-94f5-4c3a-877f-83c2518076a4": "pro",
  "cf4d2a6f-7465-4bb6-88f8-3bf58a346a45": "max",
  "ca6311b9-0642-4e1e-8821-c93f5f6a8cd5": "pro",   // Pro yearly
  "c90feabd-8614-4606-b3fc-d16ec7c781b7": "max",   // Max yearly
};
const ONE_TIME: Record<string, string> = { "3d65681b-5fc7-4466-8806-974b8608b770": "craft" };   // XorCraft forever
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();

function b64(bytes: Uint8Array) { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function unb64(s: string) { try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return null; } }

async function verify(body: string, h: Headers): Promise<boolean> {
  const id = h.get("webhook-id"), ts = h.get("webhook-timestamp"), sig = h.get("webhook-signature");
  if (!id || !ts || !sig || !WH_SECRET) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  // Polar secrets made after Sept 2026 follow Standard Webhooks (base64 after "whsec_"); older ones use the whole string's bytes. Try both.
  const keys: Uint8Array[] = [enc.encode(WH_SECRET)];
  const raw = unb64(WH_SECRET.replace(/^whsec_/, "")); if (raw && raw.length) keys.push(raw);
  const given = sig.split(" ").map((p) => p.split(",", 2)).filter((p) => p[0] === "v1").map((p) => p[1]);
  for (const k of keys) {
    const key = await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = b64(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${id}.${ts}.${body}`))));
    if (given.some((g) => g.length === mac.length && [...g].every((c, i) => c === mac[i]))) return true;
  }
  return false;
}

async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${txt}`);
  return txt ? JSON.parse(txt) : null;
}
async function userIdByEmail(email: string): Promise<string | null> {
  const r = await rest("rpc/user_id_by_email", { method: "POST", body: JSON.stringify({ p_email: email }) });
  return typeof r === "string" && UUID.test(r) ? r : null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const body = await req.text();
  if (!(await verify(body, req.headers))) return new Response("bad signature", { status: 403 });
  const ev = JSON.parse(body);
  const s = ev.data ?? {};
  // one-time purchases: XorCraft forever
  if (ev.type === "order.paid" || ev.type === "order.refunded") {
    const pid = s.product_id ?? s.product?.id ?? s.items?.[0]?.product_id;
    const item = ONE_TIME[pid]; if (!item) return new Response(JSON.stringify({ ignored: "product" }), { status: 202 });
    try {
      const email = String(s.customer?.email ?? s.user?.email ?? "").toLowerCase();
      const ref = s.metadata?.reference_id ?? s.customer?.external_id;
      let uid: string | null = UUID.test(String(ref ?? "")) ? String(ref) : null;
      if (!uid && email) uid = await userIdByEmail(email);
      await rest("entitlements?on_conflict=order_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ order_id: s.id, user_id: uid, email: email || null, item, active: ev.type === "order.paid" }) });
      return new Response(JSON.stringify({ received: true, item }));
    } catch (e) { console.error(e); return new Response("error", { status: 500 }) }
  }
  if (!String(ev.type ?? "").startsWith("subscription.")) return new Response(JSON.stringify({ ignored: ev.type }), { status: 202 });
  try {
    const revoked = ev.type === "subscription.revoked" || ["canceled", "unpaid", "incomplete_expired"].includes(s.status) && !s.cancel_at_period_end && ev.type !== "subscription.canceled";
    const live = !revoked && ["active", "trialing", "past_due"].includes(s.status);
    const plan = live ? (PLAN_BY_PRODUCT[s.product_id ?? s.product?.id] ?? "pro") : "free";
    const status = live ? s.status : "canceled";
    const email = String(s.customer?.email ?? s.user?.email ?? "").toLowerCase();
    const ref = s.metadata?.reference_id ?? s.customer?.external_id ?? s.customer?.metadata?.reference_id;
    let uid: string | null = UUID.test(String(ref ?? "")) ? String(ref) : null;
    if (!uid) {
      const rows = await rest(`subscriptions?stripe_subscription=eq.${encodeURIComponent(s.id)}&select=user_id`);
      if (rows?.length) uid = rows[0].user_id;
    }
    if (!uid && email) uid = await userIdByEmail(email);
    const ids = { stripe_customer: s.customer_id ?? s.customer?.id ?? null, stripe_subscription: s.id ?? null };
    // when the paid time runs out: the end of the current month, or the moment access was taken away
    const when = { current_period_end: live ? (s.current_period_end ?? null) : (s.ended_at ?? new Date().toISOString()), cancel_at_period_end: live && !!s.cancel_at_period_end };
    if (!uid) {
      if (!email) return new Response(JSON.stringify({ skipped: "no email" }));
      await rest("pending_subscriptions?on_conflict=email", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ email, plan, status, ...ids, ...when }),
      });
      return new Response(JSON.stringify({ pending: true }));
    }
    await rest("subscriptions?on_conflict=user_id", {
      method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: uid, email: email || undefined, plan, status, ...ids, ...when, updated_at: new Date().toISOString() }),
    });
    return new Response(JSON.stringify({ received: true, plan }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
