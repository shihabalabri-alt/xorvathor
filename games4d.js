/* XorVathor Pro and Max games.
   Pro (Pro, Max and the free trial): Shadow Lock, W-Drift.  Max only: Orbit Zero, Hypersnake.
   Each game lives in <div class="xgRoot" data-xg="..."> inside its page. The plan check uses window.TESSERRA_PLAN. */
(function () {
  'use strict';
  const D = document;
  const rnd = n => Math.floor(Math.random() * n);
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const plan = () => { try { return window.TESSERRA_PLAN ? window.TESSERRA_PLAN() : 'trial' } catch (e) { return 'trial' } };
  const can = tier => { const p = plan(); return tier === 'max' ? p === 'max' : (p === 'pro' || p === 'max' || p === 'trial') };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('xv-game-' + k)); return v == null ? d : v } catch (e) { return d } },
    set(k, v) { try { localStorage.setItem('xv-game-' + k, JSON.stringify(v)) } catch (e) { } }
  };
  const AX = ['#ff6b5e', '#5ee38a', '#58a8ff', '#ffc94a'];
  const DIRS = [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1]];
  const add = (p, d) => p.map((v, i) => v + DIRS[d][i]);
  const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function wCol(t, al) { t = clamp(t, -1, 1); const c = t < 0 ? mix([235, 235, 245], [88, 168, 255], -t) : mix([235, 235, 245], [255, 201, 74], t); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (al == null ? 1 : al) + ')' }
  function line(cx, a, b) { cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke() }
  function tri(cx, x, y, s, ang) { cx.beginPath(); for (let i = 0; i < 3; i++) { const a = ang + i * 2.0944; cx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s) } cx.closePath(); cx.fill() }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
  function txt(cx, s, x, y, font, col, align) { cx.font = font; cx.fillStyle = col; cx.textAlign = align || 'center'; cx.textBaseline = 'middle'; cx.fillText(s, x, y) }
  function tint(z, w, n, l) { const h = 215 - (n > 1 ? w / (n - 1) : 0) * 175, li = (l || 9) + (n > 1 ? z / (n - 1) : 0) * 6; return 'hsl(' + h + ',45%,' + li + '%)' }

  /* 4x4 matrices */
  const I4 = () => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const mul = (A, B) => A.map(r => [0, 1, 2, 3].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j] + r[3] * B[3][j]));
  const apply = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2] + r[3] * v[3]);
  function rot(a, b, t) { const R = I4(), c = Math.cos(t), s = Math.sin(t); R[a][a] = c; R[b][b] = c; R[a][b] = -s; R[b][a] = s; return R }
  function mdist(A, B) { let s = 0; for (let i = 0; i < 4; i++)for (let j = 0; j < 4; j++) { const d = A[i][j] - B[i][j]; s += d * d } return s }

  /* ---------- the frame every game sits in ---------- */
  function shell(root, cfg) {
    root.classList.add('xg', 'xg-' + cfg.tier);
    root.innerHTML = '<div class="xgBox"><canvas role="img" aria-label="' + cfg.name + ' game"></canvas><div class="xgHud"></div><div class="xgOver"></div></div><div class="xgPad"></div>';
    const cv = root.querySelector('canvas'), cx = cv.getContext('2d'), hud = root.querySelector('.xgHud'), over = root.querySelector('.xgOver'), pad = root.querySelector('.xgPad');
    const page = root.closest('.page');
    const stars = []; for (let i = 0; i < 90; i++)stars.push([Math.random(), Math.random(), Math.random() * 1.2 + .2, Math.random()]);
    const S = { cv, cx, pad, W: 0, H: 0, time: 0 };
    let hs = '';
    S.hud = items => { const s = items.map(([k, v]) => '<div><span>' + k + '</span><b>' + v + '</b></div>').join(''); if (s !== hs) { hud.innerHTML = s; hs = s } };
    S.visible = () => !!page && page.classList.contains('on') && !page.classList.contains('tsLocked') && !D.hidden;
    S.show = (html, label, fn) => {
      over.innerHTML = '<div class="xgTier">' + (cfg.tier === 'max' ? 'MAX GAME' : 'PRO GAME') + '</div>' + html + '<button type="button" class="btn pri xgGo">' + label + '</button><div class="xgMsg" role="status"></div>';
      over.hidden = false;
      const b = over.querySelector('.xgGo');
      b.onclick = () => {
        if (!can(cfg.tier)) { over.querySelector('.xgMsg').innerHTML = (cfg.tier === 'max' ? 'This game is part of XorVathor Max.' : 'This game is part of XorVathor Pro.') + ' <a href="#pricing">See plans</a>'; return }
        over.hidden = true; try { cv.focus({ preventScroll: true }) } catch (e) { } fn()
      };
      S.go = b
    };
    S.overOpen = () => !over.hidden;
    S.btn = (text, down, up, title) => {
      const b = D.createElement('button'); b.type = 'button'; b.textContent = text; if (title) b.title = title;
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId) } catch (_) { } if (down) down() });
      const rel = () => { if (b.classList.contains('on')) { b.classList.remove('on'); if (up) up() } };
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && down) down() } });
      b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); if (up) up() } });
      return b
    };
    S.group = (label, btns) => {
      const g = D.createElement('div'); g.className = 'xgGrp';
      if (label) { const s = D.createElement('span'); s.textContent = label; g.appendChild(s) }
      btns.forEach(b => g.appendChild(S.btn(b[0], b[1], b[2], b[3]))); pad.appendChild(g); return g
    };
    S.bg = rgb => {
      const { W, H } = S; cx.fillStyle = '#06050b'; cx.fillRect(0, 0, W, H);
      const g = cx.createRadialGradient(W * .5, H * .5, 10, W * .5, H * .5, Math.max(W, H) * .75);
      g.addColorStop(0, 'rgba(' + rgb + ',.13)'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      for (const s of stars) { cx.globalAlpha = .25 + .35 * Math.sin(S.time * 1.3 + s[3] * 9) ** 2; cx.fillStyle = '#fff'; cx.fillRect(s[0] * W, s[1] * H, s[2], s[2]) }
      cx.globalAlpha = 1
    };
    const norm = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    addEventListener('keydown', e => {
      if (!S.visible() || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target;
      if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
      if (S.overOpen()) { if (e.key === 'Enter' && S.go && !(t && t.closest && t.closest('button,a'))) { e.preventDefault(); S.go.click() } return }
      if (cfg.key && cfg.key(norm(e), true, e)) e.preventDefault()
    });
    addEventListener('keyup', e => { if (S.visible() && !S.overOpen() && cfg.key) cfg.key(norm(e), false, e) });
    let last = 0;
    function loop(t) {
      requestAnimationFrame(loop);
      if (!S.visible()) { last = 0; if (cfg.away) cfg.away(); return }
      const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t;
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width), h = Math.round(r.height);
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); S.W = w; S.H = h; S.time += dt;
      try { cfg.frame(dt) } catch (err) { console.error(err) }
    }
    requestAnimationFrame(loop);
    return S
  }

  /* ================= PRO · SHADOW LOCK =================
     Turn a tesseract in the six planes of 4D until it fits its ghost. */
  function shadowLock(root) {
    const PL = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], PN = ['XY', 'XZ', 'XW', 'YZ', 'YW', 'ZW'], STEP = Math.PI / 4;
    const V = [], E = [];
    for (let i = 0; i < 16; i++)V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
    for (let i = 0; i < 16; i++)for (let k = 0; k < 4; k++) { const j = i ^ (1 << k); if (j > i) E.push([i, j, k]) }
    let M = I4(), T = I4(), idleM = I4(), level = 1, score = 0, lives = 3, moves = 0, limit = 0, par = 1, sel = 0, anim = null, hist = [], clock = 0, state = 'idle', fx = 0, fxText = '', fxCol = '#ffd27a', hint = null, best = store.get('shadow', 0);
    const S = shell(root, { tier: 'pro', name: 'Shadow Lock', frame, key });
    const groups = PN.map((n, i) => S.group(n, [['↺', () => turn(i, -1), null, 'Turn ' + n + ' back'], ['↻', () => turn(i, 1), null, 'Turn ' + n + ' forward']]));
    S.group('', [['Undo', undo, null, 'Undo (Z)'], ['Hint', useHint, null, 'Hint (H) costs 30 points']]);
    intro();
    function intro() {
      S.show('<div class="xgTitle">SHADOW LOCK</div><p>A tesseract is locked in the fourth dimension. Its glowing ghost shows the one position that opens the lock. Turn the tesseract in the six planes of 4D space until it sits exactly inside its ghost.</p><p>XW, YW and ZW are the true 4D turns: the inner cube swaps with the outer one, and the shape turns inside out. Each level needs more turns, and spare moves are few. The gold corner shows which way is which.</p><div class="xgKeys"><b>1</b>–<b>6</b> or <b>↑</b> <b>↓</b> pick a plane · <b>←</b> <b>→</b> turn · <b>Z</b> undo · <b>H</b> hint</div><div class="xgBest">Best score: ' + best + '</div>', 'Play', begin)
    }
    function begin() { level = 1; score = 0; lives = 3; fresh(); state = 'play' }
    function fresh() {
      par = Math.min(9, 1 + Math.floor((level - 1) / 2)); let t;
      do {
        t = I4(); let lp = -1, ld = 0;
        for (let k = 0; k < par; k++) { let p, d; do { p = rnd(6); d = Math.random() < .5 ? -1 : 1 } while (p === lp && d === -ld); lp = p; ld = d; t = mul(rot(PL[p][0], PL[p][1], d * STEP), t) }
      } while (mdist(t, I4()) < .5);
      T = t; M = I4(); moves = 0; limit = par * 2 + 2; hist = []; clock = 0; hint = null; anim = null
    }
    function turn(p, d) { if (state !== 'play' || anim) return; sel = p; hist.push(M); moves++; anim = { p, d, t: 0 } }
    function undo() { if (state !== 'play' || anim || !hist.length) return; M = hist.pop(); moves++; check() }
    function useHint() {
      if (state !== 'play' || anim) return; let bp = 0, bd = 1, bv = 1e9;
      for (let p = 0; p < 6; p++)for (const d of [-1, 1]) { const v = mdist(mul(rot(PL[p][0], PL[p][1], d * STEP), M), T); if (v < bv - 1e-9) { bv = v; bp = p; bd = d } }
      hint = { p: bp, d: bd, t: 3 }; sel = bp; score = Math.max(0, score - 30)
    }
    function check() {
      if (mdist(M, T) < 1e-6) {
        const pts = 100 * par + 25 * Math.max(0, limit - moves) + Math.max(0, Math.round(90 - clock)) * 2;
        score += pts; fx = 1; fxText = 'LOCKED  +' + pts; fxCol = '#ffd27a'; state = 'won';
        setTimeout(() => { level++; fresh(); state = 'play' }, 1400); return
      }
      if (moves >= limit) {
        lives--; fx = 1; fxCol = '#ff8076'; fxText = lives > 0 ? 'OUT OF MOVES' : 'THE LOCK HOLDS'; state = 'fail';
        setTimeout(() => { if (lives <= 0) over(); else { fresh(); state = 'play' } }, 1500)
      }
    }
    function over() {
      state = 'idle'; if (score > best) { best = score; store.set('shadow', best) }
      S.show('<div class="xgTitle">LOCK HELD</div><p>You reached level <b>' + level + '</b> with <b>' + score + '</b> points.</p><div class="xgBest">Best score: ' + best + '</div>', 'Play again', begin)
    }
    function key(k, down) {
      if (!down) return false;
      if (state !== 'play') return /^[1-6adzh]$|^Arrow/.test(k);
      if (k >= '1' && k <= '6') { sel = +k - 1; return true }
      if (k === 'ArrowLeft' || k === 'a') { turn(sel, -1); return true }
      if (k === 'ArrowRight' || k === 'd') { turn(sel, 1); return true }
      if (k === 'ArrowUp') { sel = (sel + 5) % 6; return true }
      if (k === 'ArrowDown') { sel = (sel + 1) % 6; return true }
      if (k === 'z' || k === 'Backspace') { undo(); return true }
      if (k === 'h') { useHint(); return true }
      return false
    }
    function proj(p, view, ox, oy, sc) {
      const f = 3.2 / (3.2 - p[3] * .85); const x = p[0] * f, y = p[1] * f, z = p[2] * f;
      const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), x2 = x * cy + z * sy, z2 = -x * sy + z * cy;
      const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch), y2 = y * cp - z2 * sp, z3 = y * sp + z2 * cp;
      const g = 7 / (7 - z3); return [ox + x2 * g * sc, oy - y2 * g * sc, z3]
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      if (state === 'play') clock += dt;
      let Md = M;
      if (anim) {
        anim.t += dt / .26; const e = anim.t >= 1 ? 1 : ease(anim.t);
        Md = mul(rot(PL[anim.p][0], PL[anim.p][1], anim.d * STEP * e), M);
        if (anim.t >= 1) { M = Md; anim = null; check() }
      }
      if (state === 'idle') { idleM = mul(rot(0, 3, dt * .45), mul(rot(1, 2, dt * .25), idleM)); Md = idleM }
      S.bg('255,170,60');
      const sc = Math.min(W, H) / 9, view = { yaw: .55 + .1 * Math.sin(t * .35), pitch: .38 + .05 * Math.sin(t * .27) };
      const ox = W / 2, oy = H / 2 + 14, pr = v => proj(v, view, ox, oy, sc);
      cx.lineCap = 'round';
      if (state !== 'idle') {
        const G = V.map(v => pr(apply(T, v)));
        const pulse = .5 + .5 * Math.sin(t * 2.2);
        cx.strokeStyle = 'rgba(200,205,255,' + (.07 + .05 * pulse) + ')'; cx.lineWidth = 10; E.forEach(([i, j]) => line(cx, G[i], G[j]));
        cx.strokeStyle = 'rgba(225,228,255,.34)'; cx.lineWidth = 1.4; cx.setLineDash([5, 6]); cx.lineDashOffset = -t * 12; E.forEach(([i, j]) => line(cx, G[i], G[j])); cx.setLineDash([]);
        cx.strokeStyle = 'rgba(255,210,122,.85)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(G[15][0], G[15][1], 11 + 2 * pulse, 0, 7); cx.stroke()
      }
      const P = V.map(v => pr(apply(Md, v)));
      const es = E.map(e => [e, (P[e[0]][2] + P[e[1]][2]) / 2]).sort((a, b) => a[1] - b[1]);
      cx.shadowBlur = 10;
      for (const [[i, j, k], z] of es) { const d = clamp((z + 3) / 6, 0, 1); cx.strokeStyle = AX[k]; cx.shadowColor = AX[k]; cx.globalAlpha = .5 + .5 * d; cx.lineWidth = 1.5 + 1.8 * d; line(cx, P[i], P[j]) }
      cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.shadowColor = '#fff';
      P.forEach((p, i) => { if (i !== 15) { cx.beginPath(); cx.arc(p[0], p[1], 2.3, 0, 7); cx.fill() } });
      cx.fillStyle = '#fff6da'; cx.shadowColor = '#ffc94a'; cx.shadowBlur = 22; cx.beginPath(); cx.arc(P[15][0], P[15][1], 7, 0, 7); cx.fill(); cx.shadowBlur = 0;
      /* axis key */
      ['X', 'Y', 'Z', 'W'].forEach((n, i) => { const x = 18 + i * 40, y = H - 20; cx.strokeStyle = AX[i]; cx.lineWidth = 3; line(cx, [x, y], [x + 16, y]); txt(cx, n, x + 25, y, '700 12px Inter,system-ui,sans-serif', AX[i]) });
      if (state !== 'idle') {
        const a = PL[sel]; txt(cx, 'Plane', W / 2 - 34, H - 22, '600 13px Inter,system-ui,sans-serif', '#a9a4c8');
        txt(cx, 'XYZW'[a[0]], W / 2 + 6, H - 22, '800 18px Inter,system-ui,sans-serif', AX[a[0]]); txt(cx, 'XYZW'[a[1]], W / 2 + 22, H - 22, '800 18px Inter,system-ui,sans-serif', AX[a[1]]);
        if (a[1] === 3) txt(cx, '4D turn', W / 2 + 64, H - 22, '600 12px Inter,system-ui,sans-serif', '#ffc94a')
      }
      groups.forEach((g, i) => {
        g.classList.toggle('sel', i === sel && state !== 'idle');
        const hb = hint && hint.p === i ? (hint.d < 0 ? 1 : 2) : 0;
        g.children[1].classList.toggle('xgHint', hb === 1); g.children[2].classList.toggle('xgHint', hb === 2)
      });
      if (hint && (hint.t -= dt) <= 0) hint = null;
      if (fx > 0) {
        fx -= dt * .75; const a = clamp(fx, 0, 1);
        cx.strokeStyle = fxCol; cx.globalAlpha = a; cx.lineWidth = 3; cx.beginPath(); cx.arc(ox, oy, (1 - a) * Math.max(W, H) * .6 + 20, 0, 7); cx.stroke();
        txt(cx, fxText, W / 2, H / 2 - 4, '800 ' + Math.round(Math.min(W, H) / 11) + 'px Inter,system-ui,sans-serif', fxCol); cx.globalAlpha = 1
      }
      const lk = Math.round(100 * clamp(1 - mdist(Md, T) / 16, 0, 1));
      S.hud(state === 'idle' ? [] : [['LEVEL', level], ['SCORE', score], ['MOVES', moves + ' / ' + limit], ['LOCK', lk + '%'], ['LIVES', '●'.repeat(Math.max(0, lives)) + '○'.repeat(3 - Math.max(0, lives))], ['BEST', best]])
    }
  }

  /* ================= PRO · W-DRIFT =================
     A maze in four dimensions. You see one flat slice of it at a time. */
  function wDrift(root) {
    const EMAX = 6;
    let N = 3, open = null, pos = [0, 0, 0, 0], dp = [0, 0], shards = [], exit = [0, 0, 0, 0], got = 0, level = 1, score = 0, clock = 0, runT = 0, state = 'idle';
    let trans = 0, transTxt = '', energy = EMAX, regen = 0, msg = '', msgT = 0, bump = null, pop = 0, best = store.get('wdrift', 0);
    const id = p => ((p[3] * N + p[2]) * N + p[1]) * N + p[0];
    const inb = p => p.every(v => v >= 0 && v < N);
    const S = shell(root, { tier: 'pro', name: 'W-Drift', frame, key });
    S.group('X Y', [['←', () => mv(1)], ['→', () => mv(0)], ['↑', () => mv(3)], ['↓', () => mv(2)]]);
    S.group('Z', [['Q −', () => mv(5)], ['E +', () => mv(4)]]);
    S.group('W', [['F −', () => mv(7)], ['R +', () => mv(6)]]);
    S.show('<div class="xgTitle">W-DRIFT</div><p>You are lost in a maze with four directions. You can only see one flat slice of it, but some rooms have doors that lead up and down in Z, or across in W, into other slices.</p><p>Find the 3 shards, then reach the portal before the drift clock runs out. Every slice change uses phase energy, which recharges slowly. The 4D map shows where everything is.</p><div class="xgKeys"><b>←↑↓→</b> or <b>WASD</b> move · <b>Q</b> <b>E</b> Z down / up · <b>F</b> <b>R</b> W down / up</div><div class="xgBest">Best score: ' + best + '</div>', 'Play', begin);
    function gen() {
      const n = N ** 4; open = new Uint8Array(n); const seen = new Uint8Array(n), st = [[0, 0, 0, 0]]; seen[0] = 1;
      while (st.length) {
        const c = st[st.length - 1], nb = [];
        for (let d = 0; d < 8; d++) { const q = add(c, d); if (inb(q) && !seen[id(q)]) nb.push([d, q]) }
        if (!nb.length) { st.pop(); continue }
        const [d, q] = nb[rnd(nb.length)]; open[id(c)] |= 1 << d; open[id(q)] |= 1 << (d ^ 1); seen[id(q)] = 1; st.push(q)
      }
      for (let k = 0, m = Math.floor(n * .07); k < m; k++) { const c = [rnd(N), rnd(N), rnd(N), rnd(N)], d = rnd(8), q = add(c, d); if (inb(q)) { open[id(c)] |= 1 << d; open[id(q)] |= 1 << (d ^ 1) } }
      const dist = new Int16Array(n).fill(-1), qu = [[0, 0, 0, 0]]; dist[0] = 0;
      for (let h = 0; h < qu.length; h++) { const c = qu[h]; for (let d = 0; d < 8; d++)if (open[id(c)] >> d & 1) { const q = add(c, d); if (dist[id(q)] < 0) { dist[id(q)] = dist[id(c)] + 1; qu.push(q) } } }
      exit = qu[qu.length - 1];
      const far = qu.slice(Math.floor(qu.length * .35), qu.length - 1); shards = [];
      while (shards.length < 3 && far.length) shards.push(far.splice(rnd(far.length), 1)[0])
    }
    const par = () => 30 + N ** 4 * .25;
    function begin() { level = 1; score = 0; runT = 150; startLevel(); state = 'play' }
    function startLevel() { N = level < 3 ? 3 : level < 5 ? 4 : 5; gen(); pos = [0, 0, 0, 0]; dp = [0, 0]; got = 0; clock = 0; energy = EMAX; regen = 0; trans = 1; transTxt = 'LEVEL ' + level + '  ·  ' + N + '×' + N + '×' + N + '×' + N }
    function say(s) { msg = s; msgT = 2.6 }
    function mv(d) {
      if (state !== 'play') return;
      if (!(open[id(pos)] >> d & 1)) { bump = { d, t: .18 }; return }
      if (d >= 4) { if (energy < 1) { say('Phase drive recharging…'); bump = { d: 0, t: .18 }; return } energy--; regen = 0 }
      pos = add(pos, d);
      if (d >= 4) { dp = [pos[0], pos[1]]; trans = 1; transTxt = ['Z +1', 'Z −1', 'W +1', 'W −1'][d - 4] + '   ·   slice z' + pos[2] + ' w' + pos[3] }
      for (let i = shards.length - 1; i >= 0; i--)if (same(shards[i], pos)) { shards.splice(i, 1); got++; pop = 1; say(got < 3 ? 'Shard ' + got + ' of 3' : 'All 3 shards! The portal is open.') }
      if (same(pos, exit)) { if (got >= 3) win(); else say('The portal is sealed. Find all 3 shards first.') }
    }
    function win() {
      const b = 400 * level + Math.max(0, Math.round(par() - clock)) * 5; score += b; runT += 45 + level * 15; state = 'won'; say('Portal reached  +' + b + '   ·   +' + (45 + level * 15) + 's on the clock'); pop = 1;
      setTimeout(() => { level++; startLevel(); state = 'play' }, 1500)
    }
    function over() {
      state = 'idle'; if (score > best) { best = score; store.set('wdrift', best) }
      S.show('<div class="xgTitle">LOST IN THE DRIFT</div><p>The clock ran out on level <b>' + level + '</b>. You scored <b>' + score + '</b> points.</p><div class="xgBest">Best score: ' + best + '</div>', 'Play again', begin)
    }
    function key(k, down) {
      if (!down) return false; if (state === 'idle') return false;
      const m = { ArrowLeft: 1, a: 1, ArrowRight: 0, d: 0, ArrowUp: 3, w: 3, ArrowDown: 2, s: 2, q: 5, e: 4, f: 7, r: 6 }[k];
      if (m == null) return false; mv(m); return true
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      if (state === 'play') { clock += dt; runT -= dt; if (runT <= 0) { runT = 0; over() } }
      if (energy < EMAX && (regen += dt) >= 2.5) { energy++; regen = 0 }
      dp[0] += (pos[0] - dp[0]) * Math.min(1, dt * 16); dp[1] += (pos[1] - dp[1]) * Math.min(1, dt * 16);
      S.bg('120,170,255');
      if (!open) { gen() }
      const top = 64, wide = W > H * 1.2;
      const nas = Math.min(100, W * .28);
      const gs = Math.max(120, wide ? Math.min(H - top - 44, W * .6) : Math.min(W - 30, H - top - 58 - nas));
      let as, gx, ax, ay; const gy = top + (wide ? Math.max(0, (H - top - 30 - gs) / 2) : 0);
      if (wide) { as = Math.max(90, Math.min(W - gs - 90, gs * .62, 280)); const tot = gs + 46 + as; gx = (W - tot) / 2; ax = gx + gs + 46; ay = gy + (gs - as) / 2 } else { as = nas; gx = (W - gs) / 2; ax = gx + gs - as; ay = gy + gs + 26 }
      const cs = gs / N, z = pos[2], w = pos[3];
      cx.fillStyle = tint(z, w, N); cx.fillRect(gx, gy, gs, gs);
      cx.strokeStyle = 'rgba(255,255,255,.04)'; cx.lineWidth = 1;
      for (let i = 1; i < N; i++) { line(cx, [gx + i * cs, gy], [gx + i * cs, gy + gs]); line(cx, [gx, gy + i * cs], [gx + gs, gy + i * cs]) }
      /* doors, shards and the portal in this slice */
      const ts = Math.max(4, cs * .12);
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) {
        const o = open[id([x, y, z, w])], X = gx + x * cs, Y = gy + y * cs;
        cx.fillStyle = '#58a8ff'; if (o & 16) tri(cx, X + cs * .24, Y + cs * .27, ts, -Math.PI / 2); if (o & 32) tri(cx, X + cs * .24, Y + cs * .73, ts, Math.PI / 2);
        cx.fillStyle = '#ffc94a'; if (o & 64) tri(cx, X + cs * .76, Y + cs * .27, ts, 0); if (o & 128) tri(cx, X + cs * .76, Y + cs * .73, ts, Math.PI)
      }
      for (const s of shards) if (s[2] === z && s[3] === w) {
        const X = gx + (s[0] + .5) * cs, Y = gy + (s[1] + .5) * cs, r = cs * .17;
        cx.save(); cx.translate(X, Y); cx.rotate(t * 1.6); cx.fillStyle = '#ff7ad9'; cx.shadowColor = '#ff7ad9'; cx.shadowBlur = 18;
        cx.beginPath(); cx.moveTo(0, -r); cx.lineTo(r * .7, 0); cx.lineTo(0, r); cx.lineTo(-r * .7, 0); cx.closePath(); cx.fill(); cx.restore()
      }
      if (exit[2] === z && exit[3] === w) {
        const X = gx + (exit[0] + .5) * cs, Y = gy + (exit[1] + .5) * cs, ok = got >= 3, c = ok ? '#5ee38a' : '#ff8076';
        cx.strokeStyle = c; cx.shadowColor = c; cx.shadowBlur = ok ? 20 : 6; cx.lineWidth = 3; cx.setLineDash([cs * .1, cs * .07]); cx.lineDashOffset = t * 20;
        cx.beginPath(); cx.arc(X, Y, cs * .3, 0, 7); cx.stroke(); cx.setLineDash([]); cx.shadowBlur = 0;
        txt(cx, ok ? 'EXIT' : got + '/3', X, Y, '800 ' + Math.max(9, Math.round(cs * .13)) + 'px Inter,system-ui,sans-serif', c)
      }
      /* walls */
      cx.strokeStyle = 'rgba(235,240,255,.8)'; cx.lineWidth = Math.max(2, cs * .06); cx.lineCap = 'round';
      cx.strokeRect(gx, gy, gs, gs);
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) {
        const o = open[id([x, y, z, w])], X = gx + x * cs, Y = gy + y * cs;
        if (x < N - 1 && !(o & 1)) line(cx, [X + cs, Y], [X + cs, Y + cs]);
        if (y < N - 1 && !(o & 4)) line(cx, [X, Y + cs], [X + cs, Y + cs])
      }
      /* you */
      if (state !== 'idle') {
        let bx = 0, by = 0; if (bump && (bump.t -= dt) > 0) { const s = Math.sin(bump.t * 60) * cs * .05; bx = s; by = s * .3 } else bump = null;
        const X = gx + (dp[0] + .5) * cs + bx, Y = gy + (dp[1] + .5) * cs + by, r = cs * .2;
        cx.fillStyle = '#eaffff'; cx.shadowColor = '#7fe7ff'; cx.shadowBlur = 24; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); cx.shadowBlur = 0;
        if (pop > 0) { cx.strokeStyle = 'rgba(255,122,217,' + pop + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(X, Y, r + (1 - pop) * cs, 0, 7); cx.stroke(); pop -= dt * 1.5 }
      }
      if (trans > 0) {
        cx.globalAlpha = clamp(trans, 0, 1) * .75; cx.fillStyle = tint(z, w, N, 20); cx.fillRect(gx, gy, gs, gs); cx.globalAlpha = clamp(trans * 1.4, 0, 1);
        txt(cx, transTxt, gx + gs / 2, gy + gs / 2, '800 ' + Math.round(Math.max(14, gs / 13)) + 'px Inter,system-ui,sans-serif', '#fff'); cx.globalAlpha = 1; trans -= dt * 1.3
      }
      /* the 4D map: Z across, W up */
      const ac = as / N;
      txt(cx, '4D MAP', ax + as / 2, ay - 9, '700 10px Inter,system-ui,sans-serif', '#a9a4c8');
      for (let zz = 0; zz < N; zz++)for (let ww = 0; ww < N; ww++) {
        const X = ax + zz * ac, Y = ay + (N - 1 - ww) * ac;
        cx.fillStyle = tint(zz, ww, N, 14); cx.fillRect(X + 1, Y + 1, ac - 2, ac - 2);
        if (zz === z && ww === w) { cx.strokeStyle = '#eaffff'; cx.lineWidth = 2; cx.strokeRect(X + 1, Y + 1, ac - 2, ac - 2); cx.fillStyle = '#7fe7ff'; cx.beginPath(); cx.arc(X + 3 + (pos[0] + .5) / N * (ac - 6), Y + 3 + (pos[1] + .5) / N * (ac - 6), Math.max(1.5, ac * .08), 0, 7); cx.fill() }
        let k = 0; for (const s of shards) if (s[2] === zz && s[3] === ww) { cx.fillStyle = '#ff7ad9'; cx.beginPath(); cx.arc(X + ac * .25 + k * ac * .2, Y + ac * .78, Math.max(1.5, ac * .07), 0, 7); cx.fill(); k++ }
        if (exit[2] === zz && exit[3] === ww) { cx.strokeStyle = got >= 3 ? '#5ee38a' : '#ff8076'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X + ac * .75, Y + ac * .25, Math.max(2, ac * .13), 0, 7); cx.stroke() }
      }
      txt(cx, 'Z →', ax + as / 2, ay + as + 10, '700 10px Inter,system-ui,sans-serif', '#58a8ff');
      cx.save(); cx.translate(ax - 10, ay + as / 2); cx.rotate(-Math.PI / 2); txt(cx, 'W →', 0, 0, '700 10px Inter,system-ui,sans-serif', '#ffc94a'); cx.restore();
      const lx2 = wide ? 142 : 22, ly1 = wide ? H - 17 : H - 34;
      cx.fillStyle = '#58a8ff'; tri(cx, 22, ly1, 5, -Math.PI / 2); txt(cx, 'Z doors (Q/E)', 32, ly1, '600 12px Inter,system-ui,sans-serif', '#9fc8ff', 'left');
      cx.fillStyle = '#ffc94a'; tri(cx, lx2, H - 17, 5, 0); txt(cx, 'W doors (F/R)', lx2 + 10, H - 17, '600 12px Inter,system-ui,sans-serif', '#ffe09a', 'left');
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '700 14px Inter,system-ui,sans-serif'; const mw = cx.measureText(msg).width + 24; cx.fillStyle = 'rgba(6,5,11,.8)'; cx.fillRect(gx + gs / 2 - mw / 2, gy + 8, mw, 26); txt(cx, msg, gx + gs / 2, gy + 21, '700 14px Inter,system-ui,sans-serif', '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['LEVEL', level], ['SHARDS', got + ' / 3'], ['CLOCK', mmss(runT)], ['PHASE', '◆'.repeat(energy) + '◇'.repeat(EMAX - energy)], ['SCORE', score], ['BEST', best]])
    }
  }

  /* ================= MAX · ORBIT ZERO =================
     4D gravity: it weakens with the cube of the distance, so no orbit is stable. Keep the probe alive and touch every beacon. */
  function orbitZero(root) {
    const R0 = 3, CRASH = .32, LOST = 13, THR = .022, SPEED = 8, CATCH = .5;
    let p = [R0, 0, 0, 0], v = [0, 1 / R0, 0, 0], fuel = 100, level = 1, score = 0, lives = 3, bea = [], state = 'idle', thr = {}, trail = [], trailT = 0;
    let msg = '', msgT = 0, boom = null, best = store.get('orbit', 0);
    const S = shell(root, { tier: 'max', name: 'Orbit Zero', frame, key, away: () => { thr = {} } });
    const hold = k => [() => { thr[k] = 1 }, () => { thr[k] = 0 }];
    S.group('X Y', [['←', ...hold('xl')], ['→', ...hold('xr')], ['↑', ...hold('yu')], ['↓', ...hold('yd')]]);
    S.group('Z', [['A −', ...hold('zm')], ['D +', ...hold('zp')]]);
    S.group('W', [['Q −', ...hold('wm')], ['E +', ...hold('wp')]]);
    S.group('', [['Brake', ...hold('br'), 'Brake (Space)']]);
    S.show('<div class="xgTitle">ORBIT ZERO</div><p>In our world, planets circle the Sun for billions of years. In 4D they can\'t: gravity weakens with the <b>cube</b> of the distance, and every orbit slowly spirals in or flies away. This is real 4D physics.</p><p>Fly a probe around a 4D star and touch every beacon. Beacons can sit off in Z and W, where you can\'t see them. Watch the gauges on the right, and the dotted line that shows where you\'re falling.</p><div class="xgKeys"><b>←↑↓→</b> thrust X Y · <b>A</b> <b>D</b> thrust Z · <b>Q</b> <b>E</b> thrust W · <b>Space</b> brake</div><div class="xgBest">Best score: ' + best + '</div>', 'Launch', begin);
    const gauss = () => { let u = 0, w = 0; while (!u) u = Math.random(); while (!w) w = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * w) };
    const d4 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);
    function resetShip() { p = [R0, 0, 0, 0]; v = [0, 1 / R0, 0, 0]; trail = [] }
    function newLevel() {
      fuel = 100; resetShip(); const n = Math.min(7, 2 + level); bea = []; let guard = 0;
      while (bea.length < n && guard++ < 800) {
        const r = 2 + Math.random() * 3; let u = [gauss(), gauss(), level >= 2 ? gauss() * .8 : 0, level >= 3 ? gauss() * .9 : 0];
        const L = Math.hypot(...u) || 1; u = u.map(x => x / L * r);
        if (bea.every(b => d4(b.p, u) > 1.3) && d4(u, p) > 1.2) bea.push({ p: u, got: false })
      }
      say(level === 1 ? 'No orbit is stable in 4D. Keep correcting!' : level === 2 ? 'New: beacons off in Z. Use A and D.' : level === 3 ? 'New: beacons in W. Match the W gauge with Q and E.' : 'Level ' + level, 4)
    }
    function begin() { level = 1; score = 0; lives = 3; newLevel(); state = 'play' }
    function say(s, d) { msg = s; msgT = d || 2.4 }
    const acc = q => { const r2 = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3], r4 = r2 * r2; return q.map(x => -x / r4) };
    function crash(why) {
      const pp = pj(p); boom = { x: pp[0], y: pp[1], t: 1 }; lives--; state = 'dead'; thr = {}; say(why, 1.6);
      setTimeout(() => { if (lives <= 0) over(); else { resetShip(); fuel = Math.max(fuel, 40); state = 'play' } }, 1500)
    }
    function over() {
      state = 'idle'; resetShip(); if (score > best) { best = score; store.set('orbit', best) }
      S.show('<div class="xgTitle">SIGNAL LOST</div><p>You reached level <b>' + level + '</b> and scored <b>' + score + '</b> points.</p><div class="xgBest">Best score: ' + best + '</div>', 'Launch again', begin)
    }
    function key(k, down) {
      const m = { ArrowLeft: 'xl', ArrowRight: 'xr', ArrowUp: 'yu', ArrowDown: 'yd', a: 'zm', d: 'zp', q: 'wm', e: 'wp', ' ': 'br' }[k];
      if (!m) return false; thr[m] = down ? 1 : 0; return true
    }
    const TILT = .5, ct = Math.cos(TILT), st = Math.sin(TILT);
    let ox = 0, oy = 0, sc = 1;
    const pj = q => [ox + q[0] * sc, oy - (q[1] * ct + q[2] * st) * sc];
    function sim(dt) {
      let tv = [(thr.xr ? 1 : 0) - (thr.xl ? 1 : 0), (thr.yu ? 1 : 0) - (thr.yd ? 1 : 0), (thr.zp ? 1 : 0) - (thr.zm ? 1 : 0), (thr.wp ? 1 : 0) - (thr.wm ? 1 : 0)];
      if (thr.br) { const vl = Math.hypot(...v) || 1; tv = tv.map((x, i) => x - v[i] / vl) }
      let tl = Math.hypot(...tv); if (tl > 1) { tv = tv.map(x => x / tl); tl = 1 }
      if (state !== 'play' || fuel <= 0) { tv = [0, 0, 0, 0]; tl = 0 }
      fuel = Math.max(0, fuel - tl * dt * 11);
      const T = dt * SPEED, n = Math.ceil(T / .006), h = T / n;
      for (let s = 0; s < n; s++) {
        const a = acc(p); for (let i = 0; i < 4; i++) { v[i] += (a[i] + tv[i] * THR) * h; p[i] += v[i] * h }
        const r = Math.hypot(...p);
        if (r < CRASH) { if (state === 'play') crash('Burned up in the star'); else resetShip(); return tv }
        if (r > LOST) { if (state === 'play') crash('Lost in deep 4D space'); else resetShip(); return tv }
      }
      if (state === 'play') {
        for (const b of bea) if (!b.got && d4(b.p, p) < CATCH) { b.got = true; score += 250; say('Beacon  +250') }
        if (bea.length && bea.every(b => b.got)) {
          const bonus = Math.round(fuel) * 3 + level * 100; score += bonus; state = 'won'; say('All beacons!  Fuel bonus +' + bonus, 2);
          setTimeout(() => { level++; newLevel(); state = 'play' }, 1800)
        }
      }
      return tv
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      sc = Math.min(W * .8, H) / 14; ox = W * .45; oy = H * .55;
      const tv = state === 'dead' ? [0, 0, 0, 0] : sim(dt);
      if ((trailT += dt) > .05) { trailT = 0; trail.push(p.slice()); if (trail.length > 160) trail.shift() }
      S.bg('140,120,255');
      cx.lineWidth = 1;
      for (let r = 1; r <= 6; r++) { cx.strokeStyle = 'rgba(190,180,255,' + (r === R0 ? .12 : .05) + ')'; cx.beginPath(); cx.ellipse(ox, oy, r * sc, r * sc * ct, 0, 0, 7); cx.stroke() }
      /* the star */
      const pul = 1 + .06 * Math.sin(t * 3);
      let g = cx.createRadialGradient(ox, oy, 0, ox, oy, sc * 1.6 * pul); g.addColorStop(0, 'rgba(255,240,210,1)'); g.addColorStop(.18, 'rgba(255,190,110,.9)'); g.addColorStop(.45, 'rgba(255,120,60,.25)'); g.addColorStop(1, 'rgba(255,90,40,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(ox, oy, sc * 1.6 * pul, 0, 7); cx.fill();
      /* where you will fall */
      { let q = p.slice(), u = v.slice(); for (let i = 0; i < 520; i++) { const a = acc(q); for (let k = 0; k < 4; k++) { u[k] += a[k] * .03; q[k] += u[k] * .03 } const r = Math.hypot(...q); if (r < CRASH || r > LOST) break; if (i % 5 === 0) { const s = pj(q); cx.fillStyle = wCol(q[3] / 3, .55 * (1 - i / 520)); cx.fillRect(s[0] - 1, s[1] - 1, 2, 2) } } }
      /* trail */
      for (let i = 1; i < trail.length; i++) { const a = pj(trail[i - 1]), b = pj(trail[i]); cx.strokeStyle = wCol(trail[i][3] / 3, i / trail.length * .8); cx.lineWidth = 2; line(cx, a, b) }
      /* beacons */
      let tgt = null, td = 1e9;
      for (const b of bea) {
        if (b.got) continue; const d = d4(b.p, p); if (d < td) { td = d; tgt = b }
        const s = pj(b.p), dw = b.p[3] - p[3], inph = Math.abs(dw) < .45, col = wCol(b.p[3] / 3);
        cx.strokeStyle = col; cx.lineWidth = inph ? 2.5 : 1.5; cx.globalAlpha = inph ? 1 : .5; cx.shadowColor = col; cx.shadowBlur = inph ? 16 : 0;
        if (!inph) { cx.setLineDash([4, 5]); cx.lineDashOffset = t * 10 }
        cx.beginPath(); cx.arc(s[0], s[1], CATCH * sc, 0, 7); cx.stroke(); cx.setLineDash([]); cx.shadowBlur = 0;
        cx.fillStyle = col; cx.beginPath(); cx.arc(s[0], s[1], 3, 0, 7); cx.fill();
        if (!inph) txt(cx, 'W ' + (dw > 0 ? '+' : '−') + Math.abs(dw).toFixed(1), s[0], s[1] - CATCH * sc - 9, '700 11px Inter,system-ui,sans-serif', col);
        cx.globalAlpha = 1
      }
      const ps = pj(p);
      if (tgt && state === 'play') { const s = pj(tgt.p); cx.strokeStyle = 'rgba(255,255,255,.12)'; cx.setLineDash([2, 6]); cx.lineWidth = 1; line(cx, ps, s); cx.setLineDash([]) }
      /* probe and its thrusters */
      if (state !== 'dead') {
        const fl = 10 + 4 * Math.random();
        cx.strokeStyle = 'rgba(255,170,90,.9)'; cx.lineWidth = 3;
        const sx = tv[0], sy = -(tv[1] * ct + tv[2] * st); if (Math.hypot(sx, sy) > .05) line(cx, ps, [ps[0] - sx * fl, ps[1] - sy * fl]);
        if (Math.abs(tv[3]) > .05) { cx.strokeStyle = wCol(tv[3], .9); cx.lineWidth = 2; cx.beginPath(); cx.arc(ps[0], ps[1], 9 + 4 * Math.sin(t * 30), 0, 7); cx.stroke() }
        cx.fillStyle = '#fff'; cx.shadowColor = wCol(p[3] / 3); cx.shadowBlur = 18; cx.beginPath(); cx.arc(ps[0], ps[1], 5, 0, 7); cx.fill(); cx.shadowBlur = 0
      }
      if (boom) { boom.t -= dt * .8; if (boom.t <= 0) boom = null; else { for (let k = 0; k < 3; k++) { cx.strokeStyle = 'rgba(255,' + (150 + k * 40) + ',80,' + boom.t + ')'; cx.lineWidth = 3 - k; cx.beginPath(); cx.arc(boom.x, boom.y, (1 - boom.t) * (60 + k * 30), 0, 7); cx.stroke() } } }
      /* Z and W gauges */
      const gh = Math.min(H * .5, 260), gy0 = H / 2 - gh / 2 + 20;
      [['Z', 2, '#58a8ff'], ['W', 3, '#ffc94a']].forEach(([n, i, c], j) => {
        const x = W - 74 + j * 40;
        cx.fillStyle = 'rgba(255,255,255,.06)'; cx.fillRect(x - 5, gy0, 10, gh); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(x - 8, gy0 + gh / 2, 16, 1);
        txt(cx, n, x, gy0 - 14, '800 13px Inter,system-ui,sans-serif', c);
        const Y = val => gy0 + gh / 2 - clamp(val / 6, -1, 1) * gh / 2;
        if (tgt) { cx.strokeStyle = c; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, Y(tgt.p[i]), 7, 0, 7); cx.stroke() }
        cx.fillStyle = '#fff'; tri(cx, x - 12, Y(p[i]), 6, 0)
      });
      txt(cx, 'you ▸  ○ beacon', W - 54, gy0 + gh + 16, '600 10px Inter,system-ui,sans-serif', '#a9a4c8');
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W * .45, 82, '700 15px Inter,system-ui,sans-serif', '#fff'); cx.globalAlpha = 1 }
      if (state !== 'idle' && fuel <= 0) txt(cx, 'OUT OF FUEL: drifting', W * .45, H - 22, '700 13px Inter,system-ui,sans-serif', '#ff8076');
      const n = bea.filter(b => b.got).length;
      S.hud(state === 'idle' ? [] : [['LEVEL', level], ['BEACONS', n + ' / ' + bea.length], ['FUEL', Math.round(fuel) + '%'], ['LIVES', '●'.repeat(Math.max(0, lives)) + '○'.repeat(3 - Math.max(0, lives))], ['SCORE', score], ['BEST', best]])
    }
  }

  /* ================= MAX · HYPERSNAKE =================
     Snake on a 5×5×5×5 grid: 625 rooms, eight ways to turn. The map shows all 25 slices at once. */
  function hyperSnake(root) {
    const N = 5;
    let sn = [], dir = 0, queue = [], food = null, prism = null, prismT = 0, eaten = 0, acc = 0, intv = .32, score = 0, state = 'idle', flash = 0, dead = 0, msg = '', msgT = 0, best = store.get('snake', 0);
    const inb = p => p.every(v => v >= 0 && v < N);
    const S = shell(root, { tier: 'max', name: 'Hypersnake', frame, key });
    S.group('X Y', [['←', () => turn(1)], ['→', () => turn(0)], ['↑', () => turn(2)], ['↓', () => turn(3)]]);
    S.group('Z', [['Q −', () => turn(5)], ['E +', () => turn(4)]]);
    S.group('W', [['F −', () => turn(7)], ['R +', () => turn(6)]]);
    S.show('<div class="xgTitle">HYPERSNAKE</div><p>A snake in four dimensions. The board is 5 × 5 × 5 × 5: 625 rooms in 25 flat slices, all shown at once. Slices side by side are steps in Z; slices above and below are steps in W.</p><p>You can turn eight ways. Food in another slice may be just one step away in W. Pink rings show your body in the slices next to you, so you don\'t bite yourself from another dimension. Rainbow prisms give bonus points and cut your tail.</p><div class="xgKeys"><b>←↑↓→</b> or <b>WASD</b> X and Y · <b>Q</b> <b>E</b> Z · <b>F</b> <b>R</b> W</div><div class="xgBest">Best score: ' + best + '</div>', 'Play', begin);
    function free() { for (let k = 0; k < 5000; k++) { const c = [rnd(N), rnd(N), rnd(N), rnd(N)]; if (!sn.some(s => same(s, c)) && !(food && same(food, c)) && !(prism && same(prism, c))) return c } return [0, 0, 0, 0] }
    function begin() { sn = [[2, 2, 2, 2], [1, 2, 2, 2], [0, 2, 2, 2]]; dir = 0; queue = []; eaten = 0; intv = .32; score = 0; acc = 0; prism = null; food = null; food = free(); state = 'play' }
    function turn(d) { if (state !== 'play') return; const l = queue.length ? queue[queue.length - 1] : dir; if (d === l || d === (l ^ 1)) return; if (queue.length < 3) queue.push(d) }
    function say(s) { msg = s; msgT = 2 }
    function step() {
      if (queue.length) dir = queue.shift();
      const h = add(sn[0], dir), grow = food && same(h, food), gp = prism && same(h, prism);
      const body = grow ? sn : sn.slice(0, -1);
      if (!inb(h) || body.some(s => same(s, h))) { die(!inb(h) ? 'Hit the edge of 4D space' : 'Bit your own tail'); return }
      sn.unshift(h);
      if (grow) { eaten++; score += 10 + Math.floor(eaten / 3) * 5; intv = Math.max(.11, intv * .965); food = free(); flash = .4; if (eaten % 5 === 0 && !prism) { prism = free(); prismT = 14; say('A prism appeared!') } }
      else sn.pop();
      if (gp) { score += 60; prism = null; for (let i = 0; i < 2 && sn.length > 3; i++)sn.pop(); say('Prism  +60  ·  tail −2') }
    }
    function die(why) { state = 'dead'; dead = 1; say(why); setTimeout(over, 1300) }
    function over() {
      state = 'idle'; if (score > best) { best = score; store.set('snake', best) }
      S.show('<div class="xgTitle">GAME OVER</div><p>Your hypersnake grew to <b>' + sn.length + '</b> and scored <b>' + score + '</b> points.</p><div class="xgBest">Best score: ' + best + '</div>', 'Play again', begin)
    }
    function key(k, down) {
      if (!down || state === 'idle') return false;
      const m = { ArrowRight: 0, d: 0, ArrowLeft: 1, a: 1, ArrowUp: 2, w: 2, ArrowDown: 3, s: 3, e: 4, q: 5, r: 6, f: 7 }[k];
      if (m == null) return false; turn(m); return true
    }
    const DN = ['+X', '−X', '+Y', '−Y', '+Z', '−Z', '+W', '−W'], DC = [AX[0], AX[0], AX[1], AX[1], AX[2], AX[2], AX[3], AX[3]];
    function segCol(i) { const f = i / Math.max(1, sn.length - 1); return 'hsl(' + (185 + f * 60) + ',90%,' + (72 - f * 22) + '%)' }
    function drawBoard(cx, bx, by, bs, z, w, big) {
      const c = bs / N; cx.fillStyle = tint(z, w, N, big ? 10 : 8); cx.fillRect(bx, by, bs, bs);
      cx.strokeStyle = 'rgba(255,255,255,' + (big ? .06 : .035) + ')'; cx.lineWidth = 1;
      for (let i = 1; i < N; i++) { line(cx, [bx + i * c, by], [bx + i * c, by + bs]); line(cx, [bx, by + i * c], [bx + bs, by + i * c]) }
      const at = (x, y) => [bx + (x + .5) * c, by + (N - 1 - y + .5) * c];
      if (big) {
        sn.forEach(s => { const dz = s[2] - z, dw = s[3] - w; if (Math.abs(dz) + Math.abs(dw) === 1) { const q = at(s[0], s[1]); cx.strokeStyle = dz ? 'rgba(88,168,255,.55)' : 'rgba(255,201,74,.55)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q[0], q[1], c * .3, 0, 7); cx.stroke() } });
      }
      if (food && food[2] === z && food[3] === w) { const q = at(food[0], food[1]); cx.fillStyle = '#ff5e8a'; cx.shadowColor = '#ff5e8a'; cx.shadowBlur = big ? 18 : 8; cx.beginPath(); cx.arc(q[0], q[1], c * (.28 + .05 * Math.sin(S.time * 6)), 0, 7); cx.fill(); cx.shadowBlur = 0 }
      if (prism && prism[2] === z && prism[3] === w) { const q = at(prism[0], prism[1]); cx.save(); cx.translate(q[0], q[1]); cx.rotate(S.time * 2); cx.fillStyle = 'hsl(' + (S.time * 200 % 360) + ',90%,65%)'; cx.fillRect(-c * .25, -c * .25, c * .5, c * .5); cx.restore() }
      for (let i = sn.length - 1; i >= 0; i--) { const s = sn[i]; if (s[2] !== z || s[3] !== w) continue; const q = at(s[0], s[1]); cx.fillStyle = segCol(i); const r = c * (i === 0 ? .42 : .34); cx.fillRect(q[0] - r, q[1] - r, r * 2, r * 2) }
      if (sn[0] && sn[0][2] === z && sn[0][3] === w && big) { const q = at(sn[0][0], sn[0][1]); cx.fillStyle = '#06050b'; cx.beginPath(); cx.arc(q[0], q[1], c * .08, 0, 7); cx.fill() }
    }
    function frame(dt) {
      const { cx, W, H } = S;
      if (state === 'play') { acc += dt; while (acc >= intv && state === 'play') { acc -= intv; step() } if (prism && (prismT -= dt) <= 0) prism = null }
      S.bg('150,110,255');
      const top = 64, wide = W > H * 1.3, avail = H - top - 40;
      const as = Math.max(150, wide ? Math.min(avail, W * .56) : Math.min(W - 30, avail - 10));
      const fs = wide ? Math.max(100, Math.min(avail - 40, W - as - 90)) : 0;
      const ax = wide ? (W - as - 40 - fs) / 2 : (W - as) / 2, ay = top + (avail - as) / 2;
      const gap = as * .025, bs = (as - gap * (N - 1)) / N, hd = sn[0];
      for (let z = 0; z < N; z++)for (let w = 0; w < N; w++) {
        const bx = ax + z * (bs + gap), by = ay + (N - 1 - w) * (bs + gap);
        drawBoard(cx, bx, by, bs, z, w, false);
        if (food && food[2] === z && food[3] === w) { cx.strokeStyle = 'rgba(255,94,138,.7)'; cx.lineWidth = 1.5; cx.strokeRect(bx, by, bs, bs) }
        if (hd && hd[2] === z && hd[3] === w) { cx.strokeStyle = '#7fe7ff'; cx.shadowColor = '#7fe7ff'; cx.shadowBlur = 12; cx.lineWidth = 2; cx.strokeRect(bx - 1, by - 1, bs + 2, bs + 2); cx.shadowBlur = 0 }
      }
      txt(cx, 'Z →', ax + as / 2, ay + as + 12, '700 11px Inter,system-ui,sans-serif', '#58a8ff');
      cx.save(); cx.translate(ax - 12, ay + as / 2); cx.rotate(-Math.PI / 2); txt(cx, 'W →', 0, 0, '700 11px Inter,system-ui,sans-serif', '#ffc94a'); cx.restore();
      if (wide && hd) {
        const fx = ax + as + 40, fy = top + (avail - fs) / 2 - 10;
        drawBoard(cx, fx, fy, fs, hd[2], hd[3], true);
        cx.strokeStyle = '#7fe7ff'; cx.lineWidth = 2; cx.strokeRect(fx, fy, fs, fs);
        txt(cx, 'YOUR SLICE  z' + hd[2] + ' w' + hd[3], fx + fs / 2, fy - 12, '700 11px Inter,system-ui,sans-serif', '#a9a4c8')
      }
      if (hd && food) {
        const parts = ['X', 'Y', 'Z', 'W'].map((n, i) => [n, food[i] - hd[i], AX[i]]);
        let x = W / 2 - 150; const y = H - 18;
        txt(cx, 'FOOD', x, y, '800 12px Inter,system-ui,sans-serif', '#ff5e8a', 'left'); x += 46;
        parts.forEach(([n, d, c]) => { txt(cx, n + ' ' + (d > 0 ? '+' + d : d < 0 ? '−' + (-d) : '0'), x, y, '700 13px "JetBrains Mono",ui-monospace,monospace', d ? c : '#6f6a8c', 'left'); x += 52 });
        txt(cx, 'heading ' + DN[dir], x + 8, y, '700 12px Inter,system-ui,sans-serif', DC[dir], 'left')
      }
      if (flash > 0) { flash -= dt; }
      if (dead > 0) { dead -= dt * .8; cx.fillStyle = 'rgba(255,60,60,' + clamp(dead, 0, 1) * .25 + ')'; cx.fillRect(0, 0, W, H) }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, top + 6, '700 15px Inter,system-ui,sans-serif', '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['LENGTH', sn.length], ['SCORE', score], ['SPEED', (1 / intv).toFixed(1) + '/s'], ['BEST', best]])
    }
  }

  const GAMES = { shadow: shadowLock, wdrift: wDrift, orbit: orbitZero, snake: hyperSnake };
  function boot() { D.querySelectorAll('.xgRoot[data-xg]').forEach(r => { const f = GAMES[r.dataset.xg]; if (f && !r.dataset.on) { r.dataset.on = '1'; try { f(r) } catch (e) { console.error(e) } } }) }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
