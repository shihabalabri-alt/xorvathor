/* XorVathor owner tools.
   1. Site settings for everyone: hide pages, change which plan a page needs, rename menu items, announcement bar, maintenance mode.
   2. Activity log: while signed in, the pages, games, Kiln questions (not their text) and reports are recorded (kept 90 days, owner-only).
   3. The owner page at #owner: overview, users (click one for everything about them), reports, site settings, backups.
   The owner page only shows data the server sends, and the server (admin-api) only answers accounts in public.admins. */
(function () {
  'use strict';
  const D = document, API = 'https://btgdzgkznhlmjuqndnsd.supabase.co/functions/v1/admin-api';
  const TS = () => window.TESSERRA;
  const prof = () => { try { return TS() && TS().profile() } catch (e) { return null } };
  const isAdmin = () => { const p = prof(); return !!(p && p.admin && p.via !== 'local') };
  const OWNER = 'shihab.alabri@icloud.com';
  const isOwner = () => { const p = prof(); return isAdmin() && String(p.email || '').toLowerCase() === OWNER };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = t => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const when = t => t ? new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  const nav = () => { try { return NAV } catch (e) { return [] } }; // eslint-disable-line no-undef
  const pageName = id => { for (const [, items] of nav()) for (const [i, t] of items) if (i === id) return t; return id };

  async function call(body) {
    const c = await TS().sb(); const { data } = await c.auth.getSession(); const tok = data && data.session && data.session.access_token;
    if (!tok) throw new Error('Sign in with your owner account first.');
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.code === 'forbidden' ? 'This account is not an owner account.' : d.code === 'nouser' ? 'No account has that email.' : d.code === 'signin' ? 'Sign in with your owner account first.' : 'Something went wrong (' + (d.code || r.status) + ').');
    return d
  }

  /* ================= 1. site settings, applied for every visitor ================= */
  const SKEY = 'xv-site-settings';
  let SITE = {}; try { SITE = JSON.parse(localStorage.getItem(SKEY) || '{}') || {} } catch (e) { SITE = {} }
  let ORIG = null;
  function applySite(s) {
    SITE = s && typeof s === 'object' ? s : {};
    const pages = SITE.pages || {}, adm = isAdmin();
    const G = TS() && TS().gates;
    if (G) {
      if (!ORIG) ORIG = { lock: new Set(G.LOCK), max: new Set(G.MAXONLY) };
      G.LOCK.clear(); ORIG.lock.forEach(x => G.LOCK.add(x)); G.MAXONLY.clear(); ORIG.max.forEach(x => G.MAXONLY.add(x));
      for (const id in pages) { const p = pages[id].plan; if (!p) continue; G.LOCK.delete(id); G.MAXONLY.delete(id); if (p === 'pro') G.LOCK.add(id); if (p === 'max') G.MAXONLY.add(id) }
      try { G.planUI() } catch (e) { }
    }
    const hid = Object.keys(pages).filter(id => pages[id].hide && /^[a-z0-9-]+$/.test(id));
    let st = D.getElementById('xvSiteCss'); if (!st) { st = D.createElement('style'); st.id = 'xvSiteCss'; D.head.appendChild(st) }
    st.textContent = hid.length ? (adm ? hid.map(id => '#navList a.nav[data-id="' + id + '"]').join(',') + '{opacity:.4;text-decoration:line-through}'
      : hid.map(id => '#navList a.nav[data-id="' + id + '"],a[href="#' + id + '"]').join(',') + '{display:none!important}') : '';
    D.querySelectorAll('#navList a.nav').forEach(a => { const sp = a.querySelector('span'); if (!sp) return; if (sp.dataset.orig == null) sp.dataset.orig = sp.textContent;
      const n = pages[a.dataset.id] && pages[a.dataset.id].name; sp.textContent = n ? n : sp.dataset.orig });
    /* announcement bar */
    let bar = D.getElementById('xvBanner'); const b = SITE.banner || {};
    let seen = ''; try { seen = localStorage.getItem('xv-banner-closed') || '' } catch (e) { }
    if (b.on && b.text && seen !== b.text) {
      if (!bar) { bar = D.createElement('div'); bar.id = 'xvBanner'; D.body.appendChild(bar) }
      const col = /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#7c5cff';
      bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:74px;z-index:9000;max-width:min(760px,92vw);display:flex;gap:12px;align-items:center;padding:10px 14px 10px 18px;border-radius:14px;color:#fff;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.4);background:' + col;
      const link = /^(https:\/\/|#)/.test(b.link || '') ? b.link : '';
      bar.innerHTML = '<span style="flex:1">' + esc(b.text) + '</span>' + (link ? '<a href="' + esc(link) + '" style="color:#fff;text-decoration:underline;white-space:nowrap">' + esc(b.linkText || 'Open') + '</a>' : '') + '<button type="button" aria-label="Close" style="background:rgba(255,255,255,.2);border:0;color:#fff;border-radius:8px;padding:2px 9px;cursor:pointer;font-size:16px">×</button>';
      bar.querySelector('button').onclick = () => { try { localStorage.setItem('xv-banner-closed', b.text) } catch (e) { } bar.remove() }
    } else if (bar) bar.remove();
    /* maintenance mode (owners can still use the site) */
    let mt = D.getElementById('xvMaint'); const m = SITE.maintenance || {};
    if (m.on && !adm && location.hash !== '#owner') {
      if (!mt) { mt = D.createElement('div'); mt.id = 'xvMaint'; D.body.appendChild(mt) }
      mt.style.cssText = 'position:fixed;inset:0;z-index:30000;display:grid;place-items:center;background:#0b0912;color:#eeeaf8;font:16px/1.6 system-ui,sans-serif;text-align:center;padding:24px';
      mt.innerHTML = '<div style="max-width:520px"><div style="font-size:46px">🛠️</div><h2 style="color:#fff;margin:8px 0">XorVathor is getting better</h2><p>' + esc(m.text || 'We are working on the site right now. Please come back soon.') + '</p></div>'
    } else if (mt) mt.remove();
    guard()
  }
  function guard() {
    const id = location.hash.replace('#', ''), p = (SITE.pages || {})[id];
    if (p && p.hide && !isAdmin()) location.replace('#home')
  }
  async function loadSite() {
    try { const c = await TS().sb(); const { data } = await c.from('site_settings').select('data').eq('id', 1).maybeSingle();
      if (data && data.data) { try { localStorage.setItem(SKEY, JSON.stringify(data.data)) } catch (e) { } applySite(data.data) } } catch (e) { }
  }

  /* ================= 2. activity log (signed-in visitors only) ================= */
  let Q = [], lastPage = '';
  const signedIn = () => { const p = prof(); return !!(p && p.via !== 'local' && p.email) };
  function log(kind, detail) { if (!signedIn()) return; Q.push({ kind, detail: String(detail || '').slice(0, 200) }); if (Q.length > 60) Q.splice(0, Q.length - 60) }
  async function flush() {
    if (!Q.length) return; if (!signedIn()) { Q = []; return }
    const batch = Q.splice(0, 50);
    try { const c = await TS().sb(); const { data } = await c.auth.getSession(); if (!data || !data.session) return; await c.from('activity').insert(batch) } catch (e) { }
  }
  function pageView() { const id = location.hash.replace('#', '') || 'home'; if (id === lastPage || id === 'owner') return; lastPage = id; log('page', id) }
  addEventListener('hashchange', pageView);
  D.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    const go = t.closest('.xgGo'); if (go) { const r = go.closest('[data-xg]'); log('game', (r && r.dataset.xg) || location.hash.slice(1)) }
    const buy = t.closest('a[href*="buy.polar.sh"]'); if (buy) log('buy', 'opened checkout on ' + (location.hash.slice(1) || 'home'))
  }, true);
  D.addEventListener('submit', e => { const f = e.target; if (!f) return; if (f.id === 'aiForm') log('kiln', 'asked Kiln a question'); if (f.getAttribute && f.getAttribute('aria-label') === 'Report a problem') log('report', 'sent a report') }, true);
  setInterval(flush, 15000); addEventListener('pagehide', flush); D.addEventListener('visibilitychange', () => { if (D.hidden) flush() });
  function signinMark() { if (!signedIn()) return; let k = ''; try { k = sessionStorage.getItem('xv-act-in') } catch (e) { } const em = prof().email; if (k === em) return; try { sessionStorage.setItem('xv-act-in', em) } catch (e) { } log('signin', 'opened the site signed in'); pageView() }

  /* ================= 3. the owner page ================= */
  const css = `#ownPg{position:fixed;inset:0;z-index:2147483000;background:#0c0a12;color:#e9e5f5;font:14px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;display:grid;grid-template-columns:220px 1fr}
#ownPg *{box-sizing:border-box}#ownPg a{color:#b9a5ff}#ownPg h1,#ownPg h2,#ownPg h3{color:#fff;margin:0 0 8px}#ownPg h1{font-size:22px}#ownPg h2{font-size:18px;margin-top:18px}
#ownPg .oSide{background:#110e1a;border-right:1px solid rgba(255,255,255,.08);padding:18px 12px;display:flex;flex-direction:column;gap:4px}
#ownPg .oSide .oLogo{font-weight:800;font-size:16px;color:#fff;padding:4px 10px 14px}#ownPg .oSide .oLogo span{display:block;font-size:11px;font-weight:600;opacity:.6;letter-spacing:.08em}
#ownPg .oTab{all:unset;cursor:pointer;padding:9px 12px;border-radius:10px;display:flex;gap:10px;align-items:center;color:#cfc8e6}#ownPg .oTab:hover{background:rgba(255,255,255,.05)}#ownPg .oTab.on{background:#2a2147;color:#fff}
#ownPg .oTab b{margin-left:auto;background:#ff6b6b;color:#fff;border-radius:999px;font-size:11px;padding:0 7px}#ownPg .oSide .oFoot{margin-top:auto;font-size:12px;opacity:.6;padding:8px 10px}
#ownPg .oMain{overflow:auto;padding:24px 30px 60px}#ownPg .oSub{opacity:.7;margin:-4px 0 16px}
#ownPg .oCards{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin:12px 0 8px}#ownPg .oCard{background:#15121f;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px 14px}
#ownPg .oCard b{display:block;font-size:26px;color:#fff}#ownPg .oCard span{font-size:12px;opacity:.7}#ownPg .oCard.hl{border-color:#7c5cff;background:#1b1530}
#ownPg .oBar{height:12px;border-radius:999px;overflow:hidden;display:flex;background:#221d33;margin:8px 0 4px}#ownPg .oBar i{display:block;height:100%}
#ownPg table{width:100%;border-collapse:collapse;font-size:13px}#ownPg th,#ownPg td{text-align:left;padding:8px;border-bottom:1px solid rgba(255,255,255,.07);vertical-align:top}#ownPg th{opacity:.6;font-weight:600;position:sticky;top:-24px;background:#0c0a12}
#ownPg tr.click{cursor:pointer}#ownPg tr.click:hover td{background:rgba(124,92,255,.08)}
#ownPg .pl{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700}#ownPg .pl.max{background:#a98bff;color:#120a2a}#ownPg .pl.pro{background:#f3c164;color:#241405}#ownPg .pl.trial{background:#5ec2ff;color:#04202e}#ownPg .pl.free{background:rgba(255,255,255,.14)}#ownPg .pl.adm{background:#ff6b6b;color:#fff}
#ownPg .btn2{all:unset;cursor:pointer;padding:6px 12px;border-radius:9px;background:#221d33;border:1px solid rgba(255,255,255,.12);color:#eee;font-size:13px}#ownPg .btn2:hover{background:#2c2542}#ownPg .btn2.pri{background:#7c5cff;border-color:#7c5cff;color:#fff}#ownPg .btn2.on{outline:2px solid #a98bff}#ownPg .btn2.red{background:#4a1d27;border-color:#7a2b3a}
#ownPg input,#ownPg select,#ownPg textarea{background:#0a0910;color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:6px 9px;font:inherit}
#ownPg .oRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}#ownPg .oMsg{min-height:20px;color:#ffd58a}
#ownPg .oRep{border:1px solid rgba(255,255,255,.1);border-left:4px solid #ff8a6b;border-radius:12px;padding:10px 14px;background:#15121f;margin:8px 0}#ownPg .oRep.fixed{border-left-color:#5ee38a}#ownPg .oRep.closed{border-left-color:#777;opacity:.7}
#ownPg .oRep .h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px}#ownPg .oRep .h span{opacity:.65;font-size:12px}#ownPg .oRep .h .r{margin-left:auto;display:flex;gap:4px}#ownPg .oRep p{margin:6px 0 0;white-space:pre-wrap}
#ownPg .oAct{display:grid;grid-template-columns:70px 26px 1fr;gap:4px 8px;font-size:13px}#ownPg .oAct .d{grid-column:1/-1;margin-top:10px;font-weight:700;color:#fff}#ownPg .oAct .t{opacity:.6}
#ownPg .oGrp{margin:16px 0 4px;font-weight:700;color:#fff}#ownPg .oPages td input[type=text]{width:100%}#ownPg .oPages tr.hid td{opacity:.55}
#ownPg .oBox{background:#15121f;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px 16px;margin:10px 0}
@media(max-width:760px){#ownPg{grid-template-columns:1fr}#ownPg .oSide{flex-direction:row;overflow:auto;padding:8px}#ownPg .oSide .oLogo,#ownPg .oSide .oFoot{display:none}#ownPg .oMain{padding:16px}}`;
  let pg = null, tab = 'home', DATA = null, REPS = null, userStack = null;
  const ICON = { signin: '🔑', page: '📄', game: '🎮', lesson: '📘', kiln: '✨', buy: '💳', report: '🚩' };
  const KIND = { payment: '💳 Payment', bug: '🐞 Bug', game: '🎮 Game', kiln: '✨ Kiln', language: '🌐 Language', lesson: '📘 Lesson', idea: '💡 Idea', other: '• Other' };
  const plBadge = p => '<span class="pl ' + esc(p) + '">' + esc(String(p).toUpperCase()) + '</span>';

  function openPage() {
    if (!D.getElementById('ownCss')) { const s = D.createElement('style'); s.id = 'ownCss'; s.textContent = css; D.head.appendChild(s) }
    if (!pg) { pg = D.createElement('div'); pg.id = 'ownPg'; D.body.appendChild(pg) }
    D.documentElement.style.overflow = 'hidden';
    if (!isAdmin()) { pg.innerHTML = '<div class="oMain" style="grid-column:1/-1;display:grid;place-items:center;text-align:center"><div><h1>Owner page</h1><p class="oSub">Sign in with your owner account to open it.</p><a class="btn2 pri" href="#home">Back to the site</a></div></div>'; return }
    pg.innerHTML = '<nav class="oSide"><div class="oLogo">XorVathor<span>OWNER PAGE</span></div>' +
      [['home', '📊', 'Overview'], ['users', '👥', 'Users'], ['reports', '🚩', 'Reports'], ['site', '⚙️', 'Site settings'], ['backups', '🗂️', 'Backups']].map(([k, i, t]) => '<button class="oTab" data-t="' + k + '">' + i + ' ' + t + (k === 'reports' ? '<b class="oRepN" hidden></b>' : '') + '</button>').join('') +
      '<a class="oTab" href="#home">↩ Back to the site</a><div class="oFoot">Only your owner accounts can open this page. The server checks every request.</div></nav><main class="oMain"></main>';
    pg.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { userStack = null; show(b.dataset.t) });
    show(tab); refreshCounts()
  }
  function closePage() { if (pg) { pg.remove(); pg = null } D.documentElement.style.overflow = '' }
  const main = () => pg.querySelector('.oMain');
  function show(t) { tab = t; pg.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); main().scrollTop = 0; ({ home: vHome, users: vUsers, reports: vReports, site: vSite, backups: vBackups, user: () => vUser(userStack) })[t]() }
  function refreshCounts() { return call({}).then(d => { DATA = d; const n = pg && pg.querySelector('.oRepN'); if (n) { n.textContent = d.totals.openReports; n.hidden = !d.totals.openReports } return d }) }
  const loading = h => { main().innerHTML = '<h1>' + h + '</h1><p class="oSub">Loading…</p>' };
  const fail = e => { main().insertAdjacentHTML('beforeend', '<p class="oMsg">' + esc(e.message) + '</p>') };

  function vHome() {
    loading('Overview');
    refreshCounts().then(d => {
      if (tab !== 'home') return; const T = d.totals, tot = Math.max(1, T.users);
      main().innerHTML = '<h1>Overview</h1><p class="oSub">Everyone with an account, not counting your own owner accounts.</p><div class="oCards">' +
        [['Accounts', T.users, 1], ['Subscribed (Pro or Max)', T.subscribed, 1], ['Not subscribed', T.notSubscribed, 1], ['Paying with a card', T.paying], ['Max', T.max], ['Pro', T.pro], ['On free trial', T.trial], ['Free', T.free],
          ['New this week', T.newWeek], ['Active in the last day', T.activeToday], ['Open reports', T.openReports], ['Kiln questions today', T.kilnToday], ['Game scores today', T.gamesToday]]
          .map(([a, b, h]) => '<div class="oCard' + (h ? ' hl' : '') + '"><b>' + esc(b) + '</b><span>' + esc(a) + '</span></div>').join('') + '</div>' +
        '<div class="oBox"><b>Subscribed vs not subscribed</b><div class="oBar"><i style="width:' + (T.max / tot * 100) + '%;background:#a98bff"></i><i style="width:' + (T.pro / tot * 100) + '%;background:#f3c164"></i><i style="width:' + (T.trial / tot * 100) + '%;background:#5ec2ff"></i></div>' +
        '<span style="font-size:12px;opacity:.75">🟣 Max ' + T.max + ' · 🟡 Pro ' + T.pro + ' · 🔵 Trial ' + T.trial + ' · ⚪ Free ' + T.free + '</span></div>' +
        '<h2>Newest accounts</h2>' + userTable(d.users.slice(0, 8)) + '<div class="oRow"><button class="btn2" data-go="users">See all users</button><button class="btn2" data-go="reports">See reports</button></div>';
      main().querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go)); bindUsers()
    }, fail)
  }
  function userTable(list) {
    return '<table><thead><tr><th>Email</th><th>Plan</th><th>Until</th><th>Joined</th><th>Last sign-in</th><th>Reports</th><th>Kiln today</th></tr></thead><tbody>' +
      (list.length ? list.map(u => '<tr class="click" data-u="' + esc(u.id) + '"><td>' + esc(u.email) + (u.admin ? ' <span class="pl adm">OWNER</span>' : '') + (u.active ? ' 🟢' : '') + '</td><td>' + plBadge(u.plan) + (u.paid ? ' 💳' : '') + (u.ending ? ' <span style="opacity:.7">(ending)</span>' : '') + '</td><td>' +
        (u.until ? day(u.until) : u.plan === 'pro' || u.plan === 'max' ? 'no end' : '—') + '</td><td>' + day(u.joined) + '</td><td>' + (u.last ? when(u.last) : 'never') + '</td><td>' + (u.reports ? '🚩 ' + u.reports : '—') + '</td><td>' + (u.kiln || '—') + '</td></tr>').join('') : '<tr><td colspan="7">No one matches.</td></tr>') + '</tbody></table>'
  }
  const bindUsers = () => main().querySelectorAll('[data-u]').forEach(r => r.onclick = () => openUser(r.dataset.u));
  function openUser(id) { userStack = { id, back: tab === 'user' ? (userStack && userStack.back) || 'users' : tab }; show('user') }

  function vUsers() {
    loading('Users');
    const draw = d => {
      if (tab !== 'users') return;
      main().innerHTML = '<h1>Users</h1><p class="oSub">Click someone to see everything: their plan, what they did on the site, their reports, scores and Kiln use. 🟢 = active in the last day.</p>' +
        '<div class="oRow"><input type="search" placeholder="Search by email" size="30" class="oQ"><select class="oF"><option value="">Every plan</option><option value="sub">Subscribed</option><option value="nosub">Not subscribed</option><option value="max">Max</option><option value="pro">Pro</option><option value="trial">Trial</option><option value="free">Free</option></select><span class="oN" style="opacity:.7"></span></div><div class="oT"></div>' +
        '<h2>Give someone a plan</h2><form class="oRow oGive"><input type="email" required placeholder="their account email" size="28"><select><option value="max">Max</option><option value="pro">Pro</option><option value="free">Free (take it away)</option></select><button class="btn2 pri" type="submit">Save</button></form><div class="oMsg"></div>';
      const q = main().querySelector('.oQ'), f = main().querySelector('.oF');
      const re = () => { const s = q.value.trim().toLowerCase(), v = f.value; const list = d.users.filter(u => (!s || String(u.email).toLowerCase().includes(s)) && (!v || (v === 'sub' ? u.plan === 'pro' || u.plan === 'max' : v === 'nosub' ? u.plan === 'free' || u.plan === 'trial' : u.plan === v)));
        main().querySelector('.oT').innerHTML = userTable(list); main().querySelector('.oN').textContent = list.length + ' of ' + d.users.length; bindUsers() };
      q.oninput = re; f.onchange = re; re();
      giveForm(main().querySelector('.oGive'), () => refreshCounts().then(draw))
    };
    (DATA ? Promise.resolve(DATA) : refreshCounts()).then(d => { draw(d); refreshCounts().then(d2 => { if (tab === 'users' && d2.users.length !== d.users.length) draw(d2) }) }, fail)
  }
  function giveForm(f, done, email) {
    f.onsubmit = e => { e.preventDefault(); const em = email || f.querySelector('input').value.trim(), pl = f.querySelector('select').value, msg = f.nextElementSibling; msg.textContent = 'Saving…';
      call({ action: 'set', email: em, plan: pl }).then(() => { msg.textContent = 'Done: ' + em + ' now has ' + pl.toUpperCase() + '. They see it the next time they open the site.'; done && done() }, x => { msg.textContent = x.message }) }
  }

  function vUser(st) {
    if (!st) return show('users'); loading('User');
    call({ action: 'user', id: st.id }).then(d => {
      if (tab !== 'user') return; const u = d.user, s = d.sub;
      const acts = d.activity || [];
      let lastDay = '', actHtml = '';
      for (const a of acts) { const dd = new Date(a.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); if (dd !== lastDay) { actHtml += '<div class="d">' + esc(dd) + '</div>'; lastDay = dd }
        const det = a.kind === 'page' ? 'Opened <b>' + esc(pageName(a.detail)) + '</b>' : a.kind === 'game' ? 'Started the game <b>' + esc(a.detail) + '</b>' : esc(a.detail || a.kind);
        actHtml += '<span class="t">' + esc(new Date(a.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })) + '</span><span>' + (ICON[a.kind] || '•') + '</span><span>' + det + '</span>' }
      const games = {}; (d.scores || []).forEach(x => { const g = games[x.game] || (games[x.game] = { n: 0, best: 0 }); g.n++; g.best = Math.max(g.best, x.score) });
      main().innerHTML = '<div class="oRow"><button class="btn2 oBack">← Back</button></div><h1>' + esc(u.email) + ' ' + plBadge(u.plan) + (u.admin ? ' <span class="pl adm">OWNER</span>' : '') + '</h1>' +
        '<p class="oSub">' + (u.name ? esc(u.name) + ' · ' : '') + 'Signs in with ' + esc(u.providers.length ? u.providers.join(' and ') : u.provider) + ' · email ' + (u.confirmed ? 'confirmed' : '<b>not confirmed</b>') + '</p>' +
        '<div class="oCards">' + [['Joined', day(u.joined)], ['Last sign-in', u.last ? when(u.last) : 'never'], ['Plan', u.plan.toUpperCase()], ['Plan ends', s && s.current_period_end ? day(s.current_period_end) : s && (s.plan === 'pro' || s.plan === 'max') ? 'no end' : '—'],
          ['Paid through Polar', s && s.stripe_subscription ? 'yes' : 'no'], ['Things done (90 days)', acts.length], ['Reports', (d.reports || []).length], ['Kiln questions (60 days)', (d.kiln || []).reduce((n, k) => n + k.n, 0)]]
          .map(([a, b]) => '<div class="oCard"><b style="font-size:17px">' + esc(b) + '</b><span>' + esc(a) + '</span></div>').join('') + '</div>' +
        '<div class="oBox"><b>Change their plan</b><form class="oRow oGive"><select>' + [['max', 'Max'], ['pro', 'Pro'], ['free', 'Free (take it away)']].map(([v, t]) => '<option value="' + v + '"' + ((u.plan === v || (v === 'free' && u.plan === 'trial')) ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><button class="btn2 pri" type="submit">Save</button></form><div class="oMsg"></div></div>' +
        '<h2>🚩 Their reports</h2><div class="oUR">' + ((d.reports || []).length ? '' : '<p class="oSub">No reports from this person.</p>') + '</div>' +
        '<h2>📜 What they did on the site</h2>' + (acts.length ? '<div class="oAct">' + actHtml + '</div>' : '<p class="oSub">Nothing recorded yet. Activity is recorded from today on, while they are signed in.</p>') +
        '<h2>🎮 Games</h2>' + (Object.keys(games).length ? '<table><thead><tr><th>Game</th><th>Scores sent</th><th>Best</th></tr></thead><tbody>' + Object.entries(games).map(([g, v]) => '<tr><td>' + esc(g) + '</td><td>' + v.n + '</td><td>' + v.best + '</td></tr>').join('') + '</tbody></table>' : '<p class="oSub">No game scores.</p>') +
        '<h2>✨ Kiln</h2>' + ((d.kiln || []).length ? '<table><thead><tr><th>Day</th><th>Questions</th></tr></thead><tbody>' + d.kiln.map(k => '<tr><td>' + esc(k.day) + '</td><td>' + k.n + '</td></tr>').join('') + '</tbody></table>' : '<p class="oSub">Never used Kiln while signed in.</p>');
      main().querySelector('.oBack').onclick = () => { const b = st.back || 'users'; userStack = null; show(b) };
      giveForm(main().querySelector('.oGive'), () => { DATA = null; vUser(st) }, u.email);
      drawReports(main().querySelector('.oUR'), d.reports || [], () => vUser(st), false)
    }, fail)
  }

  function drawReports(box, list, again, withUser) {
    if (!list.length) return;
    const byMail = {}; (DATA ? DATA.users : []).forEach(u => { byMail[String(u.email).toLowerCase()] = u.id });
    box.innerHTML = list.map(r => { const uid = r.user_id || byMail[String(r.email || '').toLowerCase()];
      return '<div class="oRep ' + esc(r.status) + '"><div class="h"><b>' + esc(KIND[r.kind] || r.kind) + '</b><span>' + esc(when(r.created_at)) + ' · ' +
        (withUser ? (uid ? '<a href="javascript:void 0" data-ru="' + esc(uid) + '">' + esc(r.email || 'their account') + '</a>' : esc(r.email || 'no email, not signed in')) + ' · ' : '') + esc(r.plan || '') + ' · on ' + esc(pageName(String(r.page || '').replace('#', ''))) + '</span>' +
        '<span class="r">' + ['open', 'fixed', 'closed'].map(st => '<button class="btn2' + (st === r.status ? ' on' : '') + '" data-id="' + r.id + '" data-st="' + st + '">' + { open: 'Open', fixed: 'Fixed', closed: 'Closed' }[st] + '</button>').join('') + '<button class="btn2 red" data-del="' + r.id + '">Delete</button></span></div><p>' + esc(r.message) + '</p></div>' }).join('');
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => call({ action: 'report-status', id: b.dataset.id, status: b.dataset.st }).then(() => { refreshCounts(); again() }, e => alert(e.message)));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Delete this report for good?')) call({ action: 'report-delete', id: b.dataset.del }).then(() => { refreshCounts(); again() }, e => alert(e.message)) });
    box.querySelectorAll('[data-ru]').forEach(a => a.onclick = () => openUser(a.dataset.ru))
  }
  let repFilter = 'open';
  function vReports() {
    loading('Reports');
    Promise.all([call({ action: 'reports' }), DATA ? DATA : refreshCounts()]).then(([d]) => {
      if (tab !== 'reports') return; REPS = d.reports || [];
      const n = k => REPS.filter(r => k === 'all' || r.status === k).length;
      main().innerHTML = '<h1>Reports</h1><p class="oSub">Everything visitors send with the Report button. Click an email to open that person.</p><div class="oRow">' +
        [['open', 'Open'], ['fixed', 'Fixed'], ['closed', 'Closed'], ['all', 'All']].map(([k, t]) => '<button class="btn2' + (k === repFilter ? ' on' : '') + '" data-f="' + k + '">' + t + ' (' + n(k) + ')</button>').join('') + '</div><div class="oRL"></div>';
      main().querySelectorAll('[data-f]').forEach(b => b.onclick = () => { repFilter = b.dataset.f; vReports() });
      const list = REPS.filter(r => repFilter === 'all' || r.status === repFilter), box = main().querySelector('.oRL');
      if (!list.length) box.innerHTML = '<p class="oSub">No ' + (repFilter === 'all' ? '' : repFilter + ' ') + 'reports.</p>'; else drawReports(box, list, vReports, true)
    }, fail)
  }

  let SET = null;
  function defaultPlan(id) { if (!ORIG) { const G = TS().gates; return G.MAXONLY.has(id) ? 'max' : G.LOCK.has(id) ? 'pro' : 'free' } return ORIG.max.has(id) ? 'max' : ORIG.lock.has(id) ? 'pro' : 'free' }
  function vSite() {
    loading('Site settings');
    call({ action: 'settings-get' }).then(d => {
      if (tab !== 'site') return; SET = JSON.parse(JSON.stringify(d.settings.data || {})); const pages = SET.pages || (SET.pages = {}), b = SET.banner || (SET.banner = {}), m = SET.maintenance || (SET.maintenance = {});
      const groups = nav().filter(([g]) => g);
      main().innerHTML = '<h1>Site settings</h1><p class="oSub">Changes reach every visitor as soon as you press Save. Every save is kept in Backups, so you can always go back. Last saved ' + esc(when(d.settings.updated_at)) + (d.settings.updated_by ? ' by ' + esc(d.settings.updated_by) : '') + '.</p>' +
        '<div class="oBox"><b>📣 Announcement bar</b><div class="oRow"><label><input type="checkbox" class="bOn"' + (b.on ? ' checked' : '') + '> Show it</label><input type="text" class="bText" size="50" maxlength="240" placeholder="e.g. New game: Hyperdrift Rally!" value="' + esc(b.text || '') + '"><input type="color" class="bCol" value="' + esc(/^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#7c5cff') + '"></div>' +
        '<div class="oRow"><input type="text" class="bLink" size="30" placeholder="Link (optional), e.g. #pricing" value="' + esc(b.link || '') + '"><input type="text" class="bLinkT" size="16" placeholder="Link text" value="' + esc(b.linkText || '') + '"></div></div>' +
        '<div class="oBox"><b>🛠️ Maintenance mode</b><p class="oSub" style="margin:4px 0">Closes the site for everyone except your owner accounts.</p><div class="oRow"><label><input type="checkbox" class="mOn"' + (m.on ? ' checked' : '') + '> Site closed</label><input type="text" class="mText" size="50" maxlength="300" placeholder="Message for visitors" value="' + esc(m.text || '') + '"></div></div>' +
        '<h2>Games, lessons and every page</h2><p class="oSub">Show or hide each one, choose who can open it, and rename it in the menu. Hidden pages disappear from the menu and the game grid for visitors (you still see them, crossed out).</p>' +
        '<div class="oRow"><input type="search" class="pQ" placeholder="Find a page" size="26"></div><div class="oPages">' + groups.map(([g, items]) => '<div class="oGrp" data-g>' + esc(g) + '</div><table><thead><tr><th style="width:38%">Page</th><th>Show</th><th>Who can open it</th><th style="width:34%">Name in the menu</th></tr></thead><tbody>' +
          items.map(([id, t]) => { const p = pages[id] || {}, dp = defaultPlan(id), pl = p.plan || dp;
            return '<tr data-id="' + esc(id) + '" class="' + (p.hide ? 'hid' : '') + '"><td><b>' + esc(t) + '</b><br><a href="#' + esc(id) + '" style="font-size:12px">#' + esc(id) + '</a></td><td><input type="checkbox" class="pS"' + (p.hide ? '' : ' checked') + '></td><td><select class="pP">' +
              [['free', 'Everyone (free)'], ['pro', 'Pro and Max'], ['max', 'Max only']].map(([v, l]) => '<option value="' + v + '"' + (v === pl ? ' selected' : '') + '>' + l + (v === dp ? ' ·default' : '') + '</option>').join('') + '</select></td><td><input type="text" class="pN" maxlength="60" placeholder="' + esc(t) + '" value="' + esc(p.name || '') + '"></td></tr>' }).join('') + '</tbody></table>').join('') + '</div>' +
        '<div class="oRow" style="position:sticky;bottom:-60px;background:#0c0a12;padding:12px 0"><input type="text" class="sNote" size="36" maxlength="200" placeholder="Note for this save (optional)"><button class="btn2 pri sSave">Save settings</button><span class="oMsg sMsg"></span></div>';
      const M = main();
      M.querySelector('.pQ').oninput = e => { const s = e.target.value.trim().toLowerCase(); M.querySelectorAll('.oPages tr[data-id]').forEach(r => { r.hidden = !!s && !r.textContent.toLowerCase().includes(s) && !r.dataset.id.includes(s) }) };
      M.querySelectorAll('.pS').forEach(c => c.onchange = () => c.closest('tr').classList.toggle('hid', !c.checked));
      M.querySelector('.sSave').onclick = () => {
        const np = {}; M.querySelectorAll('.oPages tr[data-id]').forEach(r => { const id = r.dataset.id, e = {}; if (!r.querySelector('.pS').checked) e.hide = true;
          const pl = r.querySelector('.pP').value; if (pl !== defaultPlan(id)) e.plan = pl; const nm = r.querySelector('.pN').value.trim(); if (nm) e.name = nm; if (Object.keys(e).length) np[id] = e });
        const data = { pages: np, banner: { on: M.querySelector('.bOn').checked, text: M.querySelector('.bText').value.trim(), color: M.querySelector('.bCol').value, link: M.querySelector('.bLink').value.trim(), linkText: M.querySelector('.bLinkT').value.trim() },
          maintenance: { on: M.querySelector('.mOn').checked, text: M.querySelector('.mText').value.trim() } };
        if (data.maintenance.on && !confirm('Close the site for everyone except you?')) return;
        const msg = M.querySelector('.sMsg'); msg.textContent = 'Saving…';
        call({ action: 'settings-save', data, note: M.querySelector('.sNote').value.trim() }).then(() => { msg.textContent = 'Saved. Every visitor gets it now.'; try { localStorage.setItem(SKEY, JSON.stringify(data)) } catch (e) { } applySite(data) }, e => { msg.textContent = e.message })
      }
    }, fail)
  }

  function vBackups() {
    loading('Backups');
    call({ action: 'settings-get' }).then(d => {
      if (tab !== 'backups') return;
      main().innerHTML = '<h1>Backups</h1><p class="oSub">Every time the site settings are saved, a copy is kept here. Restore any of them to put the site back the way it was. The site\'s code itself is also kept, with every version, on GitHub.</p>' +
        '<div class="oRow"><button class="btn2 kDl">⬇ Download the current settings as a file</button><label class="btn2">⬆ Load settings from a file<input type="file" accept="application/json,.json" class="kUp" hidden></label><span class="oMsg kMsg"></span></div>' +
        '<table><thead><tr><th>Saved</th><th>By</th><th>Note</th><th></th></tr></thead><tbody>' + (d.history.length ? d.history.map((h, i) => '<tr><td>' + esc(when(h.saved_at)) + (i === 0 ? ' <span class="pl trial">NOW</span>' : '') + '</td><td>' + esc(h.saved_by || '') + '</td><td>' + esc(h.note || '') + '</td><td style="white-space:nowrap"><button class="btn2" data-dl="' + h.id + '">Download</button> ' + (i ? '<button class="btn2 pri" data-rs="' + h.id + '">Restore</button>' : '') + '</td></tr>').join('') : '<tr><td colspan="4">No saves yet. The first save appears here when you press Save in Site settings.</td></tr>') + '</tbody></table>';
      const M = main(), msg = M.querySelector('.kMsg');
      const file = (data, name) => { const a = D.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000) };
      M.querySelector('.kDl').onclick = () => file(d.settings.data || {}, 'xorvathor-settings-' + new Date().toISOString().slice(0, 10) + '.json');
      M.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => call({ action: 'settings-history-item', id: b.dataset.dl }).then(r => file(r.item.data, 'xorvathor-settings-' + String(r.item.saved_at).slice(0, 10) + '-' + r.item.id + '.json'), e => { msg.textContent = e.message }));
      M.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { if (!confirm('Put the site settings back to this save?')) return; msg.textContent = 'Restoring…';
        call({ action: 'settings-restore', id: b.dataset.rs }).then(() => { loadSite(); vBackups() }, e => { msg.textContent = e.message }) });
      M.querySelector('.kUp').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { let data; try { data = JSON.parse(t) } catch (x) { msg.textContent = 'That file is not a settings file.'; return }
        if (!data || typeof data !== 'object' || Array.isArray(data)) { msg.textContent = 'That file is not a settings file.'; return }
        if (!confirm('Replace the site settings with this file?')) return;
        call({ action: 'settings-save', data, note: 'Loaded from the file ' + f.name }).then(() => { loadSite(); vBackups() }, x => { msg.textContent = x.message }) }) }
    }, fail)
  }

  /* ================= Settings › Account rows ================= */
  function row() {
    const sec = D.getElementById('st-account'); if (!sec) return; let r = D.getElementById('admRow');
    if (!isAdmin()) { if (r) r.remove(); return }
    if (!D.getElementById('admCss')) { const st = D.createElement('style'); st.id = 'admCss'; st.textContent = '#admRow .admSeg{display:inline-flex;gap:4px;flex-wrap:wrap}#admRow .admSeg button.on{outline:2px solid var(--acc)}'; D.head.appendChild(st) }
    if (r) return; let v = ''; try { v = localStorage.getItem('xv-admin-view') || 'max' } catch (e) { v = 'max' }
    r = D.createElement('div'); r.id = 'admRow';
    r.innerHTML = (isOwner() ? '<div class="stRow"><div class="stL"><b>Switch my plan</b><span>Only on your account. See the whole site as Normal, Pro or Max.</span></div><div class="stC"><span class="admSeg">' +
      ['free', 'pro', 'max'].map(p => '<button type="button" class="btn' + (p === v ? ' on' : '') + '" data-v="' + p + '">' + { max: 'Max', pro: 'Pro', free: 'Normal' }[p] + '</button>').join('') + '</span></div></div>' : '') +
      '<div class="stRow"><div class="stL"><b>Owner page</b><span>Users, subscriptions, reports, site settings and backups. Only you can open it.</span></div><div class="stC"><a class="btn pri" href="#owner">Open</a></div></div>';
    sec.appendChild(r);
    r.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { try { localStorage.setItem('xv-admin-view', b.dataset.v) } catch (e) { } location.reload() })
  }

  function onHash() { if (location.hash === '#owner') openPage(); else if (pg) closePage(); guard() }
  addEventListener('hashchange', onHash);
  let wasAdmin = null, wasIn = null;
  const tick = () => { try { row() } catch (e) { }
    const a = isAdmin(); if (a !== wasAdmin) { wasAdmin = a; applySite(SITE); if (location.hash === '#owner') openPage() }
    const i = signedIn(); if (i !== wasIn) { wasIn = i; if (i) signinMark() } };
  new MutationObserver(tick).observe(D.documentElement, { attributes: true, attributeFilter: ['data-plan'] });
  addEventListener('hashchange', () => setTimeout(tick, 60));
  function start() { applySite(SITE); loadSite(); tick(); onHash(); setTimeout(tick, 1500); setTimeout(tick, 5000) }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', () => setTimeout(start, 200)); else setTimeout(start, 200);
  window.XV_ADMIN = { open: () => { location.hash = '#owner' }, applySite };
})();
