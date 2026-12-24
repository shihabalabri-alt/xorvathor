/* XorVathor games, part 2.
   Pro (Pro, Max and the free trial): Tessera Merge (puzzle), Hyper Garden (relax).  (Fold Runner is kept here but not listed.)
   Max only: Fourfold Siege (strategy).
   They run on the engine of games4d.js (window.XG): the frame, sound, medals, daily challenge and world top 10.
   4D rules kept in every game: shapes are real 4D bodies seen as real slices, only the player moves through W,
   and nothing changes its W by itself (in Fourfold Siege the road itself ramps through W at fixed, marked spots). */
(function () {
  'use strict';
  const X = window.XG; if (!X) return;
  const { shell, store, clamp, txt, tone, noise, FONT, AX, rot, mul, apply, I4, mkShape } = X;
  const rnd = X.rnd, R = X.rand;
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const chime = (i, v) => { const f = 392 * Math.pow(2, PENTA[((i % 11) + 11) % 11] / 12); tone(f, 1.6, 'sine', v || .09); tone(f * 2, .9, 'sine', (v || .09) * .25, 0, .02) };
  function rr(cx, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath() }
  function ptr(S, e) { const r = S.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  /* an eight-point star (two squares), the khatam of Omani tiles and doors */
  function star8(cx, x, y, r, rotA) { cx.beginPath(); for (let i = 0; i < 16; i++) { const a = (rotA || 0) + i * Math.PI / 8, q = i % 2 ? r * .7654 : r; cx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } cx.closePath() }
  /* clickable areas drawn on the canvas, rebuilt every frame */
  function hitList() { const L = []; return { clear() { L.length = 0 }, add(x, y, w, h, fn) { L.push([x, y, w, h, fn]) }, at(px, py) { for (let i = L.length - 1; i >= 0; i--) { const [x, y, w, h, fn] = L[i]; if (px >= x && px <= x + w && py >= y && py <= y + h) return fn } return null } } }
  /* floating score numbers */
  function floaters() {
    const F = []; return {
      add(x, y, s, col, size) { F.push({ x, y, s, col: col || '#fff', t: 1.1, size: size || 16 }); if (F.length > 40) F.shift() },
      draw(cx, dt) { for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t -= dt; f.y -= dt * 34; if (f.t <= 0) { F.splice(i, 1); continue } cx.globalAlpha = clamp(f.t * 1.6, 0, 1); cx.lineWidth = 3; cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.font = '800 ' + f.size + 'px ' + FONT; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.strokeText(f.s, f.x, f.y); cx.fillStyle = f.col; cx.fillText(f.s, f.x, f.y) } cx.globalAlpha = 1 },
      clear() { F.length = 0 }
    }
  }
  /* a coach that teaches a game on its first play: each step waits for the player to do the thing */
  function coach(S, key, steps) {
    let i = -1, t = 0; const done = () => store.get(key, 0);
    const hint = on => { S.pad.querySelectorAll('button.xgHint').forEach(b => b.classList.remove('xgHint')); if (on && steps[i] && steps[i].btn) steps[i].btn().forEach(b => b && b.classList.add('xgHint')) };
    return {
      start(force) { if (done() && !force) { i = -1; return } i = 0; t = 0; hint(true) },
      stop() { i = -1; hint(false) },
      did(ev) { if (i < 0 || !steps[i]) return; if (steps[i].ev === ev) { i++; t = 0; S.sfx('pick'); if (i >= steps.length) { store.set(key, 1); i = -1; hint(false) } else hint(true) } },
      on: () => i >= 0,
      draw(cx, dt, x, y, w) {
        if (i < 0) return; t += dt; const st = steps[i]; if (st.ev === 'auto' && t > (st.wait || 6)) { this.did('auto'); return }
        const pad = 12, lines = []; cx.font = '600 14px ' + FONT; let cur = '';
        for (const word of st.text.split(' ')) { const tr = cur ? cur + ' ' + word : word; if (cx.measureText(tr).width > w - pad * 2 - 30) { lines.push(cur); cur = word } else cur = tr } lines.push(cur);
        const h = 30 + lines.length * 19, y0 = y - h, pul = .75 + .25 * Math.sin(t * 5);
        cx.fillStyle = 'rgba(12,10,22,.9)'; rr(cx, x, y0, w, h, 12); cx.fill(); cx.strokeStyle = 'rgba(255,210,122,' + pul + ')'; cx.lineWidth = 2; rr(cx, x, y0, w, h, 12); cx.stroke();
        txt(cx, 'TIP ' + (i + 1) + ' / ' + steps.length, x + pad, y0 + 14, '800 10px ' + FONT, '#ffd27a', 'left');
        lines.forEach((l, k) => txt(cx, l, x + pad, y0 + 32 + k * 19, '600 14px ' + FONT, '#fff', 'left'));
      }
    }
  }
  /* the 2-faces of a regular 4D shape, as lists of its edges: triangles, or squares for the tesseract */
  function faceEdges(sh) {
    const n = sh.V.length, adj = Array.from({ length: n }, () => new Set()); for (const [a, b] of sh.E) { adj[a].add(b); adj[b].add(a) }
    const F = []; for (let a = 0; a < n; a++) for (const b of adj[a]) if (b > a) for (const c of adj[b]) if (c > b && adj[a].has(c)) F.push([a, b, c]);
    if (!F.length) { const seen = new Set(); for (let a = 0; a < n; a++) for (let d = a + 1; d < n; d++) { if (adj[a].has(d)) continue; const cm = [...adj[a]].filter(x => adj[d].has(x)); if (cm.length === 2) { const k = [a, d, ...cm].sort((p, q) => p - q).join(); if (!seen.has(k)) { seen.add(k); F.push([a, cm[0], d, cm[1]]) } } } }
    const eid = new Map(); sh.E.forEach(([a, b], i) => { eid.set(a + ',' + b, i); eid.set(b + ',' + a, i) });
    return F.map(f => f.map((v, i) => eid.get(v + ',' + f[(i + 1) % f.length])))
  }
  /* the true 3D slice of a 4D shape by the hyperplane w = c: where its edges cross the hyperplane,
     joined wherever two crossing edges share a 2-face. V are the shape's (turned) 4D corners. */
  function slice4(V, E, FE, c) {
    const pt = new Int16Array(E.length).fill(-1), P = [];
    for (let i = 0; i < E.length; i++) { const A = V[E[i][0]], B = V[E[i][1]], wa = A[3] - c, wb = B[3] - c; if ((wa < 0) !== (wb < 0)) { const t = wa / (wa - wb); pt[i] = P.length; P.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]) } }
    const L = []; for (const fe of FE) { let a = -1, b = -1, n = 0; for (const e of fe) if (pt[e] >= 0) { n++; if (a < 0) a = pt[e]; else b = pt[e] } if (n === 2) L.push([a, b]) }
    return { P, L }
  }
  function hull2(pts) { /* convex hull of 2D points (monotone chain) */
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
    lo.pop(); up.pop(); return lo.concat(up)
  }
  /* a fixed 4D turn made from a number: the shape's own pose, chosen once, never changing by itself */
  function pose(seed) { const a = seed * 1.7, b = seed * 2.3 + 1, c = seed * .9 + 2, d = seed * 3.1 + .5; return mul(mul(rot(0, 3, a), rot(1, 3, b)), mul(rot(2, 3, c), rot(0, 1, d))) }

  /* ================= PRO · TESSERA MERGE =================
     Slide-and-merge in a 3x3x3x3 hypercube: 81 rooms, eight directions, made like an Omani mosaic.
     The big view is one true 3D slice of the hypercube: the three Z boards at your view W. Every tile is a small
     hypersphere, so its slice has radius √(R² − dw²): it shrinks as you leave its W and the next layer grows in.
     The 4D map beside it lays all 81 rooms out flat, one row per W, so you can plan. Tiles slide through W only
     when you slide them, and your view moves through W only when you move it.
     Classic (endless, aim for 2048) and 12 quests with goals, stone pillars and stars. */
  function tesseraMerge(root) {
    const CELLS = 81, TR = .62, AT = .13;
    const co = i => [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9) % 3, Math.floor(i / 27)];
    const idx = (x, y, z, w) => x + 3 * y + 9 * z + 27 * w, ST = [1, 3, 9, 27];
    const LINES = [0, 1, 2, 3].map(a => { const o = []; for (let i = 0; i < CELLS; i++) if (co(i)[a] === 0) o.push([i, i + ST[a], i + 2 * ST[a]]); return o });
    const TC = [null, '#efe0bf', '#ecc995', '#f2a65a', '#ee8434', '#e4603e', '#c8373f', '#25b3a5', '#138a80', '#2f63c6', '#3a3f9e', '#f5c542', '#9b59d6', '#d046a0', '#f4f4f4'];
    const WCOL = ['#3fd6c8', '#f4b942', '#ff7a90'], WNAME = ['W 0', 'W 1', 'W 2'];
    const LV = [
      { n: 'First steps', goal: ['tile', 5], par: 45, t: 'Make a 32 tile' },
      { n: 'Through W', goal: ['wm', 4], par: 30, t: 'Merge 4 times while sliding in W (F or R)' },
      { n: 'Pillars', goal: ['tile', 6], par: 80, stones: [[1, 1, 1, 1], [1, 1, 0, 1], [1, 1, 2, 1], [1, 1, 1, 0], [1, 1, 1, 2]], t: 'Make a 64 around five stone pillars' },
      { n: 'Sand rush', goal: ['score', 1200], lim: 45, par: 32, t: 'Score 1,200 points in 45 moves' },
      { n: 'Combo', goal: ['combo', 4], par: 30, t: 'Reach a ×4 combo: 2+ merges on 4 moves in a row' },
      { n: 'Hundred and more', goal: ['tile', 7], lim: 170, par: 115, t: 'Make a 128 in 170 moves' },
      { n: 'Stone garden', goal: ['tile', 7], lim: 220, par: 140, stones: [0, 1, 2].flatMap(w => [0, 1, 2].map(z => [1, 1, z, w])), t: 'Make a 128 with a stone pillar through every board' },
      { n: 'Deep W', goal: ['wm', 15], lim: 130, par: 85, t: 'Merge 15 times while sliding in W, in 130 moves' },
      { n: 'Chain', goal: ['chain', 5], par: 70, t: 'Make 5 merges with one move' },
      { n: 'Merchant of Muscat', goal: ['score', 6000], lim: 160, par: 115, t: 'Score 6,000 points in 160 moves' },
      { n: 'Fortress', goal: ['tile', 8], lim: 340, par: 230, stones: [[0, 0, 0, 1], [2, 0, 0, 1], [0, 2, 0, 1], [2, 2, 0, 1], [0, 0, 2, 1], [2, 0, 2, 1], [0, 2, 2, 1], [2, 2, 2, 1]], t: 'Make a 256 with the corners of W 1 walled' },
      { n: 'Grand Tessellator', goal: ['tile', 9], par: 430, t: 'Make a 512 tile' }
    ];
    let g = Array(CELLS).fill(null), ghosts = [], animT = 1, uid = 0;
    let score = 0, moves = 0, best = 0, state = 'idle', lvl = -1, combo = 0, maxCombo = 0, maxChain = 0, undos = 2, hammers = 1, hamOn = false, hist = null, wM = 0, wilds = 0;
    let vw = 1, tw = 1, sel = 0, msg = '', msgT = 0, flash = 0, lastDir = -1, comboT = 0, bgC = null, bgKey = '', won2048 = false, lastMade = 0;
    const UI = hitList(), FL = floaters();
    const stars = () => { const s = store.get('merge-stars', []); return Array.isArray(s) ? s : [] };
    const S = shell(root, {
      id: 'merge', tier: 'pro', name: 'Tessera Merge', title: 'TESSERA MERGE', music: 98, frame, key, start: begin,
      intro: '<p>81 rooms in a 3 × 3 × 3 × 3 hypercube, laid like an Omani mosaic. The big view is <b>one true 3D slice</b>: the three Z boards at <b>your W</b>. Every tile is a small hypersphere, so its slice shrinks and vanishes as you leave its W. The <b>4D map</b> beside it shows every W row at once.</p><p>Every move slides <b>all</b> tiles one way, in one of the eight directions of 4D. Equal tiles that meet join into one worth double. Make two or more merges on moves in a row for a <b>combo</b>, catch the ★ wild tiles, undo a mistake, smash a tile with the hammer. Play <b>Classic</b> to 2048 and beyond, or the <b>12 quests</b> with stone pillars, goals and stars.</p>',
      keys: '<b>←↑↓→</b>, <b>WASD</b> or swipe: X and Y · <b>Q E</b> Z · <b>F R</b> slide in W · <b>1 2 3</b>, <b>[ ]</b>, the wheel or tap the 4D map: move your view through W · <b>U</b> undo · <b>H</b> hammer · <b>P</b> pause',
      ach: [['t128', 'Builder', 'Make a 128 tile'], ['t512', 'Architect', 'Make a 512 tile'], ['t2048', 'Tessellator', 'Make a 2048 tile'], ['chain', 'Chain reaction', 'Make 6 merges in one move'], ['wmove', 'W-thinker', 'Win 200 points with one move in W'], ['s20k', 'Grandmaster', 'Score 20,000 in one game'], ['combo8', 'Unstoppable', 'Reach a ×8 combo'], ['wild', 'Wild hand', 'Merge 10 wild ★ tiles'], ['q12', 'Quest master', 'Clear all 12 quests'], ['st30', 'Star collector', 'Earn 30 quest stars']]
    });
    const gXY = S.group('X Y', [['←', () => move(0, -1)], ['→', () => move(0, 1)], ['↑', () => move(1, 1)], ['↓', () => move(1, -1)]]);
    const gZ = S.group('Z', [['Q −', () => move(2, -1)], ['E +', () => move(2, 1)]]);
    const gW = S.group('Slide W', [['F −', () => move(3, -1)], ['R +', () => move(3, 1)]]);
    const gL = S.group('Look W', [['◀', () => look(-1), null, 'Move your view to W − 1 ( [ )'], ['▶', () => look(1), null, 'Move your view to W + 1 ( ] )']]);
    const gT = S.group('', [['↶ 2', () => undo(), null, 'Undo the last move (U)'], ['🔨 1', () => toggleHammer(), null, 'Hammer: then tap a tile to smash it (H)']]);
    S.tools(); S.menu();
    const btns = gr => [...gr.querySelectorAll('button')];
    const CO = coach(S, 'merge-tut', [
      { ev: 'xy', text: 'Swipe on the board or press the arrow keys to slide every tile in X and Y. Two equal tiles that meet join into one.', btn: () => btns(gXY) },
      { ev: 'z', text: 'Press Q or E (the Z buttons) to slide every tile between the three Z boards.', btn: () => btns(gZ) },
      { ev: 'w', text: 'Press F or R (Slide W) to slide every tile through W. Watch them shrink out of your slice and land in another W row of the 4D map.', btn: () => btns(gW) },
      { ev: 'look', text: 'Press 1, 2, 3, or tap a row of the 4D map, to move your view through W. Only you can move your view.', btn: () => btns(gL) },
      { ev: 'auto', text: 'Make 2 or more merges on moves in a row for a combo multiplier. U undoes a move, H then a tap smashes a tile. Good luck!', wait: 7 }
    ]);
    root.xgDebug = () => ({ vw, tw, state, lvl, score, moves, combo, undos, hammers, best: best ? 2 ** best : 0, tiles: g.filter(t => t && t.k !== 'stone').length, stones: g.filter(t => t && t.k === 'stone').length, layer: [0, 1, 2].map(w => g.slice(27 * w, 27 * w + 27).filter(v => v).length), coach: CO.on() });
    root.xgTest = { move, look, undo, pick: i => startLevel(i), grid: () => g.map(t => t ? (t.k === 'stone' ? 'S' : t.k === 'wild' ? '*' : 2 ** t.v) : 0), set: (i, v) => { g[i] = v ? { v, id: ++uid, from: i } : null } };
    function padUI() { const b = btns(gT); b[0].textContent = '↶ ' + undos; b[1].textContent = '🔨 ' + hammers; b[1].classList.toggle('on', hamOn) }
    const isStone = t => t && t.k === 'stone';
    const canMerge = (a, b) => !!a && !!b && !isStone(a) && !isStone(b) && !(a.k === 'wild' && b.k === 'wild') && (a.k === 'wild' || b.k === 'wild' || a.v === b.v);
    function empties() { const e = []; for (let i = 0; i < CELLS; i++) if (!g[i]) e.push(i); return e }
    function spawn() {
      const e = empties(); if (!e.length) return; const i = e[rnd(e.length)];
      const wildOk = moves > 15 && (lvl < 0 || lvl >= 3) && !g.some(t => t && t.k === 'wild');
      g[i] = wildOk && R() < .035 ? { k: 'wild', v: 0, id: ++uid, from: i, grow: 0 } : { v: R() < .88 ? 1 : 2, id: ++uid, from: i, grow: 0 }
    }
    function reset() { g = Array(CELLS).fill(null); ghosts = []; animT = 1; score = 0; moves = 0; best = 1; combo = 0; maxCombo = 0; maxChain = 0; wM = 0; wilds = 0; undos = 2; hammers = 1; hamOn = false; hist = null; vw = tw = 1; won2048 = false; lastMade = 1; FL.clear() }
    function begin(mode) { reset(); if (mode === 'daily') { lvl = -1; startPlay() } else { state = 'select'; const st = stars(); sel = 0; padUI() } }
    function startPlay() { reset(); const L = lvl >= 0 ? LV[lvl] : null; if (L && L.stones) for (const s of L.stones) { const i = idx(...s); g[i] = { k: 'stone', v: 0, id: ++uid, from: i } } for (let i = 0; i < 6; i++) spawn(); state = 'play'; padUI(); if (lvl < 0) CO.start(); say(L ? 'Quest ' + (lvl + 1) + ': ' + L.t : 'Classic: reach 2048, and beyond'); S.sfx('lock') }
    function startLevel(i) { const st = stars(); if (i > 0 && !(st[i - 1] > 0)) { say('Clear quest ' + i + ' first'); S.sfx('bump'); return } lvl = i; startPlay() }
    function say(s, t) { msg = s; msgT = t || 2.4 }
    function canMove() {
      if (empties().length) return true;
      for (let a = 0; a < 4; a++) for (const L of LINES[a]) for (let k = 0; k < 2; k++) if (canMerge(g[L[k]], g[L[k + 1]])) return true; return false
    }
    function look(d, abs) {
      if (state !== 'play' || S.paused) return; const n = abs != null ? abs : clamp(tw + d, 0, 2);
      if (n === tw) { S.sfx('bump'); return } tw = n; S.sfx('phase'); CO.did('look')
    }
    function snapshot() { return { g: g.map(t => t ? Object.assign({}, t) : null), score, combo, moves, wM, best, maxCombo, maxChain } }
    function undo() {
      if (state !== 'play' || S.paused) return; if (!hist) { say('Nothing to undo'); S.sfx('bump'); return } if (undos <= 0) { say('No undos left'); S.sfx('bump'); return }
      ({ g, score, combo, moves, wM, best, maxCombo, maxChain } = hist); g.forEach((t, i) => { if (t) { t.from = i; t.grow = 1; t.pop = 0; t.fresh = 0 } }); hist = null; undos--; ghosts = []; animT = 1;
      tone(700, .18, 'triangle', .08, 300); say('Move undone · ' + undos + ' left'); padUI()
    }
    function toggleHammer() { if (state !== 'play') return; if (!hammers && !hamOn) { say('No hammers left. Reach a ×5 combo to earn one'); S.sfx('bump'); return } hamOn = !hamOn; S.sfx('click'); say(hamOn ? 'Tap a tile in the slice or on the 4D map to smash it' : 'Hammer put away'); padUI() }
    function smash(i) {
      const t = g[i]; if (!t) return false; hist = snapshot(); g[i] = null; hammers--; hamOn = false; padUI();
      noise(.35, .22, 3000, 150); tone(110, .3, 'square', .08, 60); S.shake(6); const p = posOf(i); if (p) S.burst(p[0], p[1], t.k === 'stone' ? '#bba98a' : TC[Math.min(14, t.v)] || '#fff', 26, 170); say(t.k === 'stone' ? 'Pillar smashed' : 'Tile smashed'); return true
    }
    function move(axis, sgn) {
      if (state !== 'play' || S.paused) return; if (hamOn) { hamOn = false; padUI() }
      if (animT < 1) settle();
      const snap = snapshot(); let changed = false, merges = 0, gain = 0, wildM = 0; ghosts = [];
      const ng = Array(CELLS).fill(null); for (let i = 0; i < CELLS; i++) if (isStone(g[i])) { ng[i] = g[i]; g[i].from = i }
      for (const L0 of LINES[axis]) {
        const L = sgn > 0 ? L0.slice().reverse() : L0, segs = [[]];
        for (const c of L) { if (isStone(g[c])) segs.push([]); else segs[segs.length - 1].push(c) }
        for (const sg of segs) {
          const tl = sg.filter(c => g[c]).map(c => ({ t: g[c], c })); let k = 0;
          for (let j = 0; j < tl.length; j++) {
            const a = tl[j], b = tl[j + 1], dst = sg[k++];
            if (b && canMerge(a.t, b.t)) {
              const v = (a.t.k === 'wild' ? b.t.v : a.t.v) + 1; if (a.t.k === 'wild' || b.t.k === 'wild') wildM++;
              ghosts.push({ t: a.t, from: a.c, to: dst }, { t: b.t, from: b.c, to: dst });
              ng[dst] = { v, id: ++uid, from: dst, fresh: 1 }; merges++; gain += 2 ** v; changed = true; j++
            } else { ng[dst] = a.t; a.t.from = a.c; a.t.fresh = 0; if (a.c !== dst) changed = true }
          }
        }
      }
      if (!changed) { S.sfx('bump'); return }
      hist = snap; g = ng; moves++; animT = 0; lastDir = axis * 2 + (sgn > 0 ? 0 : 1); flash = 1;
      combo = merges >= 2 ? combo + 1 : merges ? combo : 0; maxCombo = Math.max(maxCombo, combo); maxChain = Math.max(maxChain, merges);
      const mult = 1 + .25 * Math.min(8, Math.max(0, combo - 1)), got = Math.round(gain * mult); score += got;
      if (axis === 3) wM += merges; wilds += wildM;
      spawn(); spawn(); const nb = Math.max(...g.map(t => t && t.k !== 'stone' && t.k !== 'wild' ? t.v : 0)); best = nb;
      CO.did(axis < 2 ? 'xy' : axis === 2 ? 'z' : 'w');
      /* sound and words */
      if (axis === 3) S.sfx('phase'); else noise(.12, .05, 2400, 500);
      if (merges) { const vs = ng.filter(t => t && t.fresh).map(t => t.v).sort((a, b) => a - b); vs.slice(0, 6).forEach((v, i) => setTimeout(() => chime(v + 1, .085), 40 + i * 55)); if (wildM) S.sfx('orb') }
      if (combo >= 2 && merges) { comboT = 1; if (combo % 5 === 0 && merges >= 2) { hammers = Math.min(3, hammers + 1); padUI(); say('×' + combo + ' combo! +1 hammer'); [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, 'triangle', .09, 0, i * .06)) } }
      if (nb > lastMade && nb >= 7) { lastMade = nb; undos++; padUI(); say('New tile ' + (2 ** nb).toLocaleString() + '! +1 undo'); S.sfx('level') } else if (nb > lastMade) lastMade = nb;
      if (merges >= 4 && !msgT) say(merges + ' merges at once!', 1.6); if (merges >= 4) S.shake(3 + merges);
      if (best >= 7) S.ach('t128'); if (best >= 9) S.ach('t512'); if (best >= 11) { S.ach('t2048'); if (!won2048 && lvl < 0) { won2048 = true; say('2048! The hypercube is yours. Keep going!', 4); S.sfx('lock'); S.shake(10) } }
      if (merges >= 6) S.ach('chain'); if (axis === 3 && got >= 200) S.ach('wmove'); if (score >= 20000) S.ach('s20k'); if (maxCombo >= 8) S.ach('combo8'); if (wilds >= 10 || store.get('merge-wilds', 0) + wildM >= 10) S.ach('wild'); if (wildM) store.set('merge-wilds', store.get('merge-wilds', 0) + wildM);
      /* the quest goal */
      if (lvl >= 0) {
        const L = LV[lvl], [gt, gv] = L.goal, val = gt === 'tile' ? best : gt === 'score' ? score : gt === 'wm' ? wM : gt === 'combo' ? maxCombo : maxChain;
        if (val >= gv) { win(); return }
        if (L.lim && moves >= L.lim) { lose('OUT OF MOVES', 'The quest needed: ' + L.t + '.'); return }
      }
      if (!canMove()) lose('NO MOVES LEFT', 'Your biggest tile: <b>' + (2 ** best).toLocaleString() + '</b>, in <b>' + moves + '</b> moves.')
    }
    function win() {
      const L = LV[lvl], st = stars(), n = moves <= L.par ? 3 : moves <= L.par * 1.5 ? 2 : 1, prev = st[lvl] || 0; st[lvl] = Math.max(prev, n); store.set('merge-stars', st);
      const tot = st.reduce((a, b) => a + (b || 0), 0); if (st.filter(x => x > 0).length >= 12) S.ach('q12'); if (tot >= 30) S.ach('st30');
      state = 'won'; S.sfx('lock'); S.shake(8); say('Quest cleared!', 3); for (let i = 0; i < 5; i++) setTimeout(() => S.burst(S.W * (.2 + .15 * i), S.H * .4, ['#f5c542', '#25b3a5', '#ee8434', '#ff7a90', '#fff'][i], 30, 220), i * 120);
      const bonus = n * 500; score += bonus;
      setTimeout(() => { state = 'idle'; CO.stop(); S.finish(score, 'QUEST ' + (lvl + 1) + ' CLEARED', '<span style="font-size:26px;color:#f5c542">' + '★'.repeat(n) + '<span style="opacity:.3">' + '★'.repeat(3 - n) + '</span></span><br>' + L.n + ' in <b>' + moves + '</b> moves (3 stars in ' + L.par + ' or fewer). Star bonus <b>+' + bonus + '</b>.' + (lvl < 11 ? '<br>Quest ' + (lvl + 2) + ' is open.' : '<br>Every quest is cleared!')) }, 1500)
    }
    function lose(title, line) { state = 'dead'; S.sfx('fail'); setTimeout(() => { state = 'idle'; CO.stop(); S.finish(score, title, line + (lvl >= 0 ? '<br>Quest ' + (lvl + 1) + ': ' + LV[lvl].n + '. Try again!' : '')) }, 1300) }
    function settle() { animT = 1; ghosts = []; g.forEach(t => { if (t && t.fresh) { t.fresh = 0; t.pop = 1 } }) }
    function key(k, down) {
      if (!down) return false;
      if (state === 'select') {
        const cols = lay().land ? 4 : 3;
        if (k === 'ArrowRight' || k === 'd') sel = Math.min(12, sel + 1); else if (k === 'ArrowLeft' || k === 'a') sel = Math.max(0, sel - 1);
        else if (k === 'ArrowDown' || k === 's') sel = sel === 0 ? 1 : Math.min(12, sel + cols); else if (k === 'ArrowUp' || k === 'w') sel = sel <= cols ? 0 : sel - cols;
        else if (k === 'Enter' || k === ' ') { if (sel === 0) { lvl = -1; startPlay() } else startLevel(sel - 1) } else return false; S.sfx('click'); return true
      }
      if (state !== 'play') return false;
      if (k === '[') { look(-1); return true } if (k === ']') { look(1); return true } if (/^[1-3]$/.test(k)) { look(0, +k - 1); return true }
      if (k === 'u' || k === 'Backspace') { undo(); return true } if (k === 'h') { toggleHammer(); return true }
      const m = { ArrowLeft: [0, -1], a: [0, -1], ArrowRight: [0, 1], d: [0, 1], ArrowUp: [1, 1], w: [1, 1], ArrowDown: [1, -1], s: [1, -1], q: [2, -1], e: [2, 1], f: [3, -1], r: [3, 1] }[k]; if (!m) return false; move(m[0], m[1]); return true
    }
    /* layout: the slice (three Z boards) and the 4D map (all W rows) */
    let LY = null, LK = '';
    function lay() {
      const { W, H } = S, k = W + 'x' + H; if (k === LK && LY) return LY; LK = k;
      const top = W < 560 ? 70 : 58, bot = 40, land = W > H * 1.08, o = { land };
      if (land) {
        const aw = clamp(W * .31, 160, 360), room = H - top - bot - 20, bs = Math.max(60, Math.min((W - aw - 70) / 3.3, room)), gap = bs * .13, sw = bs * 3 + gap * 2;
        o.bs = bs; o.bx = 28 + (W - aw - 50 - sw) / 2; o.by = top + 14 + (room - bs) / 2; o.step = [bs + gap, 0];
        const ms = Math.min((aw - 26) / 3.3, (H - top - bot - 46) / 3.4), mg = ms * .14; o.ms = ms; o.mg = mg; o.ax = W - aw + (aw - (3 * ms + 2 * mg)) / 2 - 6; o.ay = top + 30 + ((H - top - bot - 30) - (3 * ms + 2 * mg)) / 2
      } else {
        const room = H - top - bot, gap = 22, bs = Math.max(56, Math.min((room - 2 * gap) / 3, W * .44));
        o.bs = bs; o.bx = 16; o.by = top + 6 + (room - (bs * 3 + gap * 2)) / 2; o.step = [0, bs + gap];
        const aw = W - o.bx - bs - 26, ms = Math.min((aw - 6) / 3.25, (room - 40) / 3.5), mg = ms * .12; o.ms = ms; o.mg = mg; o.ax = o.bx + bs + 20 + (aw - (3 * ms + 2 * mg)) / 2; o.ay = top + 24 + (room - 24 - (3 * ms + 2 * mg)) / 2
      }
      return LY = o
    }
    /* where a point of the hypercube is drawn: in the slice (x,y,z) and on the map (x,y,z,w) */
    const slicePos = (L, p) => { const c = L.bs / 3; return [L.bx + L.step[0] * p[2] + (p[0] + .5) * c, L.by + L.step[1] * p[2] + (2 - p[1] + .5) * c] };
    const mapPos = (L, p) => { const c = L.ms / 3, s = L.ms + L.mg; return [L.ax + p[2] * s + (p[0] + .5) * c, L.ay + (2 - p[3]) * s + (2 - p[1] + .5) * c] };
    function posOf(i) { const L = lay(), p = co(i), k = TR * TR - (p[3] - vw) ** 2; return k > 0 ? slicePos(L, p) : mapPos(L, p) }
    const ez = t => 1 - Math.pow(1 - t, 3);
    function at4(from, to, t) { const a = co(from), b = co(to); return a.map((v, i) => v + (b[i] - v) * t) }
    function drawTile(cx, x, y, r, t, al, ringCol, small) {
      if (r < 1.5) return; cx.globalAlpha = al;
      if (t.k === 'stone') {
        const gr = cx.createLinearGradient(x - r, y - r, x + r, y + r); gr.addColorStop(0, '#cdbb98'); gr.addColorStop(1, '#7d6a4f'); cx.fillStyle = gr; rr(cx, x - r, y - r, r * 2, r * 2, r * .22); cx.fill();
        cx.strokeStyle = 'rgba(60,45,30,.6)'; cx.lineWidth = Math.max(1, r * .06); for (let k = -1; k <= 1; k++) { cx.beginPath(); cx.moveTo(x - r * .8, y + k * r * .5); cx.lineTo(x + r * .8, y + k * r * .5); cx.stroke() }
        cx.globalAlpha = 1; return
      }
      const v = t.v, col = t.k === 'wild' ? '#ffffff' : TC[Math.min(14, v)];
      if (v >= 11 || t.k === 'wild') { cx.shadowColor = t.k === 'wild' ? '#9ff' : '#ffd860'; cx.shadowBlur = r * .9 }
      const gr = cx.createLinearGradient(x - r, y - r, x + r, y + r);
      if (t.k === 'wild') { const h = (S.time * 90) % 360; gr.addColorStop(0, 'hsl(' + h + ',90%,72%)'); gr.addColorStop(1, 'hsl(' + (h + 120) + ',90%,60%)') } else { gr.addColorStop(0, col); gr.addColorStop(1, shade(col, -.22)) }
      cx.fillStyle = gr; rr(cx, x - r, y - r, r * 2, r * 2, r * .26); cx.fill(); cx.shadowBlur = 0;
      cx.fillStyle = 'rgba(255,255,255,.22)'; rr(cx, x - r + r * .1, y - r + r * .08, r * 1.8, r * .55, r * .2); cx.fill();
      if (v >= 7 && t.k !== 'wild' && r > 10) { cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = 1; star8(cx, x, y, r * .78, S.time * .2); cx.stroke() }
      if (ringCol) { cx.strokeStyle = ringCol; cx.lineWidth = Math.max(1.5, r * .1); rr(cx, x - r, y - r, r * 2, r * 2, r * .26); cx.stroke() }
      if (r > (small ? 6 : 8)) { const s = t.k === 'wild' ? '★' : String(2 ** v), fs = r * (s.length > 3 ? .62 : s.length > 2 ? .78 : 1) * (small ? 1 : .95); txt(cx, s, x, y + 1, '800 ' + Math.round(fs) + 'px ' + FONT, t.k === 'wild' ? '#3a2a10' : v <= 2 || v === 11 ? '#4a3420' : '#fff') }
      cx.globalAlpha = 1
    }
    function shade(hex, f) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(clamp(v + (f < 0 ? v * f : (255 - v) * f), 0, 255))); return 'rgb(' + c.join(',') + ')' }
    function background(cx, W, H) {
      const k = W + 'x' + H; if (k !== bgKey) {
        bgKey = k; bgC = document.createElement('canvas'); bgC.width = W; bgC.height = H; const b = bgC.getContext('2d');
        const gr = b.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0b2a33'); gr.addColorStop(.55, '#0d1f2e'); gr.addColorStop(1, '#1d1430'); b.fillStyle = gr; b.fillRect(0, 0, W, H);
        b.strokeStyle = 'rgba(214,180,110,.07)'; b.lineWidth = 1; const s = 64;
        for (let y = -s; y < H + s; y += s) for (let x = -s; x < W + s; x += s) { const ox = (Math.floor(y / s) % 2) * s / 2; star8(b, x + ox, y, s * .42, Math.PI / 8); b.stroke(); b.beginPath(); b.arc(x + ox, y, s * .16, 0, 7); b.stroke() }
        const vg = b.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); b.fillStyle = vg; b.fillRect(0, 0, W, H)
      }
      cx.drawImage(bgC, 0, 0, W, H)
    }
    function tray(cx, x, y, s, col, lit) {
      cx.fillStyle = 'rgba(0,0,0,.35)'; rr(cx, x - 6, y - 3, s + 12, s + 12, 14); cx.fill();
      const gr = cx.createLinearGradient(x, y, x, y + s); gr.addColorStop(0, '#3b2c1e'); gr.addColorStop(1, '#22180f'); cx.fillStyle = gr; rr(cx, x - 7, y - 7, s + 14, s + 14, 14); cx.fill();
      cx.strokeStyle = lit ? col : 'rgba(214,180,110,.35)'; cx.lineWidth = lit ? 2.5 : 1.5; rr(cx, x - 7, y - 7, s + 14, s + 14, 14); cx.stroke();
      const c = s / 3; for (let i = 0; i < 9; i++) { const px = x + (i % 3) * c, py = y + Math.floor(i / 3) * c; cx.fillStyle = 'rgba(10,8,6,.55)'; rr(cx, px + c * .06, py + c * .06, c * .88, c * .88, c * .18); cx.fill() }
    }
    /* pointer: swipe to slide, tap the map, the menu or a tile (hammer) */
    let sw = null, wheelT = 0;
    S.cv.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY] });
    S.cv.addEventListener('pointerup', e => {
      if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= 30 && state === 'play') { if (Math.abs(dx) > Math.abs(dy)) move(0, dx > 0 ? 1 : -1); else move(1, dy < 0 ? 1 : -1); return }
      const [x, y] = ptr(S, e), f = UI.at(x, y); if (f) f()
    });
    S.cv.addEventListener('wheel', e => { if (state !== 'play') return; e.preventDefault(); const t = performance.now(); if (t - wheelT < 160) return; wheelT = t; look(e.deltaY > 0 ? -1 : 1) }, { passive: false });
    function drawSelect(cx, W, H) {
      const st = stars(), land = W > H * 1.08, cols = land ? 4 : 3;
      txt(cx, 'TESSERA MERGE', W / 2, 50, '800 ' + (W < 500 ? 22 : 28) + 'px ' + FONT, '#f5d48a');
      txt(cx, 'Choose Classic or a quest', W / 2, 78, '600 13px ' + FONT, '#cfc3a6');
      const cw = Math.min(W - 40, 560), cxp = (W - cw) / 2, cy = 96, ch = 64, on0 = sel === 0;
      const gr = cx.createLinearGradient(cxp, cy, cxp + cw, cy + ch); gr.addColorStop(0, '#25b3a5'); gr.addColorStop(1, '#2f63c6'); cx.fillStyle = gr; rr(cx, cxp, cy, cw, ch, 14); cx.fill();
      if (on0) { cx.strokeStyle = '#ffd27a'; cx.lineWidth = 3; rr(cx, cxp, cy, cw, ch, 14); cx.stroke() }
      txt(cx, '∞  CLASSIC', cxp + 20, cy + 24, '800 20px ' + FONT, '#fff', 'left'); txt(cx, 'Endless: reach 2048 and beyond · best ' + store.get('merge', 0).toLocaleString(), cxp + 20, cy + 46, '600 12px ' + FONT, 'rgba(255,255,255,.85)', 'left');
      UI.add(cxp, cy, cw, ch, () => { lvl = -1; startPlay() });
      const gy = cy + ch + 18, rows = Math.ceil(12 / cols), gh = Math.min(86, (H - gy - 20) / rows - 8), gw = (cw - (cols - 1) * 8) / cols;
      for (let i = 0; i < 12; i++) {
        const x = cxp + (i % cols) * (gw + 8), y = gy + Math.floor(i / cols) * (gh + 8), open = i === 0 || st[i - 1] > 0, s = st[i] || 0, on = sel === i + 1;
        cx.fillStyle = open ? 'rgba(59,44,30,.92)' : 'rgba(30,24,20,.7)'; rr(cx, x, y, gw, gh, 12); cx.fill();
        cx.strokeStyle = on ? '#ffd27a' : open ? 'rgba(214,180,110,.45)' : 'rgba(255,255,255,.08)'; cx.lineWidth = on ? 3 : 1.5; rr(cx, x, y, gw, gh, 12); cx.stroke();
        txt(cx, open ? String(i + 1) : '🔒', x + 14, y + 17, '800 15px ' + FONT, open ? '#f5d48a' : '#776', 'left');
        txt(cx, '★★★'.slice(0, s) , x + gw - 10, y + 17, '700 13px ' + FONT, '#f5c542', 'right'); if (s < 3) txt(cx, '★'.repeat(3 - s), x + gw - 10 - s * 13, y + 17, '700 13px ' + FONT, 'rgba(255,255,255,.18)', 'right');
        txt(cx, LV[i].n, x + 14, y + gh * .5 + 6, '700 ' + (gw < 120 ? 11 : 13) + 'px ' + FONT, open ? '#fff' : '#887', 'left');
        if (gh > 60) { cx.save(); cx.beginPath(); cx.rect(x + 4, y, gw - 8, gh); cx.clip(); txt(cx, LV[i].t, x + 14, y + gh - 15, '500 10px ' + FONT, open ? '#cfc3a6' : '#665', 'left'); cx.restore() }
        UI.add(x, y, gw, gh, () => startLevel(i))
      }
    }
    function frame(dt) {
      const { cx, W, H } = S; UI.clear(); background(cx, W, H);
      if (state === 'select') { drawSelect(cx, W, H); FL.draw(cx, dt); S.hud([['MODE', 'choose']]); if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, H - 20, '700 14px ' + FONT, '#ffd27a'); cx.globalAlpha = 1 } return }
      if (animT < 1) { animT = Math.min(1, animT + dt / AT); if (animT >= 1) settle() }
      for (const t of g) if (t) { if (t.pop > 0) t.pop = Math.max(0, t.pop - dt * 4); if (t.grow != null && t.grow < 1 && animT >= 1) t.grow = Math.min(1, t.grow + dt * 6) }
      flash = Math.max(0, flash - dt * 2.5); comboT = Math.max(0, comboT - dt * .8);
      if (vw !== tw) { const d = tw - vw, st = dt * 2.8; vw = Math.abs(d) <= st ? tw : vw + Math.sign(d) * st }
      const L = lay(), e = ez(animT), c = L.bs / 3, ms = L.ms, mc = ms / 3;
      /* the three Z boards of your slice */
      for (let z = 0; z < 3; z++) { const bx = L.bx + L.step[0] * z, by = L.by + L.step[1] * z; tray(cx, bx, by, L.bs, WCOL[Math.round(vw)], false); txt(cx, 'Z ' + z, bx + L.bs / 2, by + L.bs + (L.land ? 18 : 13), '700 11px ' + FONT, '#d6b46e') }
      const list = [];
      g.forEach((t, i) => { if (!t) return; if (animT < 1 && (t.fresh || (t.grow != null && t.grow < 1))) return; list.push([t, animT < 1 ? at4(t.from, i, e) : co(i), i]) });
      if (animT < 1) for (const gh of ghosts) list.push([gh.t, at4(gh.from, gh.to, e), -1]);
      list.sort((a, b) => Math.abs(b[1][3] - vw) - Math.abs(a[1][3] - vw));
      for (const [t, p] of list) {
        const dw = p[3] - vw, q = TR * TR - dw * dw; if (q <= 0) continue; const k = Math.sqrt(q) / TR;
        const sc = (t.pop > 0 ? 1 + .22 * Math.sin(t.pop * Math.PI) : 1) * (t.grow != null && t.grow < 1 ? ez(t.grow) : 1);
        const [x, y] = slicePos(L, p); drawTile(cx, x, y, c * .43 * k * sc, t, .35 + .65 * k, Math.abs(dw) > .04 ? WCOL[clamp(Math.round(p[3]), 0, 2)] : null, false)
      }
      /* the 4D map: every W row, all at once */
      const s = ms + L.mg;
      txt(cx, '4D MAP · one row per W', L.ax + (3 * ms + 2 * L.mg) / 2, L.ay - 16, '800 11px ' + FONT, '#d6b46e');
      for (let w = 0; w < 3; w++) {
        const ry = L.ay + (2 - w) * s, here = Math.round(tw) === w;
        cx.fillStyle = here ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.18)'; rr(cx, L.ax - 26, ry - 4, 3 * ms + 2 * L.mg + 30, ms + 8, 10); cx.fill();
        txt(cx, String(w), L.ax - 14, ry + ms / 2, '800 13px ' + FONT, WCOL[w]);
        for (let z = 0; z < 3; z++) { const x0 = L.ax + z * s; cx.fillStyle = 'rgba(34,24,15,.9)'; rr(cx, x0 - 2, ry - 2, ms + 4, ms + 4, 6); cx.fill(); cx.fillStyle = 'rgba(0,0,0,.35)'; for (let q = 0; q < 9; q++) cx.fillRect(x0 + (q % 3) * mc + mc * .1, ry + Math.floor(q / 3) * mc + mc * .1, mc * .8, mc * .8); cx.strokeStyle = WCOL[w]; cx.globalAlpha = here ? .8 : .25; cx.lineWidth = 1.2; rr(cx, x0 - 2, ry - 2, ms + 4, ms + 4, 6); cx.stroke(); cx.globalAlpha = 1 }
        UI.add(L.ax - 26, ry - 4, 3 * ms + 2 * L.mg + 30, ms + 8, () => { if (hamOn) return; look(0, w) })
      }
      for (const [t, p, i] of list) { const [x, y] = mapPos(L, p), sc = t.grow != null && t.grow < 1 ? ez(t.grow) : 1; drawTile(cx, x, y, mc * .44 * sc, t, 1, null, true) }
      const my = L.ay + (2 - vw) * s + ms / 2; cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(L.ax - 30, my); cx.lineTo(L.ax - 38, my - 6); cx.lineTo(L.ax - 38, my + 6); cx.fill();
      txt(cx, 'YOU', L.ax - 34, my + 14, '800 8px ' + FONT, '#fff');
      /* hammer targets */
      if (hamOn) {
        g.forEach((t, i) => {
          if (!t) return; const p = co(i), [mx, myy] = mapPos(L, p); UI.add(mx - mc / 2, myy - mc / 2, mc, mc, () => smash(i));
          const dw = p[3] - vw; if (TR * TR - dw * dw > .1) { const [x, y] = slicePos(L, p); UI.add(x - c / 2, y - c / 2, c, c, () => smash(i)); cx.strokeStyle = 'rgba(255,90,90,' + (.5 + .4 * Math.sin(S.time * 8)) + ')'; cx.lineWidth = 2; rr(cx, x - c * .46, y - c * .46, c * .92, c * .92, 8); cx.stroke() }
        })
      }
      const slW = L.land ? L.step[0] * 2 + L.bs : L.bs;
      txt(cx, 'YOUR SLICE · W = ' + vw.toFixed(2), L.bx + slW / 2, L.by - (L.land ? 22 : 14), '800 13px ' + FONT, WCOL[Math.round(vw)]);
      if (flash > 0 && lastDir >= 0) { cx.globalAlpha = flash; txt(cx, ['+X', '−X', '+Y', '−Y', '+Z', '−Z', '+W', '−W'][lastDir], L.bx + slW / 2, L.by + (L.land ? L.bs : L.step[1] * 2 + L.bs) / 2, '800 54px ' + FONT, AX[lastDir >> 1]); cx.globalAlpha = 1 }
      if (combo >= 2 && comboT > 0) { cx.globalAlpha = clamp(comboT * 1.5, 0, 1); txt(cx, 'COMBO ×' + (1 + .25 * Math.min(8, combo - 1)).toFixed(2).replace(/0$/, ''), L.bx + slW / 2, L.land ? L.by + L.bs + 46 : L.by - 34, '800 ' + Math.round(18 + Math.min(10, combo)) + 'px ' + FONT, '#ffd27a'); cx.globalAlpha = 1 }
      FL.draw(cx, dt);
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '700 15px ' + FONT; const tw2 = cx.measureText(msg).width + 36; cx.fillStyle = 'rgba(12,10,22,.78)'; rr(cx, W / 2 - tw2 / 2, (L.land ? 58 : 66) + 4, tw2, 28, 14); cx.fill(); txt(cx, msg, W / 2, (L.land ? 58 : 66) + 18, '700 15px ' + FONT, '#fff3dc'); cx.globalAlpha = 1 }
      CO.draw(cx, dt, 12, H - 10, Math.min(W - 24, 460));
      const Lq = lvl >= 0 ? LV[lvl] : null;
      if (state === 'idle') S.hud([]);
      else if (Lq) { const [gt, gv] = Lq.goal, val = gt === 'tile' ? 2 ** best + ' / ' + 2 ** gv : gt === 'score' ? score.toLocaleString() + ' / ' + gv.toLocaleString() : gt === 'wm' ? wM + ' / ' + gv : gt === 'combo' ? '×' + maxCombo + ' / ×' + gv : maxChain + ' / ' + gv; S.hud([['QUEST ' + (lvl + 1), val], ['MOVES', moves + (Lq.lim ? ' / ' + Lq.lim : '')], ['SCORE', score.toLocaleString()], ['COMBO', '×' + combo]]) }
      else S.hud([['SCORE', score.toLocaleString()], ['BIGGEST', (2 ** best).toLocaleString()], ['MOVES', moves], ['COMBO', '×' + combo], ['FREE', empties().length]])
    }
  }

  /* ================= PRO · FOLD RUNNER =================
     An endless road in four layers of W. Only what is in your layer can touch you. */
  function foldRunner(root) {
    const FAR = 72, K = 7;
    const WCOL = ['#58a8ff', '#5ee38a', '#ffc94a', '#ff6b9a'], WRGB = ['88,168,255', '94,227,138', '255,201,74', '255,107,154'];
    let px = 1, pw = 1, vx = 1, vw = 1, jy = 0, jv = 0, dist = 0, speed = 14, obs = [], nextAt = 25, lives = 3, inv = 0, shards = 0, shifts = 0, hurdles = 0, sinceHit = 0, state = 'idle', msg = '', msgT = 0, red = 0;
    const S = shell(root, {
      id: 'runner', tier: 'pro', name: 'Fold Runner', title: 'FOLD RUNNER', music: 123, frame, key, start: begin,
      intro: '<p>Run down a road that exists in four layers of W at once. You only touch the layer you are in. Blocks in the other layers are ghosts, and you run straight through them.</p><p>Change lanes, shift up and down in W, and jump the hurdles. Some walls fill a whole layer, and some gates are open in only one W. Grab the shards and go as far as you can. It gets faster and faster.</p>',
      keys: '<b>← →</b> or <b>A D</b> lane · <b>↑ ↓</b> or <b>W S</b> shift W · <b>Space</b> jump · <b>P</b> pause',
      ach: [['d1k', 'Sprinter', 'Run 1,000 m'], ['d5k', 'Marathon of 4D', 'Run 5,000 m'], ['sh50', 'Collector', 'Grab 50 shards in one run'], ['clean', 'Untouchable', 'Run 2,000 m without a hit'], ['shift', 'Phase dancer', 'Shift W 100 times in one run'], ['jump', 'High jumper', 'Jump 25 hurdles in one run']]
    });
    S.group('Lane', [['←', () => lane(-1)], ['→', () => lane(1)]]);
    S.group('W', [['W −', () => shift(-1)], ['W +', () => shift(1)]]);
    S.group('', [['⤒ Jump', () => jump()]]); S.tools(); S.menu();
    function spawnRow(z) {
      const lvl = Math.min(1, dist / 4000), p = R();
      if (p < .30) { const n = 2 + rnd(2 + Math.floor(lvl * 4)); for (let i = 0; i < n; i++)obs.push({ z, x: rnd(3), w: rnd(4), t: 'block' }) }
      else if (p < .50) { const w = rnd(4); obs.push({ z, x: -1, w, t: 'wall' }); if (lvl > .35 && R() < .5) obs.push({ z, x: -1, w: (w + 1 + rnd(3)) % 4, t: 'wall' }) }
      else if (p < .64 && z > 260) obs.push({ z, x: -1, w: -1, t: 'gate', open: rnd(4) });
      else if (p < .80) obs.push({ z, x: R() < .5 ? -1 : rnd(3), w: R() < .6 ? -1 : rnd(4), t: 'hurdle' });
      else { const x = rnd(3), w = rnd(4); for (let i = 0; i < 5; i++)obs.push({ z: z + i * 2.2, x, w, t: 'shard' }); return z + 13 }
      if (R() < .4) obs.push({ z: z + 4.5, x: rnd(3), w: rnd(4), t: 'shard' });
      return z + Math.max(7.5, 16 - lvl * 8) + R() * 4
    }
    function begin() { px = 1; pw = 1; vx = 1; vw = 1; jy = 0; jv = 0; dist = 0; speed = 14; obs = []; nextAt = 25; lives = 3; inv = 0; shards = 0; shifts = 0; hurdles = 0; sinceHit = 0; while (nextAt < FAR) nextAt = spawnRow(nextAt); state = 'play' }
    const live = () => state === 'play' && !S.paused;
    function lane(s) { if (!live()) return; const n = clamp(px + s, 0, 2); if (n !== px) { px = n; S.sfx('click') } }
    function shift(s) { if (!live()) return; const n = clamp(pw + s, 0, 3); if (n !== pw) { pw = n; shifts++; S.sfx('phase'); if (shifts >= 100) S.ach('shift') } else S.sfx('bump') }
    function jump() { if (!live() || jy > .01) return; jv = 7.6; S.sfx('turn') }
    function hit(why) {
      if (inv > 0) return; lives--; inv = 1.6; sinceHit = 0; red = 1; S.sfx('boom'); S.shake(12); msg = why; msgT = 1.8;
      if (lives <= 0) { state = 'dead'; setTimeout(() => { state = 'idle'; S.finish(Math.round(dist) + shards * 25, 'RUN OVER', 'You ran <b>' + Math.round(dist).toLocaleString() + ' m</b> and grabbed <b>' + shards + '</b> shards (25 points each).') }, 1300) }
    }
    function key(k, down) { if (!down || state !== 'play') return false; const m = { ArrowLeft: () => lane(-1), a: () => lane(-1), ArrowRight: () => lane(1), d: () => lane(1), ArrowUp: () => shift(1), w: () => shift(1), ArrowDown: () => shift(-1), s: () => shift(-1), ' ': jump }[k]; if (!m) return false; m(); return true }
    let sw = null;
    S.cv.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY, performance.now()] });
    S.cv.addEventListener('pointerup', e => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) { jump(); return } if (Math.abs(dx) > Math.abs(dy)) lane(dx > 0 ? 1 : -1); else shift(dy < 0 ? 1 : -1) });
    function frame(dt) {
      const { cx, W, H } = S;
      if (state === 'play') {
        speed = 14 + Math.min(24, dist / 110); const step = speed * dt; dist += step; sinceHit += step; inv = Math.max(0, inv - dt);
        if (dist >= 1000) S.ach('d1k'); if (dist >= 5000) S.ach('d5k'); if (sinceHit >= 2000) S.ach('clean');
        while (nextAt < dist + FAR) nextAt = spawnRow(nextAt);
        for (const o of obs) {
          if (o.done || o.z - dist > .3) continue; o.done = true;
          const inX = o.x < 0 || o.x === px, inW = o.w < 0 || o.w === pw;
          if (o.t === 'shard') { if (inX && inW) { shards++; o.got = 1; S.sfx('pick'); S.burst(W / 2 + (px - 1) * Math.min(W * .2, 150), H * .8 - jy * 40, WCOL[pw], 16, 160); if (shards >= 50) S.ach('sh50') } }
          else if (o.t === 'gate') { if (pw !== o.open) hit('That gate was open only in W ' + o.open); else S.sfx('near') }
          else if (o.t === 'hurdle') { if (inX && inW) { if (jy > .5) { hurdles++; if (hurdles >= 25) S.ach('jump') } else hit('Jump over the hurdles!') } }
          else if (inX && inW) hit(o.t === 'wall' ? 'A wall filled your W. Shift W!' : 'You hit a block in your W')
        }
        obs = obs.filter(o => o.z - dist > -4)
      }
      jv -= 22 * dt; jy = Math.max(0, jy + jv * dt); if (jy === 0 && jv < 0) jv = 0;
      vx += (px - vx) * Math.min(1, dt * 14); vw += (pw - vw) * Math.min(1, dt * 9);
      /* the sky takes the colour of your W */
      const li = clamp(Math.round(vw), 0, 3); S.bg(WRGB[li]);
      const hy = H * .34, by = H * .86, lw = Math.min(W * .2, 150);
      const proj = rel => { const s = K / (Math.max(-K * .8, rel) + K); return [hy + (by - hy) * s, s] };
      const gr = cx.createLinearGradient(0, hy, 0, H); gr.addColorStop(0, 'rgba(' + WRGB[li] + ',.0)'); gr.addColorStop(1, 'rgba(' + WRGB[li] + ',.16)'); cx.fillStyle = gr; cx.fillRect(0, hy, W, H - hy);
      /* the road */
      const [yF, sF] = proj(FAR), [yN, sN] = proj(-2);
      cx.fillStyle = 'rgba(14,12,26,.92)'; cx.beginPath(); cx.moveTo(W / 2 - 1.6 * lw * sF, yF); cx.lineTo(W / 2 + 1.6 * lw * sF, yF); cx.lineTo(W / 2 + 1.6 * lw * sN, yN); cx.lineTo(W / 2 - 1.6 * lw * sN, yN); cx.fill();
      cx.strokeStyle = 'rgba(' + WRGB[li] + ',.55)'; cx.lineWidth = 2;
      for (const e of [-1.5, -.5, .5, 1.5]) { cx.globalAlpha = Math.abs(e) > 1 ? .9 : .3; cx.beginPath(); cx.moveTo(W / 2 + e * lw * sF, yF); cx.lineTo(W / 2 + e * lw * sN, yN); cx.stroke() }
      cx.globalAlpha = 1;
      for (let m = Math.ceil(dist / 4) * 4; m < dist + FAR; m += 4) { const [y, s] = proj(m - dist); cx.strokeStyle = 'rgba(255,255,255,' + (.05 + .1 * s) + ')'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(W / 2 - 1.5 * lw * s, y); cx.lineTo(W / 2 + 1.5 * lw * s, y); cx.stroke() }
      /* things on the road, far to near */
      const list = obs.filter(o => !o.got && o.z - dist < FAR && o.z - dist > -3).sort((a, b) => b.z - a.z);
      for (const o of list) {
        const rel = o.z - dist, [y, s] = proj(rel), fade = clamp((FAR - rel) / 12, 0, 1);
        const mine = o.t === 'gate' ? pw !== o.open : (o.w < 0 || o.w === pw), dw = o.w < 0 ? 0 : Math.abs(o.w - vw);
        const al = (mine ? 1 : clamp(.32 - dw * .1, .06, .3)) * fade, col = o.t === 'gate' ? '#ff5e6a' : o.w < 0 ? '#e8e4ff' : WCOL[o.w];
        cx.globalAlpha = al; cx.fillStyle = col; cx.strokeStyle = col; cx.lineWidth = Math.max(1, 2 * s);
        const lx = x => W / 2 + (x - 1) * lw * s;
        if (o.t === 'block') { const w = lw * .62 * s, h = lw * .7 * s, x0 = lx(o.x) - w / 2; if (mine) { cx.fillRect(x0, y - h, w, h); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(x0, y - h, w, h * .18) } else { cx.setLineDash([4, 4]); cx.strokeRect(x0, y - h, w, h); cx.setLineDash([]) } }
        else if (o.t === 'wall') { const w = lw * 3 * s, h = lw * .95 * s; if (mine) { cx.globalAlpha = al * .85; cx.fillRect(W / 2 - w / 2, y - h, w, h); cx.globalAlpha = al; txt(cx, 'W ' + o.w, W / 2, y - h / 2, '800 ' + Math.max(9, Math.round(22 * s)) + 'px ' + FONT, '#0b0a14') } else { cx.setLineDash([6, 5]); cx.strokeRect(W / 2 - w / 2, y - h, w, h); cx.setLineDash([]) } }
        else if (o.t === 'gate') { const w = lw * 3 * s, h = lw * 1.1 * s; cx.globalAlpha = fade * (mine ? .85 : .25); cx.fillStyle = mine ? '#ff5e6a' : WCOL[o.open]; cx.fillRect(W / 2 - w / 2, y - h, w, h); cx.globalAlpha = fade; txt(cx, mine ? 'OPEN ONLY IN W ' + o.open : 'OPEN', W / 2, y - h / 2, '800 ' + Math.max(8, Math.round(18 * s)) + 'px ' + FONT, mine ? '#fff' : WCOL[o.open]) }
        else if (o.t === 'hurdle') { const w = (o.x < 0 ? lw * 3 : lw * .9) * s, h = lw * .22 * s, x0 = o.x < 0 ? W / 2 - w / 2 : lx(o.x) - w / 2; if (mine) { cx.fillRect(x0, y - h * 2.2, w, h); cx.fillRect(x0 + w * .08, y - h * 2.2, 3 * s, h * 2.2); cx.fillRect(x0 + w * .92 - 3 * s, y - h * 2.2, 3 * s, h * 2.2) } else { cx.setLineDash([4, 4]); cx.strokeRect(x0, y - h * 2.2, w, h); cx.setLineDash([]) } }
        else { const r = lw * .17 * s, cxp = lx(o.x), cyp = y - lw * .45 * s; cx.save(); cx.translate(cxp, cyp); cx.rotate(S.time * 3 + o.z); if (mine) { cx.shadowColor = col; cx.shadowBlur = 14 } cx.beginPath(); cx.moveTo(0, -r * 1.4); cx.lineTo(r, 0); cx.lineTo(0, r * 1.4); cx.lineTo(-r, 0); cx.closePath(); mine ? cx.fill() : cx.stroke(); cx.restore() }
        cx.globalAlpha = 1
      }
      /* you: a small spinning tesseract */
      if (state !== 'idle') {
        const x0 = W / 2 + (vx - 1) * lw, y0 = by - lw * .42 - jy * lw * .55, sz = lw * .24, c = WCOL[li];
        cx.globalAlpha = inv > 0 && Math.sin(S.time * 40) > 0 ? .35 : 1;
        cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(x0, by - 4, sz * 1.1 * (1 - jy * .1), sz * .3, 0, 0, 7); cx.fill();
        const M = mul(rot(0, 3, S.time * 1.7), rot(1, 2, S.time * .9)); cx.strokeStyle = c; cx.shadowColor = c; cx.shadowBlur = 16; cx.lineWidth = 2;
        const P = []; for (let i = 0; i < 16; i++) { const v = apply(M, [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]), f = 2.6 / (3.4 - v[3]); P.push([x0 + v[0] * f * sz * .55, y0 + v[1] * f * sz * .55]) }
        for (let i = 0; i < 16; i++)for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (j > i) { cx.beginPath(); cx.moveTo(P[i][0], P[i][1]); cx.lineTo(P[j][0], P[j][1]); cx.stroke() } }
        cx.shadowBlur = 0; cx.globalAlpha = 1
      }
      /* the W radar: what is coming in each layer, in your lane */
      const rx = W - 58, ry = 70, rh = Math.min(48, (H - 150) / 4);
      txt(cx, 'W', rx + 22, ry - 12, '800 12px ' + FONT, '#cfcbe6');
      for (let w = 3; w >= 0; w--) {
        const yy = ry + (3 - w) * (rh + 6); let danger = 0, near = 99;
        for (const o of obs) { const rel = o.z - dist; if (rel < 0 || rel > 26 || o.t === 'shard') continue; const inX = o.x < 0 || o.x === px, inW = o.t === 'gate' ? w !== o.open : (o.w < 0 || o.w === w); if (inX && inW && o.t !== 'hurdle') { danger = 1; near = Math.min(near, rel) } }
        cx.fillStyle = w === pw ? WCOL[w] : 'rgba(255,255,255,.06)'; rr(cx, rx, yy, 44, rh, 8); cx.fill();
        cx.strokeStyle = danger ? 'rgba(255,94,106,' + (.5 + .5 * clamp(1 - near / 26, 0, 1)) + ')' : 'rgba(94,227,138,.55)'; cx.lineWidth = 2; rr(cx, rx, yy, 44, rh, 8); cx.stroke();
        txt(cx, String(w), rx + 22, yy + rh / 2, '800 15px ' + FONT, w === pw ? '#0b0a14' : WCOL[w])
      }
      if (red > 0) { red = Math.max(0, red - dt * 1.5); cx.fillStyle = 'rgba(255,60,60,' + red * .25 + ')'; cx.fillRect(0, 0, W, H) }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, hy - 20, '800 17px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['DISTANCE', Math.round(dist).toLocaleString() + ' m'], ['SHARDS', shards], ['LIVES', '♥'.repeat(Math.max(0, lives)) || '—'], ['SPEED', Math.round(speed * 3.6) + ' km/h'], ['YOUR W', pw]])
    }
  }

  /* ================= PRO · HYPER GARDEN =================
     The rose terraces of Jebel Akhdar, laid out in 4D: eight plots along X on each of four terraces in W.
     All four terraces lie in the very same 3D place; only their W differs. You walk through W yourself and see
     the 3D slice of the garden at your W, so the terrace you leave shrinks away and the next one grows in, in
     the same spot. Every bloom is a real 4D shape (24-cell, 5-cell, tesseract, 16-cell), and what you see is
     its true 3D slice at your W: walk through W and the flower changes shape. Bees, butterflies and fireflies
     each live at one W and never leave it. Day turns to night every four minutes.
     It is saved on this device and keeps growing while you are away. */
  function hyperGarden(root) {
    const XS = 8, WS = 4, PLOTS = XS * WS, DAY = 240;
    /* name, 4D shape, the W it loves, hue, light to unlock, seed price, light per harvest, grows at night only */
    const SP = [
      ['Damask rose', '24-cell', 0, 338, 0, 6, 8, 0], ['Frankincense', '5-cell', 1, 42, 60, 12, 14, 0], ['Pomegranate', 'Tesseract', 2, 6, 160, 20, 22, 0], ['Desert lily', '16-cell', 3, 285, 300, 30, 32, 0],
      ['Night jasmine', '16-cell', 0, 205, 480, 40, 46, 1], ['Saffron crocus', '5-cell', 2, 262, 700, 55, 62, 0], ['Moon lotus', '24-cell', 3, 178, 1000, 70, 84, 1], ['Star of Nizwa', 'Tesseract', 1, 50, 1500, 110, 135, 0]
    ];
    const SHAPES = {}; for (const s of SP) if (!SHAPES[s[1]]) { const sh = mkShape(s[1]); SHAPES[s[1]] = { sh, FE: faceEdges(sh) } }
    const SOIL = .55, STEM = .42, BUD = .42, CRE = .5, FALAJ = .55;
    const bloomR = g => .5 + .4 * clamp((g - .6) / .4, 0, 1);
    const sliceK = (Rr, dw) => { const q = Rr * Rr - dw * dw; return q > 0 ? Math.sqrt(q) / Rr : 0 };
    const rowOf = i => Math.floor(i / XS), colOf = i => i % XS, home = (p, i) => rowOf(i) === SP[p.sp][2];
    const blank = () => ({ v: 2, plots: Array(PLOTS).fill(null), light: 20, seeds: [3, 0, 0, 0, 0, 0, 0, 0], unl: 1, up: { can: 0, falaj: [0, 0, 0, 0], hive: 0, lan: 0 }, q: 0, qn: 0, blooms: 0, flies: 0, total: 0, harv: 0, kinds: [], pw: 0, t: Date.now() });
    let G = blank(); const old = store.get('garden', null);
    if (old && typeof old === 'object') {
      if (old.v === 2) G = Object.assign(blank(), old);
      else { /* a garden from the first version: keep its flowers, light and seeds */
        G.light = +old.light || 20; G.unl = clamp(+old.unlocked || 1, 1, 4); G.seeds[0] = clamp(+old.seeds || 3, 0, 20); G.total = +old.total || 0; G.blooms = +old.blooms || 0; G.flies = +old.flies || 0;
        if (Array.isArray(old.plots)) old.plots.slice(0, PLOTS).forEach((p, i) => { if (p && typeof p === 'object') G.plots[i] = { sp: clamp(p.sp | 0, 0, 3), g: clamp(+p.g || 0, 0, 1), water: 1, ph: +p.ph || i, b: p.g >= 1 ? 1 : 0 } })
      }
    }
    if (!Array.isArray(G.plots) || G.plots.length !== PLOTS) G.plots = Array(PLOTS).fill(null);
    if (!Array.isArray(G.seeds)) G.seeds = blank().seeds; G.up = Object.assign(blank().up, G.up || {}); if (!Array.isArray(G.up.falaj)) G.up.falaj = [0, 0, 0, 0]; if (!Array.isArray(G.kinds)) G.kinds = [];
    let pw = clamp(+G.pw || 0, 0, WS - 1), sel = 0, session = 0, crit = [], state = 'idle', msg = '', msgT = 0, saveT = 0, hover = -1, walkTo = -1, shop = 0, tab = 0;
    const held = { up: 0, dn: 0 }, UI = hitList(), FL = floaters(), poseC = new Map();
    /* growth while you were away: up to half an hour, at half speed unless a falaj waters the terrace */
    const away = clamp((Date.now() - (G.t || Date.now())) / 1000, 0, 86400); let grewN = 0, bloomN = 0;
    G.plots.forEach((p, i) => { if (!p || p.g >= 1) return; const g0 = p.g; p.g = Math.min(1, p.g + Math.min(away, 1800) / 480 * (home(p, i) ? 2 : 1) * (G.up.falaj[rowOf(i)] ? 1 : .35)); if (p.g > g0 + .01) grewN++; if (p.g >= 1 && g0 < 1) bloomN++ });
    const awayNote = away > 600 && (grewN || bloomN) ? '<p><b>🌙 While you were away ' + grewN + ' plant' + (grewN === 1 ? '' : 's') + ' grew' + (bloomN ? ' and ' + bloomN + ' bloomed' : '') + '.</b></p>' : '';
    const S = shell(root, {
      id: 'garden', tier: 'pro', name: 'Hyper Garden', title: 'HYPER GARDEN', music: 65, frame, key, start: begin, noDaily: true, away: () => { held.up = held.dn = 0 },
      intro: '<p>The rose terraces of Jebel Akhdar, laid out in <b>four dimensions</b>. Four terraces lie in the very same place, one at each <b>W</b>. You walk through W yourself and see the 3D slice of the garden at your W: the terrace you leave shrinks away and the next one grows in.</p><p>Every bloom is a real 4D shape, and you see its <b>true 3D slice</b>: walk through W and the flower changes shape. Plant, water, gather light ✦, buy seeds and upgrades, finish quests, and unlock eight flowers, from the Damask rose to the Star of Nizwa. Each flower loves one W, where it grows twice as fast. Day turns to night; some flowers only grow by moonlight. There is no way to lose, and your garden keeps growing while you are away.</p>' + awayNote,
      keys: '<b>↑ ↓</b>, <b>W S</b> or the W buttons: walk through W (or tap the W ruler) · <b>Tap</b> the soil to plant, a plant to water, a bloom to gather light · <b>, .</b> or <b>1–8</b> choose a seed · <b>B</b> shop · tap bees, butterflies and fireflies',
      ach: [['first', 'First bloom', 'See your first flower bloom'], ['ten', 'Gardener', 'See 10 flowers bloom'], ['all4', 'Botanist of 4D', 'Grow four kinds of flower'], ['full', 'Full moon garden', 'Have 8 flowers in bloom at once'], ['ff', 'Friend of wings', 'Catch 30 fireflies or butterflies'], ['l500', 'Glowing', 'Gather 500 light in total'], ['all8', 'Keeper of Jebel Akhdar', 'Grow all eight kinds of flower'], ['falaj4', 'Water master', 'Build a falaj on every terrace'], ['night', 'Moon gardener', 'See a night flower bloom at night'], ['q15', 'Every task done', 'Finish all 15 garden tasks']]
    });
    const gWalk = S.group('Walk W', [['W −', () => { held.dn = 1; walkTo = -1 }, () => { held.dn = 0 }, 'Walk to lower W (↓ or S)'], ['W +', () => { held.up = 1; walkTo = -1 }, () => { held.up = 0 }, 'Walk to higher W (↑ or W)']]);
    const gSeed = S.group('Seed', [['◀', () => cycle(-1), null, 'Previous seed (,)'], ['', () => { shop = shop ? 0 : 1; tab = 0 }, null, 'Seeds: open the shop'], ['▶', () => cycle(1), null, 'Next seed (.)']], 'xgSeeds');
    const gShop = S.group('', [['🛒 Shop', () => toggleShop(), null, 'Shop: seeds and upgrades (B)'], ['🌙 Rest', () => rest(), null, 'Finish for now. Your garden keeps growing.']]); S.tools(); S.menu();
    const bt = gr => [...gr.querySelectorAll('button')];
    const CO = coach(S, 'garden-tut', [
      { ev: 'plant', text: 'Tap the soil in front of you to plant a Damask rose seed. Roses love W 0, the terrace you stand on.' },
      { ev: 'water', text: 'Tap the seedling to water it. Dry plants grow slowly. Then wait a little, or keep tending other plots.' },
      { ev: 'walk', text: 'Hold W + (or ↑) to walk through W. This terrace shrinks away and the next terrace grows in, in the same place.', btn: () => bt(gWalk) },
      { ev: 'shop', text: 'Open the Shop to buy seeds and upgrades with light ✦. Tap a bloom to gather light.', btn: () => [bt(gShop)[0]] },
      { ev: 'auto', text: 'Each flower loves one W. A bloom with blooms beside it in W gives more light. Follow the tasks in the top corner.', wait: 8 }
    ]);
    root.xgDebug = () => ({ pw, state, light: G.light, seeds: G.seeds.join(','), unl: G.unl, q: G.q, shop, day: dayT().toFixed(2), crit: crit.length, plots: G.plots.map((p, i) => p ? i + ':' + p.sp + ':' + p.g.toFixed(2) : null).filter(Boolean) });
    root.xgTest = { tapPlot: i => tapPlot(i), walk: w => { pw = clamp(w, 0, WS - 1) }, give: n => { G.light += n }, grow: () => G.plots.forEach(p => { if (p) p.g = 1 }), shop: v => { shop = v }, time: dt => { tOff += dt } };
    function seedUI() { const b = bt(gSeed)[1], s = SP[sel]; b.textContent = s[0] + ' ×' + (G.seeds[sel] || 0); b.style.minWidth = '150px' }
    function cycle(d) { let n = sel; for (let k = 0; k < 8; k++) { n = (n + d + 8) % 8; if (n < G.unl) break } sel = n; seedUI(); S.sfx('click') }
    function toggleShop() { shop = shop ? 0 : 1; S.sfx('click'); if (shop) CO.did('shop') }
    function save() { G.t = Date.now(); G.pw = pw; store.set('garden', G) }
    function say(s, t) { msg = s; msgT = t || 2.8 }
    let tOff = 0; const dayT = () => ((Date.now() / 1000 + tOff) % DAY) / DAY; /* 0 sunrise · 0.5 sunset · night until 1 */
    const isNight = () => dayT() >= .5;
    const daylight = () => { const t = dayT(); return t < .5 ? clamp(Math.sin(t / .5 * Math.PI) * 1.6, 0, 1) : 0 };
    /* the tasks */
    const Q = [
      ['Plant a Damask rose', 'plant', d => d.sp === 0, 1, [0, 10]], ['Water a seedling', 'water', () => 1, 1, [1, 2]], ['See a flower bloom', 'bloom', () => 1, 1, [0, 20]],
      ['Gather light from a bloom', 'harvest', () => 1, 1, [0, 15]], ['Walk to W 1 and plant there', 'plant', d => d.row === 1, 1, [1, 2]], ['Unlock the Frankincense', 'unlock', d => d.sp >= 1, 1, [0, 25]],
      ['Bloom a Frankincense on its own W 1', 'bloom', d => d.sp === 1 && d.home, 1, [0, 40]], ['Catch 3 butterflies or fireflies', 'catch', () => 1, 3, [1, 3]], ['Have a bloom on all 4 terraces', 'rows', d => d.n >= 4, 1, [0, 80]],
      ['Build a falaj', 'falaj', () => 1, 1, [0, 50]], ['Gather from a bloom with a bloom beside it in W', 'harvest', d => d.nb > 0, 1, [0, 60]], ['Unlock the Night jasmine', 'unlock', d => d.sp >= 4, 1, [0, 80]],
      ['See a Night jasmine bloom at night', 'bloom', d => d.sp === 4 && d.night, 1, [0, 120]], ['Fill one terrace with 8 blooms', 'rowfull', () => 1, 1, [0, 200]], ['Gather 2,000 light in all', 'total', d => d.total >= 2000, 1, [0, 300]]
    ];
    function quest(ev, d) {
      CO.did(ev); if (G.q >= Q.length) return; const q = Q[G.q]; if (q[1] !== ev || !q[2](d || {})) return;
      G.qn = (G.qn || 0) + 1; if (G.qn < q[3]) return; G.qn = 0; G.q++;
      const [kind, n] = q[4]; if (kind === 0) { G.light += n; say('Task done: ' + q[0] + '  +' + n + ' ✦', 3.5) } else { const sp = Math.max(0, G.unl - 1 - rnd(Math.min(2, G.unl))); G.seeds[sp] += n; say('Task done: ' + q[0] + '  +' + n + ' ' + SP[sp][0] + ' seeds', 3.5); seedUI() }
      S.sfx('ach'); if (G.q >= Q.length) S.ach('q15'); save()
    }
    function begin() { session = 0; crit = []; held.up = held.dn = 0; walkTo = -1; shop = 0; state = 'play'; seedUI(); CO.start(); save(); if (bloomN) say('🌙 ' + bloomN + ' flower' + (bloomN > 1 ? 's' : '') + ' bloomed while you were away', 3.5) }
    function rest() { if (state !== 'play') return; state = 'idle'; held.up = held.dn = 0; shop = 0; CO.stop(); save(); S.finish(session, 'GOOD NIGHT', 'You gathered <b>' + session + '</b> light this visit. Your terraces are saved and keep growing while you are away.') }
    function key(k, down) {
      if (k === 'ArrowUp' || k === 'w') { held.up = down && state === 'play' ? 1 : 0; if (down) walkTo = -1; return state === 'play' }
      if (k === 'ArrowDown' || k === 's') { held.dn = down && state === 'play' ? 1 : 0; if (down) walkTo = -1; return state === 'play' }
      if (!down || state !== 'play') return false;
      if (/^[1-8]$/.test(k)) { const n = +k - 1; if (n < G.unl) { sel = n; seedUI(); S.sfx('click') } else { say('Unlock it in the shop first'); S.sfx('bump') } return true }
      if (k === ',') { cycle(-1); return true } if (k === '.') { cycle(1); return true } if (k === 'b') { toggleShop(); return true } return false
    }
    /* layout */
    const L = () => { const { W, H } = S, slot = W / XS, gy = H * .72; return { W, H, slot, gy } };
    const plotX = i => S.W / XS * (colOf(i) + .5);
    function plantAt(x, y) { const { slot, gy, H } = L(); const r = Math.round(pw); if (Math.abs(pw - r) > .42) return -1; const c = Math.floor(x / slot); if (c < 0 || c >= XS || y < gy - H * .42 || y > gy + H * .1) return -1; return r * XS + c }
    function neighbours(i) { const c = colOf(i), r = rowOf(i); let nb = 0; for (const r2 of [r - 1, r + 1]) { if (r2 < 0 || r2 >= WS) continue; const q = G.plots[r2 * XS + c]; if (q && q.g >= 1) nb++ } return nb }
    function tapPlot(i) {
      const p = G.plots[i], x = plotX(i), { gy, H } = L();
      if (!p) {
        if (sel >= G.unl) sel = 0; if (!(G.seeds[sel] > 0)) { say('No ' + SP[sel][0] + ' seeds. Buy some in the shop 🛒'); S.sfx('bump'); return }
        G.plots[i] = { sp: sel, g: 0, water: .6, ph: Math.round(R() * 1000) / 100, b: 0 }; G.seeds[sel]--; seedUI(); chime(i, .08); S.burst(x, gy, '#9be89b', 12, 70);
        say(SP[sel][0] + ' planted on terrace W ' + rowOf(i) + (rowOf(i) === SP[sel][2] ? ': its own W, it grows twice as fast' : ' (it loves W ' + SP[sel][2] + ')')); quest('plant', { sp: sel, row: rowOf(i) }); save(); return
      }
      if (p.g < 1) {
        const waterOne = j => { const q = G.plots[j]; if (q && q.g < 1) { q.water = 1; q.g = Math.min(1, q.g + .05); for (let k = 0; k < 6; k++) S.burst(plotX(j) + (Math.random() - .5) * 20, gy - 30 - Math.random() * 30, '#7fc8ff', 1, 40) } };
        if (p.water > .85) { say('Already watered. Let it grow.'); return }
        waterOne(i); if (G.up.can) { const c = colOf(i); if (c > 0) waterOne(i - 1); if (c < XS - 1) waterOne(i + 1) }
        noise(.35, .06, 5000, 1500); chime(i + 2, .06); quest('water'); save(); return
      }
      const nb = neighbours(i), sp = SP[p.sp], val = Math.round(sp[6] * (home(p, i) ? 2 : 1) * (1 + .5 * nb) * (p.nectar ? 1.5 : 1) * (G.up.hive ? 1.2 : 1));
      G.light += val; G.total += val; session += val; G.harv++; p.g = .6; p.b = 0; p.nectar = 0; chime(i + 4, .1); setTimeout(() => chime(i + 7, .07), 110);
      S.burst(x, gy - H * .3, 'hsl(' + sp[3] + ',90%,75%)', 30, 160); FL.add(x, gy - H * .34, '+' + val + ' ✦', '#fff3a0', 18);
      say('+' + val + ' light' + (home(p, i) ? ' · own W ×2' : '') + (nb ? ' · ' + nb + ' bloom' + (nb > 1 ? 's' : '') + ' beside it in W' : '') + (G.up.hive ? ' · hive' : ''));
      if (G.total >= 500) S.ach('l500'); quest('harvest', { nb }); quest('total', { total: G.total }); save()
    }
    S.cv.addEventListener('pointermove', e => { const [x, y] = ptr(S, e); hover = plantAt(x, y) });
    S.cv.addEventListener('pointerdown', e => {
      if (state !== 'play' || S.paused) return; const [x, y] = ptr(S, e);
      const f = UI.at(x, y); if (f) { f(); return } if (shop) { shop = 0; return }
      for (const c of crit) { if (c.got || c.kind === 'bee' || sliceK(CRE, c.w - pw) < .3) continue; if (Math.hypot(c.x - x, c.y - y) < 28) { c.got = 1; G.flies++; const sp = rnd(G.unl); G.seeds[sp]++; seedUI(); chime(8 + rnd(3), .07); S.burst(c.x, c.y, c.kind === 'fly' ? '#fff3a0' : 'hsl(' + c.hue + ',90%,70%)', 14, 90); FL.add(c.x, c.y - 10, '+1 ' + SP[sp][0], '#fff', 13); if (G.flies >= 30) S.ach('ff'); quest('catch'); save(); return } }
      const i = plantAt(x, y); if (i < 0) { if (y > S.H * .45 && y < S.H * .85) { say('Walk onto a terrace to reach its soil (↑ ↓)'); S.sfx('bump') } return }
      tapPlot(i)
    });
    /* the shop, drawn on the canvas */
    function buy(cost, fn) { if (G.light < cost) { say('You need ' + cost + ' light ✦'); S.sfx('bump'); return } G.light -= cost; fn(); S.sfx('pick'); save() }
    function drawShop(cx, W, H) {
      const pw2 = Math.min(W - 20, 640), nI = tab === 0 ? G.unl + (G.unl < 8 ? 1 : 0) : 4, colsN = pw2 > 520 ? 2 : 1, ph = Math.min(H - 70, 100 + Math.ceil(nI / colsN) * 70), x0 = (W - pw2) / 2, y0 = 56 + (H - 56 - ph) / 2;
      cx.fillStyle = 'rgba(20,14,10,.94)'; rr(cx, x0, y0, pw2, ph, 16); cx.fill(); cx.strokeStyle = 'rgba(230,190,120,.6)'; cx.lineWidth = 2; rr(cx, x0, y0, pw2, ph, 16); cx.stroke();
      UI.add(x0, y0, pw2, ph, () => { });
      txt(cx, '🛒 SOUQ OF THE TERRACES', x0 + 16, y0 + 22, '800 15px ' + FONT, '#f5d48a', 'left'); txt(cx, '✦ ' + G.light, x0 + pw2 - 50, y0 + 22, '800 15px ' + FONT, '#fff3a0', 'right');
      txt(cx, '✕', x0 + pw2 - 20, y0 + 22, '800 18px ' + FONT, '#fff'); UI.add(x0 + pw2 - 38, y0 + 4, 36, 36, () => { shop = 0 });
      ['Seeds', 'Upgrades'].forEach((n, k) => { const bx = x0 + 16 + k * 112, by = y0 + 40; cx.fillStyle = tab === k ? '#e6b45e' : 'rgba(255,255,255,.08)'; rr(cx, bx, by, 104, 28, 14); cx.fill(); txt(cx, n, bx + 52, by + 14, '700 13px ' + FONT, tab === k ? '#24160a' : '#e8dcc4'); UI.add(bx, by, 104, 28, () => { tab = k; S.sfx('click') }) });
      const items = [];
      if (tab === 0) {
        for (let s = 0; s < G.unl; s++) { const sp = SP[s]; items.push([sp[0] + ' seed', 'Loves W ' + sp[2] + (sp[7] ? ' · grows at night' : '') + ' · you have ' + G.seeds[s], sp[5], () => buy(sp[5], () => { G.seeds[s]++; sel = s; seedUI() }), sp[3], s]) }
        if (G.unl < 8) { const sp = SP[G.unl]; items.push(['Unlock: ' + sp[0], 'A new 4D flower (' + sp[1] + '), loves W ' + sp[2] + ' · +2 seeds', sp[4], () => buy(sp[4], () => { const s = G.unl; G.unl++; G.seeds[s] += 2; sel = s; seedUI(); say('New flower: ' + sp[0] + '! It loves W ' + sp[2] + '.', 3.5); S.sfx('level'); quest('unlock', { sp: s }) }), sp[3], G.unl, 1]) }
      } else {
        const r = Math.round(pw);
        items.push([G.up.can ? 'Big watering can ✓' : 'Big watering can', 'Water a plant and its two neighbours at once', G.up.can ? 0 : 120, G.up.can ? null : () => buy(120, () => { G.up.can = 1 }), 200]);
        items.push([G.up.falaj[r] ? 'Falaj on W ' + r + ' ✓' : 'Falaj for terrace W ' + r, 'An old Omani water channel: this terrace never dries, and grows while you are away', G.up.falaj[r] ? 0 : 200 + 100 * G.up.falaj.filter(Boolean).length, G.up.falaj[r] ? null : () => buy(200 + 100 * G.up.falaj.filter(Boolean).length, () => { G.up.falaj[r] = 1; say('The falaj now flows on terrace W ' + r, 3); quest('falaj'); if (G.up.falaj.every(Boolean)) S.ach('falaj4') }), 190]);
        items.push([G.up.hive ? 'Beehive ✓' : 'Beehive', 'Bees visit blooms: +20% light, and nectar for ×1.5', G.up.hive ? 0 : 260, G.up.hive ? null : () => buy(260, () => { G.up.hive = 1 }), 45]);
        items.push([G.up.lan ? 'Lanterns ✓' : 'Lanterns', 'Brass lanterns: day flowers keep growing at night', G.up.lan ? 0 : 320, G.up.lan ? null : () => buy(320, () => { G.up.lan = 1 }), 30]);
      }
      const cols = pw2 > 520 ? 2 : 1, iw = (pw2 - 32 - (cols - 1) * 10) / cols, ih = Math.min(62, (ph - 92) / Math.ceil(items.length / cols) - 8);
      items.forEach((it, k) => {
        const ix = x0 + 16 + (k % cols) * (iw + 10), iy = y0 + 80 + Math.floor(k / cols) * (ih + 8), [name, sub, cost, fn, hue, s, unlock] = it, ok = fn && G.light >= cost;
        cx.fillStyle = unlock ? 'rgba(230,180,94,.16)' : 'rgba(255,255,255,.05)'; rr(cx, ix, iy, iw, ih, 10); cx.fill(); cx.strokeStyle = s === sel && tab === 0 && !unlock ? '#ffd27a' : 'rgba(255,255,255,.1)'; cx.lineWidth = 1.5; rr(cx, ix, iy, iw, ih, 10); cx.stroke();
        cx.fillStyle = 'hsl(' + hue + ',80%,65%)'; star8(cx, ix + 20, iy + ih / 2, Math.min(13, ih * .3)); cx.fill();
        txt(cx, name, ix + 40, iy + ih * .36, '700 13px ' + FONT, '#fff', 'left');
        cx.save(); cx.beginPath(); cx.rect(ix + 38, iy, iw - 120, ih); cx.clip(); txt(cx, sub, ix + 40, iy + ih * .7, '500 10px ' + FONT, '#cbbfa6', 'left'); cx.restore();
        if (fn) { const bx = ix + iw - 76, by = iy + ih / 2 - 15; cx.fillStyle = ok ? '#e6b45e' : 'rgba(255,255,255,.1)'; rr(cx, bx, by, 68, 30, 15); cx.fill(); txt(cx, '✦ ' + cost, bx + 34, by + 15, '800 12px ' + FONT, ok ? '#24160a' : '#998'); UI.add(ix, iy, iw, ih, fn) }
      });
    }
    /* scenery */
    const MT = [[], []]; for (let k = 0; k < 2; k++) { let h = .5; for (let i = 0; i <= 64; i++) { h = clamp(h + (Math.sin(i * (1.7 + k) + k * 3) * .5 + Math.sin(i * .37 + k) * .7) * .08, .15, .95); MT[k].push(h) } }
    const lerpC = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    function skyCols() {
      const t = dayT(), keys = [[0, [255, 160, 110], [120, 90, 140]], [.08, [150, 200, 240], [250, 214, 170]], [.42, [120, 180, 235], [250, 205, 150]], [.5, [250, 130, 90], [90, 60, 120]], [.58, [20, 24, 60], [40, 30, 70]], [.95, [12, 14, 40], [30, 26, 60]], [1, [255, 160, 110], [120, 90, 140]]];
      for (let k = 0; k < keys.length - 1; k++) if (t >= keys[k][0] && t <= keys[k + 1][0]) { const f = (t - keys[k][0]) / (keys[k + 1][0] - keys[k][0]); return [lerpC(keys[k][2], keys[k + 1][2], f), lerpC(keys[k][1], keys[k + 1][1], f)] }
      return [[30, 26, 60], [12, 14, 40]]
    }
    const rgb = c => 'rgb(' + c.join(',') + ')';
    function drawBloom(cx, i, p, x, y, size, dw, al) {
      const sp = SP[p.sp], S4 = SHAPES[sp[1]]; let V = poseC.get(i); if (!V || V.ph !== p.ph) { const M = pose(p.ph); V = S4.sh.V.map(v => apply(M, v)); V.ph = p.ph; V.wmax = Math.max(...V.map(v => Math.abs(v[3]))); poseC.set(i, V) }
      const reach = bloomR(p.g), c = clamp(dw / reach, -1, 1) * V.wmax * .985 + 1e-4;
      const { P, L: E } = slice4(V, S4.sh.E, S4.FE, c); if (P.length < 2) return;
      const yaw = S.time * .35 + p.ph, cy = Math.cos(yaw), sy = Math.sin(yaw), tl = .42, ct = Math.cos(tl), st = Math.sin(tl);
      const Q2 = P.map(q => { const x1 = q[0] * cy + q[2] * sy, z1 = -q[0] * sy + q[2] * cy, y1 = q[1] * ct - z1 * st, z2 = q[1] * st + z1 * ct, f = 3.4 / (3.4 + z2 * .55); return [x + x1 * f * size * .5, y + y1 * f * size * .5, z2] });
      const hue = sp[3], glow = p.g >= 1, H2 = hull2(Q2);
      cx.globalAlpha = al; if (H2.length > 2) { const gr = cx.createRadialGradient(x, y, 1, x, y, size); gr.addColorStop(0, 'hsla(' + hue + ',95%,85%,.55)'); gr.addColorStop(1, 'hsla(' + hue + ',85%,55%,.18)'); cx.fillStyle = gr; cx.beginPath(); H2.forEach((q, k) => k ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); cx.closePath(); cx.fill() }
      if (glow) { cx.shadowColor = 'hsl(' + hue + ',90%,70%)'; cx.shadowBlur = 10 } cx.lineWidth = glow ? 1.8 : 1.2;
      for (const [a, b] of E) { const A = Q2[a], B = Q2[b], dz = (A[2] + B[2]) / 2; cx.strokeStyle = 'hsla(' + hue + ',90%,' + clamp(70 - dz * 6, 45, 88) + '%,' + (dz > 0 ? .55 : .95) + ')'; cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.stroke() }
      cx.shadowBlur = 0; if (glow) for (const q of Q2) { cx.fillStyle = 'hsla(' + hue + ',100%,92%,.9)'; cx.beginPath(); cx.arc(q[0], q[1], 1.7, 0, 7); cx.fill() }
      cx.globalAlpha = 1
    }
    function frame(dt) {
      const { cx, W, H } = S, { slot, gy } = L(); UI.clear(); const dl = daylight(), night = isNight();
      /* you walk through W only while you hold a W key or button, or after you tap the W ruler */
      let walk = state === 'play' ? (held.up ? 1 : 0) - (held.dn ? 1 : 0) : 0;
      if (!walk && walkTo >= 0 && state === 'play') { const d = walkTo - pw; if (Math.abs(d) < .02) { pw = walkTo; walkTo = -1 } else walk = Math.sign(d) * Math.min(1, Math.abs(d) * 4) }
      if (walk) { const p0 = pw; pw = clamp(pw + walk * 1.3 * dt, 0, WS - 1); if (Math.abs(pw - Math.round(pw)) < .05 && Math.abs(p0 - Math.round(p0)) >= .05) tone(300 + Math.round(pw) * 90, .25, 'sine', .05); if (Math.abs(pw - G.pw) > .6) quest('walk') }
      /* sky, sun and moon */
      const [c1, c2] = skyCols(), sky = cx.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, rgb(c2)); sky.addColorStop(1, rgb(c1)); cx.fillStyle = sky; cx.fillRect(-20, -20, W + 40, H + 40);
      if (dl < .6) for (let i = 0; i < 110; i++) { const x = (i * 97.13 % 1) * W, y = (i * 53.71 % 1) * gy * .8; cx.globalAlpha = (1 - dl / .6) * (.25 + .5 * Math.sin(S.time * .8 + i) ** 2); cx.fillStyle = '#fff'; cx.fillRect((x + i * 37) % W, y, 1.4, 1.4) } cx.globalAlpha = 1;
      const t = dayT(), ang = (t < .5 ? t / .5 : (t - .5) / .5) * Math.PI, bx = W * .5 - Math.cos(ang) * W * .42, by = gy * .78 - Math.sin(ang) * gy * .62;
      const sg = cx.createRadialGradient(bx, by, 4, bx, by, 110); sg.addColorStop(0, t < .5 ? 'rgba(255,230,160,.6)' : 'rgba(220,230,255,.4)'); sg.addColorStop(1, 'rgba(255,240,210,0)'); cx.fillStyle = sg; cx.fillRect(bx - 120, by - 120, 240, 240);
      cx.fillStyle = t < .5 ? '#fff2c4' : '#eef2ff'; cx.beginPath(); cx.arc(bx, by, t < .5 ? 22 : 18, 0, 7); cx.fill(); if (t >= .5) { cx.fillStyle = rgb(c2); cx.beginPath(); cx.arc(bx + 8, by - 5, 15, 0, 7); cx.fill() }
      /* the Hajar mountains, a village and its fort */
      MT.forEach((m, k) => { const base = gy * (k ? .78 : .6), amp = gy * (k ? .28 : .42), col = lerpC(k ? [70, 46, 40] : [104, 74, 70], k ? [150, 96, 70] : [190, 140, 110], dl).map(v => Math.round(v * (night ? .45 : 1))); cx.fillStyle = rgb(col); cx.beginPath(); cx.moveTo(0, gy); m.forEach((h, i) => cx.lineTo(i / 64 * W, base - h * amp * .5)); cx.lineTo(W, gy); cx.fill() });
      { const tc = rgb(lerpC([30, 44, 30], [92, 140, 70], dl)); cx.strokeStyle = tc; cx.lineWidth = 2.5; for (let k = 0; k < 7; k++) { const yy = gy * (.66 + k * .028); cx.beginPath(); for (let x = W * .05; x <= W * .55; x += 8) { const h = MT[1][Math.round(x / W * 64)]; const top = gy * .78 - h * gy * .28 * .5; if (yy < top + 4) { cx.moveTo(x + 8, yy); continue } cx.lineTo(x, yy + Math.sin(x * .05 + k) * 1.5) } cx.stroke() } }
      const vx = W * .7, vy = gy * .86, hc = rgb(lerpC([60, 42, 36], [196, 156, 112], dl)); cx.fillStyle = hc; [[0, 14, 12], [16, 10, 16], [30, 16, 11], [48, 12, 14], [-18, 12, 10]].forEach(([o, w, h]) => cx.fillRect(vx + o, vy - h, w, h)); cx.beginPath(); cx.arc(vx + 70, vy - 18, 12, Math.PI, 0); cx.lineTo(vx + 82, vy); cx.lineTo(vx + 58, vy); cx.fill(); cx.fillRect(vx + 58, vy - 18, 24, 18);
      for (const px of [vx - 40, vx + 96, vx + 110]) { cx.strokeStyle = rgb(lerpC([40, 30, 20], [110, 80, 50], dl)); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(px, vy); cx.quadraticCurveTo(px + 3, vy - 14, px + 1, vy - 26); cx.stroke(); cx.fillStyle = rgb(lerpC([20, 40, 24], [60, 120, 60], dl)); for (let a = 0; a < 6; a++) { cx.beginPath(); cx.ellipse(px + 1 + Math.cos(a * 1.05) * 6, vy - 26 + Math.sin(a * 1.05) * 2.5, 7, 2, a * 1.05, 0, 7); cx.fill() } }
      if (night) { cx.fillStyle = 'rgba(255,200,110,.8)'; [[4, 6], [20, 8], [36, 5], [52, 7]].forEach(([o, h]) => cx.fillRect(vx + o, vy - h, 2.5, 2.5)) }
      /* the terrace: earth bed and the dry-stone wall in front */
      const earth = rgb(lerpC([40, 28, 22], [120, 84, 56], dl)), wall = lerpC([52, 44, 40], [176, 150, 118], dl);
      cx.fillStyle = earth; cx.fillRect(0, gy - H * .06, W, H * .12);
      const wy = gy + H * .05; cx.fillStyle = rgb(lerpC(wall, [0, 0, 0], .25)); cx.fillRect(0, wy, W, H - wy);
      for (let r = 0, y = wy; y < H; r++, y += 16) for (let x = (r % 2) * -14; x < W; x += 30) { cx.fillStyle = rgb(lerpC(wall, [255, 255, 255], ((x * 7 + r * 13) % 5) * .02)); rr(cx, x + 1, y + 1, 27, 13, 4); cx.fill() }
      /* the falaj of each terrace: a slab in W, so it shows only near its own W */
      for (let r = 0; r < WS; r++) { if (!G.up.falaj[r]) continue; const k = sliceK(FALAJ, pw - r); if (k <= 0) continue; cx.globalAlpha = k; cx.fillStyle = rgb(lerpC([40, 70, 110], [90, 170, 210], dl)); cx.fillRect(0, wy - 7, W, 7 * k + 1); cx.fillStyle = 'rgba(255,255,255,.45)'; for (let x = (S.time * 40) % 40 - 40; x < W; x += 40) cx.fillRect(x, wy - 5, 14, 1.5); cx.globalAlpha = 1 }
      /* the creatures: each lives at one W */
      if (state === 'play') {
        const want = night ? 6 : 5 + (G.up.hive ? 3 : 0); if (crit.filter(c => !c.got).length < want && Math.random() < dt * .7) { const kind = night ? 'fly' : (G.up.hive && Math.random() < .5 ? 'bee' : 'bfly'); crit.push({ kind, x: Math.random() * W, y: gy - H * (.12 + Math.random() * .36), a: Math.random() * 6, l: 18 + Math.random() * 10, w: rnd(WS), hue: [20, 50, 200, 300][rnd(4)], tgt: -1 }) }
      }
      crit = crit.filter(c => (c.l -= dt) > 0 && !c.got && (c.kind === 'fly') === night);
      for (const c of crit) {
        if (c.kind === 'bee') { if (c.tgt < 0 || Math.random() < dt * .2) { const opts = []; for (let k = 0; k < XS; k++) { const q = G.plots[c.w * XS + k]; if (q && q.g >= 1) opts.push(k) } c.tgt = opts.length ? opts[rnd(opts.length)] : -1 } const tx = c.tgt >= 0 ? (c.tgt + .5) * slot : c.x + Math.cos(c.a) * 30, ty = c.tgt >= 0 ? gy - H * .3 : c.y; c.x += (tx - c.x) * dt * 1.2 + Math.cos(S.time * 9 + c.a) * 20 * dt; c.y += (ty - c.y) * dt * 1.2 + Math.sin(S.time * 11 + c.a) * 20 * dt; if (c.tgt >= 0 && Math.abs(tx - c.x) < 8) { const q = G.plots[c.w * XS + c.tgt]; if (q && !q.nectar) { q.nectar = 1 } } }
        else { c.a += dt * (Math.random() - .5) * 3; c.x += Math.cos(c.a) * (c.kind === 'fly' ? 22 : 40) * dt; c.y += Math.sin(c.a) * 16 * dt; c.y = clamp(c.y, gy - H * .5, gy - H * .08); if (c.x < -20) c.x = W + 10; if (c.x > W + 20) c.x = -10 }
        const k = sliceK(CRE, c.w - pw); if (k <= 0) continue; const al = Math.min(1, c.l / 2) * k;
        if (c.kind === 'fly') { const b = .5 + .5 * Math.sin(S.time * 4 + c.a * 3), r2 = 16 * k + 2, fg = cx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r2); fg.addColorStop(0, 'rgba(255,243,160,' + (.85 * b * al) + ')'); fg.addColorStop(1, 'rgba(255,243,160,0)'); cx.fillStyle = fg; cx.fillRect(c.x - r2, c.y - r2, r2 * 2, r2 * 2) }
        else if (c.kind === 'bfly') { const fl = Math.abs(Math.sin(S.time * 12 + c.a)), s = 7 * k; cx.globalAlpha = al; cx.fillStyle = 'hsl(' + c.hue + ',85%,62%)'; for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(c.x + d * s * .7 * fl, c.y - s * .3, s * .8 * fl + 1, s * .7, 0, 0, 7); cx.fill(); cx.beginPath(); cx.ellipse(c.x + d * s * .5 * fl, c.y + s * .45, s * .5 * fl + 1, s * .45, 0, 0, 7); cx.fill() } cx.fillStyle = '#222'; cx.fillRect(c.x - .8, c.y - s * .6, 1.6, s * 1.3); cx.globalAlpha = 1 }
        else { const s = 4 * k; cx.globalAlpha = al; cx.fillStyle = 'rgba(255,255,255,.6)'; cx.beginPath(); cx.ellipse(c.x - 2, c.y - s, s * .9, s * .5 * Math.abs(Math.sin(S.time * 30)) + .5, -.4, 0, 7); cx.fill(); cx.fillStyle = '#f2c230'; cx.beginPath(); cx.ellipse(c.x, c.y, s * 1.2, s * .8, 0, 0, 7); cx.fill(); cx.fillStyle = '#2a1a08'; cx.fillRect(c.x - s * .2, c.y - s * .8, s * .35, s * 1.6); cx.globalAlpha = 1 }
      }
      /* plots and flowers: every terrace sits in the same place; you see each as its slice at your W */
      let bloomed = 0; const rowsBloom = Array(WS).fill(0);
      for (let i = 0; i < PLOTS; i++) {
        const p = G.plots[i]; if (!p) continue;
        if (state === 'play' && p.g < 1) { const sp = SP[p.sp], wet = G.up.falaj[rowOf(i)] ? 1 : p.water; let rate = (home(p, i) ? 2 : 1) / 480 * (wet > 0 ? 1 : .15); if (sp[7]) rate *= night ? 2 : .2; else if (night && !G.up.lan) rate *= .5; p.g = Math.min(1, p.g + dt * rate); if (!G.up.falaj[rowOf(i)]) p.water = Math.max(0, (p.water || 0) - dt / 100) }
        if (p.g >= 1 && !p.b) { p.b = 1; G.blooms++; const seen = sliceK(bloomR(1), pw - rowOf(i)) > 0; if (seen) { chime(i + 5, .1); S.burst(plotX(i), gy - H * .3, 'hsl(' + SP[p.sp][3] + ',90%,75%)', 26, 120) } say(SP[p.sp][0] + ' bloomed on terrace W ' + rowOf(i) + '!'); if (!G.kinds.includes(p.sp)) G.kinds.push(p.sp); S.ach('first'); if (G.blooms >= 10) S.ach('ten'); if (G.kinds.length >= 4) S.ach('all4'); if (G.kinds.length >= 8) S.ach('all8'); if (SP[p.sp][7] && night) S.ach('night'); quest('bloom', { sp: p.sp, home: home(p, i), night }); save() }
        if (p.g >= 1) { bloomed++; rowsBloom[rowOf(i)]++ }
      }
      if (state === 'play') { const nr = rowsBloom.filter(Boolean).length; if (nr >= 4) quest('rows', { n: nr }); if (rowsBloom.some(n => n >= 8)) quest('rowfull') }
      const order = [...Array(PLOTS).keys()].filter(i => Math.abs(rowOf(i) - pw) < 1).sort((a, b) => Math.abs(rowOf(b) - pw) - Math.abs(rowOf(a) - pw));
      for (const i of order) {
        const x = plotX(i), p = G.plots[i], dw = pw - rowOf(i), soil = sliceK(SOIL, dw), sel2 = hover === i && state === 'play' && !shop;
        if (soil > 0) { cx.globalAlpha = soil; cx.fillStyle = sel2 ? 'rgba(255,240,200,.25)' : rgb(lerpC([22, 15, 12], [78, 52, 34], dl)); cx.beginPath(); cx.ellipse(x, gy + 4, slot * .36 * soil, 8 * soil + 2, 0, 0, 7); cx.fill(); cx.globalAlpha = 1 }
        if (!p) { if (sel2 && soil > .5) txt(cx, G.seeds[sel] > 0 ? 'plant ' + SP[sel][0] : 'no seeds', x, gy + 24, '600 11px ' + FONT, '#fff3dc'); continue }
        const sp = SP[p.sp], hgt = H * (.06 + .24 * Math.min(1, p.g)), dry = !G.up.falaj[rowOf(i)] && p.water <= 0 && p.g < 1, droop = dry ? 10 : 0, tx = x + droop, ty = gy - hgt + droop * .6, hue = sp[3];
        const sk = sliceK(STEM, dw);
        if (sk > 0) {
          cx.globalAlpha = sk; cx.strokeStyle = dry ? '#8a7a40' : 'hsl(' + (110 + p.sp * 6) + ',45%,' + (26 + p.g * 14 + dl * 8) + '%)'; cx.lineWidth = 3.2 * sk; cx.beginPath(); cx.moveTo(x, gy); cx.quadraticCurveTo(x - 4, gy - hgt * .5, tx, ty); cx.stroke();
          cx.fillStyle = dry ? '#7a7040' : 'hsl(125,42%,' + (24 + dl * 10) + '%)'; [.3, .55, .75].forEach((k, j) => { if (p.g < k * .9) return; const lx = x + (tx - x) * k, ly = gy - hgt * k, d = j % 2 ? 1 : -1; cx.beginPath(); cx.ellipse(lx + d * 9 * sk, ly, 10 * sk, 3.8 * sk, d * .5, 0, 7); cx.fill() }); cx.globalAlpha = 1
        }
        if (p.g < .6) { const bk = sliceK(BUD, dw); if (bk > 0) { cx.globalAlpha = bk; cx.fillStyle = 'hsl(' + hue + ',55%,' + (30 + p.g * 35) + '%)'; cx.beginPath(); cx.ellipse(tx, ty, (3 + p.g * 7) * bk, (4 + p.g * 10) * bk, 0, 0, 7); cx.fill(); cx.fillStyle = 'hsl(125,42%,30%)'; cx.beginPath(); cx.moveTo(tx - 5 * bk, ty + 3); cx.lineTo(tx, ty + 9 * bk); cx.lineTo(tx + 5 * bk, ty + 3); cx.fill(); cx.globalAlpha = 1 } }
        else { const reach = bloomR(p.g); if (Math.abs(dw) < reach) { const size = slot * .5 * (.55 + .45 * clamp((p.g - .6) / .4, 0, 1)); drawBloom(cx, i, p, tx, ty - size * .1, size, dw, clamp(.45 + .55 * sliceK(reach, dw), 0, 1)); if (p.nectar && Math.abs(dw) < .3) { cx.fillStyle = '#ffd84a'; cx.beginPath(); cx.arc(tx + size * .45, ty - size * .4, 3, 0, 7); cx.fill() } if (p.g >= 1 && Math.abs(dw) < .3 && Math.random() < dt * 1.2) S.burst(tx, ty, 'hsl(' + hue + ',90%,80%)', 2, 30) } }
        if (state === 'play' && soil > .3) {
          if (p.g < 1) { cx.globalAlpha = soil; cx.fillStyle = 'rgba(0,0,0,.4)'; rr(cx, x - 17, gy + 14, 34, 5, 2.5); cx.fill(); cx.fillStyle = home(p, i) ? '#ffe27a' : '#9be89b'; rr(cx, x - 17, gy + 14, 34 * p.g, 5, 2.5); cx.fill(); if (!G.up.falaj[rowOf(i)]) { cx.fillStyle = p.water > 0 ? '#7fc8ff' : '#ff8a6b'; rr(cx, x - 17, gy + 21, 34 * Math.max(.06, p.water), 3, 1.5); cx.fill() } cx.globalAlpha = 1; if (dry && Math.abs(dw) < .3) txt(cx, '💧', x, gy - 12, '14px ' + FONT, '#fff') }
          else if (sel2) txt(cx, 'gather light', x, gy + 24, '700 11px ' + FONT, '#fff3a0')
        }
      }
      if (bloomed >= 8) S.ach('full');
      if ((saveT += dt) > 3 && state === 'play') { saveT = 0; save() }
      /* the W ruler: where you stand in W; tap a terrace to walk there */
      const rx = W - 34, ry0 = 74, ry1 = Math.min(gy - 70, ry0 + 200), yOf = w => ry1 - (ry1 - ry0) * w / (WS - 1);
      cx.fillStyle = 'rgba(14,10,24,.6)'; rr(cx, rx - 40, ry0 - 26, 66, ry1 - ry0 + 46, 12); cx.fill();
      txt(cx, 'W', rx - 7, ry0 - 13, '800 12px ' + FONT, '#fff3dc');
      cx.strokeStyle = 'rgba(255,255,255,.3)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(rx, ry0); cx.lineTo(rx, ry1); cx.stroke();
      for (let w = 0; w < WS; w++) { const y = yOf(w), col = 'hsl(' + SP[w][3] + ',80%,72%)'; cx.fillStyle = col; cx.beginPath(); cx.arc(rx, y, 5, 0, 7); cx.fill(); txt(cx, String(w), rx - 28, y, '800 12px ' + FONT, col); if (rowsBloom[w]) txt(cx, '✿' + rowsBloom[w], rx - 14, y + 12, '700 9px ' + FONT, col); if (G.up.falaj[w]) txt(cx, '≈', rx + 12, y, '800 12px ' + FONT, '#7fc8ff'); UI.add(rx - 40, y - 16, 66, 32, () => { if (state !== 'play') return; walkTo = w; S.sfx('click') }) }
      const my = yOf(pw); cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(rx - 4, my); cx.lineTo(rx - 13, my - 6); cx.lineTo(rx - 13, my + 6); cx.fill();
      /* the task card */
      if (state === 'play' && !shop) { const qt = G.q < Q.length ? Q[G.q] : null, qs = qt ? qt[0] + (qt[3] > 1 ? ' (' + (G.qn || 0) + '/' + qt[3] + ')' : '') : 'Every task is done. Enjoy your garden!'; cx.font = '600 12px ' + FONT; const qw = Math.min(W - 110, cx.measureText(qs).width + 24); cx.fillStyle = 'rgba(14,10,24,.62)'; rr(cx, 10, 62, Math.max(qw, 120), 40, 10); cx.fill(); txt(cx, qt ? 'TASK ' + (G.q + 1) + ' / ' + Q.length : 'TASKS', 20, 73, '800 9px ' + FONT, '#ffd27a', 'left'); cx.save(); cx.beginPath(); cx.rect(10, 62, Math.max(qw, 120), 40); cx.clip(); txt(cx, qs, 20, 89, '600 12px ' + FONT, '#fff', 'left'); cx.restore() }
      txt(cx, (night ? '🌙 night' : '☀ day') + ' · terrace W ' + pw.toFixed(2), W / 2, gy + H * .05 + 30 > H - 24 ? H - 12 : H - 14, '700 12px ' + FONT, 'rgba(255,243,220,.85)');
      FL.draw(cx, dt);
      if (shop && state === 'play') drawShop(cx, W, H);
      { const hb = cx.createLinearGradient(0, 0, 0, 58); hb.addColorStop(0, 'rgba(10,8,20,.55)'); hb.addColorStop(1, 'rgba(10,8,20,0)'); cx.fillStyle = hb; cx.fillRect(0, 0, W, 58) }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '700 14px ' + FONT; const mw = Math.min(W - 20, cx.measureText(msg).width + 30); cx.fillStyle = 'rgba(14,10,24,.75)'; const myy = shop ? H - 44 : 108; rr(cx, W / 2 - mw / 2, myy, mw, 28, 14); cx.fill(); txt(cx, msg, W / 2, myy + 14, '700 14px ' + FONT, '#fff3dc'); cx.globalAlpha = 1 }
      if (!shop) CO.draw(cx, dt, 10, gy - H * .02, Math.min(W - 60, 440));
      S.hud(state === 'idle' ? [] : [['LIGHT', '✦ ' + G.light], ['SEEDS', G.seeds.reduce((a, b) => a + b, 0)], ['IN BLOOM', bloomed + ' / ' + PLOTS], ['YOUR W', pw.toFixed(1)], ['THIS VISIT', '✦ ' + session]])
    }
    seedUI();
  }

  /* ================= MAX · FOURFOLD SIEGE =================
     Tower defense in 4D, in the wadis and forts of Oman. Four worlds lie on top of each other, one for each
     layer of W, and you stand in one of them and see only its 3D slice. The same road runs through all four.
     At the marked portals the ROAD ITSELF ramps one step through W (a fixed part of its shape), so enemies that
     walk it pass into the next world there, and only there. Flyers keep the W they came in at.
     Towers and enemies are 4D bodies: a tower's range is a hypersphere, so one W away you see a smaller circle of
     radius √(R² − dw²). Your view moves through W only when you move it. Three maps, six towers with four levels
     and target modes, eight kinds of enemy, three powers, 25 waves. */
  function fourfoldSiege(root) {
    const C = 12, RW = 7, WAVES = 25, LW = 4;
    const MAPS = [
      { n: 'Wadi Bani Khalid', d: 'A green wadi between cliffs. One road, four portals.', way: [[-1, 1], [9, 1], [9, 3], [2, 3], [2, 5], [12, 5]], port: [[6, 1], [13, 1], [19, -1], [26, 1]], phz: [3, 10, 16.5, 23], palm: [[0, 3], [11, 2], [5, 6], [11, 0], [0, 6], [6, 4]], gold: 200, hp: 1 },
      { n: 'Nizwa Fort', d: 'A long spiral to the great round tower in the middle.', way: [[-1, 0], [10, 0], [10, 6], [1, 6], [1, 2], [7, 2], [7, 4], [4, 4]], port: [[5, 1], [13, -1], [20, 1], [28, -1], [35, 1]], phz: [9, 16.5, 24, 31.5], palm: [[11, 3], [0, 4], [5, 4], [9, 3]], gold: 230, hp: 1.15 },
      { n: 'Bahla Walls', d: 'The road snakes along the old walls. Short and fierce.', way: [[1, -1], [1, 5], [4, 5], [4, 1], [7, 1], [7, 5], [10, 5], [10, 2], [12, 2]], port: [[4, 1], [11, -1], [17, 1], [23, -1]], phz: [7.5, 14, 20, 25.5], palm: [[0, 0], [2, 0], [11, 6], [5, 3]], gold: 250, hp: 1.3 }
    ];
    const TT = {
      musket: { n: 'Musket', ic: '🎯', cost: 50, rng: 2.4, dmg: 9, rate: 1.8, ws: 1.6, air: 1, col: '#ffd9a0', tip: 'Fast shots. Hits flyers.' },
      cannon: { n: 'Cannon', ic: '💣', cost: 90, rng: 2.1, dmg: 20, rate: .65, ws: 1.6, splash: .95, col: '#ff9a5e', tip: 'Shells that blast a group. Cannot hit flyers.' },
      rift: { n: 'Rift', ic: '🔮', cost: 120, rng: 2.5, dmg: 8, rate: 1.3, ws: .7, air: 1, col: '#c49bff', tip: 'Its range is stretched along W: it reaches two or three worlds away.' },
      anchor: { n: 'Anchor', ic: '⚓', cost: 70, rng: 1.9, dmg: 2, rate: 2, ws: 1.6, slow: .5, air: 1, col: '#ffd45e', tip: 'Slows enemies and stops them taking the W ramps of the road.' },
      incense: { n: 'Incense', ic: '🔥', cost: 100, rng: 1.7, dmg: 7, rate: 2, ws: 1.6, poison: 1, col: '#9fe07a', tip: 'Frankincense smoke: poison that ignores armor. Not flyers.' },
      storm: { n: 'Storm', ic: '⚡', cost: 150, rng: 2.3, dmg: 15, rate: .9, ws: 1.6, chain: 3, air: 1, col: '#7fe7ff', tip: 'Lightning that jumps to 3 more enemies, even across W.' }
    };
    const ORDER = ['musket', 'cannon', 'rift', 'anchor', 'incense', 'storm'], MODES = ['first', 'last', 'strong', 'close'], MODEN = { first: 'First', last: 'Last', strong: 'Strong', close: 'Close' };
    /* hp, speed, colour, gold, size, armor */
    const ET = {
      drone: [30, 1.1, '#efe2c8', 4, .22, 0], runner: [18, 2.1, '#8dffb8', 4, .19, 0], tank: [115, .6, '#ff8a6b', 9, .3, 3], phaser: [40, 1.15, '#c79bff', 6, .23, 0],
      flyer: [32, 1.45, '#9fd6ff', 6, .22, 0], splitter: [60, .9, '#ffc45e', 6, .26, 0], healer: [55, .9, '#7dff9a', 8, .24, 0], boss: [720, .45, '#ff4d6d', 60, .42, 5], ifrit: [5200, .33, '#ff6a2a', 0, .48, 8]
    };
    const ENAME = { drone: 'Drone', runner: 'Runner', tank: 'Tank', phaser: 'Phaser', flyer: 'Flyer', splitter: 'Splitter', healer: 'Healer', boss: 'Boss', ifrit: 'Ifrit' };
    const TB = .5, EB = .45, RAMP = 1;
    const sliceK = (Rr, dw) => { const q = Rr * Rr - dw * dw; return q > 0 ? Math.sqrt(q) / Rr : 0 };
    const WC = ['#ffb8a0', '#ffd45e', '#ff7a5a', '#8fb0ff'], WR = [[236, 192, 160], [240, 204, 112], [200, 112, 82], [84, 100, 156]], WN = ['dawn', 'noon', 'dusk', 'night'];
    let M = MAPS[0], mi = 0, SEG = [], PL = 0, ON = new Set(), BLOCK = new Set(), FSTART = [0, 0], FEND = [0, 0], FLEN = 1;
    function setMap(i) {
      mi = i; M = MAPS[i]; SEG = []; PL = 0;
      for (let k = 0; k < M.way.length - 1; k++) { const a = M.way[k], b = M.way[k + 1], l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); SEG.push([a, b, PL, l]); PL += l }
      ON = new Set(); for (let s = 0; s <= PL; s += .25) { const [x, y] = at(s), cx0 = Math.round(x), cy0 = Math.round(y); if (cx0 >= 0 && cx0 < C && cy0 >= 0 && cy0 < RW) ON.add(cx0 + ',' + cy0) }
      BLOCK = new Set(M.palm.map(p => p[0] + ',' + p[1])); const e = M.way[M.way.length - 1]; if (e[0] >= 0 && e[0] < C && e[1] >= 0 && e[1] < RW) BLOCK.add(e[0] + ',' + e[1]);
      FSTART = M.way[0]; FEND = e; FLEN = Math.hypot(FEND[0] - FSTART[0], FEND[1] - FSTART[1])
    }
    function at(s) { for (const [a, b, s0, l] of SEG) if (s <= s0 + l) { const t = (s - s0) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] } const e = M.way[M.way.length - 1]; return [e[0], e[1]] }
    const posF = f => f.fly ? [FSTART[0] + (FEND[0] - FSTART[0]) * f.s / FLEN, FSTART[1] + (FEND[1] - FSTART[1]) * f.s / FLEN] : at(f.s);
    const prog = f => f.fly ? f.s / FLEN : f.s / PL;
    setMap(0);
    let towers = [], foes = [], fx = [], shots = [], queue = [], gold = 200, lives = 20, wave = 0, state = 'idle', fight = false, spawnT = 0, kills = 0, riftKills = 0, pick = 'musket', selT = null, hover = null, fast = 1, msg = '', msgT = 0, cleanWaves = 0, autoT = 0, uid = 0, lost = 0, selMap = 0, aim = false;
    let vw = 0, tw = 0; const ab = { storm: 0, barrage: 0, lock: 0 }, AB = { storm: 40, barrage: 28, lock: 45 }, sndT = {};
    const UI = hitList(), FL = floaters();
    const S = shell(root, {
      id: 'siege', tier: 'max', name: 'Fourfold Siege', title: 'FOURFOLD SIEGE', music: 73, frame, key, start: begin,
      intro: '<p>Four worlds of Oman lie on top of each other, one for each layer of <b>W</b>: dawn, noon, dusk and night. You stand in one and see only its 3D slice. The same wadi road runs through all four, and at the marked portals <b>the road itself ramps one step through W</b>, so enemies that walk it pass into the next world there. Flyers keep their W.</p><p>Every tower is 4D: its range is a <b>hypersphere</b>, full in its own W and a smaller circle one W away. Build Muskets, Cannons, Rifts, Anchors, Frankincense burners and Storm spires; upgrade them, pick their targets, and call down sandstorms and cannon barrages. Defend three maps, from Wadi Bani Khalid to the walls of Bahla, for 25 waves.</p>',
      keys: '<b>Q E</b> or <b>[ ]</b>: move through W · <b>Tap</b> a sand square to build in your W · tap a tower to upgrade, aim or sell · <b>1–6</b> tower · <b>U</b> upgrade · <b>T</b> target · <b>X</b> sell · <b>N</b> next wave · <b>Space</b> speed · <b>Z</b> sandstorm · <b>C</b> barrage · <b>V</b> phase lock',
      ach: [['w5', 'Holding the line', 'Survive wave 5'], ['w15', 'Fortress', 'Survive wave 15'], ['win', 'Lord of four worlds', 'Win all 25 waves'], ['perfect', 'Untouched', 'Clear 10 waves in a row without losing a life'], ['rift', 'Rift master', '100 kills with Rift towers in one game'], ['rich', 'Treasurer', 'Hold 1,000 gold at once'], ['ifrit', 'Ifrit slayer', 'Defeat the Ifrit of wave 25'], ['maps', 'Wali of Oman', 'Win on all three maps'], ['max', 'Master builder', 'Raise a tower to level 4'], ['storm', 'Sandstorm', 'Slow 15 enemies with one sandstorm']]
    });
    const gW = S.group('Your W', [['◀ W', () => goW(-1), null, 'Move to W − 1 (Q)'], ['W ▶', () => goW(1), null, 'Move to W + 1 (E)']]);
    const gB = S.group('Build', ORDER.map((k, i) => [TT[k].ic + ' ' + TT[k].cost, () => choose(k), null, (i + 1) + ': ' + TT[k].n + ' (' + TT[k].cost + ' gold). ' + TT[k].tip]), 'xgSeeds');
    const gA = S.group('', [['▶ Wave', () => nextWave(), null, 'Start the next wave now (N). Early waves pay bonus gold'], ['⏩ ×1', () => speed(), null, 'Speed (Space)']]);
    const gP = S.group('Power', [['🌪', () => power('storm'), null, 'Sandstorm (Z): slows every enemy in your W'], ['💥', () => power('barrage'), null, 'Barrage (C): then tap the map'], ['🔒', () => power('lock'), null, 'Phase lock (V): no enemy can take a W ramp for 8 s']]);
    S.tools(); S.menu();
    const bt = gr => [...gr.querySelectorAll('button')];
    const CO = coach(S, 'siege-tut', [
      { ev: 'build', text: 'Tap a sand square beside the road to build a Musket tower. Press 1–6 or the Build buttons to choose another tower first.', btn: () => bt(gB) },
      { ev: 'wave', text: 'Press N or ▶ Wave to send the first wave. Calling a wave early pays bonus gold.', btn: () => [bt(gA)[0]] },
      { ev: 'w', text: 'Enemies in another W look faint and your towers there are hidden. Press Q / E (◀W W▶) to move through W and build in every world.', btn: () => bt(gW) },
      { ev: 'auto', text: 'At the portals the road itself ramps through W: enemies follow it into the next world. Anchors stop them. Tap a tower to upgrade it or pick its target.', wait: 9 },
      { ev: 'auto', text: 'Powers: Z sandstorm slows every enemy in your W, C barrage blasts a spot, V phase lock closes every ramp. Space changes the speed.', btn: () => bt(gP), wait: 9 }
    ]);
    root.xgDebug = () => ({ map: mi, vw, tw, state, wave, gold, lives, fight, towers: towers.map(t => t.k + '@' + t.l + ':' + t.x + ',' + t.y + ' L' + t.lv), foes: foes.map(f => f.t[0] + f.w.toFixed(2)).join(' '), ab: Object.values(ab).map(v => Math.ceil(v)).join(',') });
    root.xgTest = { map: i => { startMap(i) }, build: (k, x, y, l) => { pick = k; tw = vw = l == null ? vw : l; return place({ l: tw, x, y }) }, wave: () => nextWave(), gold: n => { gold += n }, sel: i => { selT = towers[i] || null }, up: () => upgrade(), power: k => power(k), aimAt: (x, y) => barrage(x, y), skip: n => { for (let i = 0; i < n; i++) { wave++ } } };
    function buildUI() { bt(gB).forEach((b, i) => b.classList.toggle('on', ORDER[i] === pick && !selT)); bt(gA)[1].textContent = '⏩ ×' + fast }
    function powerUI() { const b = bt(gP); ['storm', 'barrage', 'lock'].forEach((k, i) => { const c = Math.ceil(ab[k]); b[i].textContent = ['🌪', '💥', '🔒'][i] + (c > 0 ? ' ' + c : ''); b[i].classList.toggle('on', k === 'barrage' && aim) }) }
    let puiT = 0;
    function say(s, t) { msg = s; msgT = t || 2.4 }
    function choose(k) { pick = k; selT = null; aim = false; buildUI(); S.sfx('click'); say(TT[k].n + ' · ' + TT[k].cost + ' gold · ' + TT[k].tip, 3) }
    function speed() { fast = fast >= 3 ? 1 : fast + 1; buildUI(); S.sfx('click') }
    function goW(d) { if (state !== 'play' || S.paused) return; const n = clamp(tw + d, 0, LW - 1); if (n === tw) { S.sfx('bump'); return } tw = n; selT = null; S.sfx('phase'); CO.did('w') }
    function snd(k, fn) { const t = performance.now(); if (sndT[k] && t - sndT[k] < 70) return; sndT[k] = t; fn() }
    function begin(mode) {
      towers = []; foes = []; fx = []; shots = []; queue = []; wave = 0; fight = false; kills = 0; riftKills = 0; selT = null; fast = 1; cleanWaves = 0; vw = tw = 0; aim = false; ab.storm = ab.barrage = ab.lock = 0; FL.clear();
      if (mode === 'daily') startMap(rnd(3)); else { state = 'select'; selMap = mi } buildUI(); powerUI()
    }
    const mapBest = () => { const b = store.get('siege-maps', [0, 0, 0]); return Array.isArray(b) ? b : [0, 0, 0] };
    function startMap(i) {
      const b = mapBest(); if (i > 0 && (b[i - 1] || 0) < 10 && S.mode !== 'daily') { say('Reach wave 10 on ' + MAPS[i - 1].n + ' first'); S.sfx('bump'); return }
      setMap(i); towers = []; foes = []; fx = []; shots = []; queue = []; gold = M.gold; lives = 20; wave = 0; fight = false; autoT = 0; state = 'play'; CO.start(); say(M.n + ': build towers, then start wave 1', 3); S.sfx('level')
    }
    /* the waves: what comes, and which W it enters at (fixed, shown in the preview) */
    function waveList(n) {
      const q = [], cnt = 6 + Math.round(n * 1.8), ent = [(n + 1) % LW, (n * 3 + 2) % LW];
      for (let i = 0; i < cnt; i++) {
        let t = 'drone'; const r = ((i * 7 + n * 13) % 20) / 20;
        if (n >= 3 && r < .25) t = 'runner'; else if (n >= 4 && r < .37) t = 'flyer'; else if (n >= 5 && r < .5) t = 'tank'; else if (n >= 7 && r < .6) t = 'phaser'; else if (n >= 9 && r < .68) t = 'splitter'; else if (n >= 11 && r < .74) t = 'healer';
        q.push([t, ent[i < cnt / 2 ? 0 : 1]])
      }
      if (n % 5 === 0 && n < WAVES) q.push(['boss', ent[0]]); if (n === WAVES) q.push(['ifrit', ent[1]]);
      return q
    }
    function nextWave() {
      if (state !== 'play' || fight || wave >= WAVES) return; CO.did('wave');
      if (wave > 0 && autoT > 2) { const b = Math.round(autoT * 1.5); gold += b; FL.add(S.W / 2, 90, '+' + b + ' early bonus', '#ffd45e', 15) }
      wave++; fight = true; autoT = 0; spawnT = 0; queue = waveList(wave); queue.m = Math.pow(1.15, wave - 1) * M.hp; lost = lives;
      say('Wave ' + wave + (wave === WAVES ? ': the Ifrit of four worlds!' : wave % 5 === 0 ? ': a boss is coming!' : ''), 2.6); tone(220, .5, 'sawtooth', .07, 330); tone(330, .7, 'sawtooth', .05, 0, .25)
    }
    function spawn(item, s0, w0) {
      const [t, l] = item, E = ET[t], m = queue.m || 1; const f = { id: ++uid, t, s: s0 != null ? s0 : -.6, l: w0 != null ? w0 : l, w: w0 != null ? w0 : l, ramp: null, hp: E[0] * m, max: E[0] * m, sp: E[1], gv: Math.round(E[3] + wave * .4), armor: E[5] + (wave > 15 && t === 'tank' ? 2 : 0), slow: 0, slowK: 1, anc: 0, poison: 0, pd: 0, flash: 0, fly: t === 'flyer', ht: 0 };
      foes.push(f); return f
    }
    /* the road ramps through W at each portal: layer l goes to l + d, turning back at the edge of W */
    function startRamp(f, d) { if (f.anc > 0 || f.ramp || ab.lockOn > 0) return; let n = f.l + d; if (n < 0 || n > LW - 1) n = f.l - d; f.ramp = { s0: f.s, from: f.l, to: n }; f.l = n }
    const rampTo = (l, d) => { const n = l + d; return n < 0 || n > LW - 1 ? l - d : n };
    function key(k, down) {
      if (!down) return false;
      if (state === 'select') { if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'd') selMap = Math.min(2, selMap + 1); else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'a') selMap = Math.max(0, selMap - 1); else if (k === 'Enter' || k === ' ') startMap(selMap); else return false; S.sfx('click'); return true }
      if (state !== 'play') return false;
      if (k === 'q' || k === '[') { goW(-1); return true } if (k === 'e' || k === ']') { goW(1); return true }
      if (/^[1-6]$/.test(k)) { choose(ORDER[+k - 1]); return true }
      const m = { n: nextWave, u: upgrade, x: sell, t: target, ' ': speed, z: () => power('storm'), c: () => power('barrage'), v: () => power('lock') }[k]; if (m) { m(); return true } return false
    }
    /* layout: on a tall screen the map is turned a quarter, so the squares stay big enough to tap */
    let LYc = null, LKc = '';
    function layout() {
      const { W, H } = S, k = W + 'x' + H; if (k === LKc && LYc) return LYc; LKc = k;
      const tr = H > W * 1.05, top = W < 560 ? 84 : 76, bot = 34, gl = tr ? 30 : 50, cols = tr ? RW : C, rows = tr ? C : RW;
      const cs = Math.max(10, Math.min((W - gl - 16) / cols, (H - top - bot) / rows));
      return LYc = { tr, cs, top, gl, ox: gl + (W - gl - 8 - cs * cols) / 2, oy: top + (H - top - bot - cs * rows) / 2, cols, rows }
    }
    const toS = (L, x, y) => L.tr ? [L.ox + (y + .5) * L.cs, L.oy + (x + .5) * L.cs] : [L.ox + (x + .5) * L.cs, L.oy + (y + .5) * L.cs];
    function cellAt(px, py) { const L = layout(); let a = Math.floor((px - L.ox) / L.cs), b = Math.floor((py - L.oy) / L.cs); if (a < 0 || b < 0 || a >= L.cols || b >= L.rows) return null; const x = L.tr ? b : a, y = L.tr ? a : b; return { l: tw, x, y } }
    const towerAt = c => towers.find(t => t.l === c.l && t.x === c.x && t.y === c.y);
    S.cv.addEventListener('pointermove', e => { const [x, y] = ptr(S, e); hover = cellAt(x, y) });
    S.cv.addEventListener('pointerleave', () => { hover = null });
    S.cv.addEventListener('pointerdown', e => {
      if (S.paused) return; const [x, y] = ptr(S, e); const f = UI.at(x, y); if (f) { f(); return }
      if (state !== 'play') return; const c = cellAt(x, y); if (!c) { selT = null; buildUI(); return }
      if (aim) { barrage(c.x, c.y); return }
      if (vw !== tw) { say('Wait until you reach W ' + tw); return }
      const t = towerAt(c); if (t) { selT = selT === t ? null : t; buildUI(); S.sfx('click'); return }
      if (selT) { selT = null; buildUI(); return }
      place(c)
    });
    function place(c) {
      if (ON.has(c.x + ',' + c.y)) { say('You cannot build on the road'); S.sfx('bump'); return false }
      if (BLOCK.has(c.x + ',' + c.y)) { say('Palms and the fort stay. Build on open sand.'); S.sfx('bump'); return false }
      if (towerAt(c)) return false; const T = TT[pick]; if (gold < T.cost) { say('Not enough gold for a ' + T.n); S.sfx('bump'); return false }
      gold -= T.cost; const nt = { l: c.l, x: c.x, y: c.y, k: pick, lv: 1, cd: 0, spent: T.cost, kills: 0, ang: 0, mode: 'first', fire: 0 }; towers.push(nt); S.sfx('lock'); const L = layout(), p = toS(L, c.x, c.y); S.burst(p[0], p[1], T.col, 16, 110); CO.did('build'); return true
    }
    const upCost = t => Math.round(TT[t.k].cost * .75 * t.lv);
    function upgrade() { const t = selT; if (!t || state !== 'play') return; if (t.lv >= 4) { say('This tower is at its top level'); return } const c = upCost(t); if (gold < c) { say('Upgrade needs ' + c + ' gold'); S.sfx('bump'); return } gold -= c; t.spent += c; t.lv++; S.sfx('pick'); if (t.lv >= 4) S.ach('max'); say(TT[t.k].n + ' is now level ' + t.lv); const L = layout(), p = toS(L, t.x, t.y); S.burst(p[0], p[1], '#fff3a0', 20, 90) }
    function sell() { const t = selT; if (!t || state !== 'play') return; const v = Math.round(t.spent * .6); gold += v; towers = towers.filter(x => x !== t); selT = null; S.sfx('step'); buildUI(); say('Sold for ' + v + ' gold') }
    function target() { const t = selT; if (!t) return; t.mode = MODES[(MODES.indexOf(t.mode) + 1) % 4]; S.sfx('click'); say(TT[t.k].n + ' now aims at: ' + MODEN[t.mode]) }
    function power(k) {
      if (state !== 'play' || S.paused) return; if (ab[k] > 0) { say('Ready in ' + Math.ceil(ab[k]) + ' s'); S.sfx('bump'); return }
      if (k === 'storm') { let n = 0; for (const f of foes) if (Math.abs(f.w - vw) < .5) { f.slow = 6; f.slowK = .4; n++ } ab.storm = AB.storm; noise(1.6, .25, 1200, 200); fx.push({ k: 'sand', t: 1.6, l: vw }); say('Sandstorm in W ' + Math.round(vw) + ': ' + n + ' enemies slowed'); if (n >= 15) S.ach('storm') }
      else if (k === 'lock') { ab.lockOn = 8; ab.lock = AB.lock; foes.forEach(f => { f.anc = Math.max(f.anc, 8) }); tone(160, .8, 'square', .06, 80); say('Phase lock: every W ramp is closed for 8 s') }
      else { aim = !aim; say(aim ? 'Tap the map to fire the barrage, in your W' : 'Barrage put away') }
      powerUI()
    }
    function barrage(x, y) {
      aim = false; ab.barrage = AB.barrage; const dmg = 90 * Math.pow(1.13, wave); let n = 0;
      for (const f of foes) { if (f.s < 0) continue; const p = posF(f), d = Math.hypot(p[0] - x, p[1] - y, (f.w - vw) * 1.2); if (d < 1.6) { hurt(f, dmg * (1 - d / 3.2), null, 1); n++ } }
      const L = layout(), q = toS(L, x, y); for (let i = 0; i < 4; i++) setTimeout(() => { S.burst(q[0] + (Math.random() - .5) * L.cs, q[1] + (Math.random() - .5) * L.cs, '#ffb25e', 30, 200); noise(.5, .3, 1500, 60) }, i * 90);
      fx.push({ k: 'boom', x, y, l: vw, t: .6, r: 1.6 }); S.shake(10); powerUI()
    }
    const stat = (t, k) => { const T = TT[t.k]; return k === 'dmg' ? T.dmg * Math.pow(1.6, t.lv - 1) : k === 'rng' ? T.rng + (t.lv - 1) * .3 : k === 'rate' ? T.rate * (1 + (t.lv - 1) * .15) : T[k] };
    const d4 = (t, f) => { const p = posF(f); return Math.hypot(p[0] - t.x, p[1] - t.y, (f.w - t.l) * TT[t.k].ws) };
    function hurt(f, d, t, pierce) {
      if (f.dead) return; const dd = pierce ? d : Math.max(d * .25, d - f.armor); f.hp -= dd; f.flash = .12;
      if (f.hp <= 0) {
        f.dead = 1; kills++; if (t) { t.kills++; if (t.k === 'rift') { riftKills++; if (riftKills >= 100) S.ach('rift') } } gold += f.gv;
        const vis = sliceK(EB, f.w - vw) > 0, L = layout(), p = posF(f), q = toS(L, p[0], p[1]);
        if (vis) { S.burst(q[0], q[1], ET[f.t][2], f.t === 'boss' || f.t === 'ifrit' ? 70 : 14, f.t === 'boss' || f.t === 'ifrit' ? 260 : 110); if (f.gv) FL.add(q[0], q[1] - 8, '+' + f.gv, '#ffd45e', 12) }
        snd('die', () => S.sfx(f.t === 'boss' || f.t === 'ifrit' ? 'boom' : 'eat')); if (f.t === 'boss' || f.t === 'ifrit') S.shake(12); if (f.t === 'ifrit') S.ach('ifrit');
        if (f.t === 'splitter') for (const o of [.25, -.25]) { const n = spawn(['runner', f.l], Math.max(0, f.s + o), f.w); n.l = f.l; n.ramp = f.ramp ? Object.assign({}, f.ramp) : null; if (!n.ramp) n.w = f.l; n.hp = n.max = 18 * (queue.m || 1) }
      }
    }
    function step(dt) {
      ab.storm = Math.max(0, ab.storm - dt); ab.barrage = Math.max(0, ab.barrage - dt); ab.lock = Math.max(0, ab.lock - dt); ab.lockOn = Math.max(0, (ab.lockOn || 0) - dt);
      if (!fight) { autoT -= dt; if (wave > 0 && autoT <= 0 && wave < WAVES) nextWave(); return }
      spawnT -= dt; if (queue.length && spawnT <= 0) { spawn(queue.shift()); spawnT = Math.max(.32, .9 - wave * .018) }
      for (const f of foes) {
        f.slow = Math.max(0, f.slow - dt); f.anc = Math.max(0, f.anc - dt); f.flash = Math.max(0, f.flash - dt);
        if (f.poison > 0) { f.poison -= dt; hurt(f, f.pd * dt, f.psrc, 1) } if (f.dead) continue;
        if (f.t === 'healer' && (f.ht -= dt) <= 0) { f.ht = 1.2; for (const o of foes) if (o !== f && !o.dead && Math.hypot(...posF(o).map((v, i) => v - posF(f)[i]), o.w - f.w) < 1.6) o.hp = Math.min(o.max, o.hp + o.max * .08); fx.push({ k: 'heal', x: posF(f)[0], y: posF(f)[1], l: f.w, t: .5 }) }
        const s0 = f.s; f.s += f.sp * (f.slow > 0 ? f.slowK : 1) * dt;
        if (!f.fly) {
          for (const [ps, d] of M.port) if (s0 < ps - RAMP / 2 && f.s >= ps - RAMP / 2) startRamp(f, d);
          if (f.t === 'phaser') for (const ps of M.phz) if (s0 < ps && f.s >= ps) startRamp(f, f.l >= 2 ? -1 : 1);
          if (f.ramp) { const t = clamp((f.s - f.ramp.s0) / RAMP, 0, 1), e = t * t * (3 - 2 * t); f.w = f.ramp.from + (f.ramp.to - f.ramp.from) * e; if (t >= 1) { f.w = f.ramp.to; f.ramp = null } }
        }
        if (f.s >= (f.fly ? FLEN : PL)) { f.dead = 1; const loss = f.t === 'ifrit' ? 20 : f.t === 'boss' ? 5 : 1; lives -= loss; snd('leak', () => S.sfx('fail')); S.shake(6); say(f.t === 'boss' || f.t === 'ifrit' ? 'The ' + ENAME[f.t] + ' broke into the fort!' : ENAME[f.t] + ' got in through W ' + Math.round(f.w)) }
      }
      for (const t of towers) {
        const T = TT[t.k], rg = stat(t, 'rng'); t.fire = Math.max(0, t.fire - dt); t.cd -= dt; if (t.cd > 0) continue;
        const inR = foes.filter(f => !f.dead && f.s >= 0 && (T.air || !f.fly) && d4(t, f) <= rg); if (!inR.length) continue;
        t.cd = 1 / stat(t, 'rate'); const dmg = stat(t, 'dmg');
        if (T.slow) { for (const f of inR) { f.slow = Math.max(f.slow, .5); f.slowK = Math.min(f.slowK > 0 && f.slow > .5 ? f.slowK : 1, T.slow); f.anc = Math.max(f.anc, .5); hurt(f, dmg, t) } fx.push({ k: 'ring', x: t.x, y: t.y, l: t.l, t: .4, r: rg, col: T.col }); continue }
        if (T.poison) { for (const f of inR) { f.poison = 3; f.pd = Math.max(f.pd, dmg); f.psrc = t } fx.push({ k: 'smoke', x: t.x, y: t.y, l: t.l, t: .8, r: rg }); continue }
        let best = inR[0]; for (const f of inR) { const better = t.mode === 'first' ? prog(f) > prog(best) : t.mode === 'last' ? prog(f) < prog(best) : t.mode === 'strong' ? f.hp > best.hp : d4(t, f) < d4(t, best); if (better) best = f }
        const p = posF(best); t.tx = p[0]; t.ty = p[1]; t.fire = .12;
        if (t.k === 'musket') { shots.push({ k: 'ball', x: t.x, y: t.y, l: t.l, f: best, dmg, t, sp: 12, life: 1 }); snd('musket', () => noise(.07, .07, 5000, 900)) }
        else if (t.k === 'cannon') { shots.push({ k: 'shell', x0: t.x, y0: t.y, x1: p[0], y1: p[1], l: t.l, w1: best.w, dmg, t, T: 0, dur: .5 }); snd('cannon', () => { tone(95, .25, 'sine', .12, 50); noise(.2, .1, 900, 100) }) }
        else if (t.k === 'rift') { hurt(best, dmg, t); fx.push({ k: 'beam', x1: t.x, y1: t.y, l: t.l, x2: p[0], y2: p[1], l2: best.w, t: .16, col: T.col }); snd('rift', () => tone(660, .12, 'sine', .04, 1320)) }
        else if (t.k === 'storm') {
          const hit = [best]; let cur = best; for (let j = 0; j < T.chain; j++) { let nx = null, nd = 1.7; const cp = posF(cur); for (const f of foes) { if (f.dead || hit.includes(f)) continue; const q = posF(f), d = Math.hypot(q[0] - cp[0], q[1] - cp[1], f.w - cur.w); if (d < nd) { nd = d; nx = f } } if (!nx) break; hit.push(nx); cur = nx }
          let px = t.x, py = t.y, pl = t.l; hit.forEach((f, j) => { const q = posF(f); fx.push({ k: 'bolt', x1: px, y1: py, l: pl, x2: q[0], y2: q[1], l2: f.w, t: .2, col: T.col }); px = q[0]; py = q[1]; pl = f.w; hurt(f, dmg * Math.pow(.8, j), t) }); snd('storm', () => noise(.18, .1, 9000, 2000))
        }
      }
      for (const sh of shots) {
        if (sh.k === 'ball') { const f = sh.f, p = f.dead ? [sh.tx0 || sh.x, sh.ty0 || sh.y] : posF(f); if (!f.dead) { sh.tx0 = p[0]; sh.ty0 = p[1] } const dx = p[0] - sh.x, dy = p[1] - sh.y, d = Math.hypot(dx, dy), st = sh.sp * dt; if (d <= st) { sh.done = 1; if (!f.dead) hurt(f, sh.dmg, sh.t) } else { sh.x += dx / d * st; sh.y += dy / d * st } if ((sh.life -= dt) <= 0) sh.done = 1 }
        else { sh.T += dt; if (sh.T >= sh.dur) { sh.done = 1; for (const f of foes) { if (f.dead || f.fly || f.s < 0) continue; const q = posF(f); if (Math.hypot(q[0] - sh.x1, q[1] - sh.y1, (f.w - sh.w1) * 1.6) <= TT.cannon.splash) hurt(f, sh.dmg, sh.t) } fx.push({ k: 'boom', x: sh.x1, y: sh.y1, l: sh.w1, t: .35, r: TT.cannon.splash }); const L = layout(), q = toS(L, sh.x1, sh.y1); if (sliceK(.8, sh.w1 - vw) > 0) S.burst(q[0], q[1], '#ffb25e', 10, 90) } }
      }
      shots = shots.filter(s => !s.done); foes = foes.filter(f => !f.dead);
      if (lives <= 0) { lives = 0; fight = false; state = 'dead'; S.sfx('boom'); S.shake(16); saveBest(); setTimeout(() => { state = 'idle'; CO.stop(); S.finish(score(), 'THE FORT FELL', M.n + ': you held out until wave <b>' + wave + '</b> and stopped <b>' + kills + '</b> enemies.') }, 1500); return }
      if (!queue.length && !foes.length) {
        fight = false; const bonus = 20 + wave * 4; gold += bonus; autoT = 20; say('Wave ' + wave + ' cleared  +' + bonus + ' gold'); S.sfx('pick');
        cleanWaves = lives === lost ? cleanWaves + 1 : 0; if (cleanWaves >= 10) S.ach('perfect'); if (wave >= 5) S.ach('w5'); if (wave >= 15) S.ach('w15'); saveBest();
        if (wave >= WAVES) { S.ach('win'); const b = mapBest(); b[3 + mi] = 1; store.set('siege-maps', b); if (b[3] && b[4] && b[5]) S.ach('maps'); state = 'won'; S.sfx('level'); setTimeout(() => { state = 'idle'; CO.stop(); S.finish(score() + 3000 + mi * 1500, 'VICTORY', M.n + ' is safe: all 25 waves held, with <b>' + lives + '</b> lives left.' + (mi < 2 ? ' <b>' + MAPS[mi + 1].n + '</b> is open.' : '')) }, 1200) }
      }
      if (gold >= 1000) S.ach('rich')
    }
    function saveBest() { const b = mapBest(); b[mi] = Math.max(b[mi] || 0, wave - (fight ? 1 : 0)); store.set('siege-maps', b) }
    const score = () => Math.round((kills * 10 + Math.max(0, wave - (fight ? 1 : 0)) * 150 + lives * 40) * M.hp);
    /* drawing */
    let sandC = null, sandK = '';
    function sand(cx, L) {
      const k = L.cs + 'x' + L.tr + mi; if (k !== sandK) {
        sandK = k; sandC = document.createElement('canvas'); const w = L.cs * L.cols, h = L.cs * L.rows; sandC.width = Math.ceil(w); sandC.height = Math.ceil(h); const b = sandC.getContext('2d');
        b.fillStyle = '#fff'; b.fillRect(0, 0, w, h); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < w * h / 60; i++) { b.fillStyle = 'rgba(0,0,0,' + (r() * .08) + ')'; b.fillRect(r() * w, r() * h, 1.5, 1.5) }
        for (let i = 0; i < 18; i++) { b.strokeStyle = 'rgba(0,0,0,.05)'; b.lineWidth = 2; b.beginPath(); const y = r() * h; b.moveTo(0, y); for (let x = 0; x < w; x += 20) b.lineTo(x, y + Math.sin(x * .03 + i) * 6); b.stroke() }
      }
      return sandC
    }
    function worldCol(a) { const a0 = Math.floor(clamp(vw, 0, 2.999)), fr = vw - a0, A = WR[a0], B = WR[a0 + 1]; return A.map((v, i) => Math.round(v + (B[i] - v) * fr)).join(',') }
    function drawFort(cx, x, y, s) {
      cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(x + s * .08, y + s * .42, s * .6, s * .18, 0, 0, 7); cx.fill();
      const gr = cx.createLinearGradient(x - s * .5, 0, x + s * .5, 0); gr.addColorStop(0, '#b98a5a'); gr.addColorStop(.5, '#e2bb88'); gr.addColorStop(1, '#a37446'); cx.fillStyle = gr; cx.fillRect(x - s * .48, y - s * .35, s * .96, s * .75);
      cx.beginPath(); cx.ellipse(x, y - s * .35, s * .48, s * .14, 0, 0, 7); cx.fill(); for (let i = -2; i <= 2; i++) { cx.fillStyle = '#c99c68'; cx.fillRect(x + i * s * .19 - s * .06, y - s * .55, s * .12, s * .16) }
      cx.fillStyle = '#5a3b22'; rr(cx, x - s * .1, y + s * .1, s * .2, s * .3, s * .1); cx.fill(); cx.strokeStyle = '#5a3b22'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(x, y - s * .55); cx.lineTo(x, y - s * .95); cx.stroke();
      cx.fillStyle = '#d4202c'; cx.beginPath(); cx.moveTo(x, y - s * .95); cx.lineTo(x + s * .32 + Math.sin(S.time * 4) * s * .03, y - s * .86); cx.lineTo(x, y - s * .77); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(x, y - s * .95, s * .08, s * .18)
    }
    function drawPalm(cx, x, y, s) { cx.strokeStyle = '#6b4a2a'; cx.lineWidth = s * .08; cx.beginPath(); cx.moveTo(x, y + s * .35); cx.quadraticCurveTo(x + s * .1, y, x + s * .02, y - s * .25); cx.stroke(); cx.fillStyle = '#3f8a3a'; for (let a = 0; a < 7; a++) { const an = a * .9 + .3; cx.beginPath(); cx.ellipse(x + s * .02 + Math.cos(an) * s * .2, y - s * .25 + Math.sin(an) * s * .08, s * .24, s * .06, an, 0, 7); cx.fill() } }
    function drawTower(cx, x, y, cs, t, al, k) {
      const T = TT[t.k], r = cs * .3 * k; cx.globalAlpha = al;
      cx.fillStyle = 'rgba(0,0,0,.28)'; cx.beginPath(); cx.ellipse(x + 2, y + r * .9, r * 1.2, r * .45, 0, 0, 7); cx.fill();
      cx.fillStyle = '#8a7356'; cx.beginPath(); cx.arc(x, y, r * 1.15, 0, 7); cx.fill(); cx.fillStyle = '#b39674'; cx.beginPath(); cx.arc(x, y - r * .08, r * 1.02, 0, 7); cx.fill();
      const ang = t.tx != null ? Math.atan2(...(() => { const L = layout(), a = toS(L, t.tx, t.ty); return [a[1] - y, a[0] - x] })()) : -Math.PI / 2;
      cx.save(); cx.translate(x, y - r * .08);
      if (t.k === 'musket') { cx.fillStyle = '#d9b58a'; rr(cx, -r * .55, -r * .55, r * 1.1, r * 1.1, r * .2); cx.fill(); cx.fillStyle = '#7a5a3a'; for (let i = -1; i <= 1; i++) cx.fillRect(i * r * .35 - r * .1, -r * .72, r * .2, r * .2); cx.rotate(ang); cx.fillStyle = '#3a3a40'; cx.fillRect(0, -r * .1, r * 1.1, r * .2); if (t.fire > .06) { cx.fillStyle = '#fff3a0'; cx.beginPath(); cx.arc(r * 1.2, 0, r * .25, 0, 7); cx.fill() } }
      else if (t.k === 'cannon') { cx.rotate(ang); cx.fillStyle = '#6b4a2a'; cx.fillRect(-r * .5, -r * .45, r * .8, r * .9); const g2 = cx.createLinearGradient(0, -r * .3, 0, r * .3); g2.addColorStop(0, '#f0c070'); g2.addColorStop(1, '#9a6a2a'); cx.fillStyle = g2; rr(cx, -r * .3, -r * .28, r * 1.45 - t.fire * r * 2, r * .56, r * .25); cx.fill() }
      else if (t.k === 'rift') { const P = []; const MM = mul(rot(0, 1, S.time * .8), rot(0, 2, S.time * .5)); for (let i = 0; i < 16; i++) { const v = apply(MM, [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]), f = 1 / (2.6 - v[3] * .5); P.push([v[0] * f * r * .9, v[1] * f * r * .9]) } cx.strokeStyle = T.col; cx.lineWidth = 1.3; cx.shadowColor = T.col; cx.shadowBlur = 8; for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (j > i) { cx.beginPath(); cx.moveTo(P[i][0], P[i][1]); cx.lineTo(P[j][0], P[j][1]); cx.stroke() } } cx.shadowBlur = 0 }
      else if (t.k === 'anchor') { cx.fillStyle = '#5a6a80'; cx.beginPath(); cx.arc(0, 0, r * .75, 0, 7); cx.fill(); cx.fillStyle = '#1a2a40'; cx.beginPath(); cx.arc(0, 0, r * .45, 0, 7); cx.fill(); cx.strokeStyle = T.col; cx.lineWidth = 2; cx.beginPath(); cx.arc(0, 0, r * .95, S.time * 2, S.time * 2 + 4.4); cx.stroke() }
      else if (t.k === 'incense') { cx.fillStyle = '#c8962c'; cx.beginPath(); cx.moveTo(-r * .6, r * .3); cx.lineTo(r * .6, r * .3); cx.lineTo(r * .4, -r * .3); cx.lineTo(-r * .4, -r * .3); cx.fill(); cx.fillStyle = '#f0c050'; cx.beginPath(); cx.arc(0, -r * .4, r * .32, Math.PI, 0); cx.fill(); for (let i = 0; i < 3; i++) { const ph = (S.time * .6 + i / 3) % 1; cx.fillStyle = 'rgba(220,230,210,' + (.5 * (1 - ph)) + ')'; cx.beginPath(); cx.arc(Math.sin(ph * 6 + i) * r * .3, -r * .6 - ph * r * 1.4, r * (.15 + ph * .3), 0, 7); cx.fill() } }
      else { cx.fillStyle = '#c0c8d8'; cx.beginPath(); cx.moveTo(0, -r * 1.1); cx.lineTo(r * .3, r * .3); cx.lineTo(-r * .3, r * .3); cx.fill(); cx.fillStyle = '#c8962c'; cx.fillRect(-r * .45, r * .2, r * .9, r * .22); if (Math.sin(S.time * 13 + t.x) > .6) { cx.strokeStyle = T.col; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(0, -r * 1.1); cx.lineTo(r * .3, -r * .7); cx.lineTo(-r * .1, -r * .5); cx.stroke() } }
      cx.restore();
      if (k > .7) for (let i = 0; i < t.lv; i++) { cx.fillStyle = i < 3 ? '#fff3a0' : '#ff8a6b'; star8(cx, x - cs * .27 + i * cs * .18, y + cs * .36, cs * .06); cx.fill() }
      cx.globalAlpha = 1
    }
    function drawFoe(cx, f, X0, Y0, cs, k) {
      const E = ET[f.t], r = cs * E[4] * k, col = f.flash > .05 ? '#fff' : E[2]; cx.globalAlpha = .45 + .55 * k;
      if (f.fly) { cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(X0 + 6, Y0 + cs * .3, r, r * .35, 0, 0, 7); cx.fill() }
      else { cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(X0, Y0 + r * .8, r * 1.05, r * .38, 0, 0, 7); cx.fill() }
      if (f.t === 'boss' || f.t === 'ifrit' || f.t === 'phaser') { cx.shadowColor = E[2]; cx.shadowBlur = f.t === 'ifrit' ? 24 : 12 } cx.fillStyle = col; cx.beginPath();
      if (f.t === 'runner') { cx.moveTo(X0 + r * 1.2, Y0); cx.lineTo(X0 - r, Y0 - r * .8); cx.lineTo(X0 - r * .5, Y0); cx.lineTo(X0 - r, Y0 + r * .8); cx.closePath(); cx.fill() }
      else if (f.t === 'tank') { rr(cx, X0 - r, Y0 - r, r * 2, r * 2, r * .3); cx.fill(); cx.strokeStyle = 'rgba(60,20,10,.6)'; cx.lineWidth = 1.5; cx.strokeRect(X0 - r * .6, Y0 - r * .6, r * 1.2, r * 1.2) }
      else if (f.t === 'flyer') { const fl = Math.sin(S.time * 14 + f.id) * .6; cx.moveTo(X0 + r, Y0); cx.lineTo(X0 - r * .4, Y0 - r * (1.1 + fl)); cx.lineTo(X0 - r * .1, Y0); cx.lineTo(X0 - r * .4, Y0 + r * (1.1 + fl)); cx.closePath(); cx.fill() }
      else if (f.t === 'phaser') { star8(cx, X0, Y0, r * 1.1, S.time * 2); cx.fill() }
      else if (f.t === 'splitter') { cx.arc(X0 - r * .35, Y0, r * .75, 0, 7); cx.arc(X0 + r * .35, Y0, r * .75, 0, 7); cx.fill() }
      else if (f.t === 'healer') { cx.arc(X0, Y0, r, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(X0 - r * .55, Y0 - r * .15, r * 1.1, r * .3); cx.fillRect(X0 - r * .15, Y0 - r * .55, r * .3, r * 1.1) }
      else if (f.t === 'boss') { cx.arc(X0, Y0, r, 0, 7); cx.fill(); cx.fillStyle = '#3a0a14'; cx.beginPath(); cx.moveTo(X0 - r * .7, Y0 - r * .5); cx.lineTo(X0 - r * 1.1, Y0 - r * 1.3); cx.lineTo(X0 - r * .3, Y0 - r * .8); cx.moveTo(X0 + r * .7, Y0 - r * .5); cx.lineTo(X0 + r * 1.1, Y0 - r * 1.3); cx.lineTo(X0 + r * .3, Y0 - r * .8); cx.fill() }
      else if (f.t === 'ifrit') { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + S.time * 2; cx.lineTo(X0 + Math.cos(a) * r * (1 + .25 * Math.sin(S.time * 9 + i)), Y0 + Math.sin(a) * r * (1 + .25 * Math.sin(S.time * 9 + i)) - r * .2) } cx.closePath(); cx.fill(); cx.fillStyle = '#fff3a0'; cx.beginPath(); cx.arc(X0 - r * .3, Y0 - r * .2, r * .12, 0, 7); cx.arc(X0 + r * .3, Y0 - r * .2, r * .12, 0, 7); cx.fill() }
      else { cx.arc(X0, Y0, r, 0, 7); cx.fill(); cx.strokeStyle = 'rgba(60,40,20,.6)'; cx.lineWidth = 1.2; for (const d of [-1, 1]) { cx.beginPath(); cx.moveTo(X0 + d * r * .6, Y0 + r * .5); cx.lineTo(X0 + d * r * 1.2, Y0 + r * .9); cx.stroke() } }
      cx.shadowBlur = 0; if (f.armor > 0 && f.t !== 'tank') { cx.strokeStyle = '#c0c8d8'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X0, Y0, r + 2, 0, 7); cx.stroke() }
      if (f.slow > 0) { cx.strokeStyle = '#ffd45e'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X0, Y0, r + 4, 0, 7); cx.stroke() } if (f.poison > 0) { cx.fillStyle = 'rgba(159,224,122,.7)'; cx.beginPath(); cx.arc(X0 + r * .8, Y0 - r * .8, 2.5, 0, 7); cx.fill() }
      if (f.ramp) { cx.strokeStyle = '#e6dcff'; cx.setLineDash([3, 3]); cx.lineWidth = 1; cx.beginPath(); cx.arc(X0, Y0, r + 6, 0, 7); cx.stroke(); cx.setLineDash([]) }
      if (k > .5) { const bw = Math.max(cs * .6, r * 2); cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(X0 - bw / 2, Y0 - r - 8, bw, 4); cx.fillStyle = f.hp / f.max > .4 ? '#5ee38a' : '#ff5e6a'; cx.fillRect(X0 - bw / 2, Y0 - r - 8, bw * clamp(f.hp / f.max, 0, 1), 4) }
      cx.globalAlpha = 1
    }
    const ring = (cx, x, y, r, col, al, dash) => { cx.strokeStyle = col; cx.globalAlpha = al; if (dash) cx.setLineDash([5, 4]); cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1 };
    function drawSelect(cx, W, H) {
      const g0 = cx.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#2a1a12'); g0.addColorStop(1, '#5a3a22'); cx.fillStyle = g0; cx.fillRect(0, 0, W, H);
      txt(cx, 'FOURFOLD SIEGE', W / 2, 52, '800 ' + (W < 500 ? 22 : 28) + 'px ' + FONT, '#f5d48a'); txt(cx, 'Choose your battlefield', W / 2, 78, '600 13px ' + FONT, '#e8d0a8');
      const b = mapBest(), tall = H > W, n = 3, gap = 12, cw = tall ? Math.min(W - 30, 420) : Math.min((W - 40 - gap * 2) / 3, 300), ch = tall ? Math.min((H - 120) / 3 - gap, 150) : Math.min(H - 140, 300);
      for (let i = 0; i < n; i++) {
        const x = tall ? (W - cw) / 2 : (W - (cw * 3 + gap * 2)) / 2 + i * (cw + gap), y = tall ? 96 + i * (ch + gap) : 100, open = i === 0 || (b[i - 1] || 0) >= 10, on = selMap === i, mp = MAPS[i];
        cx.fillStyle = open ? 'rgba(40,26,16,.92)' : 'rgba(30,20,14,.7)'; rr(cx, x, y, cw, ch, 14); cx.fill(); cx.strokeStyle = on ? '#ffd27a' : 'rgba(230,190,120,.35)'; cx.lineWidth = on ? 3 : 1.5; rr(cx, x, y, cw, ch, 14); cx.stroke();
        const pw2 = tall ? Math.min(ch * 1.3, cw * .36) : cw - 30, ph2 = tall ? ch - 30 : (cw - 30) * RW / C, px = x + 15, py = y + 15, cs2 = Math.min(pw2 / C, ph2 / RW);
        cx.fillStyle = 'rgba(226,186,128,' + (open ? .8 : .3) + ')'; rr(cx, px, py, cs2 * C, cs2 * RW, 6); cx.fill(); cx.strokeStyle = open ? '#7a4a28' : '#554'; cx.lineWidth = cs2 * .55; cx.lineJoin = 'round'; cx.beginPath(); mp.way.forEach((p, k) => { const X0 = px + (clamp(p[0], -.3, C - .7) + .5) * cs2, Y0 = py + (clamp(p[1], -.3, RW - .7) + .5) * cs2; k ? cx.lineTo(X0, Y0) : cx.moveTo(X0, Y0) }); cx.stroke(); cx.lineJoin = 'miter';
        const tx = tall ? px + cs2 * C + 14 : x + 16, ty = tall ? y + 26 : py + cs2 * RW + 24;
        txt(cx, (open ? '' : '🔒 ') + mp.n, tx, ty, '800 15px ' + FONT, open ? '#fff' : '#998', 'left');
        cx.save(); cx.beginPath(); cx.rect(tx, ty + 6, x + cw - tx - 8, 60); cx.clip();
        txt(cx, open ? mp.d : 'Reach wave 10 on ' + MAPS[i - 1].n, tx, ty + 20, '500 11px ' + FONT, '#e8d0a8', 'left');
        txt(cx, 'Best: wave ' + (b[i] || 0) + (b[3 + i] ? ' · won ✓' : '') + ' · enemies ×' + mp.hp.toFixed(2), tx, ty + 38, '600 11px ' + FONT, '#ffd27a', 'left'); cx.restore();
        UI.add(x, y, cw, ch, () => { selMap = i; startMap(i) })
      }
    }
    function frame(dt) {
      const { cx, W, H } = S; UI.clear(); const sdt = dt * fast;
      if (state === 'select') { drawSelect(cx, W, H); S.hud([['MAP', 'choose']]); if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, H - 18, '700 14px ' + FONT, '#ffd27a'); cx.globalAlpha = 1 } return }
      if (state === 'play') step(sdt);
      for (const e of fx) e.t -= dt; fx = fx.filter(e => e.t > 0);
      if ((puiT -= dt) <= 0) { puiT = .5; powerUI() }
      if (vw !== tw) { const d = tw - vw, st = dt * 3; vw = Math.abs(d) <= st ? tw : vw + Math.sign(d) * st }
      const L = layout(), cs = L.cs, wr = worldCol(), dark = vw > 2.2 ? (vw - 2.2) / .8 : 0;
      /* the sky of your world, and the desert */
      const bg = cx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, 'rgb(' + WR[clamp(Math.round(vw), 0, 3)].map(v => Math.round(v * .35)).join(',') + ')'); bg.addColorStop(1, 'rgb(' + wr.split(',').map(v => Math.round(v * .55)).join(',') + ')'); cx.fillStyle = bg; cx.fillRect(-20, -20, W + 40, H + 40);
      const gw = cs * L.cols, gh = cs * L.rows; cx.fillStyle = 'rgba(0,0,0,.35)'; rr(cx, L.ox - 6, L.oy - 3, gw + 12, gh + 12, 12); cx.fill();
      cx.fillStyle = 'rgb(' + wr + ')'; rr(cx, L.ox - 6, L.oy - 6, gw + 12, gh + 12, 12); cx.fill(); cx.globalAlpha = .9; cx.globalCompositeOperation = 'multiply'; cx.drawImage(sand(cx, L), L.ox, L.oy, gw, gh); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
      if (dark > 0) { cx.fillStyle = 'rgba(10,14,40,' + dark * .35 + ')'; cx.fillRect(L.ox - 6, L.oy - 6, gw + 12, gh + 12) }
      /* build grid hints, the wadi road and its pebbles */
      cx.strokeStyle = 'rgba(80,50,20,.12)'; cx.lineWidth = 1; for (let i = 1; i < L.cols; i++) { cx.beginPath(); cx.moveTo(L.ox + i * cs, L.oy); cx.lineTo(L.ox + i * cs, L.oy + gh); cx.stroke() } for (let i = 1; i < L.rows; i++) { cx.beginPath(); cx.moveTo(L.ox, L.oy + i * cs); cx.lineTo(L.ox + gw, L.oy + i * cs); cx.stroke() }
      cx.save(); cx.beginPath(); cx.rect(L.ox - 6, L.oy - 6, gw + 12, gh + 12); cx.clip();
      const road = (w, col) => { cx.strokeStyle = col; cx.lineWidth = w; cx.lineJoin = 'round'; cx.lineCap = 'round'; cx.beginPath(); M.way.forEach((p, i) => { const q = toS(L, p[0], p[1]); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]) }); cx.stroke() };
      road(cs * .9, 'rgba(90,60,35,.55)'); road(cs * .72, 'rgba(150,115,80,.9)'); road(cs * .2, 'rgba(110,150,170,.25)'); cx.lineJoin = 'miter'; cx.lineCap = 'butt';
      for (let s = .3; s < PL; s += .55) { const p = at(s), q = toS(L, p[0] + Math.sin(s * 7.3) * .25, p[1] + Math.cos(s * 5.1) * .25); cx.fillStyle = 'rgba(70,50,30,.35)'; cx.beginPath(); cx.arc(q[0], q[1], cs * .045, 0, 7); cx.fill() }
      cx.restore();
      /* the portals: the road ramps through W here; the label says where it leads from your W */
      const li = clamp(Math.round(vw), 0, 3);
      for (const [ps, d] of M.port) {
        const p = at(ps), q = toS(L, p[0], p[1]), to = rampTo(li, d), pul = .6 + .4 * Math.sin(S.time * 3 + ps);
        cx.strokeStyle = 'rgba(80,50,30,.9)'; cx.lineWidth = cs * .12; cx.beginPath(); cx.arc(q[0], q[1], cs * .42, 0, 7); cx.stroke();
        cx.strokeStyle = WC[to]; cx.globalAlpha = pul; cx.lineWidth = cs * .07; cx.beginPath(); cx.arc(q[0], q[1], cs * .42, 0, 7); cx.stroke(); cx.globalAlpha = 1;
        cx.fillStyle = 'rgba(20,12,8,.75)'; rr(cx, q[0] - cs * .34, q[1] - cs * .17, cs * .68, cs * .34, cs * .1); cx.fill(); txt(cx, (to > li ? '▲' : '▼') + 'W' + to, q[0], q[1] + 1, '800 ' + Math.max(9, Math.round(cs * .24)) + 'px ' + FONT, WC[to])
      }
      if (ab.lockOn > 0) for (const [ps] of M.port) { const p = at(ps), q = toS(L, p[0], p[1]); txt(cx, '🔒', q[0], q[1] - cs * .45, Math.round(cs * .3) + 'px ' + FONT, '#fff') }
      for (const p of M.palm) { const q = toS(L, p[0], p[1]); drawPalm(cx, q[0], q[1], cs) }
      const e = M.way[M.way.length - 1], fq = toS(L, clamp(e[0], 0, C - 1) + (e[0] >= C ? .15 : 0), clamp(e[1], 0, RW - 1)); drawFort(cx, fq[0], fq[1], cs * 1.05);
      { const bw = cs * 1.2; cx.fillStyle = 'rgba(0,0,0,.55)'; cx.fillRect(fq[0] - bw / 2, fq[1] + cs * .5, bw, 5); cx.fillStyle = lives > 6 ? '#5ee38a' : '#ff5e6a'; cx.fillRect(fq[0] - bw / 2, fq[1] + cs * .5, bw * lives / 20, 5) }
      const sq = toS(L, clamp(M.way[0][0], 0, C - 1), clamp(M.way[0][1], 0, RW - 1)); txt(cx, '⚑', sq[0], sq[1], '700 ' + Math.round(cs * .4) + 'px ' + FONT, 'rgba(120,20,20,.7)');
      /* towers: each tower's hypersphere of range, sliced at your W, and the tower if it is in your slice */
      for (const t of towers) {
        const dw = t.l - vw, q = toS(L, t.x, t.y), rg = stat(t, 'rng'), qq = rg * rg - (dw * TT[t.k].ws) ** 2;
        if (qq > 0 && (t === selT || Math.abs(dw) >= .05)) ring(cx, q[0], q[1], Math.sqrt(qq) * cs, TT[t.k].col, t === selT ? .9 : .32, Math.abs(dw) >= .05);
        const k = sliceK(TB, dw); if (k > 0) drawTower(cx, q[0], q[1], cs, t, .3 + .7 * k, k);
        else if (qq > 0) { cx.globalAlpha = .55; txt(cx, 'W' + t.l, q[0], q[1], '700 ' + Math.round(cs * .24) + 'px ' + FONT, TT[t.k].col); cx.globalAlpha = 1 }
      }
      /* enemies: 4D bodies, seen only as their slice at your W */
      const fl = foes.filter(f => f.s >= -.5).sort((a, b) => (a.fly ? 1 : 0) - (b.fly ? 1 : 0));
      for (const f of fl) { const k = sliceK(EB, f.w - vw); if (k <= 0) continue; const p = posF(f), q = toS(L, p[0], p[1]); drawFoe(cx, f, q[0], q[1] - (f.fly ? cs * .25 : 0), cs, k) }
      /* shots and effects, each in the W where it happens */
      for (const sh of shots) {
        if (sh.k === 'ball') { const k = sliceK(.6, sh.l - vw); if (k <= 0) continue; const q = toS(L, sh.x, sh.y); cx.globalAlpha = k; cx.fillStyle = '#2a2a2a'; cx.beginPath(); cx.arc(q[0], q[1], cs * .06, 0, 7); cx.fill(); cx.globalAlpha = 1 }
        else { const u = sh.T / sh.dur, w = sh.l + (sh.w1 - sh.l) * u, k = sliceK(.7, w - vw); if (k <= 0) continue; const x = sh.x0 + (sh.x1 - sh.x0) * u, y = sh.y0 + (sh.y1 - sh.y0) * u, q = toS(L, x, y), hgt = Math.sin(u * Math.PI) * cs * .9; cx.globalAlpha = k; cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.arc(q[0], q[1], cs * .08, 0, 7); cx.fill(); cx.fillStyle = '#222'; cx.beginPath(); cx.arc(q[0], q[1] - hgt, cs * .1, 0, 7); cx.fill(); cx.globalAlpha = 1 }
      }
      for (const ef of fx) {
        if (ef.k === 'sand') { const k = clamp(ef.t, 0, 1); cx.fillStyle = 'rgba(220,180,120,' + (.35 * k) + ')'; cx.fillRect(L.ox - 6, L.oy - 6, gw + 12, gh + 12); for (let i = 0; i < 40; i++) { cx.fillStyle = 'rgba(255,230,180,' + (.5 * k) + ')'; cx.fillRect(L.ox + ((i * 97 + S.time * 400) % gw), L.oy + (i * 53 % gh), 6, 1.5) } continue }
        const k = Math.max(sliceK(.7, ef.l - vw), ef.l2 != null ? sliceK(.7, ef.l2 - vw) : 0); if (k <= 0) continue; cx.globalAlpha = k * clamp(ef.t * 5, 0, 1);
        if (ef.k === 'beam' || ef.k === 'bolt') { const a = toS(L, ef.x1, ef.y1), b = toS(L, ef.x2, ef.y2); cx.strokeStyle = ef.col; cx.lineWidth = ef.k === 'beam' ? 3 : 2; cx.shadowColor = ef.col; cx.shadowBlur = 10; cx.beginPath(); cx.moveTo(a[0], a[1]); if (ef.k === 'bolt') for (let i = 1; i < 5; i++) cx.lineTo(a[0] + (b[0] - a[0]) * i / 5 + (Math.random() - .5) * cs * .3, a[1] + (b[1] - a[1]) * i / 5 + (Math.random() - .5) * cs * .3); cx.lineTo(b[0], b[1]); cx.stroke(); cx.shadowBlur = 0 }
        else if (ef.k === 'ring') { const q = toS(L, ef.x, ef.y); ring(cx, q[0], q[1], ef.r * cs * (1 - ef.t / .4 * .6), ef.col, k * ef.t * 2, false) }
        else if (ef.k === 'smoke') { const q = toS(L, ef.x, ef.y); cx.fillStyle = 'rgba(200,230,180,' + (ef.t * .18) + ')'; cx.beginPath(); cx.arc(q[0], q[1], ef.r * cs * (1.1 - ef.t * .3), 0, 7); cx.fill() }
        else if (ef.k === 'heal') { const q = toS(L, ef.x, ef.y); ring(cx, q[0], q[1], cs * (1.6 - ef.t * 2), '#7dff9a', ef.t, false) }
        else if (ef.k === 'boom') { const q = toS(L, ef.x, ef.y), rr2 = ef.r * cs * (1 - ef.t * .8); const gr = cx.createRadialGradient(q[0], q[1], 1, q[0], q[1], rr2); gr.addColorStop(0, 'rgba(255,240,180,.9)'); gr.addColorStop(.5, 'rgba(255,140,60,.6)'); gr.addColorStop(1, 'rgba(255,80,30,0)'); cx.fillStyle = gr; cx.beginPath(); cx.arc(q[0], q[1], rr2, 0, 7); cx.fill() }
        cx.globalAlpha = 1
      }
      /* the tower you are about to build: its range here, and the smaller circle one W away */
      if (!selT && hover && state === 'play' && vw === tw && !aim && !towerAt(hover) && !ON.has(hover.x + ',' + hover.y) && !BLOCK.has(hover.x + ',' + hover.y)) { const T = TT[pick], q = toS(L, hover.x, hover.y); ring(cx, q[0], q[1], T.rng * cs, T.col, .85, true); const q1 = T.rng * T.rng - T.ws * T.ws; if (q1 > 0) ring(cx, q[0], q[1], Math.sqrt(q1) * cs, T.col, .35, true); cx.globalAlpha = .5; cx.fillStyle = T.col; cx.beginPath(); cx.arc(q[0], q[1], cs * .3, 0, 7); cx.fill(); cx.globalAlpha = 1 }
      if (aim && hover) { const q = toS(L, hover.x, hover.y); ring(cx, q[0], q[1], 1.6 * cs, '#ff6a2a', .9, true); txt(cx, '💥', q[0], q[1], Math.round(cs * .5) + 'px ' + FONT, '#fff') }
      /* the W gauge: your W, and every enemy's W */
      const gx = L.tr ? 14 : 24, gy0 = L.oy, gy1 = L.oy + gh, yOf = w => gy1 - (gy1 - gy0) * (w + .5) / LW;
      cx.fillStyle = 'rgba(0,0,0,.35)'; rr(cx, gx - 12, gy0 - 4, L.tr ? 26 : 40, gh + 8, 10); cx.fill();
      for (let l = 0; l < LW; l++) { const y = yOf(l), n = towers.filter(t => t.l === l).length; cx.fillStyle = WC[l]; cx.globalAlpha = l === li ? 1 : .55; rr(cx, gx - 8, y - gh / LW / 2 + 3, 16, gh / LW - 6, 6); cx.fill(); cx.globalAlpha = 1; txt(cx, String(l), gx, y - 6, '800 12px ' + FONT, '#1a1008'); if (n) txt(cx, n + '▲', gx, y + 8, '700 9px ' + FONT, '#1a1008'); UI.add(gx - 12, y - gh / LW / 2, 30, gh / LW, () => { if (state === 'play' && tw !== l) { tw = l; selT = null; S.sfx('phase'); CO.did('w') } }) }
      for (const f of foes) { if (f.s < 0) continue; cx.fillStyle = ET[f.t][2]; cx.fillRect(gx + (L.tr ? 9 : 12) + prog(f) * (L.tr ? 4 : 12), yOf(f.w) - 1.5, 3, 3) }
      const my = yOf(vw); cx.strokeStyle = '#fff'; cx.lineWidth = 2; rr(cx, gx - 10, my - gh / LW / 2 + 1, 20, gh / LW - 2, 7); cx.stroke();
      txt(cx, 'YOUR WORLD: W ' + vw.toFixed(1) + ' · ' + WN[li], L.ox + gw / 2, L.oy - 12, '800 12px ' + FONT, 'rgba(255,240,210,.9)');
      /* the chosen tower's panel */
      if (selT && state === 'play') {
        const t = selT, T = TT[t.k], q = toS(L, t.x, t.y), pw2 = 216, ph = 84; let px = clamp(q[0] - pw2 / 2, 6, W - pw2 - 6), py = q[1] + cs * .6; if (py + ph > H - 6) py = q[1] - cs * .6 - ph;
        cx.fillStyle = 'rgba(24,16,10,.94)'; rr(cx, px, py, pw2, ph, 12); cx.fill(); cx.strokeStyle = T.col; cx.lineWidth = 1.5; rr(cx, px, py, pw2, ph, 12); cx.stroke(); UI.add(px, py, pw2, ph, () => { });
        txt(cx, T.ic + ' ' + T.n + ' · level ' + t.lv + ' · W ' + t.l, px + 10, py + 14, '800 12px ' + FONT, '#fff', 'left');
        txt(cx, 'dmg ' + Math.round(stat(t, 'dmg')) + ' · range ' + stat(t, 'rng').toFixed(1) + ' · ' + stat(t, 'rate').toFixed(1) + '/s · ' + t.kills + ' kills', px + 10, py + 31, '500 10px ' + FONT, '#e8d0a8', 'left');
        const bw = (pw2 - 28) / 3, by = py + 44, B = [[t.lv < 4 ? '⬆ ' + upCost(t) : 'MAX', upgrade, t.lv < 4 && gold >= upCost(t)], ['🎯 ' + MODEN[t.mode], target, true], ['✖ ' + Math.round(t.spent * .6), sell, true]];
        B.forEach(([s, fn, ok], j) => { const bx = px + 8 + j * (bw + 6); cx.fillStyle = ok ? (j === 0 ? '#e6b45e' : 'rgba(255,255,255,.12)') : 'rgba(255,255,255,.05)'; rr(cx, bx, by, bw, 30, 10); cx.fill(); txt(cx, s, bx + bw / 2, by + 15, '800 12px ' + FONT, ok && j === 0 ? '#24160a' : '#fff'); UI.add(bx, by, bw, 30, fn) })
      }
      /* the next wave, and what it holds */
      if (state === 'play') {
        let line2;
        if (fight) line2 = 'Wave ' + wave + ' · ' + (queue.length + foes.length) + ' enemies left';
        else if (wave < WAVES) { const nx = waveList(wave + 1), cnt = {}, ent = new Set(); nx.forEach(([t, l]) => { cnt[t] = (cnt[t] || 0) + 1; ent.add(l) }); line2 = 'Next: wave ' + (wave + 1) + ' · ' + Object.entries(cnt).map(([t, n]) => n + ' ' + ENAME[t]).join(', ') + ' · enter at W ' + [...ent].join(' & ') + (wave > 0 ? ' · in ' + Math.ceil(autoT) + ' s' : ' · press N') }
        cx.font = '600 12px ' + FONT; const lw = Math.min(W - 16, cx.measureText(line2).width + 24); cx.fillStyle = 'rgba(14,10,8,.7)'; rr(cx, W / 2 - lw / 2, H - 27, lw, 22, 11); cx.fill(); cx.save(); cx.beginPath(); cx.rect(W / 2 - lw / 2 + 6, H - 27, lw - 12, 22); cx.clip(); txt(cx, line2, W / 2, H - 16, '600 12px ' + FONT, '#ffe9c4'); cx.restore()
      }
      FL.draw(cx, dt);
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '800 15px ' + FONT; const mw = Math.min(W - 16, cx.measureText(msg).width + 30); cx.fillStyle = 'rgba(14,10,8,.75)'; rr(cx, W / 2 - mw / 2, L.oy + gh / 2 - 16, mw, 32, 16); cx.fill(); txt(cx, msg, W / 2, L.oy + gh / 2, '800 15px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      CO.draw(cx, dt, 10, H - 34, Math.min(W - 20, 440));
      const selS = selT ? TT[selT.k].n + ' L' + selT.lv : TT[pick].n + ' ' + TT[pick].cost;
      S.hud(state === 'idle' ? [] : [['WAVE', wave + ' / ' + WAVES], ['GOLD', gold], ['LIVES', lives], ['YOUR W', vw.toFixed(1)], [selT ? 'TOWER' : 'BUILD', selS], ['SPEED', '×' + fast]])
    }
  }

  X.register('merge', tesseraMerge, ['merge', 'tessera-merge', 'Tessera Merge', 'pro', '🧊', 'Slide and merge Omani mosaic tiles in a 3×3×3×3 hypercube, one 3D slice at a time at your W. Classic mode and 12 quests.', 6, 'brain']);
  X.register('garden', hyperGarden, ['garden', 'hyper-garden', 'Hyper Garden', 'pro', '🌸', 'Grow eight 4D flowers on the Jebel Akhdar terraces, from day to night. Walk through W to tend four terraces in one place.', 6, 'relax']);
  X.register('siege', fourfoldSiege, ['siege', 'fourfold-siege', 'Fourfold Siege', 'max', '🏰', 'Tower defense in 4D across three Omani maps: six towers, nine enemies and bosses climbing W ramps between the worlds.', 6, 'strategy']);
})();
