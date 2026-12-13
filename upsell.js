/* XorVathor: why go Pro, and then Max.
   · Free trial: a golden pill shows the time left of the Pro trial, with "Keep Pro".
   · "Preview Max for 60 seconds": anyone can see the whole site in the Max Infinity design for a minute (games stay locked).
     Buttons: on Max lock screens, on the Max card of the pricing page, and in the account menu. */
(function () {
  'use strict';
  const D = document, H = D.documentElement, PK = 'xv-maxpeek', SECS = 60;
  const prof = () => { try { return window.TESSERRA && window.TESSERRA.profile() } catch (e) { return null } };
  const peekEnd = () => { try { return +sessionStorage.getItem(PK) || 0 } catch (e) { return 0 } };
  const CSS = `
#upPill{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:4000;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:999px;font:600 13px Inter,sans-serif;color:#241405;
 background:linear-gradient(135deg,#ffe3a1,#f3c164 45%,#e0954a);box-shadow:0 10px 30px rgba(243,160,70,.45),0 0 0 1px rgba(255,240,200,.6) inset;animation:upIn .5s ease both}
#upPill a,#upPeek a{border-radius:999px;padding:6px 12px;font-weight:800;text-decoration:none;white-space:nowrap}
#upPill a{background:#241405;color:#ffe3a1}#upPill button,#upPeek button{background:none;border:0;cursor:pointer;font-size:16px;line-height:1;padding:4px 6px;color:inherit;opacity:.7}
@keyframes upIn{from{opacity:0;transform:translate(-50%,20px)}to{opacity:1;transform:translateX(-50%)}}
#upPeek{position:fixed;left:50%;top:72px;transform:translateX(-50%);z-index:4000;display:flex;align-items:center;gap:14px;padding:8px 8px 8px 10px;border-radius:999px;font:600 13.5px Inter,sans-serif;color:#eef0ff;
 background:linear-gradient(rgba(10,7,28,.88),rgba(10,7,28,.88)) padding-box,conic-gradient(from var(--pdA,0deg),#7ff3ff,#a98bff,#ff8de1,#ffe58a,#7ff3ff) border-box;border:1.5px solid transparent;backdrop-filter:blur(14px);
 box-shadow:0 12px 40px rgba(0,0,0,.5),0 0 40px rgba(150,120,255,.35);animation:pdSpin 5s linear infinite,upIn2 .45s cubic-bezier(.2,.9,.3,1.3) both}
#upPeek .upRing{position:relative;width:38px;height:38px;flex:none}#upPeek .upRing svg{position:absolute;inset:0;transform:rotate(-90deg)}#upPeek .upRing circle{fill:none;stroke-width:3}
#upPeek .upRing .bg{stroke:rgba(255,255,255,.12)}#upPeek .upRing .fg{stroke:url(#upGrad);stroke-linecap:round;transition:stroke-dashoffset 1s linear}
#upPeek .upRing b{position:absolute;inset:0;display:grid;place-items:center;font:800 17px Unbounded,Inter,sans-serif;background:linear-gradient(90deg,#7ff3ff,#ff8de1);-webkit-background-clip:text;background-clip:text;color:transparent;animation:upPulse 2s ease-in-out infinite}
@keyframes upPulse{50%{transform:scale(1.15)}}
#upPeek .upTx{display:flex;flex-direction:column;line-height:1.25}#upPeek .upTx small{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#a9a6e8}#upPeek .upTx span{font-size:14px}#upPeek .upT{font-variant-numeric:tabular-nums;color:#9fe9ff}
#upPeek a{padding:9px 16px;border-radius:999px;font-weight:800;text-decoration:none;color:#0a0420;background:linear-gradient(90deg,#7ff3ff,#a98bff,#ff8de1,#ffe58a,#7ff3ff);background-size:300% 100%;animation:pdHolo 4s linear infinite;box-shadow:0 0 18px rgba(169,139,255,.55)}
#upPeek button{color:#cfcbe6}
@keyframes upIn2{from{opacity:0;transform:translate(-50%,-14px)}to{opacity:1;transform:translateX(-50%)}}
.upPeekBtn{display:inline-flex;align-items:center;gap:6px;margin-top:10px;border-radius:999px!important;border:1px solid rgba(169,139,255,.6)!important;background:linear-gradient(90deg,rgba(127,243,255,.15),rgba(169,139,255,.2),rgba(255,141,225,.15))!important;color:inherit!important;cursor:pointer;padding:8px 16px;font:600 13.5px Inter,sans-serif}
.upPeekBtn:hover{box-shadow:0 0 20px rgba(169,139,255,.45)}
/* Max lock screens become a Max showcase */
.tsLockBox.tsLockMax{position:relative;overflow:hidden;border:1px solid transparent!important;color:#eef0ff!important;
 background:linear-gradient(rgba(8,6,24,.9),rgba(8,6,24,.9)) padding-box,conic-gradient(from var(--pdA,0deg),#7ff3ff,#a98bff,#ff8de1,#ffe58a,#7ff3ff) border-box!important;animation:pdSpin 8s linear infinite;box-shadow:0 20px 60px rgba(0,0,0,.5),0 0 60px rgba(150,120,255,.25)!important}
.tsLockBox.tsLockMax .tsH2{background:linear-gradient(90deg,#7ff3ff,#a98bff,#ff8de1,#ffe58a,#7ff3ff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent!important;animation:pdHolo 6s linear infinite}
.tsLockBox.tsLockMax .tsLockIc{display:inline-block;animation:upSpin 6s linear infinite;filter:drop-shadow(0 0 12px rgba(169,139,255,.9))}
.tsLockBox.tsLockMax .tsP{color:#c9caf0!important}
@keyframes upSpin{to{transform:rotateY(360deg)}}`;
  function style() { if (D.getElementById('upCss')) return; const s = D.createElement('style'); s.id = 'upCss'; s.textContent = CSS; D.head.appendChild(s) }
  /* ---------- the Max preview ---------- */
  function peek() {
    try { sessionStorage.setItem(PK, String(Date.now() + SECS * 1000)) } catch (e) { }
    if (window.XV_DESIGN) window.XV_DESIGN.apply(); bar(); try { (D.getElementById('main') || window).scrollTo({ top: 0, behavior: 'smooth' }) } catch (e) { }
  }
  function stopPeek() { try { sessionStorage.removeItem(PK) } catch (e) { } if (window.XV_DESIGN) window.XV_DESIGN.apply(); bar() }
  function bar() {
    let b = D.getElementById('upPeek'); const left = Math.ceil((peekEnd() - Date.now()) / 1000);
    if (H.dataset.plan === 'max' || left <= 0) { if (b) { b.remove(); if (left <= 0 && peekEnd()) { try { sessionStorage.removeItem(PK) } catch (e) { } if (window.XV_DESIGN) window.XV_DESIGN.apply() } } return }
    if (!b) { b = D.createElement('div'); b.id = 'upPeek'; b.innerHTML = '<div class="upRing"><svg viewBox="0 0 38 38"><defs><linearGradient id="upGrad" x1="0" x2="1"><stop offset="0" stop-color="#7ff3ff"/><stop offset=".5" stop-color="#a98bff"/><stop offset="1" stop-color="#ff8de1"/></linearGradient></defs><circle class="bg" cx="19" cy="19" r="16"/><circle class="fg" cx="19" cy="19" r="16" stroke-dasharray="100.5" stroke-dashoffset="0"/></svg><b>∞</b></div><div class="upTx"><small>Max preview</small><span>The whole site in Max · <b class="upT"></b> left</span></div><a href="#pricing">Go Max ∞</a><button type="button" aria-label="End the preview">✕</button>'; D.body.appendChild(b); b.querySelector('button').onclick = stopPeek; b.querySelector('a').onclick = () => setTimeout(stopPeek, 50) }
    b.querySelector('.upT').textContent = '0:' + String(left).padStart(2, '0'); b.querySelector('.fg').setAttribute('stroke-dashoffset', String(100.5 * (1 - left / SECS)))
  }
  const peekBtn = label => { const b = D.createElement('button'); b.type = 'button'; b.className = 'upPeekBtn'; b.textContent = '✦ ' + (label || 'Preview Max for 60 seconds'); b.onclick = e => { e.preventDefault(); e.stopPropagation(); peek() }; return b };
  /* ---------- the trial pill ---------- */
  function pill() {
    let p = D.getElementById('upPill'); const pr = prof(); let hide = false; try { hide = sessionStorage.getItem('xv-uppill') === '1' } catch (e) { }
    if (H.dataset.plan !== 'trial' || !pr || hide || location.hash === '#pricing') { if (p) p.remove(); return }
    const start = Date.parse(pr.since || '') || pr.t || Date.now(), ms = start + 2 * 864e5 - Date.now(); if (ms <= 0) { if (p) p.remove(); return }
    const h = Math.floor(ms / 36e5), d = Math.floor(h / 24), txt = d ? d + ' day ' + (h % 24) + ' h' : h ? h + ' h ' + Math.floor(ms / 6e4) % 60 + ' min' : Math.floor(ms / 6e4) + ' min';
    if (!p) { p = D.createElement('div'); p.id = 'upPill'; p.innerHTML = '<span>✨ Pro free trial · <b class="upL"></b> left</span><a href="#pricing">Keep Pro</a><button type="button" aria-label="Hide">✕</button>'; D.body.appendChild(p);
      p.querySelector('button').onclick = () => { try { sessionStorage.setItem('xv-uppill', '1') } catch (e) { } p.remove() } }
    p.querySelector('.upL').textContent = txt
  }
  /* ---------- buttons where people meet Max ---------- */
  function buttons() {
    const notMax = H.dataset.plan !== 'max';
    D.querySelectorAll('.tsLockBox.tsLockMax').forEach(l => { if (notMax && !l.querySelector('.upPeekBtn')) l.appendChild(peekBtn());
      if (notMax && location.hash === '#craft' && Date.now() < Date.UTC(2026, 11, 22, 19, 59, 59) && !l.querySelector('.upCraft')) { const a = D.createElement('a'); a.className = 'btn pri upCraft'; a.href = '#pricing'; a.textContent = '🧱 Or get XorCraft on its own: $6.99, yours forever'; a.style.marginTop = '10px'; a.onclick = () => setTimeout(() => { const c = D.getElementById('prCraft'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, 400); l.appendChild(a) } });
    const mc = D.querySelector('.prMaxBtn'), card = mc && mc.closest('.prPlan');
    if (card && notMax && !card.querySelector('.upPeekBtn')) { const b = peekBtn('Preview the Max look'); b.style.alignSelf = 'center'; mc.after(b) }
    if (!notMax) D.querySelectorAll('.upPeekBtn').forEach(b => b.remove());
    const m = D.querySelector('#tsChip .tsChipMenu.ux');
    if (m && notMax && !m.querySelector('.upMenuPeek')) { const sep = m.querySelector('.uxSep'); const it = D.createElement('button'); it.type = 'button'; it.className = 'tsChipItem upMenuPeek';
      it.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 12c0-2 1.5-3.5 3.5-3.5S13 12 14.5 12s3.5-1.5 3.5-3.5M6 12c0 2 1.5 3.5 3.5 3.5S13 12 14.5 12s3.5 1.5 3.5 3.5"/></svg><span>Preview Max for 60 seconds</span>';
      it.onclick = e => { e.stopPropagation(); m.hidden = true; peek() }; if (sep) m.insertBefore(it, sep); else m.appendChild(it) }
  }
  function tick() { try { style(); bar(); pill(); buttons() } catch (e) { console.warn(e) } }
  setInterval(tick, 1000); addEventListener('hashchange', () => setTimeout(tick, 80));
  new MutationObserver(() => requestAnimationFrame(buttons)).observe(D.documentElement, { attributes: true, attributeFilter: ['data-plan'] });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', tick); else tick();
  window.XV_PEEK = peek;
})();
