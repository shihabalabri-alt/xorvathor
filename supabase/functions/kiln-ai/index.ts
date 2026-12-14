// XorVathor: Kiln's real AI. The website sends the question and the conversation; this function checks who is asking,
// what plan they have and how many questions they have left today, then asks Google Gemini (with fresh notes from Wikipedia) and returns the answer.
// Secrets: GEMINI_API_KEY. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY come with every function. The key never reaches the browser.

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI = Deno.env.get("GEMINI_API_KEY") ?? "";
const GEM_MODELS = (Deno.env.get("GEMINI_MODELS") ?? "gemini-3.5-flash,gemini-3.8-flash,gemini-flash-latest,gemini-3.5-flash-lite").split(",");
const LIM = { free: 5, trial: 20, pro: 40, max: 100, maxTop: 30, ...JSON.parse(Deno.env.get("KILN_LIMITS") ?? "{}") };
const TRIAL_MS = 2 * 864e5;
const ORIGINS = [/^https:\/\/(www\.)?xorvathor\.com$/, /^https:\/\/xorvathor\.vercel\.app$/, /^https:\/\/xorvathor(-[a-z0-9-]+)?\.vercel\.app$/, /^http:\/\/localhost(:\d+)?$/, /^null$/];

const CORE = `You are Kiln, the AI helper of XorVathor, a website that teaches the fourth dimension and has 4D games and a block game called XorCraft.
You answer ANY question well and completely, like a top general assistant: science, maths, history, news, sport, games, coding, school work, everyday questions.
Today is {DATE}. Your own knowledge may be older than that. When "Fresh notes" are given below, trust them for recent facts (news, results, people, dates). If you are not sure a fact is still current, say so briefly. Never say you are a small AI.
Answer in the language the learner writes in. Start with the answer. Be clear and friendly. Keep it as short as the question allows, and give more detail when asked.
Plain text only: short paragraphs, lines that start with "- " for lists, and **two stars** around a few key words. No headings, tables, code fences or HTML, unless the learner asks for code.
Many learners are children: keep everything safe and suitable for them, refuse harmful requests kindly, and never ask for personal details.
If you are asked what you are: you are Kiln, XorVathor's AI. Never say which company or model is behind you; if asked, say you are Kiln, made for XorVathor.`;

const json = (o: unknown, s = 200, origin = "*") =>
  new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", ...cors(origin) } });
function cors(origin: string) {
  const ok = ORIGINS.some((r) => r.test(origin)) ? origin : "https://xorvathor.vercel.app";
  return { "Access-Control-Allow-Origin": ok, "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
}
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${t}`); return t ? JSON.parse(t) : null;
}

// free, up-to-date notes: the top Wikipedia articles for the question (no key needed)
async function wikiNotes(q: string) {
  q = q.replace(/\s+/g, " ").trim().slice(0, 200);
  if (q.length < 8 || /^(hi|hello|hey|thanks|thank you|ok|okay)\b/i.test(q)) return { text: "", sources: [] as { url: string; title: string }[] };
  const H = { "User-Agent": "XorVathor-Kiln/1.0 (educational website)" };
  try {
    const s = await (await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3&format=json&origin=*`, { headers: H, signal: AbortSignal.timeout(5000) })).json();
    const titles: string[] = (s?.query?.search ?? []).map((x: any) => x.title).slice(0, 3);
    if (!titles.length) return { text: "", sources: [] };
    const e = await (await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=4000&titles=${encodeURIComponent(titles.join("|"))}&format=json&origin=*`, { headers: H, signal: AbortSignal.timeout(5000) })).json();
    const pages = Object.values(e?.query?.pages ?? {}) as any[];
    const text = pages.filter((p) => p.extract).map((p) => "### " + p.title + "\n" + p.extract).join("\n\n").slice(0, 11000);
    return { text, sources: pages.filter((p) => p.extract).map((p) => ({ url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(p.title.replace(/ /g, "_")), title: p.title })) };
  } catch { return { text: "", sources: [] } }
}
// Google Gemini (free tier): try the models in order, the next one when a model is busy
async function gemini(system: string, msgs: { role: string; content: string }[]) {
  const contents = msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  let last = "error";
  for (const model of GEM_MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST", headers: { "x-goog-api-key": GEMINI, "Content-Type": "application/json" },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: 6000 } }),
          signal: AbortSignal.timeout(60000),
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok) {
          const c = d?.candidates?.[0];
          const text = (c?.content?.parts ?? []).filter((p: any) => !p.thought && typeof p.text === "string").map((p: any) => p.text).join("");
          if (text.trim()) return { text, model, truncated: c?.finishReason === "MAX_TOKENS" };
          last = c?.finishReason === "SAFETY" ? "refused" : "empty"; break;
        }
        last = r.status === 429 ? "busy" : r.status === 503 ? "busy" : "error";
        console.error(model, r.status, JSON.stringify(d).slice(0, 200));
        if (r.status !== 503) break;
        await new Promise((z) => setTimeout(z, 700));
      } catch (e) { console.error(model, e); last = "error"; break }
    }
  }
  throw { code: last };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "null";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ code: "method" }, 405, origin);
  // who is asking
  const auth = req.headers.get("authorization") ?? "";
  const ur = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: auth } });
  if (!ur.ok) return json({ code: "signin" }, 401, origin);
  const user = await ur.json(); const uid: string = user.id;
  // banned by the owner: no Kiln
  try { const b = await rest(`bans?user_id=eq.${uid}&select=until`); if (b?.[0] && (!b[0].until || Date.parse(b[0].until) > Date.now())) return json({ code: "banned", until: b[0].until }, 403, origin) } catch (e) { console.error(e) }
  // their plan
  let plan = "free";
  try {
    const rows = await rest(`subscriptions?user_id=eq.${uid}&select=plan,status,current_period_end`);
    const s = rows?.[0];
    const live = s && (s.plan === "pro" || s.plan === "max") && ["active", "trialing", "past_due"].includes(s.status) &&
      (!s.current_period_end || Date.parse(s.current_period_end) + 864e5 > Date.now());
    if (live) plan = s.plan;
    else if (s?.status !== "removed" && Date.now() - Date.parse(user.created_at) < TRIAL_MS) plan = "trial";
  } catch (e) { console.error(e) }
  // what they asked
  let body: any; try { body = await req.json() } catch { return json({ code: "bad" }, 400, origin) }
  const msgs = (Array.isArray(body?.messages) ? body.messages : []).filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m: any) => ({ role: m.role, content: m.content.slice(0, 24000) })).slice(-26);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ code: "bad" }, 400, origin);
  let total = msgs.reduce((n: number, m: any) => n + m.content.length, 0);
  while (msgs.length > 2 && total > 60000) { total -= msgs[1].content.length; msgs.splice(1, 1) }
  // today's questions
  const lim = plan === "max" ? LIM.max : plan === "pro" ? LIM.pro : plan === "trial" ? LIM.trial : LIM.free;
  const n = await rest("rpc/kiln_take", { method: "POST", body: JSON.stringify({ p_uid: uid, p_lim: lim }) });
  if (typeof n !== "number" || n < 0) return json({ code: "limit", plan, limit: lim }, 429, origin);
  const giveBack = () => rest("rpc/kiln_give_back", { method: "POST", body: JSON.stringify({ p_uid: uid }) }).catch(() => {});
  const notes = await wikiNotes(msgs[msgs.length - 1].content);
  const system = CORE.replace("{DATE}", new Date().toISOString().slice(0, 10)) + (notes.text ? `

Fresh notes from Wikipedia (use them when they help; they are newer than your own knowledge):
${notes.text}` : "");
  if (!GEMINI) { await giveBack(); return json({ code: "nokey" }, 503, origin) }
  try {
    const g = await gemini(system, msgs);
    return json({ text: g.text, sources: notes.sources.slice(0, 4), plan, left: Math.max(0, lim - n), limit: lim, truncated: g.truncated }, 200, origin);
  } catch (e: any) { await giveBack(); return json({ code: e?.code ?? "error" }, 502, origin) }
});
