/* XorVathor: the welcome celebration after someone buys Pro or Max.
   A point grows into a real rotating tesseract, the tesseract bursts open (flash, shock ring, confetti, fireworks),
   the title writes itself in, a member card you can tilt appears, and everything that opened lights up one by one.
   window.XVCelebrate({plan:'max'|'pro', name, items:[...], onClose}) */
(function () {
  'use strict';
  const D = document;
  const css = `
.xvC{position:fixed;inset:0;z-index:9900;overflow:hidden;font-family:inherit;color:#fff;opacity:0;transition:opacity .5s}
.xvC.on{opacity:1}.xvC.out{opacity:0;transition:opacity .45s}
.xvC canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.xvC .xvCUi{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;gap:14px;pointer-events:none;overflow-y:auto}
.xvC .xvCKick{font:700 12px/1 inherit;letter-spacing:.42em;opacity:0;transform:translateY(8px);transition:all .6s;color:var(--a2)}
.xvC .xvCKick.on{opacity:.95;transform:none}
.xvC h1{margin:0;font-size:clamp(34px,8.5vw,84px);line-height:1;font-weight:900;letter-spacing:.02em;text-align:center;white-space:nowrap}
.xvC h1 span{display:inline-block;opacity:0;transform:translateY(.5em) scale(1.6);filter:blur(10px);transition:opacity .35s,transform .5s cubic-bezier(.2,1.6,.4,1),filter .4s;
 background:linear-gradient(180deg,#fff 10%,var(--a1) 60%,var(--a2));-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 30px var(--glow)}
.xvC h1 span.on{opacity:1;transform:none;filter:none}
.xvC .xvCSub{font-size:clamp(15px,2.4vw,19px);opacity:0;transition:opacity .6s .1s;text-align:center;max-width:560px}
.xvC .xvCSub.on{opacity:.92}
.xvC .xvCRow{display:flex;gap:18px;align-items:stretch;justify-content:center;flex-wrap:wrap;max-width:900px;width:100%}
.xvC .xvCCard{pointer-events:auto;position:relative;width:min(340px,92vw);aspect-ratio:1.586;border-radius:20px;padding:20px 22px;box-sizing:border-box;
 background:var(--card);border:1px solid var(--edge);box-shadow:0 30px 80px var(--glow),inset 0 1px 0 rgba(255,255,255,.25);
 transform:perspective(900px) rotateX(18deg) rotateY(-24deg) scale(.6);opacity:0;transition:opacity .7s,transform .9s cubic-bezier(.2,1.3,.4,1);overflow:hidden;display:flex;flex-direction:column;justify-content:space-between}
.xvC .xvCCard.on{opacity:1;transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))}
.xvC .xvCCard::before{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.55) 48%,transparent 62%);background-size:250% 100%;
 background-position:var(--sx,120%) 0;mix-blend-mode:overlay;pointer-events:none}
.xvC .xvCCard::after{content:'';position:absolute;inset:0;background:conic-gradient(from var(--hue,0deg),#ff6ad5,#8a7bff,#4de3ff,#7dffb0,#ffe066,#ff6ad5);opacity:.16;mix-blend-mode:color-dodge;pointer-events:none}
.xvC .xvCCt{display:flex;justify-content:space-between;align-items:center;position:relative;z-index:1}
.xvC .xvCLogo{font-weight:900;letter-spacing:.18em;font-size:13px}
.xvC .xvCTier{font-weight:900;font-size:26px;letter-spacing:.12em;background:linear-gradient(90deg,#fff,var(--a1));-webkit-background-clip:text;background-clip:text;color:transparent}
.xvC .xvCChip{width:42px;height:32px;border-radius:7px;background:linear-gradient(135deg,#f9e2a5,#b98c3a 60%,#f3d98a);box-shadow:inset 0 0 0 1px rgba(0,0,0,.25);position:relative;z-index:1}
.xvC .xvCName{font-size:17px;font-weight:700;letter-spacing:.04em;position:relative;z-index:1;text-shadow:0 1px 8px rgba(0,0,0,.5)}
.xvC .xvCNo{font:600 12px/1.2 ui-monospace,Consolas,monospace;opacity:.8;letter-spacing:.14em;position:relative;z-index:1}
.xvC .xvCList{pointer-events:auto;list-style:none;margin:0;padding:14px 16px;width:min(380px,92vw);box-sizing:border-box;border-radius:18px;background:rgba(10,8,22,.62);border:1px solid var(--edge);
 backdrop-filter:blur(8px);opacity:0;transform:translateY(16px);transition:all .6s}
.xvC .xvCList.on{opacity:1;transform:none}
.xvC .xvCList li{display:flex;gap:10px;align-items:flex-start;padding:7px 2px;font-size:15px;line-height:1.35;opacity:.18;transform:translateX(-10px);transition:all .45s}
.xvC .xvCList li.on{opacity:1;transform:none}
.xvC .xvCList b{flex:0 0 22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:13px;background:rgba(255,255,255,.08);border:1px solid var(--edge);transition:all .35s}
.xvC .xvCList li.on b{background:linear-gradient(135deg,var(--a1),var(--a2));color:#0b0b14;border-color:transparent;box-shadow:0 0 16px var(--glow)}
.xvC .xvCBtns{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;opacity:0;transform:translateY(10px);transition:all .6s}
.xvC .xvCBtns.on{opacity:1;transform:none}
.xvC .xvCBtns button{pointer-events:auto;font:800 16px/1 inherit;padding:15px 26px;border-radius:999px;border:0;cursor:pointer;color:#0b0b14;background:linear-gradient(135deg,var(--a1),var(--a2));box-shadow:0 10px 40px var(--glow);transition:transform .15s}
.xvC .xvCBtns button:hover{transform:translateY(-2px) scale(1.03)}
.xvC .xvCBtns button.ghost{background:rgba(255,255,255,.08);color:#fff;border:1px solid var(--edge);box-shadow:none}
.xvC .xvCSkip{position:absolute;top:14px;right:16px;pointer-events:auto;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:999px;padding:8px 14px;font:600 13px inherit;cursor:pointer;z-index:3}
.xvC.max{--a1:#b9a6ff;--a2:#5fe3ff;--glow:rgba(140,110,255,.55);--edge:rgba(170,150,255,.45);--card:radial-gradient(120% 140% at 0% 0%,#4a2f9e 0%,#1a1240 45%,#071427 100%)}
.xvC.pro{--a1:#ffd36b;--a2:#ff9a3d;--glow:rgba(255,170,60,.5);--edge:rgba(255,200,110,.5);--card:radial-gradient(120% 140% at 0% 0%,#7a4d12 0%,#2e1d08 50%,#120b03 100%)}
@media (max-width:700px){.xvC .xvCUi{justify-content:flex-start;padding-top:62px}.xvC .xvCRow{gap:12px}.xvC .xvCList li{font-size:14px;padding:5px 2px}}
`;
  let styled = false;
  function addStyle() { if (styled) return; styled = true; const s = D.createElement('style'); s.textContent = css; D.head.appendChild(s) }

  /* ---------- sound: a warm swell, a big chord on the burst, a sparkle, soft ticks ---------- */
  function makeSound() {
    let ac = null, master = null;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination) } catch (e) { return { play() { }, resume() { }, close() { } } }
    const resume = () => { try { if (ac.state === 'suspended') ac.resume() } catch (e) { } };
    const tone = (f, t0, dur, vol, type = 'sine', attack = .02) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .05) };
    const noise = (t0, dur, vol) => { const n = ac.sampleRate * dur | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t0); f.frequency.exponentialRampToValueAtTime(200, t0 + dur); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start(t0) };
    return {
      resume, close() { try { setTimeout(() => ac.close(), 1500) } catch (e) { } },
      play(what, root) {
        resume(); const t = ac.currentTime + .01, r = root || 220;
        if (what === 'swell') { [1, 1.5, 2, 3].forEach((m, i) => tone(r * m / 2, t, 2.6, .05 - i * .008, 'sine', 2.2)) }
        if (what === 'burst') { noise(t, 1.4, .5); tone(r / 4, t, 1.8, .4, 'sine', .005); [1, 1.25, 1.5, 2, 2.5, 3].forEach((m, i) => tone(r * m, t + i * .012, 2.8, .07, i % 2 ? 'triangle' : 'sine', .01)) }
        if (what === 'sparkle') { [4, 5, 6, 8, 10, 12].forEach((m, i) => tone(r * m, t + i * .07, .6, .035, 'sine', .005)) }
        if (what === 'tick') { tone(r * 4 * (1 + Math.random() * .02), t, .25, .05, 'triangle', .003) }
        if (what === 'pop') { noise(t, .35, .12); tone(r * (3 + Math.random() * 3), t, .5, .03, 'sine', .003) }
      } };
  }

  /* ---------- the 4D part: a real tesseract, rotated in the XW, YW and ZW planes ---------- */
  const V = []; for (let i = 0; i < 16; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  const E = []; for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (j > i) E.push([i, j, b]) }
  function rot4(p, a, b, c) {
    let [x, y, z, w] = p, s, k;
    s = Math.sin(a); k = Math.cos(a); [x, w] = [x * k - w * s, x * s + w * k];
    s = Math.sin(b); k = Math.cos(b); [y, w] = [y * k - w * s, y * s + w * k];
    s = Math.sin(c); k = Math.cos(c); [z, w] = [z * k - w * s, z * s + w * k];
    s = Math.sin(a * .6); k = Math.cos(a * .6); [x, z] = [x * k - z * s, x * s + z * k];
    return [x, y, z, w] }
  function proj(p, cx, cy, sc) { const f4 = 2.6 / (3.2 - p[3]), x = p[0] * f4, y = p[1] * f4, z = p[2] * f4, f3 = 4 / (6 - z); return [cx + x * f3 * sc, cy + y * f3 * sc, f3 * f4, p[3]] }

  window.XVCelebrate = function (o) {
    o = o || {}; addStyle();
    const plan = o.plan === 'pro' ? 'pro' : 'max', isMax = plan === 'max';
    const reduce = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const PAL = isMax ? ['#b9a6ff', '#5fe3ff', '#ff7ad9', '#ffffff', '#8a7bff', '#ffe27a'] : ['#ffd36b', '#ff9a3d', '#fff1c1', '#ffffff', '#ffb84d', '#ff6a3d'];
    const root = D.createElement('div'); root.className = 'xvC ' + plan; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', isMax ? 'Welcome to Max' : 'Welcome to Pro');
    const cv = D.createElement('canvas'), cx = cv.getContext('2d'); root.appendChild(cv);
    const ui = D.createElement('div'); ui.className = 'xvCUi'; root.appendChild(ui);
    const skip = D.createElement('button'); skip.className = 'xvCSkip'; skip.textContent = 'Skip ▸'; root.appendChild(skip);
    const kick = D.createElement('div'); kick.className = 'xvCKick'; kick.textContent = isMax ? 'XORVATHOR  MAX  ∞' : 'XORVATHOR  PRO'; ui.appendChild(kick);
    const h1 = D.createElement('h1'); const title = isMax ? 'WELCOME TO MAX' : 'WELCOME TO PRO';
    [...title].forEach(ch => { const s = D.createElement('span'); s.textContent = ch === ' ' ? '\u00a0' : ch; h1.appendChild(s) }); ui.appendChild(h1);
    const name = String(o.name || '').trim().split(/\s+/)[0].slice(0, 24);
    const sub = D.createElement('div'); sub.className = 'xvCSub'; sub.textContent = (name ? name + ', ' : '') + (isMax ? 'every door in the fourth dimension is open for you now.' : 'the fourth dimension just got a lot bigger for you.'); ui.appendChild(sub);
    const row = D.createElement('div'); row.className = 'xvCRow'; ui.appendChild(row);
    const card = D.createElement('div'); card.className = 'xvCCard';
    let h = 0; const seed = String(o.id || o.name || 'xv'); for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const since = new Date().toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
    card.innerHTML = '<div class="xvCCt"><span class="xvCLogo">XORVATHOR</span><span class="xvCTier"></span></div><div class="xvCChip"></div><div><div class="xvCName"></div><div class="xvCNo"></div></div>';
    card.querySelector('.xvCTier').textContent = isMax ? 'MAX ∞' : 'PRO';
    card.querySelector('.xvCName').textContent = (o.name || 'Explorer').slice(0, 28);
    card.querySelector('.xvCNo').textContent = (isMax ? 'MAX' : 'PRO') + ' · ' + String(h % 10000).padStart(4, '0') + ' · ' + String((h >>> 8) % 10000).padStart(4, '0') + ' · MEMBER SINCE ' + since.toUpperCase();
    row.appendChild(card);
    const ul = D.createElement('ul'); ul.className = 'xvCList';
    (o.items || []).forEach(t => { const li = D.createElement('li'), b = D.createElement('b'), sp = D.createElement('span'); b.textContent = '✓'; sp.textContent = t; li.appendChild(b); li.appendChild(sp); ul.appendChild(li) });
    row.appendChild(ul);
    const btns = D.createElement('div'); btns.className = 'xvCBtns';
    const go = D.createElement('button'); go.textContent = isMax ? 'Enter Max ∞' : 'Let\u2019s go 👑';
    const games = D.createElement('button'); games.className = 'ghost'; games.textContent = isMax ? 'Show me the Max games' : 'Show me the Pro games';
    btns.appendChild(go); btns.appendChild(games); ui.appendChild(btns);
    D.body.appendChild(root); requestAnimationFrame(() => root.classList.add('on'));

    const snd = makeSound(), ROOT = isMax ? 196 : 220;
    const unlockAudio = () => snd.resume(); root.addEventListener('pointerdown', unlockAudio);

    /* the card tilts toward the pointer and its holo shine follows */
    const tilt = e => { const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.setProperty('--ry', (x * 22).toFixed(1) + 'deg'); card.style.setProperty('--rx', (-y * 18).toFixed(1) + 'deg'); card.style.setProperty('--sx', (100 - x * 160).toFixed(0) + '%'); card.style.setProperty('--hue', (x * 180).toFixed(0) + 'deg') };
    root.addEventListener('pointermove', tilt);

    /* ---------- canvas world ---------- */
    let W = 0, H = 0, DPR = Math.min(2, devicePixelRatio || 1);
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0) }; size(); addEventListener('resize', size);
    const stars = []; for (let i = 0; i < 260; i++) stars.push({ x: (Math.random() - .5) * 2, y: (Math.random() - .5) * 2, z: Math.random(), c: PAL[i % PAL.length] });
    const parts = [], rings = [];
    function burst(x, y, n, speed, life, shapes) {
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = speed * (.25 + Math.random() * .9);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * .15, life: life * (.6 + Math.random() * .6), age: 0, c: PAL[(Math.random() * PAL.length) | 0], s: 3 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * 12, k: shapes ? (Math.random() * 3) | 0 : 3 }) } }
    function rain(n) { for (let i = 0; i < n; i++) parts.push({ x: Math.random() * W, y: -20 - Math.random() * H * .5, vx: (Math.random() - .5) * 40, vy: 60 + Math.random() * 120, life: 9, age: 0, c: PAL[(Math.random() * PAL.length) | 0], s: 4 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * 8, k: (Math.random() * 3) | 0, fall: 1 }) }
    const T0 = performance.now(); let last = T0, alive = true, burstDone = false, fwT = 0, a1 = 0, a2 = 0, a3 = 0;
    const BURST = reduce ? 0 : 2.7;
    /* the timeline: what turns on when */
    const at = (s, f) => setTimeout(() => { if (alive) f() }, s * 1000);
    if (!reduce) { at(.15, () => snd.play('swell', ROOT)) }
    at(BURST, () => { burstDone = true; if (!reduce) { snd.play('burst', ROOT); burst(W / 2, H / 2, 420, 900, 2.6, true); rings.push({ r: 0, a: 1, w: 18 }, { r: 0, a: .7, w: 6, d: .12 }) } kick.classList.add('on') });
    const letters = [...h1.children]; letters.forEach((s, i) => at(BURST + .25 + i * .06, () => s.classList.add('on')));
    const tT = BURST + .3 + letters.length * .06;
    at(tT, () => { sub.classList.add('on'); if (!reduce) snd.play('sparkle', ROOT) });
    at(tT + .45, () => card.classList.add('on'));
    at(tT + .75, () => ul.classList.add('on'));
    [...ul.children].forEach((li, i) => at(tT + 1 + i * .32, () => { li.classList.add('on'); snd.play('tick', ROOT) }));
    at(tT + 1.2 + ul.children.length * .32, () => { btns.classList.add('on'); skip.textContent = 'Close ✕'; try { go.focus({ preventScroll: true }) } catch (e) { } if (!reduce) rain(140) });
    if (reduce) { rain(60) }

    function star4(x, y, r, rot) { cx.beginPath(); for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, rr = i % 2 ? r * .38 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) } cx.closePath(); cx.fill() }
    function frame(now) {
      if (!alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - T0) / 1000;
      cx.globalCompositeOperation = 'source-over';
      /* deep space that brightens at the burst */
      const g = cx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .75);
      g.addColorStop(0, isMax ? '#1c1450' : '#3a2408'); g.addColorStop(.55, isMax ? '#0a0820' : '#140c03'); g.addColorStop(1, '#030208');
      cx.fillStyle = g; cx.globalAlpha = burstDone ? .5 : .85; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1;
      cx.globalCompositeOperation = 'lighter';
      /* warp stars rushing toward you, fastest just before the burst */
      const warp = burstDone ? .08 : Math.min(1.4, .1 + t * .5);
      for (const s of stars) { s.z -= dt * warp * .6; if (s.z <= .02) { s.z = 1; s.x = (Math.random() - .5) * 2; s.y = (Math.random() - .5) * 2 }
        const k = 1 / s.z, x = W / 2 + s.x * W * .5 * k * .5, y = H / 2 + s.y * H * .5 * k * .5, k2 = 1 / (s.z + dt * warp * 3), x2 = W / 2 + s.x * W * .5 * k2 * .5, y2 = H / 2 + s.y * H * .5 * k2 * .5;
        cx.strokeStyle = s.c; cx.globalAlpha = Math.min(1, (1 - s.z) * 1.4); cx.lineWidth = Math.min(3, k * .5); cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x2, y2); cx.stroke() }
      cx.globalAlpha = 1;
      /* the tesseract: grows from one point, spins in 4D, then bursts open (its 8 cells fly apart) and stays as a slow halo */
      const grow = reduce ? 1 : Math.min(1, Math.max(0, (t - .2) / 1.9)), ease = 1 - Math.pow(1 - grow, 3);
      const spin = burstDone ? .25 : .6 + t * .9; a1 += dt * spin; a2 += dt * spin * .7; a3 += dt * spin * .45;
      const sc = Math.min(W, H) * (burstDone ? .23 : .2) * ease;
      const open = burstDone ? Math.min(1, (t - BURST) * 1.6) : 0, cxm = W / 2, cym = H / 2;
      if (sc > .5) {
        const P = V.map(v => { const q = v.slice(); /* each vertex is pushed out along its cell when it opens */ const pp = rot4(q, a1, a2, a3); return proj(pp, cxm, cym, sc * (1 + open * .9)) });
        for (const [i, j, b] of E) { const p = P[i], q = P[j], col = PAL[b], al = burstDone ? .32 + .2 * Math.sin(t * 2 + b) : .95;
          cx.strokeStyle = col; cx.globalAlpha = al * .35; cx.lineWidth = 7 * (p[2] + q[2]) / 2; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke();
          cx.globalAlpha = al; cx.lineWidth = 1.8 * (p[2] + q[2]) / 2; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke() }
        cx.globalAlpha = burstDone ? .5 : 1; cx.fillStyle = '#fff'; for (const p of P) { cx.beginPath(); cx.arc(p[0], p[1], 2.2 * p[2], 0, 7); cx.fill() }
        cx.globalAlpha = 1 }
      if (!burstDone && grow < .15) { cx.fillStyle = '#fff'; cx.globalAlpha = .9; cx.beginPath(); cx.arc(cxm, cym, 3 + Math.sin(t * 20) * 1.5, 0, 7); cx.fill(); cx.globalAlpha = 1 }
      /* the flash and shock rings */
      if (burstDone && !reduce) { const ft = t - BURST; if (ft < .5) { cx.fillStyle = '#fff'; cx.globalAlpha = (1 - ft / .5) * .85; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1 } }
      for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; if (r.d > 0) { r.d -= dt; continue } r.r += dt * Math.max(W, H) * 1.1; r.a -= dt * .9; if (r.a <= 0) { rings.splice(i, 1); continue }
        cx.strokeStyle = PAL[0]; cx.globalAlpha = r.a; cx.lineWidth = r.w * r.a; cx.beginPath(); cx.arc(cxm, cym, r.r, 0, 7); cx.stroke(); cx.globalAlpha = 1 }
      /* fireworks for a few seconds after the burst */
      if (burstDone && !reduce && t - BURST < 7) { fwT -= dt; if (fwT <= 0) { fwT = .45 + Math.random() * .5; const fx = W * (.12 + Math.random() * .76), fy = H * (.12 + Math.random() * .35); burst(fx, fy, 90, 420, 1.6, false); rings.push({ r: 0, a: .5, w: 3 }); snd.play('pop', ROOT) } }
      /* confetti and sparks */
      cx.globalCompositeOperation = 'source-over';
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += dt; if (p.age > p.life || p.y > H + 40) { parts.splice(i, 1); continue }
        if (p.fall) { p.vx += Math.sin(t * 2 + i) * 6 * dt } else { p.vx *= Math.pow(.18, dt); p.vy = p.vy * Math.pow(.18, dt) + 260 * dt }
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; const a = Math.min(1, (p.life - p.age) * 1.5);
        cx.globalAlpha = a; cx.fillStyle = p.c;
        if (p.k === 3) { cx.globalCompositeOperation = 'lighter'; cx.beginPath(); cx.arc(p.x, p.y, p.s * .45, 0, 7); cx.fill(); cx.globalCompositeOperation = 'source-over' }
        else if (p.k === 2) star4(p.x, p.y, p.s * .9, p.r);
        else { cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, Math.abs(Math.cos(p.r * 1.7)) + .15); if (p.k === 1) { cx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); cx.strokeStyle = 'rgba(255,255,255,.6)'; cx.lineWidth = 1; cx.strokeRect(-p.s / 4, -p.s / 4, p.s / 2, p.s / 2) } else cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cx.restore() } }
      cx.globalAlpha = 1;
      requestAnimationFrame(frame) }
    requestAnimationFrame(frame);

    function close(then) { if (!alive) return; alive = false; root.classList.add('out'); snd.close(); removeEventListener('resize', size); D.removeEventListener('keydown', key);
      setTimeout(() => { root.remove(); try { o.onClose && o.onClose() } catch (e) { } if (then) location.hash = then }, 460) }
    const key = e => { if (e.key === 'Escape') close() }; D.addEventListener('keydown', key);
    go.onclick = () => close(); games.onclick = () => close('#arcade'); skip.onclick = () => close();
    return { close };
  };
})();
