/* XorVathor bans. The owner bans an account from the owner app (for some minutes, hours, days... or forever).
   The server already blocks a banned account: it cannot sign in, ask Kiln or save scores.
   This file shows the banned person a clear screen: the reason, a live countdown, and a box to ask the owner to unban them.
   The ban is also remembered on this device, so signing out does not hide the screen until the ban ends. */
(function () {
  'use strict';
  const D = document, KEY = 'xv-ban';
  const TS = () => window.TESSERRA;
  const prof = () => { try { return TS() && TS().profile() } catch (e) { return null } };
  const signedIn = () => { const p = prof(); return !!(p && p.via !== 'local' && p.email) };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = s => { try { return typeof window.tr === 'function' ? window.tr(s) : s } catch (e) { return s } };
  let cur = null, tick = 0;

  const saved = () => { try { const b = JSON.parse(localStorage.getItem(KEY) || 'null'); return b && (b.forever || Date.parse(b.until) > Date.now()) ? b : null } catch (e) { return null } };
  const keep = b => { try { b ? localStorage.setItem(KEY, JSON.stringify(b)) : localStorage.removeItem(KEY) } catch (e) { } };

  function left(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    const p = []; if (d) p.push(d + ' ' + tr(d === 1 ? 'day' : 'days')); if (d || h) p.push(h + ' h'); if (d < 7) p.push(m + ' min'); if (!d) p.push(x + ' s');
    return p.join(' ');
  }
  function css() {
    if (D.getElementById('xvBanCss')) return;
    const st = D.createElement('style'); st.id = 'xvBanCss';
    st.textContent = '#xvBan{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(circle at 50% 20%,#2a0d18,#07050c 70%);color:#ece9f6;font-family:inherit;overflow:auto}' +
      '#xvBan .bx{width:min(520px,100%);background:rgba(20,14,30,.92);border:1px solid rgba(255,107,125,.35);border-radius:20px;padding:28px 24px;box-shadow:0 30px 80px rgba(0,0,0,.6);text-align:center}' +
      '#xvBan .ic{width:64px;height:64px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:rgba(255,107,125,.14);font-size:32px}' +
      '#xvBan h2{margin:0 0 6px;font-size:24px;color:#fff}#xvBan .sub{margin:0 0 16px;color:#b9b3cc;font-size:14.5px;line-height:1.5}' +
      '#xvBan .why{margin:0 0 16px;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.05);text-align:left;font-size:14.5px}#xvBan .why b{display:block;color:#ff9aa7;font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px}' +
      '#xvBan .cd{font-size:30px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums;margin:4px 0}#xvBan .end{color:#9d97b5;font-size:13px;margin-bottom:18px}' +
      '#xvBan textarea{width:100%;min-height:80px;box-sizing:border-box;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.3);color:#fff;padding:10px 12px;font:inherit;font-size:14px;resize:vertical;user-select:text;-webkit-user-select:text}' +
      '#xvBan .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px}#xvBan button{border:0;border-radius:11px;padding:10px 16px;font:inherit;font-weight:700;cursor:pointer}' +
      '#xvBan .pri{background:#ff6b7d;color:#1a0710}#xvBan .gh{background:rgba(255,255,255,.08);color:#ece9f6}#xvBan .ok{color:#7fe0a5;font-size:13.5px;margin-top:10px;min-height:1em}' +
      '#xvBan details{margin-top:16px;text-align:left}#xvBan summary{cursor:pointer;color:#b9b3cc;font-size:14px}';
    D.head.appendChild(st);
  }
  function show(b) {
    cur = b; keep(b); css();
    let o = D.getElementById('xvBan');
    if (!o) { o = D.createElement('div'); o.id = 'xvBan'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true'); D.body.appendChild(o) }
    const p = prof(), email = (p && p.email) || b.email || '';
    o.innerHTML = '<div class="bx"><div class="ic">⛔</div><h2>' + esc(tr('Your account is banned')) + '</h2>' +
      '<p class="sub">' + esc(tr('The XorVathor team has blocked this account. While the ban lasts you cannot use XorVathor with it.')) + '</p>' +
      (b.reason ? '<div class="why"><b>' + esc(tr('Reason')) + '</b>' + esc(b.reason) + '</div>' : '') +
      (b.forever ? '<div class="cd">' + esc(tr('This ban does not end')) + '</div><div class="end">' + esc(tr('Only the XorVathor team can lift it.')) + '</div>'
        : '<div class="end">' + esc(tr('The ban ends in')) + '</div><div class="cd" id="xvBanCd"></div><div class="end">' + esc(new Date(b.until).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) + '</div>') +
      '<details><summary>' + esc(tr('Think this is a mistake? Ask to be unbanned')) + '</summary><textarea id="xvBanMsg" maxlength="1500" placeholder="' + esc(tr('Tell the team why you should be unbanned.')) + '"></textarea>' +
      '<div class="row"><button class="pri" id="xvBanSend">' + esc(tr('Send')) + '</button></div><div class="ok" id="xvBanOk"></div></details>' +
      '<div class="row">' + (signedIn() ? '<button class="gh" id="xvBanOut">' + esc(tr('Sign out')) + '</button>' : '<button class="gh" id="xvBanIn">' + esc(tr('I was unbanned: sign in')) + '</button>') + '</div></div>';
    D.documentElement.style.overflow = 'hidden';
    const out = o.querySelector('#xvBanOut'); if (out) out.onclick = async () => { try { await TS().signOut() } catch (e) { } setTimeout(check, 400) };
    /* signing in again is how an unbanned person clears the ban this device remembers (a still-banned account cannot sign in) */
    const inn = o.querySelector('#xvBanIn'); if (inn) inn.onclick = () => { clearInterval(tick); cur = null; o.remove(); D.documentElement.style.overflow = ''; try { TS().signIn() } catch (e) { } };
    o.querySelector('#xvBanSend').onclick = async () => {
      const t = o.querySelector('#xvBanMsg').value.trim(), ok = o.querySelector('#xvBanOk');
      if (t.length < 5) { ok.style.color = '#ff9aa7'; ok.textContent = tr('Write a few words first.'); return }
      try {
        const c = await TS().sb(); const { error } = await c.from('reports').insert({ kind: 'other', message: '[Unban request] ' + t, email: email || null, page: 'ban screen', plan: 'banned', status: 'open', user_id: null });
        if (error) throw error; ok.style.color = ''; ok.textContent = tr('Sent. The team will read it.'); o.querySelector('#xvBanSend').disabled = true;
      } catch (e) { ok.style.color = '#ff9aa7'; ok.textContent = tr('Could not send. Check your internet and try again.') }
    };
    clearInterval(tick); tick = setInterval(step, 1000); step();
  }
  function hide() { cur = null; keep(null); clearInterval(tick); const o = D.getElementById('xvBan'); if (o) o.remove(); D.documentElement.style.overflow = '' }
  function step() {
    if (!cur || cur.forever) return; const ms = Date.parse(cur.until) - Date.now();
    if (ms <= 0) { hide(); location.reload(); return }
    const e = D.getElementById('xvBanCd'); if (e) e.textContent = left(ms);
  }
  /* ask the server whether the signed-in account is banned right now */
  async function check() {
    if (!signedIn()) { const b = saved(); if (b) { if (!cur) show(b) } else if (cur) hide(); return }
    try {
      const c = await TS().sb(); if (!c) return; const { data: se } = await c.auth.getSession(); if (!se || !se.session) { const b = saved(); if (b && !cur) show(b); return }
      const { data, error } = await c.rpc('my_ban'); if (error) return;
      const r = Array.isArray(data) ? data[0] : data;
      if (r && r.banned) show({ forever: !!r.forever, until: r.until, reason: r.reason || '', email: prof().email });
      else if (cur || saved()) hide();
    } catch (e) { }
  }
  window.XV_BAN = { check, show, hide };
  const start = () => { if (!TS()) { setTimeout(start, 300); return } check(); setInterval(check, 20000) };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
  addEventListener('focus', () => { if (TS()) check() });
})();
