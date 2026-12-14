// XorVathor owner page server. Only accounts in public.admins can use it (checked on every request).
// Lists users and plans, shows one user's full record (activity, reports, scores, Kiln use),
// owners and admins (admins may only ban), live refresh of a person's open page after a change,
// handles reports, gives plans, bans and unbans accounts (sign-in ban + bans table, with history), and saves the site settings with a full history for restoring. Also lists the last 30 days of game plays for the Games page.
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// Only the owner app on the laptop (http://localhost:8000) may call this from a browser.
const ORIGINS = [/^http:\/\/localhost:8000$/, /^http:\/\/127\.0\.0\.1:8000$/];
const cors = (o: string) => ({ "Access-Control-Allow-Origin": ORIGINS.some((r) => r.test(o)) ? o : "http://localhost:8000", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" });
const json = (b: unknown, s: number, o: string) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...cors(o) } });
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${t}`); return t ? JSON.parse(t) : null;
}
async function authUser(id: string) {
  const r = await fetch(`${SB_URL}/auth/v1/admin/users/${id}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
  return r.ok ? await r.json() : null;
}
async function allUsers() {
  const users: any[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await fetch(`${SB_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
    const d = await r.json(); const list = d.users ?? []; users.push(...list); if (list.length < 200) break;
  }
  return users;
}
const isLive = (s: any) => (s?.plan === "pro" || s?.plan === "max") && ["active", "trialing", "past_due"].includes(s.status) && (!s.current_period_end || Date.parse(s.current_period_end) + 864e5 > Date.now());
const TRIAL = 2 * 864e5;
// Supabase sign-in ban: blocks signing in and refreshing a session for the given time ("none" lifts it)
async function authBan(id: string, dur: string) {
  const r = await fetch(`${SB_URL}/auth/v1/admin/users/${id}`, { method: "PUT", headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ ban_duration: dur }) });
  if (!r.ok) throw new Error("auth ban " + r.status + " " + await r.text());
}
// Tell the person's open XorVathor page to load their plan and ban again right now (no refresh needed).
// The message only says "refresh"; the page then reads its own data, so nothing private is sent.
async function notify(id: string) {
  try { await fetch(`${SB_URL}/realtime/v1/api/broadcast`, { method: "POST", headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ topic: `xv-u-${id}`, event: "refresh", payload: { at: Date.now() } }] }) }) } catch (e) { console.error("notify", e) }
}
// The first owner can never be removed or demoted.
const MAIN_OWNER = "shihab.alabri@icloud.com";
// Checks the password of the signed-in owner (needed before adding or removing an owner).
async function passwordOk(email: string, password: string) {
  if (!password) return false;
  const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  return r.ok;
}
// what an admin (not an owner) may do: look at people and ban or unban them
const ADMIN_ACTIONS = new Set([undefined, "", "user", "bans", "ban", "ban-change", "unban"]);
const liveBan = (b: any) => !!b && (!b.until || Date.parse(b.until) > Date.now());
const uuid = (v: unknown) => /^[0-9a-f-]{36}$/i.test(String(v)) ? String(v) : null;

Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(o) });
  if (!ORIGINS.some((r) => r.test(o))) return json({ code: "forbidden" }, 403, o);
  const ur = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: req.headers.get("authorization") ?? "" } });
  if (!ur.ok) return json({ code: "signin" }, 401, o);
  const me = await ur.json();
  const adm = await rest(`admins?user_id=eq.${me.id}&select=user_id,role`);
  if (!adm?.length) return json({ code: "forbidden" }, 403, o);
  const role = String(me.email || "").toLowerCase() === MAIN_OWNER ? "owner" : adm[0].role === "admin" ? "admin" : "owner";
  let body: any = {}; try { body = await req.json() } catch { /* */ }
  try {
    const a = body.action;
    if (role !== "owner" && !ADMIN_ACTIONS.has(a)) return json({ code: "role" }, 400, o);
    if (a === "team") {
      const [rows, hist] = await Promise.all([rest("admins?select=user_id,role,added_by,created_at&order=created_at.asc"), rest("team_history?select=*&order=at.desc&limit=200")]);
      const list = await Promise.all(rows.map(async (r: any) => { const u = await authUser(r.user_id); return { id: r.user_id, email: u?.email ?? "?", role: String(u?.email || "").toLowerCase() === MAIN_OWNER ? "owner" : r.role, main: String(u?.email || "").toLowerCase() === MAIN_OWNER, added_by: r.added_by, since: r.created_at, last: u?.last_sign_in_at ?? null } }));
      return json({ team: list, history: hist, me: me.id }, 200, o);
    }
    if (a === "team-add" || a === "team-role" || a === "team-remove") {
      const newRole = a === "team-remove" ? null : body.role === "owner" ? "owner" : "admin";
      let id = uuid(body.id), email = String(body.email || "").trim().toLowerCase();
      if (!id) { const uid = await rest("rpc/user_id_by_email", { method: "POST", body: JSON.stringify({ p_email: email }) }); if (typeof uid !== "string") return json({ code: "nouser" }, 404, o); id = uid }
      const u = await authUser(id); if (!u) return json({ code: "nouser" }, 404, o); email = String(u.email || "").toLowerCase();
      if (email === MAIN_OWNER) return json({ code: "mainowner" }, 400, o);
      if (a === "team-remove" && id === me.id) return json({ code: "self" }, 400, o);
      const cur = (await rest(`admins?user_id=eq.${id}&select=role`))?.[0];
      // adding, promoting to or removing an owner needs the owner's own password
      if ((newRole === "owner" || cur?.role === "owner") && !(await passwordOk(me.email, String(body.password || "")))) return json({ code: "password" }, 400, o);
      if (a === "team-remove") await rest(`admins?user_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      else await rest("admins?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: id, role: newRole, added_by: cur ? undefined : me.email }) });
      // a team member cannot be banned: lift any ban when someone joins the team
      if (newRole) { const b = (await rest(`bans?user_id=eq.${id}&select=user_id`))?.[0]; if (b) { await authBan(id, "none"); await rest(`bans?user_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }) } }
      await rest("team_history", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: id, email, action: a === "team-remove" ? "removed" : cur ? (cur.role === newRole ? "kept" : "role " + newRole) : "added", role: newRole, by_email: me.email }) });
      await notify(id);
      return json({ ok: true }, 200, o);
    }
    if (a === "reports") {
      const list = await rest("reports?select=id,created_at,user_id,email,kind,message,page,plan,agent,status&order=created_at.desc&limit=500");
      return json({ reports: list }, 200, o);
    }
    if (a === "report-status") {
      const st = String(body.status); if (!["open", "fixed", "closed"].includes(st)) return json({ code: "bad" }, 400, o);
      await rest(`reports?id=eq.${Number(body.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: st }) });
      return json({ ok: true }, 200, o);
    }
    if (a === "report-delete") {
      await rest(`reports?id=eq.${Number(body.id)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      return json({ ok: true }, 200, o);
    }
    if (a === "set") {
      const plan = String(body.plan); if (!["free", "pro", "max"].includes(plan)) return json({ code: "bad" }, 400, o);
      const uid = await rest("rpc/user_id_by_email", { method: "POST", body: JSON.stringify({ p_email: String(body.email || "").toLowerCase() }) });
      if (typeof uid !== "string") return json({ code: "nouser" }, 404, o);
      await rest("subscriptions?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: uid, email: String(body.email).toLowerCase(), plan, status: plan === "free" ? "removed" : "active", current_period_end: null, cancel_at_period_end: false, updated_at: new Date().toISOString() }) });
      await notify(uid);
      return json({ ok: true }, 200, o);
    }
    if (a === "user") {
      const id = uuid(body.id); if (!id) return json({ code: "bad" }, 400, o);
      const u = await authUser(id); if (!u) return json({ code: "nouser" }, 404, o);
      const em = encodeURIComponent(String(u.email || "").toLowerCase());
      const [sub, reports, scores, kiln, act, ents, isAdm, ban0, banHist] = await Promise.all([
        rest(`subscriptions?user_id=eq.${id}&select=*`),
        rest(`reports?or=(user_id.eq.${id},email.ilike.${em})&select=id,created_at,email,kind,message,page,plan,status&order=created_at.desc&limit=200`),
        rest(`game_scores?user_id=eq.${id}&select=game,mode,day,score,created_at&order=created_at.desc&limit=200`),
        rest(`kiln_usage?user_id=eq.${id}&select=day,n&order=day.desc&limit=60`),
        rest(`activity?user_id=eq.${id}&select=at,kind,detail&order=at.desc&limit=1000`),
        rest(`entitlements?user_id=eq.${id}&select=item,active,created_at`).catch(() => []),
        rest(`admins?user_id=eq.${id}&select=user_id`), rest(`bans?user_id=eq.${id}&select=*`), rest(`ban_history?user_id=eq.${id}&select=*&order=at.desc&limit=100`)]);
      const s = sub?.[0] ?? null; const ban = liveBan(ban0?.[0]) ? ban0[0] : null;
      return json({ user: { id, email: u.email, joined: u.created_at, last: u.last_sign_in_at, confirmed: !!(u.email_confirmed_at || u.confirmed_at),
        provider: u.app_metadata?.provider ?? "email", providers: u.app_metadata?.providers ?? [], name: u.user_metadata?.name ?? u.user_metadata?.full_name ?? null,
        plan: isLive(s) ? s.plan : s?.status !== "removed" && Date.now() - Date.parse(u.created_at) < TRIAL ? "trial" : "free", admin: !!isAdm?.length },
        sub: s, reports, scores, kiln, activity: act, entitlements: ents, ban, banHistory: banHist }, 200, o);
    }
    if (a === "ban" || a === "ban-change") {
      const id = uuid(body.id); if (!id) return json({ code: "bad" }, 400, o);
      if (id === me.id || (await rest(`admins?user_id=eq.${id}&select=user_id`))?.length) return json({ code: "admin" }, 400, o);
      const u = await authUser(id); if (!u) return json({ code: "nouser" }, 404, o);
      const forever = !!body.forever, mins = Math.round(Number(body.minutes));
      if (!forever && !(mins >= 1 && mins <= 60 * 24 * 365 * 50)) return json({ code: "bad" }, 400, o);
      const until = forever ? null : new Date(Date.now() + mins * 6e4).toISOString();
      const reason = String(body.reason || "").slice(0, 300) || null, note = String(body.note || "").slice(0, 1000) || null;
      await authBan(id, forever ? "876000h" : mins + "m");
      await rest("bans?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: id, email: u.email, until, reason, show_reason: body.showReason !== false, note, banned_by: me.email, created_at: new Date().toISOString() }) });
      await rest("ban_history", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: id, email: u.email, action: a === "ban" ? "ban" : "change", until, forever, reason, note, by_email: me.email }) });
      await notify(id);
      return json({ ok: true, until, forever }, 200, o);
    }
    if (a === "unban") {
      const id = uuid(body.id); if (!id) return json({ code: "bad" }, 400, o);
      const b = (await rest(`bans?user_id=eq.${id}&select=email`))?.[0];
      await authBan(id, "none");
      await rest(`bans?user_id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      await rest("ban_history", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: id, email: b?.email ?? null, action: "unban", note: String(body.note || "").slice(0, 1000) || null, by_email: me.email }) });
      await notify(id);
      return json({ ok: true }, 200, o);
    }
    if (a === "bans") {
      const [bans, hist] = await Promise.all([rest("bans?select=*&order=created_at.desc"), rest("ban_history?select=*&order=at.desc&limit=500")]);
      return json({ bans: bans.filter(liveBan), ended: bans.filter((b: any) => !liveBan(b)), history: hist }, 200, o);
    }
    if (a === "games") {
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const [starts, scores, admins] = await Promise.all([
        rest(`activity?kind=eq.game&at=gte.${since}&select=user_id,detail,at&order=at.desc&limit=20000`).catch(() => []),
        rest(`game_scores?created_at=gte.${since}&select=user_id,game,mode,score,created_at&order=created_at.desc&limit=20000`).catch(() => []),
        rest("admins?select=user_id")]);
      const own = new Set(admins.map((x: any) => x.user_id));
      return json({ starts: starts.filter((x: any) => !own.has(x.user_id)), scores: scores.filter((x: any) => !own.has(x.user_id)) }, 200, o);
    }
    if (a === "settings-get") {
      const cur = await rest("site_settings?id=eq.1&select=data,updated_at,updated_by");
      const hist = await rest("site_settings_history?select=id,saved_at,saved_by,note&order=id.desc&limit=200");
      return json({ settings: cur?.[0] ?? { data: {} }, history: hist }, 200, o);
    }
    if (a === "settings-history-item") {
      const h = await rest(`site_settings_history?id=eq.${Number(body.id)}&select=id,saved_at,saved_by,note,data`);
      return json({ item: h?.[0] ?? null }, 200, o);
    }
    if (a === "settings-save" || a === "settings-restore") {
      let data: any = body.data, note = String(body.note || "").slice(0, 200);
      if (a === "settings-restore") {
        const h = await rest(`site_settings_history?id=eq.${Number(body.id)}&select=data,saved_at`);
        if (!h?.length) return json({ code: "bad" }, 400, o);
        data = h[0].data; note = "Restored the save from " + new Date(h[0].saved_at).toISOString().slice(0, 16).replace("T", " ") + " UTC";
      }
      if (!data || typeof data !== "object" || Array.isArray(data)) return json({ code: "bad" }, 400, o);
      if (JSON.stringify(data).length > 200000) return json({ code: "toobig" }, 400, o);
      const now = new Date().toISOString();
      await rest("site_settings_history", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ saved_by: me.email, note: note || null, data }) });
      await rest("site_settings?id=eq.1", { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ data, updated_at: now, updated_by: me.email }) });
      return json({ ok: true }, 200, o);
    }
    // overview: every account with its plan and today's numbers
    await rest(`activity?at=lt.${new Date(Date.now() - 90 * 864e5).toISOString()}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }).catch(() => null);
    const users = await allUsers();
    const subs = await rest("subscriptions?select=user_id,plan,status,current_period_end,cancel_at_period_end,stripe_subscription");
    const adminRows = await rest("admins?select=user_id,role"); const admins = new Set(adminRows.map((x: any) => x.user_id)); const adminRole = new Map(adminRows.map((x: any) => [x.user_id, x.role]));
    const today = new Date().toISOString().slice(0, 10);
    const kiln = await rest(`kiln_usage?day=eq.${today}&select=user_id,n`);
    const scores = await rest(`game_scores?day=eq.${today}&select=user_id`).catch(() => []);
    const reps = await rest("reports?select=user_id,email,status").catch(() => []);
    const since = new Date(Date.now() - 864e5).toISOString();
    const act = await rest(`activity?at=gte.${since}&select=user_id`).catch(() => []);
    const bans = new Map((await rest("bans?select=user_id,until,reason").catch(() => [])).filter(liveBan).map((b: any) => [b.user_id, b]));
    const byU = new Map(subs.map((s: any) => [s.user_id, s]));
    const kByU = new Map(kiln.map((k: any) => [k.user_id, k.n]));
    const activeToday = new Set(act.map((x: any) => x.user_id));
    const rows = users.map((u) => {
      const s: any = byU.get(u.id) ?? {}; const live = isLive(s);
      const em = String(u.email || "").toLowerCase();
      const nRep = reps.filter((r: any) => r.user_id === u.id || (r.email && String(r.email).toLowerCase() === em)).length;
      return { id: u.id, email: u.email, joined: u.created_at, last: u.last_sign_in_at, plan: live ? s.plan : s?.status !== "removed" && Date.now() - Date.parse(u.created_at) < TRIAL ? "trial" : "free",
        until: s.current_period_end ?? null, ending: !!s.cancel_at_period_end, paid: live && !!s.stripe_subscription, admin: admins.has(u.id), kiln: kByU.get(u.id) ?? 0,
        reports: nRep, active: activeToday.has(u.id), banned: bans.has(u.id), banUntil: (bans.get(u.id) as any)?.until ?? null, banReason: (bans.get(u.id) as any)?.reason ?? null };
    }).sort((x, y) => Date.parse(y.joined) - Date.parse(x.joined));
    const people = rows.filter((r) => !r.admin);
    const count = (p: string) => people.filter((r) => r.plan === p).length;
    const week = Date.now() - 7 * 864e5;
    return json({ me: { id: me.id, email: me.email, role }, users: rows.map((r) => ({ ...r, role: r.admin ? (String(r.email || "").toLowerCase() === MAIN_OWNER ? "owner" : (adminRole.get(r.id) ?? "owner")) : null })), totals: { users: people.length, subscribed: people.filter((r) => r.plan === "pro" || r.plan === "max").length, paying: people.filter((r) => r.paid).length,
      notSubscribed: people.filter((r) => r.plan === "free" || r.plan === "trial").length, pro: count("pro"), max: count("max"), trial: count("trial"), free: count("free"),
      newWeek: people.filter((r) => Date.parse(r.joined) > week).length, activeToday: people.filter((r) => r.active).length,
      kilnToday: kiln.reduce((n: number, k: any) => n + k.n, 0), gamesToday: scores.length, openReports: reps.filter((r: any) => r.status === "open").length, reports: reps.length, banned: people.filter((r) => r.banned).length } }, 200, o);
  } catch (e) { console.error(e); return json({ code: "error" }, 500, o) }
});
