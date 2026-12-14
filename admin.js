/* XorVathor site tools: applies the owner's site settings for every visitor, records signed-in activity,
   and gives admin accounts a 'Switch my plan' row in Settings. The owner dashboard is not part of the website. */
(function () {
  'use strict';
  const D = document;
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
    if (m.on && !adm) {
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
  function pageView() { const id = location.hash.replace('#', '') || 'home'; if (!/^[a-z0-9-]{1,60}$/i.test(id)) return; /* only page names: never sign-in tokens or other data after # */ if (id === lastPage) return; lastPage = id; log('page', id) }
  addEventListener('hashchange', pageView);
  D.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    const go = t.closest('.xgGo'); if (go) { const r = go.closest('[data-xg]'); log('game', (r && r.dataset.xg) || location.hash.slice(1)) }
    const buy = t.closest('a[href*="buy.polar.sh"]'); if (buy) log('buy', 'opened checkout on ' + (location.hash.slice(1) || 'home'))
  }, true);
  D.addEventListener('submit', e => { const f = e.target; if (!f) return; if (f.id === 'aiForm') log('kiln', 'asked Kiln a question'); if (f.getAttribute && f.getAttribute('aria-label') === 'Report a problem') log('report', 'sent a report') }, true);
  setInterval(flush, 15000); addEventListener('pagehide', flush); D.addEventListener('visibilitychange', () => { if (D.hidden) flush() });
  function signinMark() { if (!signedIn()) return; let k = ''; try { k = sessionStorage.getItem('xv-act-in') } catch (e) { } const em = prof().email; if (k === em) return; try { sessionStorage.setItem('xv-act-in', em) } catch (e) { } log('signin', 'opened the site signed in'); pageView() }

  /* ================= Settings › Account rows ================= */
  function row() {
    const sec = D.getElementById('st-account'); if (!sec) return; let r = D.getElementById('admRow');
    if (!isAdmin()) { if (r) r.remove(); return }
    if (!D.getElementById('admCss')) { const st = D.createElement('style'); st.id = 'admCss'; st.textContent = '#admRow .admSeg{display:inline-flex;gap:4px;flex-wrap:wrap}#admRow .admSeg button.on{outline:2px solid var(--acc)}'; D.head.appendChild(st) }
    if (r) return; let v = ''; try { v = localStorage.getItem('xv-admin-view') || 'max' } catch (e) { v = 'max' }
    r = D.createElement('div'); r.id = 'admRow';
    r.innerHTML = (isOwner() ? '<div class="stRow"><div class="stL"><b>Switch my plan</b><span>Only on your account. See the whole site as Normal, Pro or Max.</span></div><div class="stC"><span class="admSeg">' +
      ['free', 'pro', 'max'].map(p => '<button type="button" class="btn' + (p === v ? ' on' : '') + '" data-v="' + p + '">' + { max: 'Max', pro: 'Pro', free: 'Normal' }[p] + '</button>').join('') + '</span></div></div>' : '') ;
    sec.appendChild(r);
    r.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { try { localStorage.setItem('xv-admin-view', b.dataset.v) } catch (e) { } location.reload() })
  }

  function onHash() { guard() }
  addEventListener('hashchange', onHash);
  let wasAdmin = null, wasIn = null;
  const tick = () => { try { row() } catch (e) { }
    const a = isAdmin(); if (a !== wasAdmin) { wasAdmin = a; applySite(SITE) }
    const i = signedIn(); if (i !== wasIn) { wasIn = i; if (i) signinMark() } };
  new MutationObserver(tick).observe(D.documentElement, { attributes: true, attributeFilter: ['data-plan'] });
  addEventListener('hashchange', () => setTimeout(tick, 60));
  function start() { applySite(SITE); loadSite(); tick(); onHash(); setTimeout(tick, 1500); setTimeout(tick, 5000) }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', () => setTimeout(start, 200)); else setTimeout(start, 200);
  window.XV_ADMIN = { applySite };
})();
