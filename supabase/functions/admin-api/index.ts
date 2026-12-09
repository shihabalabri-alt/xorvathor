// XorVathor admin: only people in public.admins can use it. Lists users and plans, shows today's numbers,
// and lets an admin give any account Free, Pro or Max.
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ORIGINS = [/^https:\/\/(www\.)?xorvathor\.com$/, /^https:\/\/xorvathor(-[a-z0-9-]+)?\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/];
const cors = (o: string) => ({ "Access-Control-Allow-Origin": ORIGINS.some((r) => r.test(o)) ? o : "https://xorvathor.vercel.app", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" });
const json = (b: unknown, s: number, o: string) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...cors(o) } });
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${t}`); return t ? JSON.parse(t) : null;
}
Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(o) });
  const ur = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: req.headers.get("authorization") ?? "" } });
  if (!ur.ok) return json({ code: "signin" }, 401, o);
  const me = await ur.json();
  const adm = await rest(`admins?user_id=eq.${me.id}&select=user_id`);
  if (!adm?.length) return json({ code: "forbidden" }, 403, o);
  let body: any = {}; try { body = await req.json() } catch { /* */ }
  try {
    if (body.action === "reports") {
      const list = await rest("reports?select=id,created_at,email,kind,message,page,plan,agent,status&order=created_at.desc&limit=300");
      return json({ reports: list }, 200, o);
    }
    if (body.action === "report-status") {
      const st = String(body.status); if (!["open", "fixed", "closed"].includes(st)) return json({ code: "bad" }, 400, o);
      await rest(`reports?id=eq.${Number(body.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: st }) });
      return json({ ok: true }, 200, o);
    }
    if (body.action === "set") {
      const plan = String(body.plan); if (!["free", "pro", "max"].includes(plan)) return json({ code: "bad" }, 400, o);
      const uid = await rest("rpc/user_id_by_email", { method: "POST", body: JSON.stringify({ p_email: String(body.email || "").toLowerCase() }) });
      if (typeof uid !== "string") return json({ code: "nouser" }, 404, o);
      await rest("subscriptions?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: uid, email: String(body.email).toLowerCase(), plan, status: plan === "free" ? "canceled" : "active", current_period_end: null, cancel_at_period_end: false, updated_at: new Date().toISOString() }) });
      return json({ ok: true }, 200, o);
    }
    // the list: every account with its plan
    const users: any[] = [];
    for (let page = 1; page <= 10; page++) {
      const r = await fetch(`${SB_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
      const d = await r.json(); const list = d.users ?? []; users.push(...list); if (list.length < 200) break;
    }
    const subs = await rest("subscriptions?select=user_id,plan,status,current_period_end,cancel_at_period_end,stripe_subscription");
    const admins = new Set((await rest("admins?select=user_id")).map((a: any) => a.user_id));
    const today = new Date().toISOString().slice(0, 10);
    const kiln = await rest(`kiln_usage?day=eq.${today}&select=user_id,n`);
    const scores = await rest(`game_scores?day=eq.${today}&select=user_id`).catch(() => []);
    const openReports = (await rest("reports?status=eq.open&select=id").catch(() => [])).length;
    const byU = new Map(subs.map((s: any) => [s.user_id, s]));
    const kByU = new Map(kiln.map((k: any) => [k.user_id, k.n]));
    const rows = users.map((u) => {
      const s: any = byU.get(u.id) ?? {};
      const live = (s.plan === "pro" || s.plan === "max") && ["active", "trialing", "past_due"].includes(s.status) && (!s.current_period_end || Date.parse(s.current_period_end) + 864e5 > Date.now());
      return { email: u.email, joined: u.created_at, last: u.last_sign_in_at, plan: live ? s.plan : Date.now() - Date.parse(u.created_at) < 2 * 864e5 ? "trial" : "free",
        until: s.current_period_end ?? null, ending: !!s.cancel_at_period_end, paid: !!s.stripe_subscription, admin: admins.has(u.id), kiln: kByU.get(u.id) ?? 0 };
    }).sort((a, b) => Date.parse(b.joined) - Date.parse(a.joined));
    const count = (p: string) => rows.filter((r) => r.plan === p && !r.admin).length;
    return json({ users: rows, totals: { users: rows.length, pro: count("pro"), max: count("max"), trial: count("trial"), free: count("free"),
      kilnToday: kiln.reduce((n: number, k: any) => n + k.n, 0), gamesToday: scores.length, openReports } }, 200, o);
  } catch (e) { console.error(e); return json({ code: "error" }, 500, o) }
});
