/* XorVathor pricing: the launch offer, the Monthly / Yearly switch, and which checkout link each button opens.
   The offer is real and the same for everyone: the Polar code LAUNCH70 (70% off the first month of Pro or Max monthly)
   stops working at END, and the countdown counts to that same moment. After it, the banner and the offer prices disappear. */
(function () {
  'use strict';
  const D = document, END = Date.UTC(2026, 11, 20, 19, 59, 59), CRAFT_END = Date.UTC(2026, 11, 22, 19, 59, 59), CODE = 'LAUNCH70', KEY = 'xv-price-period';
  /* the yearly launch codes (Polar): Pro yearly first year $11.99, Max yearly first year $59.99, until END */
  const YEAR_CODE = { pro: 'YEARPRO80', max: 'YEARMAX50' };
  let per = 'month'; try { if (localStorage.getItem(KEY) === 'year') per = 'year' } catch (e) { }
  const live = () => Date.now() < END;
  window.XV_PRICE = {
    base: b => (per === 'year' ? b.dataset.year : b.dataset.month) || b.dataset.base || b.getAttribute('href'),
    extra: b => { if (!live() || b.dataset.plan === 'craft') return ''; if (per === 'month') return b.dataset.month ? 'discount_code=' + CODE : ''; return YEAR_CODE[b.dataset.plan] ? 'discount_code=' + YEAR_CODE[b.dataset.plan] : '' },
    period: () => per, offer: live
  };
  const CSS = `.prOffer{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:18px;margin:6px 0 18px;padding:16px 20px;border-radius:18px;
 background:linear-gradient(120deg,rgba(255,122,61,.22),rgba(169,139,255,.22));border:1px solid rgba(255,170,90,.55);box-shadow:0 10px 40px rgba(255,120,60,.15)}
.prOfferT b{display:block;font-size:12px;letter-spacing:.14em;color:#ffb36b}.prOfferT span{font-size:18px}.prOfferT span b{display:inline;font-size:18px;letter-spacing:0;color:inherit}
.prOfferC{text-align:center}.prOfferC>span{font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.75}
.prClock{display:flex;gap:6px;margin-top:4px}.prClock i{font-style:normal;display:flex;flex-direction:column;align-items:center;min-width:52px;padding:6px 4px;border-radius:10px;background:rgba(0,0,0,.35);font-size:10px;opacity:.95}.prClock b{font:800 22px/1.1 "JetBrains Mono",monospace;font-variant-numeric:tabular-nums}
@media (max-width:760px){.prOffer{grid-template-columns:1fr}.prOfferC{text-align:left}}
.prToggle{display:inline-flex;gap:4px;padding:4px;margin:0 0 18px;border-radius:999px;border:1px solid var(--line);background:rgba(127,127,127,.1)}
.prToggle button{border:0;background:none;color:inherit;font:600 14px Inter,sans-serif;padding:8px 18px;border-radius:999px;cursor:pointer}.prToggle button.on{background:var(--acc);color:var(--accink,#111)}
.prToggle em{font-style:normal;font-size:11.5px;font-weight:800;margin-left:6px;padding:2px 7px;border-radius:999px;background:#5ee38a;color:#06210f}
#prPlans .prY{display:none}#prPlans.nooffer .prYo,#prPlans:not(.nooffer) .prYn{display:none!important}.prToggle .prSaveN{display:none}.prToggle.nooffer .prSaveO{display:none}.prToggle.nooffer .prSaveN{display:inline}
.prCraft{display:grid;grid-template-columns:auto 1fr auto;gap:20px;align-items:center;margin:0 0 22px;border:1px solid rgba(120,220,140,.5)!important}.prCraft[hidden]{display:none}.prCraftArt{font-size:54px;line-height:1;filter:drop-shadow(0 6px 18px rgba(80,220,120,.45))}.prCraftBuy{display:flex;flex-direction:column;gap:6px;min-width:240px}.prBadgeCraft{background:linear-gradient(135deg,#7ee8a0,#3fc36b)!important;color:#05210f!important}
@media (max-width:820px){.prCraft{grid-template-columns:1fr}}
#prPlans .prY_unused{}#prPlans.yr .prY{display:flex}#prPlans.yr p.prY{display:block}#prPlans.yr .prM{display:none}
.prDeal{margin:0 0 8px;font-size:13.5px;color:#5ee38a}.prDeal b{font-size:15px}#prPlans.nooffer .prOfferOnly{display:none}
#prBar{position:sticky;top:57px;z-index:4;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;padding:7px 14px;font:600 13px Inter,sans-serif;color:#1c0d03;background:linear-gradient(90deg,#ffb36b,#ff8a5c,#c9a0ff)}
#prBar a{color:#1c0d03;background:rgba(255,255,255,.55);padding:3px 12px;border-radius:999px;text-decoration:none;font-weight:800}#prBar button{border:0;background:none;cursor:pointer;font-size:15px;opacity:.6}`;
  const st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st);
  const two = n => String(n).padStart(2, '0');
  function left() { const ms = Math.max(0, END - Date.now()), s = Math.floor(ms / 1000); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60] }
  function paint() {
    const on = live(), plans = D.getElementById('prPlans'), off = D.getElementById('prOffer');
    if (plans) { plans.classList.toggle('yr', per === 'year'); plans.classList.toggle('nooffer', !on) }
    D.querySelectorAll('.prToggle').forEach(t => t.classList.toggle('nooffer', !on));
    const cr = D.getElementById('prCraft'); if (cr) { let own = false; try { const p = window.TESSERRA.profile(); own = !!(p && (p.ents || []).includes('craft')) } catch (e) { }
      const show = Date.now() < CRAFT_END && D.documentElement.dataset.plan !== 'max' && !own; if (cr.hidden === show) cr.hidden = !show;
      const cc = D.getElementById('prCraftClock'); if (cc && show) { const ms = CRAFT_END - Date.now(), s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; cc.textContent = (d ? d + ' days ' : '') + h + ' h ' + String(m).padStart(2, '0') + ' min' } }
    if (off) off.hidden = !on;
    const c = D.getElementById('prClock'); if (c && on) { const v = left(); c.querySelectorAll('b').forEach((b, i) => { const t = i ? two(v[i]) : String(v[0]); if (b.textContent !== t) b.textContent = t }) }
    D.querySelectorAll('.prPer').forEach(e => { const t = per === 'year' ? 'year' : 'month'; if (e.textContent !== t) e.textContent = t });
    D.querySelectorAll('.prToggle button').forEach(b => { const o = b.dataset.per === per; b.classList.toggle('on', o); b.setAttribute('aria-checked', String(o)) });
    /* a slim reminder on other pages, for people without Pro or Max, while the offer runs */
    const plan = D.documentElement.dataset.plan, want = on && (plan === 'free' || plan === 'trial') && location.hash !== '#pricing' && !sessionStorage.getItem('xv-prbar');
    let bar = D.getElementById('prBar');
    if (want && !bar) { const top = D.getElementById('top'); if (top) { bar = D.createElement('div'); bar.id = 'prBar'; bar.innerHTML = '<span>🚀 Launch week: <b>70% off</b> your first month of Pro or Max · ends in <b class="prBarT"></b></span><a href="#pricing">Claim 70% Off</a><button type="button" aria-label="Hide">✕</button>'; top.after(bar); bar.querySelector('button').onclick = () => { sessionStorage.setItem('xv-prbar', '1'); bar.remove() } } }
    else if (!want && bar) bar.remove();
    if (bar) { const v = left(); bar.querySelector('.prBarT').textContent = (v[0] ? v[0] + 'd ' : '') + v[1] + 'h ' + two(v[2]) + 'm' }
  }
  D.addEventListener('click', e => {
    const t = e.target.closest('.prToggle button'); if (t) { per = t.dataset.per; try { localStorage.setItem(KEY, per) } catch (x) { } paint(); return }
    if (e.target.closest('#prClaim')) { per = 'month'; paint(); const p = D.getElementById('prPlans'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  });
  setInterval(paint, 1000); addEventListener('hashchange', () => setTimeout(paint, 50));
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', paint); else paint();
})();
