/* XorVathor Academy: the Pro lessons (275, in 11 units) and the Max lessons (500, in 10 units).
   The texts come from academy-data.json. Each unit is one page of the site (#pro-1 … #pro-11, #max-1 … #max-10),
   with a 4D shape you can turn by dragging it, the lessons ten at a time, and a search through every lesson.
   Pro units are for Pro, trial and Max; Max units are for Max (the page lock in index.html does the gating). */
(function () {
  'use strict';
  const D = document;
  const UNITS = {
    pro: [
      ['From a dot to the 4th dimension', 'cube'], ['Shadows, slices and hyperspheres', 'ball'], ['4D in everyday life', 'cube'],
      ['Spinning and folding in 4D', 'rot'], ['Famous 4D shapes', 'c24'], ['Tools for your 4D brain', 'cube'],
      ['Mirrors, tori and double spins', 'c16'], ['Knots, slices and colours', 'c5'], ['4D angles, pyramids and codes', 'c5'],
      ['Sculpting and bouncing in 4D', 'c24'], ['4D in science, and graduation', 'c16']],
    max: [
      ['The fourth axis and first principles', 'cube'], ['Rotation, spin and symmetry', 'c16'], ['The architecture of 4-polytopes', 'c24'],
      ['Topology, spacetime and light', 'c5'], ['Number systems, codes and algorithms', 'cube'], ['Frontiers of geometry and physics', 'c24'],
      ['The magic of seven', 'c5'], ['The power of eight', 'cube'], ['The magic of nine', 'c16'], ['Grand finale: the power of ten', 'c24']]
  };
  const PER = { pro: 25, max: 50 }, PAGE = 10, READ = 'xv-academy-read';
  let DATA = null, loading = null;
  const load = () => loading || (loading = fetch('academy-data.json').then(r => r.json()).then(d => (DATA = d)));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let read; try { read = new Set(JSON.parse(localStorage.getItem(READ) || '[]')) } catch (e) { read = new Set() }
  const saveRead = () => { try { localStorage.setItem(READ, JSON.stringify([...read])) } catch (e) { } };
  const key = (k, i) => k[0] + i;   // p0…p274, m0…m499

  /* ---------------- 4D shapes you can turn (and, in Max, slice) ---------------- */
  function shape(kind) {
    let V = [], E = [], F = [];
    if (kind === 'cube') {
      for (let i = 0; i < 16; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
      for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) { const j = i ^ (1 << k); if (j > i) E.push([i, j]) }
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) for (let base = 0; base < 16; base++) {
        if (base & (1 << a) || base & (1 << b)) continue; F.push([base, base | 1 << a, base | 1 << a | 1 << b, base | 1 << b]) }
      return { V, E, F, name: 'Tesseract' }
    }
    if (kind === 'c16') { for (let k = 0; k < 4; k++) for (const s of [1.4, -1.4]) { const v = [0, 0, 0, 0]; v[k] = s; V.push(v) } }
    else if (kind === 'c5') { const a = 1 / Math.sqrt(5); V = [[1, 1, 1, -a], [1, -1, -1, -a], [-1, 1, -1, -a], [-1, -1, 1, -a], [0, 0, 0, 4 * a]] }
    else { for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) for (const s of [1, -1]) for (const t of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = s; v[j] = t; V.push(v) } }
    const d2 = (p, q) => p.reduce((s, x, i) => s + (x - q[i]) ** 2, 0); let m = 1e9;
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) m = Math.min(m, d2(V[i], V[j]));
    const adj = (i, j) => Math.abs(d2(V[i], V[j]) - m) < 1e-6;
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (adj(i, j)) E.push([i, j]);
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) for (let k = j + 1; k < V.length; k++) if (adj(i, j) && adj(j, k) && adj(i, k)) F.push([i, j, k]);
    return { V, E, F, name: kind === 'c16' ? '16-cell' : kind === 'c5' ? '5-cell' : '24-cell' }
  }
  const PLANES = [[0, 3], [1, 3], [2, 3], [0, 1], [0, 2], [1, 2]];
  function rotate(v, ang) { v = v.slice(); PLANES.forEach(([a, b], i) => { const c = Math.cos(ang[i]), s = Math.sin(ang[i]), x = v[a], y = v[b]; v[a] = x * c - y * s; v[b] = x * s + y * c }); return v }
  function lab(box, kind, max) {
    const cv = D.createElement('canvas'); cv.className = 'acCv'; box.appendChild(cv);
    const ctl = D.createElement('div'); ctl.className = 'acCtl'; box.appendChild(ctl);
    const kinds = [['cube', 'Tesseract'], ['c5', '5-cell'], ['c16', '16-cell'], ['c24', '24-cell']];
    let S = shape(kind), ang = [.5, .3, .2, .4, .3, .1], drag = null, auto = true, w = 0, mode = max ? 'both' : 'shadow', raf = 0, last = 0;
    const mk = (t, fn, on) => { const b = D.createElement('button'); b.type = 'button'; b.className = 'acB' + (on ? ' on' : ''); b.textContent = t; b.onclick = () => fn(b); ctl.appendChild(b); return b };
    const group = [];
    kinds.forEach(([k, t]) => group.push(mk(t, b => { S = shape(k); group.forEach(x => x.classList.toggle('on', x === b)) }, k === kind)));
    if (max) {
      const sep = D.createElement('span'); sep.className = 'acSep'; ctl.appendChild(sep);
      const modes = []; [['shadow', 'Shadow'], ['slice', 'Slice'], ['both', 'Both']].forEach(([m, t]) => modes.push(mk(t, b => { mode = m; modes.forEach(x => x.classList.toggle('on', x === b)) }, m === mode)));
      const lw = D.createElement('label'); lw.className = 'acW'; lw.innerHTML = '<span>Slice at W</span><input type="range" min="-1.6" max="1.6" step="0.01" value="0"><b>0.00</b>'; ctl.appendChild(lw);
      const rg = lw.querySelector('input'), out = lw.querySelector('b'); rg.oninput = () => { w = +rg.value; out.textContent = (w >= 0 ? '+' : '') + w.toFixed(2) }
    }
    mk('⟳ Spin', b => { auto = !auto; b.classList.toggle('on', auto) }, true);
    const hint = D.createElement('p'); hint.className = 'acHint'; hint.textContent = max ? 'Drag to turn it through the fourth dimension. Move the slider to cut it with our 3D space: the bright shape is the slice we would see.' : 'Drag the shape to turn it through the fourth dimension.'; box.appendChild(hint);
    cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId) });
    cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; ang[0] += dx * .01; ang[1] += dy * .01; ang[3] += dx * .004 });
    const end = () => { drag = null }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    function draw(t) {
      raf = 0; if (!cv.isConnected) return; if (!D.hidden && box.offsetParent) {
        const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
        if (auto && !drag) { ang[0] += dt * .35; ang[2] += dt * .21; ang[5] += dt * .12 }
        const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height;
        if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
        const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
        const P4 = S.V.map(v => rotate(v, ang)), sc = Math.min(W, H) * .15;
        const pr = v => { const k4 = 2.6 / (3.4 - v[3]), x = v[0] * k4, y = v[1] * k4, z = v[2] * k4, k3 = 3.2 / (4.6 - z); return [W / 2 + x * k3 * sc, H / 2 + y * k3 * sc, v[3]] };
        const pr3 = v => { const k3 = 3.2 / (4.6 - v[2]); return [W / 2 + v[0] * k3 * sc * 1.25, H / 2 + v[1] * k3 * sc * 1.25] };
        const P = P4.map(pr);
        const col = (wv, a) => max ? `hsla(${200 + wv * 70},95%,${62 + wv * 8}%,${a})` : `rgba(${235 + wv * 15},${180 + wv * 30},${90 - wv * 30},${a})`;
        c.lineCap = 'round';
        if (mode !== 'slice') {
          c.globalAlpha = mode === 'both' ? .35 : 1;
          for (const [i, j] of S.E) { const a = P[i], b = P[j], wv = (a[2] + b[2]) / 2; c.strokeStyle = col(wv, .9); c.lineWidth = 1.4 + (wv + 1.5) * .6; if (max) { c.shadowColor = col(wv, 1); c.shadowBlur = 8 } c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke() }
          c.shadowBlur = 0; for (const v of P) { c.fillStyle = col(v[2], 1); c.beginPath(); c.arc(v[0], v[1], 2.4 + (v[2] + 1.5), 0, 7); c.fill() }
          c.globalAlpha = 1
        }
        if (max && mode !== 'shadow') {
          /* the slice: where each face of the shape crosses the 3D space at height w */
          c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.shadowColor = 'rgba(255,240,180,1)'; c.shadowBlur = 14;
          for (const f of S.F) {
            const pts = [];
            for (let i = 0; i < f.length; i++) { const a = P4[f[i]], b = P4[f[(i + 1) % f.length]]; if ((a[3] - w) * (b[3] - w) < 0) { const u = (w - a[3]) / (b[3] - a[3]); pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]) } }
            if (pts.length === 2) { const p = pr3(pts[0]), q = pr3(pts[1]); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke() }
          }
          c.shadowBlur = 0
        }
        c.fillStyle = max ? 'rgba(220,215,255,.75)' : 'rgba(255,230,190,.75)'; c.font = '600 12px Inter,sans-serif'; c.fillText(S.name, 12, 20)
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
  }

  /* ---------------- a unit page ---------------- */
  function lessonHTML(k, l, i) {
    const n = i + 1, id = key(k, i), done = read.has(id);
    let h = '<article class="acL' + (done ? ' done' : '') + '" id="ac-' + id + '"><div class="acNo">' + (k === 'max' ? 'MAX ' + String(n).padStart(3, '0') : 'Lesson ' + n) + '</div><h3>' + esc(l.t) + '</h3><p class="acX">' + esc(l.x) + '</p>';
    if (l.u) h += '<div class="acTip"><b>Understanding technique</b><p>' + esc(l.u) + '</p></div>';
    if (l.h) h += '<div class="acTip acHack"><b>🧠 Brain-Hack technique</b><p>' + esc(l.h) + '</p></div>';
    if (l.w) { const words = l.w.replace(/^(Pro Link:)/, '').split(/\s*[•·]\s*|\s*(?:Related|Opposites?|Pro Link):\s*/).map(s => s.trim()).filter(s => s && s.length < 60);
      h += '<div class="acWeb"><b>🔗 Smart Word-Search Web</b><div>' + [...new Set(words.flatMap(s => s.split(/,\s*(?![^()]*\))/)))].slice(0, 14).map(s => '<button type="button" class="acWord" data-q="' + esc(s.split(/ vs\.? /i)[0].replace(/\s*\(.*?\)\s*/g, ' ').trim()) + '">' + esc(s) + '</button>').join('') + '</div></div>' }
    h += '<button type="button" class="acDone" data-id="' + id + '">' + (done ? '✓ I understand this' : 'Mark as understood') + '</button></article>';
    return h
  }
  function render(sec, k, u) {
    const list = DATA[k], per = PER[k], from = (u - 1) * per, to = Math.min(list.length, from + per), units = UNITS[k], [title, kind] = units[u - 1];
    const max = k === 'max';
    sec.innerHTML = '<div class="acHead"><span class="tag">' + (max ? 'Max Academy' : 'Pro Academy') + ' · Unit ' + u + ' of ' + units.length + '</span><h1>' + esc(title) + '</h1>' +
      '<p class="lead">' + (max ? 'Lessons ' + (from + 1) + ' to ' + to + ' of 500. Each one goes deeper than Pro, with a Brain-Hack to picture it in seconds and a word web linking it to everything else.' : 'Lessons ' + (from + 1) + ' to ' + to + ' of 275, in plain words, step by step.') + '</p>' +
      '<div class="acProg"><div><i></i></div><span></span></div></div>' +
      '<div class="acLab' + (max ? ' acLabMax' : '') + '"></div>' +
      '<div class="acSearch"><input type="search" placeholder="' + (max ? 'Smart Word-Search: type any word, like tesseract, Ana, slice…' : 'Search all 275 Pro lessons…') + '" aria-label="Search the lessons"><div class="acRes" hidden></div></div>' +
      '<div class="acPager"></div><div class="acList"></div><div class="acPager"></div>' +
      '<div class="acNext">' + (u > 1 ? '<a class="btn" href="#' + k + '-' + (u - 1) + '">← Unit ' + (u - 1) + '</a>' : '<span></span>') + (u < units.length ? '<a class="btn pri" href="#' + k + '-' + (u + 1) + '">Unit ' + (u + 1) + ': ' + esc(units[u][0]) + ' →</a>' : (max ? '<span class="acEnd">🏆 You finished the Max Academy!</span>' : '<a class="btn pri" href="#max-1">Continue in the Max Academy →</a>')) + '</div>';
    lab(sec.querySelector('.acLab'), kind, max);
    const pages = Math.ceil((to - from) / PAGE); let pg = 0;
    const show = p => {
      pg = Math.max(0, Math.min(pages - 1, p)); const a = from + pg * PAGE, b = Math.min(to, a + PAGE);
      sec.querySelector('.acList').innerHTML = list.slice(a, b).map((l, i) => lessonHTML(k, l, a + i)).join('');
      sec.querySelectorAll('.acPager').forEach(pgEl => { pgEl.innerHTML = Array.from({ length: pages }, (_, i) => '<button type="button" class="acP' + (i === pg ? ' on' : '') + '" data-p="' + i + '">' + (from + i * PAGE + 1) + '–' + Math.min(to, from + (i + 1) * PAGE) + '</button>').join('') });
      prog()
    };
    const prog = () => { let n = 0; for (let i = from; i < to; i++) if (read.has(key(k, i))) n++; sec.querySelector('.acProg i').style.width = (n / (to - from) * 100) + '%'; sec.querySelector('.acProg span').textContent = n + ' of ' + (to - from) + ' understood' };
    sec.addEventListener('click', e => {
      const p = e.target.closest('.acP'); if (p) { show(+p.dataset.p); sec.querySelector('.acPager').scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
      const d = e.target.closest('.acDone'); if (d) { const id = d.dataset.id; read.has(id) ? read.delete(id) : read.add(id); saveRead(); const art = d.closest('.acL'); art.classList.toggle('done', read.has(id)); d.textContent = read.has(id) ? '✓ I understand this' : 'Mark as understood'; prog(); return }
      const wd = e.target.closest('.acWord'); if (wd) { const inp = sec.querySelector('.acSearch input'); inp.value = wd.dataset.q; search(); inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
      const r = e.target.closest('.acHit'); if (r) { const i = +r.dataset.i, uu = Math.floor(i / per) + 1; if (uu === u) { show(Math.floor((i - from) / PAGE)); setTimeout(() => { const el = D.getElementById('ac-' + key(k, i)); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600) } }, 60) } else { sessionStorage.setItem('xv-ac-goto', String(i)); location.hash = '#' + k + '-' + uu } }
    });
    const inp = sec.querySelector('.acSearch input'), res = sec.querySelector('.acRes');
    function search() {
      const q = inp.value.trim().toLowerCase(); if (q.length < 2) { res.hidden = true; return }
      const words = q.split(/\s+/), hits = [];
      list.forEach((l, i) => { const t = (l.t + ' ' + l.x + ' ' + (l.u || '') + ' ' + (l.h || '') + ' ' + (l.w || '')).toLowerCase(); if (words.every(w => t.includes(w))) hits.push(i) });
      res.hidden = false;
      res.innerHTML = hits.length ? '<p>' + hits.length + ' lesson' + (hits.length === 1 ? '' : 's') + ' about “' + esc(inp.value.trim()) + '”</p>' + hits.slice(0, 40).map(i => '<button type="button" class="acHit" data-i="' + i + '"><b>' + (max ? 'MAX ' + String(i + 1).padStart(3, '0') : 'Lesson ' + (i + 1)) + '</b> ' + esc(list[i].t) + ' <span>Unit ' + (Math.floor(i / per) + 1) + '</span></button>').join('') : '<p>No lesson has that word yet. Try a shorter word.</p>'
    }
    inp.addEventListener('input', search); inp.addEventListener('keydown', e => e.stopPropagation());
    show(0);
    const go = sessionStorage.getItem('xv-ac-goto'); if (go != null) { sessionStorage.removeItem('xv-ac-goto'); const i = +go; if (i >= from && i < to) { show(Math.floor((i - from) / PAGE)); setTimeout(() => { const el = D.getElementById('ac-' + key(k, i)); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash') } }, 120) } }
  }
  function route() {
    const m = /^#(pro|max)-(\d+)$/.exec(location.hash); if (!m) return; const k = m[1], u = +m[2];
    const sec = D.querySelector('#p-' + k + '-' + u + ' .acRoot'); if (!sec || sec.dataset.done) return;
    if (D.getElementById('p-' + k + '-' + u).classList.contains('tsLocked')) return;   // locked for this plan: the lock screen shows instead
    sec.dataset.done = '1'; sec.innerHTML = '<p class="lead">Loading the lessons…</p>';
    load().then(() => render(sec, k, u), () => { sec.dataset.done = ''; sec.innerHTML = '<p class="lead">The lessons could not load. Check your internet and try again.</p>' })
  }
  const CSS = `.acHead h1{margin:6px 0 4px}.acProg{display:flex;align-items:center;gap:12px;margin:8px 0 18px}.acProg div{flex:1;max-width:340px;height:8px;border-radius:9px;background:rgba(127,127,127,.2);overflow:hidden}.acProg i{display:block;height:100%;width:0;background:var(--acc);transition:width .4s}.acProg span{font-size:13px;opacity:.75}
.acLab{border:1px solid var(--line);border-radius:18px;padding:12px;margin:0 0 18px;background:rgba(0,0,0,.18)}.acCv{width:100%;height:300px;display:block;cursor:grab;touch-action:none}.acCv:active{cursor:grabbing}
.acCtl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}.acB{border:1px solid var(--line);background:transparent;color:inherit;border-radius:999px;padding:5px 12px;font:600 12.5px Inter,sans-serif;cursor:pointer}.acB.on{background:var(--acc);border-color:var(--acc);color:var(--accink,#111)}.acSep{width:1px;height:20px;background:var(--line);margin:0 4px}
.acW{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;margin-left:6px}.acW input{width:150px;accent-color:var(--acc)}.acW b{font-variant-numeric:tabular-nums;min-width:40px}.acHint{font-size:13px;opacity:.7;margin:8px 4px 0}
.acLabMax .acCv{height:360px}
.acSearch{position:relative;margin:0 0 14px}.acSearch input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:12px 16px;border-radius:14px;border:1px solid var(--line);background:rgba(0,0,0,.2);color:inherit}
.acRes{margin-top:8px;border:1px solid var(--line);border-radius:14px;padding:10px;max-height:360px;overflow:auto;background:rgba(0,0,0,.35)}.acRes p{margin:4px 6px 8px;font-size:13px;opacity:.8}.acHit{display:flex;gap:8px;align-items:baseline;width:100%;text-align:left;border:0;background:none;color:inherit;padding:8px;border-radius:9px;cursor:pointer;font:inherit;font-size:14px}.acHit:hover{background:rgba(127,127,127,.15)}.acHit b{white-space:nowrap;color:var(--acc)}.acHit span{margin-left:auto;font-size:12px;opacity:.6;white-space:nowrap}
.acPager{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.acP{border:1px solid var(--line);background:transparent;color:inherit;border-radius:10px;padding:6px 12px;font:600 13px Inter,sans-serif;cursor:pointer}.acP.on{background:var(--acc);color:var(--accink,#111);border-color:var(--acc)}
.acList{display:grid;gap:14px}
.acL{position:relative;max-width:820px;border:1px solid var(--line);border-radius:18px;padding:22px 24px 18px;transition:border-color .3s,box-shadow .3s}.acL.flash{box-shadow:0 0 0 3px var(--acc)}
.acL .acNo{font:800 12px/1 "JetBrains Mono",monospace;letter-spacing:.12em;color:var(--acc);margin-bottom:8px}.acL h3{font-size:21px;line-height:1.3;margin:0 0 10px}.acX{font-size:17px;line-height:1.75;margin:0}
.acTip{margin-top:14px;padding:12px 14px;border-radius:12px;border-left:3px solid var(--acc);background:rgba(127,127,127,.1)}.acTip b{font-size:12.5px;letter-spacing:.04em;text-transform:uppercase;opacity:.85}.acTip p{margin:6px 0 0;font-size:15.5px;line-height:1.65}
.acHack{border-left-color:#ff8de1}.acWeb{margin-top:12px}.acWeb>b{font-size:12.5px;letter-spacing:.04em;text-transform:uppercase;opacity:.85}.acWeb div{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.acWord{border:1px solid var(--line);background:rgba(127,127,127,.08);color:inherit;border-radius:999px;padding:4px 11px;font-size:13px;cursor:pointer}.acWord:hover{border-color:var(--acc);color:var(--acc)}
.acDone{margin-top:14px;border:1px solid var(--line);background:transparent;color:inherit;border-radius:999px;padding:6px 14px;font:600 13px Inter,sans-serif;cursor:pointer}.acL.done{border-color:color-mix(in srgb,var(--acc) 55%,transparent)}.acL.done .acDone{background:var(--acc);color:var(--accink,#111);border-color:var(--acc)}
.acNext{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:22px 0}.acEnd{font-weight:700;color:var(--acc)}
#navList a.nav[data-id^="pro-"]::after,#navList a.nav[data-id^="max-"]::after{margin-left:auto;font:700 9px Inter,system-ui,sans-serif;letter-spacing:.08em;padding:2px 6px;border-radius:999px}
#navList a.nav[data-id^="pro-"]::after{content:"PRO";background:linear-gradient(135deg,#ffd27a,#ffa53d);color:#1f1400}
#navList a.nav[data-id^="max-"]::after{content:"MAX";background:linear-gradient(135deg,#7fa5ff,#b28cff);color:#0b0d1c}
html:not(.space):not(.pd) .acLab,html:not(.space):not(.pd) .acRes,html:not(.space):not(.pd) .acSearch input{background:#fafafc}`;
  const st = D.createElement('style'); st.textContent = CSS; D.head.appendChild(st);
  addEventListener('hashchange', () => setTimeout(route, 30));
  new MutationObserver(() => setTimeout(route, 30)).observe(D.documentElement, { attributes: true, attributeFilter: ['data-plan'] });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', () => setTimeout(route, 200)); else setTimeout(route, 200);
  window.XV_ACADEMY = { units: UNITS };
})();
