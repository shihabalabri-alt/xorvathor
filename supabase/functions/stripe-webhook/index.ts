// XorVathor: Stripe tells this function when someone pays, changes plan or cancels.
// It checks Stripe's signature, then writes the person's plan into public.subscriptions.
// Secrets (Supabase project secrets): STRIPE_WEBHOOK_SECRET. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY come with every function.

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WH_SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";

// which payment link and which price is which plan (test mode and, later, live mode)
const PLAN_BY_LINK: Record<string, string> = {
  plink_1UjA6kHYkpyPJiVO46wWbuab: "pro",
  plink_1UjBmKHYkpyPJiVODrhYpjpZ: "max",
};
const PLAN_BY_PRICE: Record<string, string> = {
  price_1UjA3GHYkpyPJiVOGFrRpV50: "pro",
  price_1UjBmIHYkpyPJiVOrFuO5OZg: "max",
};
for (const [k, v] of Object.entries(JSON.parse(Deno.env.get("EXTRA_PLAN_IDS") ?? "{}"))) {
  if (String(k).startsWith("plink_")) PLAN_BY_LINK[k] = String(v); else PLAN_BY_PRICE[k] = String(v);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();

async function verify(body: string, header: string | null): Promise<boolean> {
  if (!header || !WH_SECRET) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=", 2) as [string, string]));
  const t = parts["t"];
  const sigs = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(WH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${body}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => s.length === hex.length && [...s].every((c, i) => c === hex[i]));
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

async function upsert(row: Record<string, unknown>) {
  await rest("subscriptions?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
  });
}

const periodEnd = (s: any) => {
  const t = s?.current_period_end ?? s?.items?.data?.[0]?.current_period_end;
  return t ? new Date(t * 1000).toISOString() : null;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const body = await req.text();
  if (!(await verify(body, req.headers.get("stripe-signature")))) return new Response("bad signature", { status: 400 });
  const ev = JSON.parse(body);
  const o = ev.data?.object ?? {};
  try {
    if (ev.type === "checkout.session.completed") {
      const plan = PLAN_BY_LINK[o.payment_link] ?? "pro";
      const email = (o.customer_details?.email ?? o.customer_email ?? "").toLowerCase();
      let uid = UUID.test(o.client_reference_id ?? "") ? o.client_reference_id : null;
      if (!uid && email) uid = await userIdByEmail(email);
      if (!uid) {
        // paid before making an account: keep it waiting; the account made later with this email claims it (trigger on auth.users)
        if (!email) return new Response(JSON.stringify({ skipped: "no email" }), { status: 200 });
        await rest("pending_subscriptions?on_conflict=email", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ email, plan, status: "active", stripe_customer: o.customer ?? null, stripe_subscription: o.subscription ?? null }),
        });
        return new Response(JSON.stringify({ pending: true }), { status: 200 });
      }
      await upsert({ user_id: uid, email, plan, status: "active", stripe_customer: o.customer ?? null, stripe_subscription: o.subscription ?? null });
    } else if (ev.type === "customer.subscription.updated" || ev.type === "customer.subscription.deleted") {
      const rows = await rest(`subscriptions?stripe_customer=eq.${encodeURIComponent(o.customer)}&select=user_id`);
      const price = o.items?.data?.[0]?.price?.id;
      const live = ["active", "trialing", "past_due"].includes(o.status) && ev.type !== "customer.subscription.deleted";
      const plan = live ? (PLAN_BY_PRICE[price] ?? "pro") : "free";
      if (!rows?.length) {
        // still waiting for its account: keep the waiting row up to date
        await rest(`pending_subscriptions?stripe_customer=eq.${encodeURIComponent(o.customer)}`, {
          method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ plan, status: live ? o.status : "canceled" }),
        });
        return new Response(JSON.stringify({ skipped: "no account yet" }));
      }
      for (const r of rows) {
        await upsert({ user_id: r.user_id, plan, status: ev.type === "customer.subscription.deleted" ? "canceled" : o.status, stripe_subscription: o.id, current_period_end: periodEnd(o) });
      }
    }
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
