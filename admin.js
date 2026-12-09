/* XorVathor admin tools. Shown only to accounts in public.admins (the server checks again on every request).
   Settings › Account gets: "View the site as" (Max, Pro, Trial, Free) and "Admin dashboard" (users, plans, give a plan). */
(function () {
  'use strict';
  const D = document, API = 'https://btgdzgkznhlmjuqndnsd.supabase.co/functions/v1/admin-api';
  const prof = () => { try { return window.TESSERRA && window.TESSERRA.profile() } catch (e) { return null } };
  const isAdmin = () => { const p = prof(); return !!(p && p.admin && p.via !== 'local') };
  const OWNER = 'shihab.alabri@icloud.com';
  const isOwner = () => { const p = prof(); return isAdmin() && String(p.email || '').toLowerCase() === OWNER };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const day = t => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  async function call(body) {
    const c = await window.TESSERRA.sb(); const { data } = await c.auth.getSession(); const tok = data && data.session && data.session.access_token;
    if (!tok) throw new Error('Sign in first');
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.code === 'forbidden' ? 'This account is not an admin.' : d.code === 'nouser' ? 'No account has that email.' : 'Something went wrong (' + (d.code || r.status) + ').'); return d
  }
  const css = `#admRow .admSeg{display:inline-flex;gap:4px;flex-wrap:wrap}#admRow .admSeg button.on{outline:2px solid var(--acc)}
#admDlg{position:fixed;inset:0;z-index:20000;display:grid;place-items:center;background:rgba(0,0,0,.6);backdrop-filter:blur(6px)}
#admDlg .admBox{width:min(980px,94vw);max-height:88vh;overflow:auto;background:#121019;color:#eeeaf8;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:22px 24px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
#admDlg h2{margin:0 0 4px;color:#fff}#admDlg .admX{float:right}#admDlg .admT{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:16px 0}
#admDlg .admT div{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:10px 12px}#admDlg .admT b{display:block;font-size:22px;color:#fff}#admDlg .admT span{font-size:12px;opacity:.75}
#admDlg table{width:100%;border-collapse:collapse;font-size:13px}#admDlg th,#admDlg td{text-align:left;padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.08);white-space:nowrap}#admDlg th{opacity:.7;font-weight:600}
#admDlg .pl{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700}#admDlg .pl.max{background:#a98bff;color:#120a2a}#admDlg .pl.pro{background:#f3c164;color:#241405}#admDlg .pl.trial{background:#5ec2ff;color:#04202e}#admDlg .pl.free{background:rgba(255,255,255,.14)}
#admDlg form{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 18px}#admDlg input,#admDlg select{background:#0b0a10;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:7px 10px}
#admDlg .admMsg{min-height:20px;font-size:13px;color:#ffd58a}
#admDlg .admRep{display:grid;gap:8px;max-height:340px;overflow:auto}#admDlg .admR{border:1px solid rgba(255,255,255,.12);border-left:3px solid #ff8a6b;border-radius:10px;padding:8px 12px;background:rgba(255,255,255,.03)}#admDlg .admR.done{border-left-color:#5ee38a;opacity:.6}
#admDlg .admRH{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px}#admDlg .admRH span{opacity:.7;font-size:12px}#admDlg .admSt{margin-left:auto;display:flex;gap:4px}#admDlg .admSt .btn{padding:2px 8px;font-size:12px}#admDlg .admSt .btn.on{outline:2px solid #a98bff}#admDlg .admR p{margin:6px 0 0;white-space:pre-wrap;font-size:13.5px}`;
  function dialog() {
    let dl = D.getElementById('admDlg'); if (dl) dl.remove();
    dl = D.createElement('div'); dl.id = 'admDlg'; dl.innerHTML = '<div class="admBox" role="dialog" aria-label="Admin dashboard"><button class="btn admX" type="button">Close</button><h2>Admin dashboard</h2><p style="opacity:.75;margin:0">Everyone who has an account on XorVathor, and their plan.</p><div class="admT"></div>' +
      '<h3 style="margin:6px 0 0">Give a plan</h3><form><input type="email" required placeholder="their account email" size="28"><select><option value="max">Max</option><option value="pro">Pro</option><option value="free">Free (take it away)</option></select><button class="btn pri" type="submit">Save</button></form><div class="admMsg"></div>' +
      '<h3 style="margin:18px 0 6px">Reports</h3><div class="admRep">Loading…</div><h3 style="margin:18px 0 6px">Accounts</h3><table><thead><tr><th>Email</th><th>Plan</th><th>Until</th><th>Joined</th><th>Last sign-in</th><th>Kiln today</th></tr></thead><tbody><tr><td colspan="6">Loading…</td></tr></tbody></table></div>';
    D.body.appendChild(dl);
    const close = () => dl.remove(); dl.querySelector('.admX').onclick = close; dl.addEventListener('click', e => { if (e.target === dl) close() });
    const msg = t => { dl.querySelector('.admMsg').textContent = t };
    const load = () => call({}).then(d => {
      const T = d.totals; dl.querySelector('.admT').innerHTML = [['Accounts', T.users], ['Max', T.max], ['Pro', T.pro], ['On trial', T.trial], ['Free', T.free], ['Open reports', T.openReports || 0], ['Kiln questions today', T.kilnToday], ['Game scores today', T.gamesToday]].map(([a, b]) => '<div><b>' + esc(b) + '</b><span>' + esc(a) + '</span></div>').join('');
      dl.querySelector('tbody').innerHTML = d.users.map(u => '<tr><td>' + esc(u.email) + (u.admin ? ' <span class="pl max">ADMIN</span>' : '') + '</td><td><span class="pl ' + esc(u.plan) + '">' + esc(u.plan.toUpperCase()) + '</span>' + (u.paid ? ' 💳' : '') + (u.ending ? ' (ending)' : '') + '</td><td>' + (u.until ? day(u.until) : u.plan === 'pro' || u.plan === 'max' ? 'no end' : '—') + '</td><td>' + day(u.joined) + '</td><td>' + day(u.last) + '</td><td>' + esc(u.kiln) + '</td></tr>').join('') || '<tr><td colspan="6">No accounts yet.</td></tr>'
    }, e => { dl.querySelector('tbody').innerHTML = '<tr><td colspan="6">' + esc(e.message) + '</td></tr>' });
    const KIND = { payment: '💳 Payment', bug: '🐞 Bug', game: '🎮 Game', kiln: '✨ Kiln', language: '🌐 Language', lesson: '📘 Lesson', idea: '💡 Idea', other: '• Other' };
    const reps = () => call({ action: 'reports' }).then(d => {
      const box = dl.querySelector('.admRep'); const list = d.reports || [];
      if (!list.length) { box.textContent = 'No reports yet.'; return }
      box.innerHTML = list.map(r => '<div class="admR' + (r.status !== 'open' ? ' done' : '') + '"><div class="admRH"><b>' + esc(KIND[r.kind] || r.kind) + '</b> <span>' + esc(new Date(r.created_at).toLocaleString()) + ' · ' + esc(r.email || 'no email') + ' · ' + esc(r.plan || '') + ' · ' + esc(r.page || '') + '</span>' +
        '<span class="admSt">' + ['open', 'fixed', 'closed'].map(st => '<button type="button" class="btn' + (st === r.status ? ' on' : '') + '" data-id="' + r.id + '" data-st="' + st + '">' + { open: 'Open', fixed: 'Fixed', closed: 'Closed' }[st] + '</button>').join('') + '</span></div><p>' + esc(r.message) + '</p></div>').join('');
      box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => call({ action: 'report-status', id: b.dataset.id, status: b.dataset.st }).then(() => { reps(); load() }, x => msg(x.message)))
    }, e => { dl.querySelector('.admRep').textContent = e.message });
    reps();
    dl.querySelector('form').onsubmit = e => { e.preventDefault(); const em = dl.querySelector('input').value.trim(), pl = dl.querySelector('select').value; msg('Saving…');
      call({ action: 'set', email: em, plan: pl }).then(() => { msg('Done: ' + em + ' is now ' + pl.toUpperCase() + '. It shows when they next open the site.'); load() }, x => msg(x.message)) };
    load()
  }
  function row() {
    const sec = D.getElementById('st-account'); if (!sec) return; let r = D.getElementById('admRow');
    if (!isAdmin()) { if (r) r.remove(); return }
    if (!D.getElementById('admCss')) { const st = D.createElement('style'); st.id = 'admCss'; st.textContent = css; D.head.appendChild(st) }
    if (r) return; let v = ''; try { v = localStorage.getItem('xv-admin-view') || 'max' } catch (e) { v = 'max' }
    r = D.createElement('div'); r.id = 'admRow';
    r.innerHTML = (isOwner() ? '<div class="stRow"><div class="stL"><b>Switch my plan</b><span>Only on your account. See the whole site as Normal, Pro or Max.</span></div><div class="stC"><span class="admSeg">' +
      ['free', 'pro', 'max'].map(p => '<button type="button" class="btn' + (p === v ? ' on' : '') + '" data-v="' + p + '">' + { max: 'Max', pro: 'Pro', free: 'Normal' }[p] + '</button>').join('') + '</span></div></div>' : '') +
      '<div class="stRow"><div class="stL"><b>Admin dashboard</b><span>Accounts, plans, Kiln use, and giving someone a plan</span></div><div class="stC"><button type="button" class="btn pri" id="admOpen">Open</button></div></div>';
    sec.appendChild(r);
    r.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { try { localStorage.setItem('xv-admin-view', b.dataset.v) } catch (e) { } location.reload() });
    r.querySelector('#admOpen').onclick = dialog
  }
  const tick = () => { try { row() } catch (e) { } };
  addEventListener('hashchange', () => setTimeout(tick, 60)); new MutationObserver(tick).observe(D.documentElement, { attributes: true, attributeFilter: ['data-plan'] });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', () => setTimeout(tick, 300)); else setTimeout(tick, 300);
  window.XV_ADMIN = { open: () => isAdmin() && dialog() };
})();
