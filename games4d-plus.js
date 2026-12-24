/* XorVathor games, part 2.
   Pro (Pro, Max and the free trial): Tessera Merge (puzzle), Fold Runner (action), Hyper Garden (relax).
   Max only: Fourfold Siege (strategy).
   They run on the engine of games4d.js (window.XG): the frame, sound, medals, daily challenge and world top 10. */
(function () {
  'use strict';
  const X = window.XG; if (!X) return;
  const { shell, store, clamp, txt, tone, FONT, AX, rot, mul, apply, I4, mkShape } = X;
  const rnd = X.rnd, R = X.rand;
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const chime = (i, v) => { const f = 392 * Math.pow(2, PENTA[((i % 11) + 11) % 11] / 12); tone(f, 1.6, 'sine', v || .09); tone(f * 2, .9, 'sine', (v || .09) * .25, 0, .02) };
  function rr(cx, x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath() }
  function ptr(S, e) { const r = S.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }

  /* ================= PRO · TESSERA MERGE =================
     Slide-and-merge in a 3x3x3x3 hypercube: 81 rooms, eight directions.
     You see one 3D slice of the hypercube at a time: the slice at your own W. Every tile is a small
     hypersphere, so as you move your view through W its slice shrinks by the real formula √(R² − dw²)
     and the next layer's tiles grow in. Nothing in W moves unless you move it. */
  function tesseraMerge(root) {
    const CELLS = 81, TR = .62; /* the radius of a tile in W, in layers */
    const id4 = (x, y, z, w) => x + 3 * y + 9 * z + 27 * w;
    const g = new Array(CELLS).fill(0), anim = new Array(CELLS).fill(0);
    let score = 0, moves = 0, best = 0, state = 'idle', msg = '', msgT = 0, lastDir = -1, flash = 0;
    let vw = 1, tw = 1; /* your view W (moves only when you move it) and where you asked it to go */
    const ping = [0, 0, 0]; /* a short glow on the W gauge when a tile lands in a layer */
    const S = shell(root, {
      id: 'merge', tier: 'pro', name: 'Tessera Merge', title: 'TESSERA MERGE', music: 98, frame, key, start: begin,
      intro: '<p>81 rooms in a 3 × 3 × 3 × 3 hypercube. You see <b>one 3D slice</b> of it at a time: the three Z layers at <b>your W</b>. Move your view through W to see the other slices. Every tile is a small hypersphere, so its slice shrinks and vanishes as you leave its W, while the next layer grows in.</p><p>Every move slides <b>all</b> tiles one way, in one of the eight directions of 4D, even the ones you cannot see. Two equal tiles that meet join into one tile worth double. The best merges hide in W. Two new tiles come in after every move, somewhere in the hypercube. Can you reach 2048?</p>',
      keys: '<b>←↑↓→</b> or <b>WASD</b> or swipe: X and Y · <b>Q</b> <b>E</b> Z · <b>F</b> <b>R</b> slide in W · <b>1 2 3</b>, <b>[ ]</b> or the mouse wheel: move your view through W · <b>P</b> pause',
      ach: [['t128', 'Builder', 'Make a 128 tile'], ['t512', 'Architect', 'Make a 512 tile'], ['t2048', 'Tessellator', 'Make a 2048 tile'], ['chain', 'Chain reaction', 'Make 6 merges in one move'], ['wmove', 'W-thinker', 'Win 200 points with one move in W'], ['s20k', 'Grandmaster', 'Score 20,000 in one game']]
    });
    S.group('X Y', [['←', () => move(0, -1)], ['→', () => move(0, 1)], ['↑', () => move(1, 1)], ['↓', () => move(1, -1)]]);
    S.group('Z', [['Q −', () => move(2, -1)], ['E +', () => move(2, 1)]]);
    S.group('Slide W', [['F −', () => move(3, -1)], ['R +', () => move(3, 1)]]);
    S.group('Look W', [['◀ W', () => look(-1), null, 'Move your view to W − 1 ( [ )'], ['W ▶', () => look(1), null, 'Move your view to W + 1 ( ] )']]); S.tools(); S.menu();
    root.xgDebug = () => ({ vw, tw, state, score, moves, tiles: g.filter(v => v).length, layer: [0, 1, 2].map(w => g.slice(27 * w, 27 * w + 27).filter(v => v).length) });
    const coords = i => [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9) % 3, Math.floor(i / 27)];
    const LINES = [0, 1, 2, 3].map(a => { const out = [], st = [1, 3, 9, 27][a]; for (let i = 0; i < CELLS; i++)if (coords(i)[a] === 0) out.push([i, i + st, i + 2 * st]); return out });
    function empties() { const e = []; for (let i = 0; i < CELLS; i++)if (!g[i]) e.push(i); return e }
    function spawn() { const e = empties(); if (!e.length) return; const i = e[rnd(e.length)]; g[i] = R() < .88 ? 1 : 2; anim[i] = -1; ping[coords(i)[3]] = 1 }
    function begin() { g.fill(0); anim.fill(0); score = 0; moves = 0; best = 1; lastDir = -1; vw = tw = 1; for (let i = 0; i < 6; i++)spawn(); state = 'play' }
    function canMove() { if (empties().length) return true; for (let a = 0; a < 4; a++)for (const L of LINES[a]) for (let k = 0; k < 2; k++)if (g[L[k]] === g[L[k + 1]]) return true; return false }
    function look(d, abs) { if (state !== 'play' || S.paused) return; const n = abs != null ? abs : clamp(tw + d, 0, 2); if (n === tw) { S.sfx('bump'); return } tw = n; S.sfx('phase') }
    function move(axis, sgn) {
      if (state !== 'play' || S.paused) return;
      let changed = false, merges = 0, gain = 0;
      for (const L0 of LINES[axis]) {
        const L = sgn > 0 ? L0.slice().reverse() : L0, vals = L.map(i => g[i]).filter(v => v), out = [], mp = [];
        for (let k = 0; k < vals.length; k++) { if (k + 1 < vals.length && vals[k] === vals[k + 1]) { out.push(vals[k] + 1); mp.push(out.length - 1); gain += 2 ** (vals[k] + 1); merges++; k++ } else out.push(vals[k]) }
        for (let k = 0; k < 3; k++) { const v = out[k] || 0; if (g[L[k]] !== v) { changed = true; g[L[k]] = v } }
        mp.forEach(k => anim[L[k]] = 1)
      }
      if (!changed) { S.sfx('bump'); return }
      moves++; score += gain; spawn(); spawn(); lastDir = axis * 2 + (sgn > 0 ? 0 : 1); flash = 1; best = Math.max(...g);
      if (merges) for (let i = 0; i < Math.min(merges, 6); i++) setTimeout(() => chime(i + 2, .08), i * 55); else S.sfx('step');
      if (best >= 7) S.ach('t128'); if (best >= 9) S.ach('t512'); if (best >= 11) S.ach('t2048');
      if (merges >= 6) S.ach('chain'); if (axis === 3 && gain >= 200) S.ach('wmove'); if (score >= 20000) S.ach('s20k');
      if (merges >= 4) { msg = merges + ' merges at once!'; msgT = 1.6; S.shake(4) }
      if (!canMove()) { state = 'dead'; S.sfx('fail'); setTimeout(() => { state = 'idle'; S.finish(score, 'NO MOVES LEFT', 'Your biggest tile: <b>' + (2 ** best).toLocaleString() + '</b>, in <b>' + moves + '</b> moves.') }, 1400) }
    }
    function key(k, down) {
      if (!down || state !== 'play') return false;
      if (k === '[') { look(-1); return true } if (k === ']') { look(1); return true } if (/^[1-3]$/.test(k)) { look(0, +k - 1); return true }
      const m = { ArrowLeft: [0, -1], a: [0, -1], ArrowRight: [0, 1], d: [0, 1], ArrowUp: [1, 1], w: [1, 1], ArrowDown: [1, -1], s: [1, -1], q: [2, -1], e: [2, 1], f: [3, -1], r: [3, 1] }[k]; if (!m) return false; move(m[0], m[1]); return true
    }
    let sw = null, wheelT = 0;
    S.cv.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY] });
    S.cv.addEventListener('pointerup', e => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return; if (Math.abs(dx) > Math.abs(dy)) move(0, dx > 0 ? 1 : -1); else move(1, dy < 0 ? 1 : -1) });
    S.cv.addEventListener('wheel', e => { if (state !== 'play') return; e.preventDefault(); const t = performance.now(); if (t - wheelT < 160) return; wheelT = t; look(e.deltaY > 0 ? 1 : -1) }, { passive: false });
    const tileCol = v => v ? 'hsl(' + ((195 + v * 29) % 360) + ',' + (58 + Math.min(32, v * 3)) + '%,' + (32 + Math.min(30, v * 2.6)) + '%)' : 'rgba(255,255,255,.045)';
    const WCOL = ['#58a8ff', '#c49bff', '#ffc94a'];
    function frame(dt) {
      const { cx, W, H } = S; S.bg('120,200,255');
      for (let i = 0; i < CELLS; i++) if (anim[i]) anim[i] = anim[i] > 0 ? Math.max(0, anim[i] - dt * 4) : Math.min(0, anim[i] + dt * 5);
      flash = Math.max(0, flash - dt * 2.5); for (let w = 0; w < 3; w++) ping[w] = Math.max(0, ping[w] - dt * 1.5);
      /* your view slides to the W you chose (only after you choose it) */
      if (vw !== tw) { const d = tw - vw, st = dt * 2.6; vw = Math.abs(d) <= st ? tw : vw + Math.sign(d) * st }
      const gx = 64, top = 66, bot = 54, room = H - top - bot, bs = Math.max(60, Math.min((W - gx - 40) / 3.25, room)), gap = bs * .12, as = bs * 3 + gap * 2, ax = gx + (W - gx - as) / 2, ay = top + (room - bs) / 2, c = bs / 3;
      /* the slice: for each W layer, how much of a tile's hypersphere is in your 3D world */
      const order = [0, 1, 2].map(w => ({ w, dw: w - vw })).sort((a, b) => Math.abs(b.dw) - Math.abs(a.dw));
      for (let z = 0; z < 3; z++) {
        const bx = ax + z * (bs + gap), by = ay;
        cx.fillStyle = X.tint(z, vw, 3, 9); rr(cx, bx - 5, by - 5, bs + 10, bs + 10, 12); cx.fill();
        cx.strokeStyle = 'rgba(255,255,255,.08)'; cx.lineWidth = 1; rr(cx, bx - 5, by - 5, bs + 10, bs + 10, 12); cx.stroke();
        txt(cx, 'Z = ' + z, bx + bs / 2, by + bs + 18, '700 12px ' + FONT, '#58a8ff');
        for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) { const px = bx + x * c + c / 2, py = by + (2 - y) * c + c / 2, r = c * .44; cx.fillStyle = 'rgba(255,255,255,.04)'; rr(cx, px - r, py - r, r * 2, r * 2, r * .3); cx.fill() }
        for (const { w, dw } of order) {
          const q = TR * TR - dw * dw; if (q <= 0) continue; const k = Math.sqrt(q) / TR; /* slice radius √(R² − dw²), as a share of R */
          for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
            const i = id4(x, y, z, w), v = g[i]; if (!v) continue; const a = anim[i], sc = a > 0 ? 1 + .2 * Math.sin(a * Math.PI) : a < 0 ? 1 + a : 1;
            const px = bx + x * c + c / 2, py = by + (2 - y) * c + c / 2, r = c * .44 * sc * k;
            if (r <= 1) continue;
            cx.globalAlpha = .35 + .65 * k; cx.fillStyle = tileCol(v); rr(cx, px - r, py - r, r * 2, r * 2, r * .3);
            if (v >= 6) { cx.shadowColor = tileCol(v); cx.shadowBlur = (8 + v * 1.5) * k } cx.fill(); cx.shadowBlur = 0;
            if (Math.abs(dw) > .05) { cx.strokeStyle = WCOL[w]; cx.lineWidth = 2; rr(cx, px - r, py - r, r * 2, r * 2, r * .3); cx.stroke() }
            cx.fillStyle = 'rgba(255,255,255,.12)'; rr(cx, px - r, py - r, r * 2, r * .8, r * .3); cx.fill();
            if (r > 9) { const t = String(2 ** v); txt(cx, t, px, py + 1, '800 ' + Math.round(r * (t.length > 3 ? .52 : t.length > 2 ? .68 : .85)) + 'px ' + FONT, '#fff') }
            cx.globalAlpha = 1
          }
        }
      }
      /* the W gauge: where your view is, and what lies in each layer of W */
      const gy0 = ay + 6, gy1 = ay + bs - 6, gxx = 30, yOf = w => gy1 - (gy1 - gy0) * w / 2;
      cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 4; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(gxx, gy0); cx.lineTo(gxx, gy1); cx.stroke(); cx.lineCap = 'butt';
      txt(cx, 'W', gxx, gy0 - 18, '800 13px ' + FONT, '#ffc94a');
      for (let w = 0; w < 3; w++) {
        const y = yOf(w), n = g.slice(27 * w, 27 * w + 27).filter(v => v).length, big = Math.max(0, ...g.slice(27 * w, 27 * w + 27));
        cx.fillStyle = WCOL[w]; cx.beginPath(); cx.arc(gxx, y, 5 + ping[w] * 5, 0, 7); cx.fill();
        txt(cx, String(w), gxx - 16, y, '800 12px ' + FONT, WCOL[w]);
        if (state !== 'idle') { txt(cx, n + ' tiles', gxx + 12, y - 7, '600 10px ' + FONT, '#cfcbe6', 'left'); if (big) txt(cx, 'top ' + 2 ** big, gxx + 12, y + 7, '600 10px ' + FONT, '#8f8ab0', 'left') }
      }
      const my = yOf(vw); cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(gxx + 9, my); cx.lineTo(gxx + 1, my - 6); cx.lineTo(gxx + 1, my + 6); cx.fill(); cx.beginPath(); cx.moveTo(gxx - 9, my); cx.lineTo(gxx - 1, my - 6); cx.lineTo(gxx - 1, my + 6); cx.fill();
      txt(cx, 'YOUR W = ' + vw.toFixed(2), ax + as / 2, ay - 16, '800 14px ' + FONT, '#ffc94a');
      if (state === 'play') txt(cx, 'Look through W: 1 2 3, [ ] or the wheel  ·  F / R slide every tile in W', W / 2, H - 16, '600 12px ' + FONT, '#cfcbe6');
      if (flash > 0 && lastDir >= 0) { cx.globalAlpha = flash; txt(cx, ['+X', '−X', '+Y', '−Y', '+Z', '−Z', '+W', '−W'][lastDir], W - 44, top + 8, '800 24px ' + FONT, AX[lastDir >> 1]); cx.globalAlpha = 1 }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, top - 30 + 2, '800 16px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['SCORE', score.toLocaleString()], ['BIGGEST', (2 ** best).toLocaleString()], ['MOVES', moves], ['FREE', empties().length + ' / 81'], ['YOUR W', vw.toFixed(1)]])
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
     A calm night garden laid out in 4D: eight plots along X in each of four rows of W.
     You walk through W yourself and see the 3D slice of the garden at your W. Soil, stems, buds and
     blooms are 4D bodies, so each one's slice grows, shrinks and vanishes by √(R² − dw²) as you walk.
     A big bloom reaches into the rows of W next to it. Nothing moves in W unless you walk.
     It is saved on this device and keeps growing while you are away. */
  function hyperGarden(root) {
    const XS = 8, WS = 4, PLOTS = XS * WS;
    const SPECIES = [['Tesse lily', 'Tesseract', 0, 320], ['Cell rose', '16-cell', 40, 200], ['Simplex bell', '5-cell', 120, 48], ['Lotus of 24', '24-cell', 300, 275]]; /* species k loves the row W = k */
    const SH = SPECIES.map(s => mkShape(s[1]));
    const SOIL = .55, STEM = .42, BUD = .42, FLY = .5; /* how far each thing reaches in W */
    const bloomR = g => .3 + .6 * clamp((g - .6) / .4, 0, 1); /* a bloom's reach in W grows to 0.9 of a row */
    const sliceK = (R, dw) => { const q = R * R - dw * dw; return q > 0 ? Math.sqrt(q) / R : 0 }; /* slice radius √(R² − dw²) as a share of R */
    const rowOf = i => Math.floor(i / XS), colOf = i => i % XS;
    const home = (p, i) => rowOf(i) === p.sp;
    const blank = () => ({ plots: Array(PLOTS).fill(null), light: 0, seeds: 3, unlocked: 1, blooms: 0, flies: 0, total: 0, pw: 0, t: Date.now() });
    let G = Object.assign(blank(), store.get('garden', {}));
    if (!Array.isArray(G.plots)) G.plots = Array(PLOTS).fill(null);
    else if (G.plots.length !== PLOTS) { const old = G.plots; G.plots = Array(PLOTS).fill(null); old.slice(0, PLOTS).forEach((p, i) => { if (p && typeof p === 'object') G.plots[i] = p }) } /* an older 8-plot garden becomes the W = 0 row */
    let pw = clamp(+G.pw || 0, 0, WS - 1), sel = 0, session = 0, flies = [], state = 'idle', msg = '', msgT = 0, saveT = 0, hover = -1, walk = 0;
    const held = { up: 0, dn: 0 };
    /* growth while you were away: a flower blooms in 30 minutes by itself, twice as fast in its own W */
    const away = clamp((Date.now() - (G.t || Date.now())) / 1000, 0, 86400);
    G.plots.forEach((p, i) => { if (p && p.g < 1) p.g = Math.min(1, p.g + away / 1800 * (home(p, i) ? 2 : 1)) });
    G.seeds = Math.min(12, G.seeds + Math.floor(away / 600));
    const S = shell(root, {
      id: 'garden', tier: 'pro', name: 'Hyper Garden', title: 'HYPER GARDEN', music: 65, frame, key, start: begin, noDaily: true, away: () => { held.up = held.dn = 0 },
      intro: '<p>A quiet night garden laid out in <b>four dimensions</b>: four rows of plots, one behind the other in <b>W</b>. You walk through W yourself, and you see the 3D slice of the garden at your W. Soil, stems and blooms are 4D, so they shrink and vanish as you walk away from their W, and the next row grows in.</p><p>Plant a seed on the row you stand on, water it, and watch it bloom into a 4D flower. A big bloom reaches into the rows next to it. Each flower loves its own W (lily W 0, rose W 1, bell W 2, lotus W 3): there it grows twice as fast and gives twice the light. Blooms that touch in W give more light. Catch fireflies in your slice for seeds.</p><p>There is no way to lose. Your garden is saved, and it keeps growing while you are away.</p>' + (away > 900 && G.plots.some(p => p) ? '<p><b>🌙 Your garden grew while you were away.</b></p>' : ''),
      keys: '<b>↑ ↓</b> or <b>W S</b> or the W buttons: walk through W · <b>Tap</b> a plot in your slice to plant or water · tap a bloom to gather light · <b>1–4</b> choose a seed · catch fireflies',
      ach: [['first', 'First bloom', 'See your first flower bloom'], ['ten', 'Gardener', 'See 10 flowers bloom'], ['all4', 'Botanist of 4D', 'Grow all four kinds of flower'], ['full', 'Full moon garden', 'Have 8 flowers in bloom at once'], ['ff', 'Firefly friend', 'Catch 30 fireflies'], ['l500', 'Glowing', 'Gather 500 light in total']]
    });
    S.group('Walk W', [['W −', () => { held.dn = 1 }, () => { held.dn = 0 }, 'Walk to lower W (↓ or S)'], ['W +', () => { held.up = 1 }, () => { held.up = 0 }, 'Walk to higher W (↑ or W)']]);
    const seedG = S.group('Seed', SPECIES.map((s, i) => [s[0], () => pick(i)]), 'xgSeeds');
    S.group('', [['🌙 Rest', () => rest(), null, 'Finish for now. Your garden keeps growing.']]); S.tools(); S.menu();
    root.xgDebug = () => ({ pw, state, light: G.light, seeds: G.seeds, plots: G.plots.map((p, i) => p ? i + ':' + p.sp + ':' + p.g.toFixed(2) : null).filter(Boolean) });
    function seedUI() { [...seedG.querySelectorAll('button')].forEach((b, i) => { const open = i < G.unlocked; b.textContent = open ? SPECIES[i][0] : '🔒 ' + SPECIES[i][2] + ' ✦'; b.classList.toggle('on', i === sel && open); b.title = open ? 'Plant a ' + SPECIES[i][0] + ' (it loves W ' + i + ')' : 'Unlock with ' + SPECIES[i][2] + ' light' }) }
    seedUI();
    function save() { G.t = Date.now(); G.pw = pw; store.set('garden', G) }
    function say(s) { msg = s; msgT = 2.6 }
    function pick(i) {
      if (i < G.unlocked) { sel = i; seedUI(); S.sfx('click'); return }
      if (i === G.unlocked && G.light >= SPECIES[i][2]) { G.light -= SPECIES[i][2]; G.unlocked++; sel = i; G.seeds += 2; seedUI(); save(); say('New flower: ' + SPECIES[i][0] + '! It loves W ' + i + '.'); S.sfx('level'); if (G.unlocked >= 4) S.ach('all4'); return }
      say(i > G.unlocked ? 'Unlock the flowers in order.' : 'You need ' + SPECIES[i][2] + ' light for the ' + SPECIES[i][0] + '.'); S.sfx('bump')
    }
    function begin() { session = 0; flies = []; held.up = held.dn = 0; state = 'play'; save() }
    function rest() { if (state !== 'play') return; state = 'idle'; held.up = held.dn = 0; save(); S.finish(session, 'GOOD NIGHT', 'You gathered <b>' + session + '</b> light this time. Your garden is saved and keeps growing while you are away.') }
    function key(k, down) {
      if (k === 'ArrowUp' || k === 'w') { held.up = down && state === 'play' ? 1 : 0; return state === 'play' }
      if (k === 'ArrowDown' || k === 's') { held.dn = down && state === 'play' ? 1 : 0; return state === 'play' }
      if (!down || state !== 'play') return false; if (/^[1-4]$/.test(k)) { pick(+k - 1); return true } return false
    }
    const plotPos = (i, W, H) => { const c = colOf(i), r = rowOf(i); return [W * (c + .5 + (r % 2 ? .2 : -.2)) / XS, H * .84 + (c % 2 ? 8 : -4)] };
    /* what of plot i is in your slice */
    function vis(i) { const p = G.plots[i], dw = rowOf(i) - pw, soil = sliceK(SOIL, dw); let top = soil; if (p) top = Math.max(top, p.g < .6 ? sliceK(BUD, dw) : sliceK(bloomR(p.g), dw)); return { dw, soil, top } }
    function plotAt(x, y) {
      let best = -1, bd = 1e9;
      for (let i = 0; i < PLOTS; i++) { const v = vis(i); if (v.top <= 0) continue; const [px, py] = plotPos(i, S.W, S.H), dx = Math.abs(x - px); if (dx > S.W / XS * .42 || y < py - S.H * .5 || y > py + 30) continue; const d = dx - v.top * 8; if (d < bd) { bd = d; best = i } }
      return best
    }
    S.cv.addEventListener('pointermove', e => { const [x, y] = ptr(S, e); hover = plotAt(x, y) });
    S.cv.addEventListener('pointerdown', e => {
      if (state !== 'play' || S.paused) return; const [x, y] = ptr(S, e);
      for (const f of flies) { if (f.got || sliceK(FLY, f.w - pw) < .25) continue; if (Math.hypot(f.x - x, f.y - y) < 26) { f.got = 1; G.flies++; G.seeds = Math.min(12, G.seeds + 1); chime(8 + rnd(3), .07); S.burst(f.x, f.y, '#fff3a0', 12, 90); say('+1 seed'); if (G.flies >= 30) S.ach('ff'); save(); return } }
      const i = plotAt(x, y); if (i < 0) { if (y > S.H * .6) { say('No plot in your slice here. Walk through W with ↑ ↓.'); S.sfx('bump') } return }
      const p = G.plots[i], v = vis(i), [px, py] = plotPos(i, S.W, S.H);
      if (!p || p.g < 1) {
        if (v.soil < .45) { say('Walk to W ' + rowOf(i) + ' to reach this soil.'); S.sfx('bump'); return }
        if (!p) { if (G.seeds <= 0) { say('No seeds left. Catch a firefly!'); S.sfx('bump'); return } G.plots[i] = { sp: sel, g: 0, wet: 0, b: 0, ph: R() * 6 }; G.seeds--; chime(i, .08); S.burst(px, py, '#9be89b', 10, 60); say(SPECIES[sel][0] + ' planted in W ' + rowOf(i) + (rowOf(i) === sel ? ': its own W, it grows twice as fast' : '')); save(); return }
        if (p.wet > 0) return; p.g = Math.min(1, p.g + .16); p.wet = 1.1; chime(i + 2, .07); for (let k = 0; k < 8; k++)S.burst(px + (Math.random() - .5) * 30, py - 40 - Math.random() * 40, '#7fc8ff', 1, 40); save(); return
      }
      if (v.top < .3) { say('Walk closer in W to gather this bloom.'); S.sfx('bump'); return }
      const c = colOf(i), r = rowOf(i); let nb = 0; for (const rr2 of [r - 1, r + 1]) { if (rr2 < 0 || rr2 >= WS) continue; const q = G.plots[rr2 * XS + c]; if (q && q.g >= 1) nb++ }
      const val = Math.round(((p.sp + 1) * 6 + rnd(4)) * (home(p, i) ? 2 : 1) * (1 + .5 * nb)); G.light += val; G.total += val; session += val; p.g = .55; chime(i + 4, .1); setTimeout(() => chime(i + 6, .07), 120);
      S.burst(px, py - S.H * .3, 'hsl(' + SPECIES[p.sp][3] + ',90%,75%)', 30, 160); say('+' + val + ' light' + (home(p, i) ? ' · its own W ×2' : '') + (nb ? ' · ' + nb + ' bloom' + (nb > 1 ? 's' : '') + ' next to it in W' : '')); if (G.total >= 500) S.ach('l500'); save()
    });
    const W4 = [];
    function frame(dt) {
      const { cx, W, H } = S;
      /* you walk through W only while you hold a W key or button */
      walk = state === 'play' ? (held.up ? 1 : 0) - (held.dn ? 1 : 0) : 0;
      if (walk) pw = clamp(pw + walk * 1.3 * dt, 0, WS - 1);
      /* sky: its colour is the colour of your W */
      const hs = 250 - pw * 22, sky = cx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, 'hsl(' + hs + ',55%,8%)'); sky.addColorStop(.55, 'hsl(' + (hs + 10) + ',50%,16%)'); sky.addColorStop(1, 'hsl(' + (hs + 30) + ',38%,17%)'); cx.fillStyle = sky; cx.fillRect(-20, -20, W + 40, H + 40);
      for (let i = 0; i < 90; i++) { const x = (i * 97.13 % 1) * W, y = (i * 53.71 % 1) * H * .6; cx.globalAlpha = .25 + .5 * Math.sin(S.time * .8 + i) ** 2; cx.fillStyle = '#fff'; cx.fillRect((x + i * 37) % W, y, 1.4, 1.4) } cx.globalAlpha = 1;
      const mx = W * .82, my = H * .18; const mg = cx.createRadialGradient(mx, my, 4, mx, my, 120); mg.addColorStop(0, 'rgba(255,240,210,.5)'); mg.addColorStop(1, 'rgba(255,240,210,0)'); cx.fillStyle = mg; cx.fillRect(mx - 130, my - 130, 260, 260);
      cx.fillStyle = '#fff4dc'; cx.beginPath(); cx.arc(mx, my, 26, 0, 7); cx.fill();
      /* hills: their shape changes as you walk through W */
      [[.62, 0], [.72, 2], [.8, 4]].forEach(([h, o], n) => { cx.fillStyle = 'hsl(' + (hs + 5) + ',45%,' + (12 - n * 2.5) + '%)'; cx.beginPath(); cx.moveTo(0, H); for (let x = 0; x <= W; x += 12)cx.lineTo(x, H * h + Math.sin(x / W * 6 + o + pw * (1.1 - n * .3)) * 18 + Math.sin(x / W * 15 + o * 2 - pw * .7) * 6); cx.lineTo(W, H); cx.fill() });
      /* fireflies: each lives at one W and glows only near it */
      if (state === 'play' && flies.filter(f => !f.got).length < 8 && Math.random() < dt * .6) flies.push({ x: Math.random() * W, y: H * (.35 + Math.random() * .35), a: Math.random() * 6, l: 16, w: Math.random() * (WS - 1) });
      flies = flies.filter(f => (f.l -= dt) > 0 && !f.got);
      for (const f of flies) { f.a += dt * (Math.random() - .5) * 3; f.x += Math.cos(f.a) * 22 * dt; f.y += Math.sin(f.a) * 14 * dt; const k = sliceK(FLY, f.w - pw); if (k <= 0) continue; const b = .5 + .5 * Math.sin(S.time * 4 + f.a * 3), al = Math.min(1, f.l / 2) * k, rr2 = 16 * k + 2; const fg = cx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rr2); fg.addColorStop(0, 'rgba(255,243,160,' + (.8 * b * al) + ')'); fg.addColorStop(1, 'rgba(255,243,160,0)'); cx.fillStyle = fg; cx.fillRect(f.x - rr2, f.y - rr2, rr2 * 2, rr2 * 2) }
      /* plots and flowers: far rows of W first, your own row on top */
      let bloomed = 0; const rowsBloom = Array(WS).fill(0);
      for (let i = 0; i < PLOTS; i++) { const p = G.plots[i]; if (!p) continue;
        if (state === 'play' && p.g < 1) p.g = Math.min(1, p.g + dt / 240 * (home(p, i) ? 2 : 1));
        p.wet = Math.max(0, (p.wet || 0) - dt);
        if (p.g >= 1 && !p.b) { p.b = 1; G.blooms++; const [px, py] = plotPos(i, W, H), seen = vis(i).top > 0; if (seen) { chime(i + 5, .1); S.burst(px, py - H * .3, 'hsl(' + SPECIES[p.sp][3] + ',90%,75%)', 26, 120) } say(SPECIES[p.sp][0] + ' bloomed in W ' + rowOf(i) + '!'); S.ach('first'); if (G.blooms >= 10) S.ach('ten'); save() }
        if (p.g < 1) p.b = 0; if (p.g >= 1) { bloomed++; rowsBloom[rowOf(i)]++ } }
      const order = [...Array(PLOTS).keys()].filter(i => Math.abs(rowOf(i) - pw) < 1).sort((a, b) => Math.abs(rowOf(b) - pw) - Math.abs(rowOf(a) - pw));
      for (const i of order) {
        const [px, py] = plotPos(i, W, H), p = G.plots[i], v = vis(i), dw = v.dw, slot = W / XS;
        if (v.soil > 0) { cx.globalAlpha = v.soil; cx.fillStyle = hover === i && state === 'play' ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.38)'; cx.beginPath(); cx.ellipse(px, py + 6, slot * .3 * v.soil, 9 * v.soil, 0, 0, 7); cx.fill(); cx.globalAlpha = 1 }
        if (!p) { if (state === 'play' && hover === i && v.soil > 0) txt(cx, G.seeds ? 'plant' : 'no seeds', px, py + 26, '600 11px ' + FONT, '#a9a4c8'); continue }
        const hgt = H * (.08 + .26 * Math.min(1, p.g)), sway = Math.sin(S.time * .9 + p.ph) * 6 * p.g, tx = px + sway, ty = py - hgt, hue = SPECIES[p.sp][3];
        const sk = sliceK(STEM, dw);
        if (sk > 0) {
          cx.globalAlpha = sk; cx.strokeStyle = 'hsl(' + (120 + p.sp * 8) + ',45%,' + (28 + p.g * 14) + '%)'; cx.lineWidth = 3 * sk; cx.beginPath(); cx.moveTo(px, py); cx.quadraticCurveTo(px - sway, py - hgt * .5, tx, ty); cx.stroke();
          cx.fillStyle = 'hsl(130,40%,30%)'; [.35, .6].forEach((k, j) => { if (p.g < k) return; const lx = px + (tx - px) * k, ly = py - hgt * k, d = j ? 1 : -1; cx.beginPath(); cx.ellipse(lx + d * 9 * sk, ly, 10 * sk, 4 * sk, d * .5, 0, 7); cx.fill() }); cx.globalAlpha = 1
        }
        if (p.g < .6) { const bk = sliceK(BUD, dw); if (bk > 0) { cx.fillStyle = 'hsl(' + hue + ',50%,' + (35 + p.g * 30) + '%)'; cx.beginPath(); cx.arc(tx, ty, (4 + p.g * 8) * bk, 0, 7); cx.fill() } }
        else {
          const Rb = bloomR(p.g), bk = sliceK(Rb, dw);
          if (bk > 0) {
            /* the bloom is a 4D shape: how it is turned in W depends only on where you stand in W */
            const sh = SH[p.sp], size = slot * .26 * (.5 + .5 * Math.min(1, (p.g - .6) / .4)) * bk, wa = Math.asin(clamp(dw / Rb, -1, 1)) * 1.5 + p.ph;
            const M = mul(rot(0, 2, S.time * .17 + p.ph), mul(rot(1, 2, S.time * .22), rot(0, 3, wa)));
            W4.length = 0; for (const vv of sh.V) { const q = apply(M, vv), f = 2.4 / (3.2 - q[3] * .45); W4.push([tx + q[0] * f * size * .5, ty + q[1] * f * size * .5, q[3]]) }
            const glow = p.g >= 1; cx.globalAlpha = .35 + .65 * bk; cx.lineWidth = glow ? 1.6 : 1; if (glow) { cx.shadowColor = 'hsl(' + hue + ',90%,70%)'; cx.shadowBlur = 14 * bk }
            for (const [a, b] of sh.E) { const A = W4[a], B = W4[b], ww = (A[2] + B[2]) / 4; cx.strokeStyle = 'hsla(' + (hue + ww * 40) + ',85%,' + (62 + ww * 12) + '%,' + (glow ? .9 : .5) + ')'; cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.stroke() }
            cx.shadowBlur = 0; if (glow) for (const q of W4) { cx.fillStyle = 'hsla(' + hue + ',100%,88%,.9)'; cx.beginPath(); cx.arc(q[0], q[1], 1.8 * bk, 0, 7); cx.fill() }
            cx.globalAlpha = 1;
            if (glow && bk > .5 && Math.random() < dt * 1.2) S.burst(tx, ty, 'hsl(' + hue + ',90%,80%)', 2, 30)
          }
        }
        if (p.g < 1 && state === 'play' && v.soil > 0) { cx.globalAlpha = v.soil; cx.fillStyle = 'rgba(255,255,255,.12)'; cx.fillRect(px - 16, py + 16, 32, 3); cx.fillStyle = p.wet > 0 ? '#7fc8ff' : home(p, i) ? '#ffe27a' : '#9be89b'; cx.fillRect(px - 16, py + 16, 32 * p.g, 3); cx.globalAlpha = 1 }
        else if (p.g >= 1 && state === 'play' && hover === i) txt(cx, v.top >= .3 ? 'gather light' : 'walk closer in W', px, py + 26, '600 11px ' + FONT, '#fff3a0')
      }
      if (bloomed >= 8) S.ach('full');
      if ((saveT += dt) > 3 && state === 'play') { saveT = 0; save() }
      /* the W gauge: where you stand in W, and how many blooms each row holds */
      const gx0 = 22, gx1 = Math.min(250, W * .32), gy = 92, xOf = w => gx0 + (gx1 - gx0) * w / (WS - 1);
      cx.fillStyle = 'rgba(8,6,20,.55)'; rr(cx, gx0 - 14, gy - 30, gx1 - gx0 + 28, 58, 10); cx.fill();
      txt(cx, 'YOUR W ' + pw.toFixed(2), gx0 - 4, gy - 18, '800 11px ' + FONT, '#fff3dc', 'left');
      cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(gx0, gy); cx.lineTo(gx1, gy); cx.stroke();
      for (let w = 0; w < WS; w++) { const x = xOf(w), col = 'hsl(' + SPECIES[w][3] + ',85%,70%)'; cx.fillStyle = col; cx.beginPath(); cx.arc(x, gy, 4, 0, 7); cx.fill(); txt(cx, 'W' + w + (rowsBloom[w] ? ' ✿' + rowsBloom[w] : ''), x, gy + 15, '700 10px ' + FONT, col) }
      const mx2 = xOf(pw); cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(mx2, gy - 3); cx.lineTo(mx2 - 6, gy - 11); cx.lineTo(mx2 + 6, gy - 11); cx.fill();
      if (state === 'play') txt(cx, '↑ ↓ or the W buttons: walk through W · plant on a row where you see soil', W / 2, H - 10, '600 12px ' + FONT, '#cfcbe6');
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, 78, '700 16px ' + FONT, '#fff3dc'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['LIGHT', '✦ ' + G.light], ['SEEDS', G.seeds + ' / 12'], ['IN BLOOM', bloomed + ' / ' + PLOTS], ['YOUR W', pw.toFixed(1)], ['THIS VISIT', '✦ ' + session]])
    }
  }

  /* ================= MAX · FOURFOLD SIEGE =================
     Tower defense in 4D. Four layers of W lie on top of each other and the same road runs through all of them;
     at the portals the road ramps one step through W. You stand at one W and see only that 3D slice.
     Towers and enemies are 4D bodies: a tower's range is a hypersphere, so in the layers next to it you see a
     smaller circle of radius √(R² − dw²), and an enemy walking up a W ramp shrinks out of one slice and grows into the next.
     Your view moves through W only when you move it. */
  function fourfoldSiege(root) {
    const C = 11, RW = 7, WAVES = 25, LW = 4;
    const WAY = [[-1, 1], [8, 1], [8, 3], [2, 3], [2, 5], [11, 5]];
    const SEG = []; let PL = 0; for (let i = 0; i < WAY.length - 1; i++) { const a = WAY[i], b = WAY[i + 1], l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); SEG.push([a, b, PL, l]); PL += l }
    const at = s => { for (const [a, b, s0, l] of SEG) if (s <= s0 + l) { const t = (s - s0) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] } const e = WAY[WAY.length - 1]; return [e[0], e[1]] };
    const ON = new Set(); for (let s = 0; s <= PL; s += .5) { const [x, y] = at(s); const cx = Math.round(x), cy = Math.round(y); if (cx >= 0 && cx < C) ON.add(cx + ',' + cy) }
    const PORT = [5, 11, 17, 24].map(s => { const p = at(s); return { s, x: Math.round(p[0]), y: Math.round(p[1]) } });
    const PHZ = [2.5, 8, 14, 20.5, 27]; /* extra W ramps that only phasers take */
    const RAMP = 1, TB = .5, EB = .45; /* a ramp is one road square long; how far a tower and an enemy reach in W */
    const sliceK = (R, dw) => { const q = R * R - dw * dw; return q > 0 ? Math.sqrt(q) / R : 0 };
    const WC = ['#58a8ff', '#5ee38a', '#ffc94a', '#ff6b9a'], WR = ['88,168,255', '94,227,138', '255,201,74', '255,107,154'];
    const TT = {
      pulse: { n: 'Pulse', cost: 50, rng: 2.3, dmg: 9, rate: 1.7, ws: 1.6, col: '#7fe7ff', tip: 'Fast single shots. Its 4D range barely reaches the next W' },
      nova: { n: 'Nova', cost: 90, rng: 2.0, dmg: 15, rate: .75, ws: 1.6, splash: 1, col: '#ff9a5e', tip: 'Blasts a whole group, in 4D' },
      rift: { n: 'Rift', cost: 120, rng: 2.5, dmg: 7, rate: 1.3, ws: .8, col: '#b28cff', tip: 'Its range is stretched along W: it reaches two or three W away' },
      anchor: { n: 'Anchor', cost: 70, rng: 1.9, dmg: 2, rate: 2, ws: 1.6, slow: .5, col: '#ffd45e', tip: 'Slows enemies and stops them from climbing W ramps' }
    };
    const ORDER = ['pulse', 'nova', 'rift', 'anchor'];
    const ET = { drone: [30, 1.1, '#e8e4ff', 4], runner: [18, 2.0, '#7fffb2', 4], tank: [95, .62, '#ff8a6b', 9], phaser: [36, 1.2, '#c79bff', 6], boss: [640, .5, '#ff4d6d', 60] };
    let towers = [], foes = [], fx = [], queue = [], gold = 180, lives = 20, wave = 0, state = 'idle', fight = false, spawnT = 0, kills = 0, riftKills = 0, pick = 'pulse', selT = null, hover = null, fast = 1, msg = '', msgT = 0, cleanWaves = 0, autoT = 0, uid = 0;
    let vw = 0, tw = 0; /* your W, and the W you asked to go to */
    const S = shell(root, {
      id: 'siege', tier: 'max', name: 'Fourfold Siege', title: 'FOURFOLD SIEGE', music: 73, frame, key, start: begin,
      intro: '<p>Four worlds lie on top of each other, one for each layer of <b>W</b>. You stand in one of them and see only its 3D slice. The same road runs through all four, and at the glowing portals it <b>ramps one step through W</b>. Enemies march along it, so they fade out of your slice and into the next.</p><p>Every tower is 4D. Its range is a <b>hypersphere</b>: full in its own W, a smaller circle in the W next door, and nothing further away. The Rift reaches far along W; Anchors stop enemies from taking the ramps. Move through W to build in every world. Hold out for 25 waves.</p>',
      keys: '<b>Q E</b> or <b>[ ]</b> or the W buttons: move through W · <b>Tap</b> a free square to build in your W · tap a tower to choose it · <b>1–4</b> tower type · <b>U</b> upgrade · <b>X</b> sell · <b>N</b> next wave · <b>Space</b> speed',
      ach: [['w5', 'Holding the line', 'Survive wave 5'], ['w15', 'Fortress', 'Survive wave 15'], ['win', 'Lord of four worlds', 'Win all 25 waves'], ['perfect', 'Untouched', 'Clear 10 waves in a row without losing a life'], ['rift', 'Rift master', '100 kills with Rift towers in one game'], ['rich', 'Treasurer', 'Hold 1,000 gold at once']]
    });
    S.group('Your W', [['◀ W', () => goW(-1), null, 'Move to W − 1 (Q)'], ['W ▶', () => goW(1), null, 'Move to W + 1 (E)']]);
    const buildG = S.group('Build', ORDER.map((k, i) => [TT[k].n + ' ' + TT[k].cost, () => choose(k), null, (i + 1) + ': ' + TT[k].n + ', ' + TT[k].tip]), 'xgSeeds');
    S.group('', [['▶ Next wave', () => nextWave(), null, 'Start the next wave (N)'], ['⬆ Upgrade', () => upgrade(), null, 'Upgrade the chosen tower (U)'], ['✖ Sell', () => sell(), null, 'Sell the chosen tower (X)'], ['⏩ ×2', () => { fast = fast === 1 ? 2 : 1 }, null, 'Speed (Space)']]); S.tools(); S.menu();
    root.xgDebug = () => ({ vw, tw, state, wave, gold, lives, towers: towers.map(t => t.k + '@' + t.l + ':' + t.x + ',' + t.y), foes: foes.map(f => f.w.toFixed(2)) });
    function buildUI() { [...buildG.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('on', ORDER[i] === pick)) } buildUI();
    function say(s) { msg = s; msgT = 2.4 }
    function choose(k) { pick = k; selT = null; buildUI(); S.sfx('click') }
    function goW(d) { if (state !== 'play' || S.paused) return; const n = clamp(tw + d, 0, LW - 1); if (n === tw) { S.sfx('bump'); return } tw = n; selT = null; S.sfx('phase') }
    function begin() { towers = []; foes = []; fx = []; queue = []; gold = 180; lives = 20; wave = 0; fight = false; kills = 0; riftKills = 0; selT = null; fast = 1; cleanWaves = 0; autoT = 20; vw = tw = 0; state = 'play'; say('Build towers, then start wave 1') }
    function nextWave() {
      if (state !== 'play' || fight || wave >= WAVES) return; wave++; fight = true; autoT = 0; spawnT = 0; const m = Math.pow(1.16, wave - 1), n = 6 + wave * 2;
      queue = []; for (let i = 0; i < n; i++) { let t = 'drone'; const r = R(); if (wave >= 3 && r < .3) t = 'runner'; else if (wave >= 5 && r < .48) t = 'tank'; else if (wave >= 7 && r < .66) t = 'phaser'; queue.push(t) }
      if (wave % 5 === 0) queue.push('boss'); queue.m = m; queue.lost = lives; say('Wave ' + wave + (wave % 5 === 0 ? ': a boss is coming!' : '')); S.sfx('level')
    }
    function spawn(t) { const [hp, sp, , gv] = ET[t], m = queue.m || 1, l = rnd(LW); foes.push({ id: ++uid, t, s: -.6, l, w: l, ramp: null, dir: R() < .5 ? 1 : -1, hp: hp * m, max: hp * m, sp, gv: Math.round(gv + wave * .4), slow: 0, anc: 0, flash: 0 }) }
    /* an enemy starts up a W ramp of the road: its W changes with how far it walks, never by itself */
    function startRamp(f) { if (f.anc > 0 || f.ramp) return; let n = f.l + f.dir; if (n < 0 || n > LW - 1) { f.dir = -f.dir; n = f.l + f.dir } f.ramp = { s0: f.s, from: f.l, to: n }; f.l = n }
    function key(k, down) {
      if (!down || state !== 'play') return false;
      if (k === 'q' || k === '[') { goW(-1); return true } if (k === 'e' || k === ']') { goW(1); return true }
      if (/^[1-4]$/.test(k)) { choose(ORDER[+k - 1]); return true }
      if (k === 'n') { nextWave(); return true } if (k === 'u') { upgrade(); return true } if (k === 'x') { sell(); return true } if (k === ' ') { fast = fast === 1 ? 2 : 1; return true } return false
    }
    function layout() { const { W, H } = S, top = 92, gl = 78, cs = Math.max(8, Math.min((W - gl - 20) / C, (H - top - 48) / RW)); return { cs, top, ox: gl + (W - gl - 20 - cs * C) / 2, oy: top + (H - top - 48 - cs * RW) / 2 } }
    function cellAt(x, y) { const L = layout(), cx = Math.floor((x - L.ox) / L.cs), cy = Math.floor((y - L.oy) / L.cs); return cx >= 0 && cx < C && cy >= 0 && cy < RW ? { l: tw, x: cx, y: cy } : null }
    const towerAt = c => towers.find(t => t.l === c.l && t.x === c.x && t.y === c.y);
    S.cv.addEventListener('pointermove', e => { const [x, y] = ptr(S, e); hover = cellAt(x, y) });
    S.cv.addEventListener('pointerleave', () => { hover = null });
    S.cv.addEventListener('pointerdown', e => {
      if (state !== 'play' || S.paused) return; const [x, y] = ptr(S, e), c = cellAt(x, y); if (!c) { selT = null; return }
      if (vw !== tw) { say('Wait until you reach W ' + tw); return }
      const t = towerAt(c); if (t) { selT = t; S.sfx('click'); return }
      if (ON.has(c.x + ',' + c.y)) { selT = null; say('You cannot build on the road'); return }
      const T = TT[pick]; if (gold < T.cost) { say('Not enough gold for a ' + T.n); S.sfx('bump'); return }
      gold -= T.cost; const nt = { l: c.l, x: c.x, y: c.y, k: pick, lv: 1, cd: 0, spent: T.cost, kills: 0, ang: 0 }; towers.push(nt); selT = nt; S.sfx('lock'); const L = layout(); S.burst(L.ox + (c.x + .5) * L.cs, L.oy + (c.y + .5) * L.cs, T.col, 16, 110)
    });
    const upCost = t => Math.round(TT[t.k].cost * .8 * t.lv);
    function upgrade() { const t = selT; if (!t || state !== 'play') return; if (t.lv >= 3) { say('This tower is at its top level'); return } const c = upCost(t); if (gold < c) { say('Upgrade needs ' + c + ' gold'); S.sfx('bump'); return } gold -= c; t.spent += c; t.lv++; S.sfx('pick'); say(TT[t.k].n + ' is now level ' + t.lv) }
    function sell() { const t = selT; if (!t || state !== 'play') return; gold += Math.round(t.spent * .6); towers = towers.filter(x => x !== t); selT = null; S.sfx('step') }
    const stat = (t, k) => { const T = TT[t.k]; return k === 'dmg' ? T.dmg * Math.pow(1.7, t.lv - 1) : k === 'rng' ? T.rng + (t.lv - 1) * .35 : k === 'rate' ? T.rate * (1 + (t.lv - 1) * .2) : T[k] };
    /* distance in 4D from a tower to an enemy; W is stretched by the tower's ws */
    const d4 = (t, f) => { const p = at(f.s); return Math.hypot(p[0] - t.x, p[1] - t.y, (f.w - t.l) * TT[t.k].ws) };
    function damage(f, d, t) { f.hp -= d; f.flash = Math.max(f.flash, .12); if (f.hp <= 0 && !f.dead) { f.dead = 1; kills++; t.kills++; if (t.k === 'rift') { riftKills++; if (riftKills >= 100) S.ach('rift') } gold += f.gv; if (sliceK(EB, f.w - vw) > 0) { const L = layout(), p = at(f.s); S.burst(L.ox + (p[0] + .5) * L.cs, L.oy + (p[1] + .5) * L.cs, ET[f.t][2], f.t === 'boss' ? 60 : 14, f.t === 'boss' ? 240 : 110) } S.sfx(f.t === 'boss' ? 'boom' : 'eat'); if (f.t === 'boss') S.shake(10) } }
    function step(dt) {
      if (!fight) { autoT -= dt; if (wave > 0 && autoT <= 0 && wave < WAVES) nextWave(); return }
      spawnT -= dt; if (queue.length && spawnT <= 0) { spawn(queue.shift()); spawnT = Math.max(.35, .85 - wave * .015) }
      for (const f of foes) {
        f.slow = Math.max(0, f.slow - dt); f.anc = Math.max(0, f.anc - dt); f.flash = Math.max(0, f.flash - dt);
        const s0 = f.s; f.s += f.sp * (f.slow > 0 ? .5 : 1) * dt;
        for (const p of PORT) if (s0 < p.s - RAMP / 2 && f.s >= p.s - RAMP / 2) startRamp(f);
        if (f.t === 'phaser') for (const s of PHZ) if (s0 < s && f.s >= s) startRamp(f);
        if (f.ramp) { const t = clamp((f.s - f.ramp.s0) / RAMP, 0, 1), e = t * t * (3 - 2 * t); f.w = f.ramp.from + (f.ramp.to - f.ramp.from) * e; if (t >= 1) { f.w = f.ramp.to; f.ramp = null } }
        if (f.s >= PL) { f.dead = 1; f.leak = 1; lives -= f.t === 'boss' ? 5 : 1; S.sfx('fail'); S.shake(6); say(f.t === 'boss' ? 'The boss broke through!' : 'An enemy got through in W ' + Math.round(f.w)) }
      }
      for (const t of towers) {
        t.cd -= dt; if (t.cd > 0) continue; const T = TT[t.k], rg = stat(t, 'rng'); let best = null;
        for (const f of foes) { if (f.dead || f.s < 0) continue; if (d4(t, f) > rg) continue; if (!best || f.s > best.s) best = f }
        if (!best) continue; t.cd = 1 / stat(t, 'rate'); const p = at(best.s); t.ang = Math.atan2(p[1] - t.y, p[0] - t.x);
        fx.push({ l: t.l, tl: best.w, x1: t.x, y1: t.y, x2: p[0], y2: p[1], col: T.col, t: .14, k: t.k });
        if (T.slow) { for (const f of foes) { if (f.dead || f.s < 0) continue; if (d4(t, f) <= rg) { f.slow = .5; f.anc = .5; damage(f, stat(t, 'dmg'), t) } } }
        else if (T.splash) { for (const f of foes) { if (f.dead || f.s < 0) continue; const q = at(f.s); if (Math.hypot(q[0] - p[0], q[1] - p[1], (f.w - best.w) * 1.6) <= T.splash) damage(f, stat(t, 'dmg'), t) } }
        else damage(best, stat(t, 'dmg'), t)
      }
      foes = foes.filter(f => !f.dead);
      if (lives <= 0) { lives = 0; fight = false; state = 'dead'; S.sfx('boom'); S.shake(16); setTimeout(() => { state = 'idle'; S.finish(score(), 'THE WORLDS FELL', 'You held out until wave <b>' + wave + '</b> and stopped <b>' + kills + '</b> enemies.') }, 1500); return }
      if (!queue.length && !foes.length) {
        fight = false; const bonus = 20 + wave * 4; gold += bonus; autoT = 22; say('Wave ' + wave + ' cleared  +' + bonus + ' gold');
        cleanWaves = lives === queue.lost ? cleanWaves + 1 : 0; if (cleanWaves >= 10) S.ach('perfect');
        if (wave >= 5) S.ach('w5'); if (wave >= 15) S.ach('w15');
        if (wave >= WAVES) { S.ach('win'); state = 'won'; S.sfx('level'); setTimeout(() => { state = 'idle'; S.finish(score() + 3000, 'VICTORY', 'All 25 waves held, with <b>' + lives + '</b> lives left. The four worlds are safe.') }, 1200) }
      }
      if (gold >= 1000) S.ach('rich')
    }
    const score = () => kills * 10 + Math.max(0, wave - (fight ? 1 : 0)) * 150 + lives * 40;
    function drawTower(cx, x, y, cs, t, al, k) {
      const T = TT[t.k]; cx.globalAlpha = al; cx.fillStyle = 'rgba(10,9,20,.9)'; cx.beginPath(); cx.arc(x, y, cs * .42 * k, 0, 7); cx.fill();
      cx.strokeStyle = T.col; cx.fillStyle = T.col; cx.lineWidth = 2; const r = cs * .26 * k;
      cx.save(); cx.translate(x, y); cx.rotate(t.k === 'pulse' ? t.ang : t.k === 'rift' ? S.time : 0); cx.beginPath();
      if (t.k === 'pulse') { cx.rect(-r * .8, -r * .8, r * 1.6, r * 1.6); cx.fill(); cx.fillRect(0, -r * .25, r * 1.5, r * .5) }
      else if (t.k === 'nova') { for (let i = 0; i < 6; i++) cx.lineTo(Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r); cx.closePath(); cx.fill() }
      else if (t.k === 'rift') { cx.moveTo(0, -r * 1.2); cx.lineTo(r, 0); cx.lineTo(0, r * 1.2); cx.lineTo(-r, 0); cx.closePath(); cx.fill() }
      else { cx.arc(0, 0, r * .7, 0, 7); cx.fill(); cx.beginPath(); cx.arc(0, 0, r * 1.15, S.time * 2, S.time * 2 + 4.5); cx.stroke() }
      cx.restore(); if (k > .7) for (let i = 0; i < t.lv; i++) { cx.fillStyle = '#fff'; cx.fillRect(x - cs * .3 + i * cs * .22, y + cs * .3, cs * .14, cs * .08) } cx.globalAlpha = 1
    }
    const ring = (cx, x, y, r, col, al, dash) => { cx.strokeStyle = col; cx.globalAlpha = al; if (dash) cx.setLineDash([5, 4]); cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1 };
    function frame(dt) {
      const { cx, W, H } = S; const sdt = dt * fast;
      if (state === 'play') step(sdt);
      for (const e of fx) e.t -= dt; fx = fx.filter(e => e.t > 0);
      /* you move through W only after you ask to */
      if (vw !== tw) { const d = tw - vw, st = dt * 3; vw = Math.abs(d) <= st ? tw : vw + Math.sign(d) * st }
      const li = clamp(Math.round(vw), 0, 3); S.bg(WR[li]);
      const L = layout(), cs = L.cs, ox = L.ox, oy = L.oy;
      /* the world at your W */
      const a0 = Math.floor(clamp(vw, 0, 2.999)), fr = vw - a0, mixC = (i) => { const A = WR[a0].split(',').map(Number), B = WR[Math.min(3, a0 + 1)].split(',').map(Number); return A.map((v, k) => Math.round(v + (B[k] - v) * fr)).join(',') }, wr = mixC();
      cx.fillStyle = 'rgba(' + wr + ',.07)'; rr(cx, ox - 8, oy - 8, cs * C + 16, cs * RW + 16, 12); cx.fill();
      cx.strokeStyle = 'rgba(' + wr + ',.45)'; cx.lineWidth = 1.5; rr(cx, ox - 8, oy - 8, cs * C + 16, cs * RW + 16, 12); cx.stroke();
      txt(cx, 'YOUR WORLD  W = ' + vw.toFixed(2), ox + cs * C / 2, oy - 22, '800 14px ' + FONT, 'rgb(' + wr + ')');
      for (let y = 0; y < RW; y++)for (let x = 0; x < C; x++) { const on = ON.has(x + ',' + y); cx.fillStyle = on ? 'rgba(' + wr + ',.16)' : 'rgba(255,255,255,.025)'; cx.fillRect(ox + x * cs + 1, oy + y * cs + 1, cs - 2, cs - 2) }
      cx.strokeStyle = 'rgba(' + wr + ',.5)'; cx.lineWidth = 2; cx.setLineDash([cs * .2, cs * .2]); cx.beginPath();
      WAY.forEach((p, i) => { const X0 = ox + (clamp(p[0], -.5, C - .5) + .5) * cs, Y0 = oy + (p[1] + .5) * cs; i ? cx.lineTo(X0, Y0) : cx.moveTo(X0, Y0) }); cx.stroke(); cx.setLineDash([]);
      for (const p of PORT) { const X0 = ox + (p.x + .5) * cs, Y0 = oy + (p.y + .5) * cs; cx.strokeStyle = 'rgba(200,170,255,.75)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(X0, Y0, cs * .36, 0, 7); cx.stroke(); txt(cx, '⇅', X0, Y0, '700 ' + Math.round(cs * .42) + 'px ' + FONT, '#e6dcff') }
      const ex = ox + (C - .5) * cs, ey = oy + 5.5 * cs; cx.fillStyle = lives > 5 ? '#7fe7ff' : '#ff5e6a'; cx.shadowColor = cx.fillStyle; cx.shadowBlur = 12; cx.beginPath(); cx.moveTo(ex, ey - cs * .35); cx.lineTo(ex + cs * .25, ey); cx.lineTo(ex, ey + cs * .35); cx.lineTo(ex - cs * .25, ey); cx.fill(); cx.shadowBlur = 0;
      /* towers: the slice of each tower's hypersphere of range, and the tower itself if it is in your slice */
      for (const t of towers) {
        const dw = t.l - vw, X0 = ox + (t.x + .5) * cs, Y0 = oy + (t.y + .5) * cs, rg = stat(t, 'rng'), q = rg * rg - (dw * TT[t.k].ws) ** 2;
        if (q > 0) ring(cx, X0, Y0, Math.sqrt(q) * cs, TT[t.k].col, t === selT ? .85 : Math.abs(dw) < .05 ? .13 : .3, Math.abs(dw) >= .05);
        const k = sliceK(TB, dw); if (k > 0) drawTower(cx, X0, Y0, cs, t, .3 + .7 * k, k);
        else if (q > 0) { cx.globalAlpha = .5; txt(cx, 'W' + t.l, X0, Y0, '700 ' + Math.round(cs * .26) + 'px ' + FONT, TT[t.k].col); cx.globalAlpha = 1 }
      }
      /* enemies: 4D bodies, seen only as their slice at your W */
      for (const f of foes) {
        if (f.s < -.5) continue; const k = sliceK(EB, f.w - vw); if (k <= 0) continue;
        const p = at(f.s), X0 = ox + (p[0] + .5) * cs, Y0 = oy + (p[1] + .5) * cs, E = ET[f.t], r = cs * (f.t === 'boss' ? .4 : f.t === 'tank' ? .3 : .22) * k;
        cx.globalAlpha = .4 + .6 * k; cx.fillStyle = f.flash > .3 ? '#fff' : E[2]; if (f.t === 'boss' || f.t === 'phaser') { cx.shadowColor = E[2]; cx.shadowBlur = 12 } cx.beginPath();
        if (f.t === 'runner') { cx.moveTo(X0 + r, Y0); cx.lineTo(X0 - r, Y0 - r * .8); cx.lineTo(X0 - r, Y0 + r * .8); cx.closePath() } else if (f.t === 'tank') cx.rect(X0 - r, Y0 - r, r * 2, r * 2); else cx.arc(X0, Y0, r, 0, 7);
        cx.fill(); cx.shadowBlur = 0; if (f.slow > 0) { cx.strokeStyle = '#ffd45e'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X0, Y0, r + 3, 0, 7); cx.stroke() }
        if (f.ramp) { cx.strokeStyle = '#e6dcff'; cx.lineWidth = 1; cx.beginPath(); cx.arc(X0, Y0, r + 5, 0, 7); cx.stroke() }
        if (k > .5) { cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(X0 - cs * .35, Y0 - r - 7, cs * .7, 4); cx.fillStyle = f.hp / f.max > .4 ? '#5ee38a' : '#ff5e6a'; cx.fillRect(X0 - cs * .35, Y0 - r - 7, cs * .7 * clamp(f.hp / f.max, 0, 1), 4) }
        cx.globalAlpha = 1
      }
      for (const e of fx) { const k = Math.max(sliceK(.6, e.l - vw), sliceK(.6, e.tl - vw)); if (k <= 0) continue; cx.globalAlpha = clamp(e.t / .14, 0, 1) * k; cx.strokeStyle = e.col; cx.lineWidth = e.k === 'nova' ? 3 : 2; cx.beginPath(); cx.moveTo(ox + (e.x1 + .5) * cs, oy + (e.y1 + .5) * cs); cx.lineTo(ox + (e.x2 + .5) * cs, oy + (e.y2 + .5) * cs); cx.stroke(); if (e.k === 'nova') { cx.beginPath(); cx.arc(ox + (e.x2 + .5) * cs, oy + (e.y2 + .5) * cs, cs * (1 - e.t / .14 * .5), 0, 7); cx.stroke() } cx.globalAlpha = 1 }
      /* the tower you are about to build: its range here, and the smaller circle it will have one W away */
      if (!selT && hover && state === 'play' && vw === tw && !towerAt(hover) && !ON.has(hover.x + ',' + hover.y)) { const T = TT[pick], X0 = ox + (hover.x + .5) * cs, Y0 = oy + (hover.y + .5) * cs; ring(cx, X0, Y0, T.rng * cs, T.col, .8, true); const q1 = T.rng * T.rng - T.ws * T.ws; if (q1 > 0) ring(cx, X0, Y0, Math.sqrt(q1) * cs, T.col, .35, true); cx.globalAlpha = .45; cx.fillStyle = T.col; cx.beginPath(); cx.arc(X0, Y0, cs * .3, 0, 7); cx.fill(); cx.globalAlpha = 1 }
      /* the W gauge: your W, and every enemy's W */
      const gx = 34, gy0 = oy, gy1 = oy + cs * RW, yOf = w => gy1 - (gy1 - gy0) * w / (LW - 1);
      cx.strokeStyle = 'rgba(255,255,255,.22)'; cx.lineWidth = 4; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(gx, gy0); cx.lineTo(gx, gy1); cx.stroke(); cx.lineCap = 'butt';
      txt(cx, 'W', gx, gy0 - 22, '800 13px ' + FONT, '#e6dcff');
      for (let l = 0; l < LW; l++) { const y = yOf(l), n = towers.filter(t => t.l === l).length; cx.fillStyle = WC[l]; cx.beginPath(); cx.arc(gx, y, 5, 0, 7); cx.fill(); txt(cx, String(l), gx - 18, y, '800 12px ' + FONT, WC[l]); if (n) txt(cx, n + '▲', gx - 18, y + 13, '700 10px ' + FONT, WC[l]) }
      for (const f of foes) { if (f.s < 0) continue; cx.fillStyle = ET[f.t][2]; cx.globalAlpha = .8; cx.fillRect(gx + 18 + (f.s / PL) * 22, yOf(f.w) - 1.5, 3, 3); cx.globalAlpha = 1 }
      const my = yOf(vw); cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(gx + 5, my); cx.lineTo(gx + 14, my - 6); cx.lineTo(gx + 14, my + 6); cx.fill();
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, ox + cs * C / 2, oy + cs * RW / 2, '800 18px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      if (state === 'play') txt(cx, 'Q E or the W buttons: move through W · you build in the W you stand in' + (!fight && wave > 0 && wave < WAVES ? '  ·  next wave in ' + Math.ceil(autoT) + ' s (N)' : ''), W / 2, H - 12, '600 12px ' + FONT, '#cfcbe6');
      const sel = selT ? TT[selT.k].n + ' L' + selT.lv + (selT.lv < 3 ? ' · up ' + upCost(selT) : ' · max') : TT[pick].n + ' · ' + TT[pick].cost;
      S.hud(state === 'idle' ? [] : [['WAVE', wave + ' / ' + WAVES], ['GOLD', gold], ['LIVES', lives], ['YOUR W', vw.toFixed(1)], [selT ? 'TOWER' : 'BUILD', sel], ['SPEED', '×' + fast]])
    }
  }

  X.register('merge', tesseraMerge, ['merge', 'tessera-merge', 'Tessera Merge', 'pro', '🧊', 'Slide and merge tiles in a 3×3×3×3 hypercube, seen one 3D slice at a time at your W.', 6, 'brain']);
  X.register('garden', hyperGarden, ['garden', 'hyper-garden', 'Hyper Garden', 'pro', '🌸', 'A calm night garden laid out in 4D. Walk through W to tend four rows of 4D flowers.', 6, 'relax']);
  X.register('siege', fourfoldSiege, ['siege', 'fourfold-siege', 'Fourfold Siege', 'max', '🏰', 'Tower defense in 4D: stand in one W at a time, and enemies climb W ramps between the worlds.', 6, 'strategy']);
})();
