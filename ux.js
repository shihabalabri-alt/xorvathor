/* XorVathor menu and help:
   1. Categories in the side menu fold open and closed (like Discord). The open page always stays visible. Saved on this device.
   2. A new account menu under your name: who you are, your plan, Settings, Plans, Admin, Report a problem, Front page, Sign out.
   3. "Report a problem" for everything: payments, bugs, games, Kiln, languages, lessons, ideas. Reports go to the admin dashboard. */
(function () {
  'use strict';
  const D = document, H = D.documentElement, KEY = 'xv-nav-closed';
  const T = s => { try { return typeof window.tr === 'function' ? window.tr(s) : s } catch (e) { return s } };
  const prof = () => { try { return window.TESSERRA && window.TESSERRA.profile() } catch (e) { return null } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = `
#navList .grp{cursor:pointer;user-select:none;display:flex;align-items:center;gap:6px;border-radius:6px;padding:3px 4px;margin-left:6px;margin-right:6px;transition:color .2s,background .2s}
#navList .grp::before{content:"";width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid currentColor;opacity:.7;transition:transform .2s;flex:none}
#navList .grp.shut::before{transform:rotate(-90deg)}
#navList .grp:hover{color:var(--ink)}
#navList .grp .grpN{margin-left:auto;font-size:10px;opacity:0;transition:opacity .2s;letter-spacing:0}
#navList .grp.shut .grpN{opacity:.6}
#navList .nav.grpHide{display:none}
#navList .nav.grpIn{animation:uxIn .22s ease both}
@keyframes uxIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
/* Pro: a gold line draws under the category, and it warms up */
html.pd-pro #navList .grp{position:relative}
html.pd-pro #navList .grp::after{content:"";position:absolute;left:4px;right:4px;bottom:0;height:1px;background:linear-gradient(90deg,transparent,#f3c164,transparent);transform:scaleX(0);transition:transform .35s ease}
html.pd-pro #navList .grp:hover{color:#ffe2a3!important;background:rgba(243,193,100,.07);text-shadow:0 0 12px rgba(243,193,100,.6)}
html.pd-pro #navList .grp:hover::after{transform:scaleX(1)}
html.pd-pro #navList .grp:hover::before{color:#f3c164;opacity:1}
/* Max: the category turns holographic and glows */
html.pd-max #navList .grp{position:relative;overflow:hidden}
html.pd-max #navList .grp:hover{background:linear-gradient(90deg,rgba(127,243,255,.1),rgba(169,139,255,.12),rgba(255,141,225,.08));color:transparent!important;
 background-clip:padding-box;box-shadow:0 0 18px rgba(169,139,255,.25),inset 0 0 0 1px rgba(169,139,255,.3)}
html.pd-max #navList .grp:hover > .grpT{background:linear-gradient(90deg,#7ff3ff,#a98bff,#ff8de1,#ffe58a,#7ff3ff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:pdHolo 2s linear infinite}
html.pd-max #navList .grp:hover::before{color:#7ff3ff;opacity:1;filter:drop-shadow(0 0 4px #7ff3ff)}
html.pd-max #navList .grp::after{content:"";position:absolute;top:0;bottom:0;width:30%;left:-40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.25),transparent);transform:skewX(-20deg)}
html.pd-max #navList .grp:hover::after{animation:uxSweep .8s ease}
@keyframes uxSweep{to{left:120%}}
/* the account menu */
#tsChip{position:relative;z-index:60}
.tsChipMenu.ux{z-index:100!important;left:0!important;right:0!important;isolation:isolate;padding:8px!important;border-radius:14px!important;animation:uxPop .16s ease both;background:var(--uxMenu,#17131f)!important;border:1px solid var(--uxLine,rgba(255,255,255,.12))!important;box-shadow:0 20px 50px rgba(0,0,0,.55)!important}
@keyframes uxPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
.uxHead{display:flex;gap:10px;align-items:center;padding:8px 8px 10px;border-bottom:1px solid var(--uxLine,rgba(255,255,255,.1));margin-bottom:6px}
.uxAv{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:16px;flex:none;background:linear-gradient(135deg,#6d7cff,#b28cff);color:#fff}
.uxWho{min-width:0}.uxWho b{display:block;font-size:14px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.uxWho span{display:block;font-size:12px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}
.uxPlan{display:inline-block;margin-top:4px;font-size:10px;font-weight:800;letter-spacing:.08em;padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.12)}
.tsChipMenu.ux .tsChipItem{display:flex!important;align-items:center;gap:10px;padding:8px 10px!important;border-radius:9px!important;font-size:13.5px;transition:background .15s,transform .15s}
.tsChipMenu.ux .tsChipItem svg{width:16px;height:16px;flex:none;opacity:.8}
.tsChipMenu.ux .tsChipItem:hover{background:rgba(255,255,255,.08);transform:translateX(2px)}
.tsChipMenu.ux .uxSep{height:1px;background:var(--uxLine,rgba(255,255,255,.1));margin:6px 4px}
.tsChipMenu.ux .uxOut{color:#ff9a9a!important}
html.pd-pro{--uxMenu:#1a1209;--uxLine:rgba(243,193,100,.2)}
html.pd-pro .uxAv{background:linear-gradient(135deg,#ffe3a1,#f3c164,#d98a3d);color:#241405}
html.pd-pro .uxPlan{background:linear-gradient(135deg,#ffe3a1,#f3c164);color:#241405}
html.pd-pro .tsChipMenu.ux .tsChipItem:hover{background:rgba(243,193,100,.12)}
html.pd-pro .tsChipMe{background:rgba(30,20,10,.7)!important;border:1px solid rgba(243,193,100,.3)!important;border-radius:12px!important}
html.pd-max{--uxMenu:#0c0820;--uxLine:rgba(169,139,255,.25)}
html.pd-max .uxAv{background:conic-gradient(from 0deg,#7ff3ff,#a98bff,#ff8de1,#ffe58a,#7ff3ff);color:#0a0420}
html.pd-max .uxPlan{background:linear-gradient(90deg,#7ff3ff,#a98bff,#ff8de1);color:#0a0420}
html.pd-max .tsChipMenu.ux .tsChipItem:hover{background:linear-gradient(90deg,rgba(127,243,255,.12),rgba(169,139,255,.14));box-shadow:inset 0 0 0 1px rgba(169,139,255,.3)}
html.pd-max .tsChipMe{background:rgba(12,9,30,.7)!important;border:1px solid rgba(169,139,255,.35)!important;border-radius:12px!important;box-shadow:0 0 16px rgba(169,139,255,.15)}
/* report a problem */
#uxRep{position:fixed;inset:0;z-index:21000;display:grid;place-items:center;background:rgba(0,0,0,.55);backdrop-filter:blur(6px)}
#uxRep .uxBox{width:min(520px,92vw);background:var(--uxMenu,#16131d);color:var(--ink,#eee);border:1px solid var(--uxLine,rgba(255,255,255,.14));border-radius:18px;padding:22px;box-shadow:0 30px 80px rgba(0,0,0,.6);animation:uxPop .18s ease both}
#uxRep h3{margin:0 0 4px;font-size:19px}#uxRep p.uxS{margin:0 0 14px;opacity:.75;font-size:13.5px}
#uxRep label{display:block;font-size:12.5px;opacity:.8;margin:10px 0 4px}
#uxRep select,#uxRep textarea,#uxRep input{width:100%;box-sizing:border-box;background:rgba(0,0,0,.35);color:inherit;border:1px solid var(--uxLine,rgba(255,255,255,.2));border-radius:10px;padding:9px 11px;font:inherit;font-size:14px}
#uxRep textarea{min-height:120px;resize:vertical}
#uxRep .uxRow{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
#uxRep .uxMsg{font-size:13px;min-height:18px;margin-top:8px;color:#ffd58a}
#uxRepLink{display:flex;align-items:center;gap:8px;margin:18px 10px 0;padding:8px 10px;border-radius:9px;font-size:13px;color:var(--soft);cursor:pointer;background:none;border:1px dashed var(--line);width:calc(100% - 20px)}
#uxRepLink:hover{color:var(--ink);border-style:solid}`;
  const IC = { set: '<path d="M12 15a3 3 0 100-6 3 3 0 000 6z"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    plan: '<path d="M12 2l3 6 6 .9-4.5 4.4 1 6.2L12 16.7 6.5 19.5l1-6.2L3 8.9 9 8z"/>', adm: '<path d="M12 2l8 4v6c0 5-3.5 9-8 10-4.5-1-8-5-8-10V6z"/>', rep: '<path d="M4 21V4h11l-1 4h6l-2 7H9l1-4H4"/>',
    home: '<path d="M3 11l9-8 9 8v10H5V11"/>', out: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>' };
  const svg = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  function style() { if (D.getElementById('uxCss')) return; const s = D.createElement('style'); s.id = 'uxCss'; s.textContent = CSS; D.head.appendChild(s) }
  /* ---------- 1. folding categories ---------- */
  let closed; try { closed = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch (e) { closed = new Set() }
  const keyOf = g => g.dataset.k || (g.dataset.k = ((g.querySelector('.grpT') || g).textContent || '').trim().toLowerCase());
  function groups() {
    const list = D.getElementById('navList'); if (!list) return [];
    return [...list.querySelectorAll('.grp')].map(g => { const items = []; let n = g.nextElementSibling; while (n && !n.classList.contains('grp')) { if (n.classList.contains('nav')) items.push(n); n = n.nextElementSibling } return [g, items] })
  }
  function paint(anim) {
    for (const [g, items] of groups()) {
      if (!g.querySelector('.grpT')) { const t = D.createElement('span'); t.className = 'grpT'; while (g.firstChild) t.appendChild(g.firstChild); g.appendChild(t); const n = D.createElement('span'); n.className = 'grpN'; g.appendChild(n);
        g.setAttribute('role', 'button'); g.tabIndex = 0; g.onclick = () => toggle(g); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(g) } } }
      const shut = closed.has(keyOf(g)); if (g.classList.contains('shut') !== shut) g.classList.toggle('shut', shut); if (g.getAttribute('aria-expanded') !== String(!shut)) g.setAttribute('aria-expanded', String(!shut));
      const gn = g.querySelector('.grpN'), want = shut ? String(items.length) : ''; if (gn.textContent !== want) gn.textContent = want;
      items.forEach((a, i) => { const hide = shut && !a.classList.contains('on'); const was = a.classList.contains('grpHide'); a.classList.toggle('grpHide', hide);
        if (anim === g && was && !hide) { a.classList.remove('grpIn'); void a.offsetWidth; a.style.animationDelay = (i * 25) + 'ms'; a.classList.add('grpIn') } })
    }
  }
  function toggle(g) { const k = keyOf(g); closed.has(k) ? closed.delete(k) : closed.add(k); try { localStorage.setItem(KEY, JSON.stringify([...closed])) } catch (e) { } paint(g) }
  /* ---------- 2. the account menu ---------- */
  const PLAN = { max: 'MAX', pro: 'PRO', trial: 'FREE TRIAL', free: 'FREE', none: '' };
  function menu() {
    const m = D.querySelector('#tsChip .tsChipMenu'); if (!m || m.classList.contains('ux')) return;
    const p = prof() || {}; const old = [...m.querySelectorAll('.tsChipItem')]; const front = old[0], out = old[1]; m.classList.add('ux'); m.textContent = '';
    const name = p.name || 'Explorer', plan = H.dataset.plan || 'free';
    const head = D.createElement('div'); head.className = 'uxHead';
    head.innerHTML = '<div class="uxAv">' + esc(name.trim().charAt(0).toUpperCase() || '★') + '</div><div class="uxWho"><b data-notr>' + esc(name) + '</b><span data-notr>' + esc(p.email || (p.via === 'local' ? T('On this device only') : '')) + '</span>' + (PLAN[plan] ? '<i class="uxPlan">' + esc(T(PLAN[plan])) + (p.admin ? ' · ADMIN' : '') + '</i>' : '') + '</div>';
    m.appendChild(head);
    const item = (ic, label, fn, cls) => { const b = D.createElement('button'); b.type = 'button'; b.className = 'tsChipItem' + (cls ? ' ' + cls : ''); b.innerHTML = svg(IC[ic]) + '<span>' + esc(T(label)) + '</span>'; b.onclick = e => { e.stopPropagation(); m.hidden = true; fn() }; m.appendChild(b); return b };
    item('set', 'Settings', () => { location.hash = '#prefs' });
    item('plan', plan === 'max' ? 'My plan' : 'Plans and pricing', () => { location.hash = '#pricing' });
    if (p.admin && p.via !== 'local') item('adm', 'Admin dashboard', () => { if (window.XV_ADMIN) window.XV_ADMIN.open() });
    item('rep', 'Report a problem', () => report());
    const sep = D.createElement('div'); sep.className = 'uxSep'; m.appendChild(sep);
    if (front) { front.innerHTML = svg(IC.home) + '<span>' + esc(front.textContent) + '</span>'; m.appendChild(front) }
    if (out) { out.innerHTML = svg(IC.out) + '<span>' + esc(out.textContent) + '</span>'; out.classList.add('uxOut'); m.appendChild(out) }
  }
  /* ---------- 3. report a problem ---------- */
  const KINDS = [['payment', 'I paid, but my plan did not change'], ['bug', 'Something is broken'], ['game', 'A problem in a game'], ['kiln', 'Kiln, the AI helper'], ['language', 'Language or translation'], ['lesson', 'A mistake in a lesson'], ['idea', 'An idea to make XorVathor better'], ['other', 'Something else']];
  function report(kind) {
    let r = D.getElementById('uxRep'); if (r) r.remove(); const p = prof() || {};
    r = D.createElement('div'); r.id = 'uxRep';
    r.innerHTML = '<form class="uxBox" role="dialog" aria-label="Report a problem"><h3>' + esc(T('Report a problem')) + '</h3><p class="uxS">' + esc(T('Tell us what happened. We read every report and fix what we can.')) + '</p>' +
      '<label>' + esc(T('What is it about?')) + '</label><select>' + KINDS.map(([k, l]) => '<option value="' + k + '"' + (k === kind ? ' selected' : '') + '>' + esc(T(l)) + '</option>').join('') + '</select>' +
      '<label>' + esc(T('What happened?')) + '</label><textarea maxlength="3000" required placeholder="' + esc(T('For example: I pressed Go Pro and paid, but the site still says Free.')) + '"></textarea>' +
      '<label>' + esc(T('Your email, so we can answer you (optional)')) + '</label><input type="email" maxlength="200" value="' + esc(p.email || '') + '">' +
      '<div class="uxMsg"></div><div class="uxRow"><button type="button" class="btn uxNo">' + esc(T('Cancel')) + '</button><button type="submit" class="btn pri">' + esc(T('Send report')) + '</button></div></form>';
    D.body.appendChild(r); const f = r.querySelector('form'), sel = f.querySelector('select'), ta = f.querySelector('textarea'), em = f.querySelector('input'), msg = f.querySelector('.uxMsg');
    const close = () => r.remove(); f.querySelector('.uxNo').onclick = close; r.addEventListener('click', e => { if (e.target === r) close() }); setTimeout(() => ta.focus(), 50);
    const hint = () => { if (sel.value === 'payment') msg.textContent = T('Please write the email you paid with, and roughly when you paid.'); else msg.textContent = '' }; sel.onchange = hint; hint();
    f.onsubmit = async e => { e.preventDefault(); const text = ta.value.trim(); if (text.length < 5) { msg.textContent = T('Please write a little more.'); return }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; msg.textContent = T('Sending…');
      try {
        const c = window.TESSERRA && await window.TESSERRA.sb(); if (!c) throw new Error('offline');
        let uid = null; try { const { data } = await c.auth.getSession(); uid = data && data.session && data.session.user && data.session.user.id || null } catch (x) { }
        const { error } = await c.from('reports').insert({ user_id: uid, email: em.value.trim() || null, kind: sel.value, message: text, page: (location.hash || '#home').slice(0, 200), plan: H.dataset.plan || '', agent: navigator.userAgent.slice(0, 400) });
        if (error) throw error;
        f.innerHTML = '<h3>' + esc(T('Thank you!')) + '</h3><p class="uxS">' + esc(T('Your report was sent. If you gave your email, we will answer you there.')) + '</p><div class="uxRow"><button type="button" class="btn pri">' + esc(T('Close')) + '</button></div>';
        f.querySelector('button').onclick = close
      } catch (x) { btn.disabled = false; msg.textContent = T(/too many/.test(String(x && x.message)) ? 'You sent several reports just now. Please wait a few minutes.' : 'It could not be sent. Check your internet and try again.') }
    }
  }
  function sideLink() {
    const side = D.getElementById('side'), list = D.getElementById('navList'); if (!side || !list || D.getElementById('uxRepLink')) return;
    const b = D.createElement('button'); b.type = 'button'; b.id = 'uxRepLink'; b.innerHTML = svg(IC.rep) + '<span>' + esc(T('Report a problem')) + '</span>'; b.onclick = () => report(); list.after(b)
  }
  function settingsRow() {
    const sec = D.getElementById('st-account'); if (!sec || D.getElementById('uxRepRow')) return;
    const r = D.createElement('div'); r.className = 'stRow'; r.id = 'uxRepRow';
    r.innerHTML = '<div class="stL"><b>' + esc(T('Report a problem')) + '</b><span>' + esc(T('A payment that did not work, a bug, a game, Kiln, or an idea')) + '</span></div><div class="stC"><button type="button" class="btn">' + esc(T('Report')) + '</button></div>';
    r.querySelector('button').onclick = () => report(); const adm = D.getElementById('admRow'); adm ? sec.insertBefore(r, adm) : sec.appendChild(r)
  }
  /* ---------- keep everything in place when the page redraws ---------- */
  let busy = false;
  function all() { if (busy) return; busy = true; try { style(); paint(); menu(); sideLink(); settingsRow() } catch (e) { console.warn(e) } busy = false }
  const mo = new MutationObserver(() => { if (!busy) requestAnimationFrame(all) });
  function start() { all(); const s = D.getElementById('side'); if (s) mo.observe(s, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); const p = D.getElementById('p-prefs'); if (p) mo.observe(p, { childList: true, subtree: true }) }
  addEventListener('hashchange', () => setTimeout(all, 50));
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
  window.XV_REPORT = report;
})();
