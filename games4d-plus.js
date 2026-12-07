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
     Slide-and-merge in a 3x3x3x3 hypercube: 81 rooms, eight directions. */
  function tesseraMerge(root) {
    const CELLS = 81;
    const id4 = (x, y, z, w) => x + 3 * y + 9 * z + 27 * w;
    const g = new Array(CELLS).fill(0), anim = new Array(CELLS).fill(0);
    let score = 0, moves = 0, best = 0, state = 'idle', msg = '', msgT = 0, lastDir = -1, flash = 0;
    const S = shell(root, {
      id: 'merge', tier: 'pro', name: 'Tessera Merge', title: 'TESSERA MERGE', music: 98, frame, key, start: begin,
      intro: '<p>81 rooms in a 3 × 3 × 3 × 3 hypercube, shown as nine flat slices. Every move slides <b>all</b> tiles one way, in one of the eight directions of 4D. Two equal tiles that meet join into one tile worth double.</p><p>Tiles that touch in Z or W sit in different slices, so the best merges often hide in the fourth dimension. Two new tiles come in after every move. Can you reach 2048?</p>',
      keys: '<b>←↑↓→</b> or <b>WASD</b> or swipe: X and Y · <b>Q</b> <b>E</b> Z · <b>F</b> <b>R</b> W · <b>P</b> pause',
      ach: [['t128', 'Builder', 'Make a 128 tile'], ['t512', 'Architect', 'Make a 512 tile'], ['t2048', 'Tessellator', 'Make a 2048 tile'], ['chain', 'Chain reaction', 'Make 6 merges in one move'], ['wmove', 'W-thinker', 'Win 200 points with one move in W'], ['s20k', 'Grandmaster', 'Score 20,000 in one game']]
    });
    S.group('X Y', [['←', () => move(0, -1)], ['→', () => move(0, 1)], ['↑', () => move(1, 1)], ['↓', () => move(1, -1)]]);
    S.group('Z', [['Q −', () => move(2, -1)], ['E +', () => move(2, 1)]]);
    S.group('W', [['F −', () => move(3, -1)], ['R +', () => move(3, 1)]]); S.tools(); S.menu();
    const coords = i => [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9) % 3, Math.floor(i / 27)];
    const LINES = [0, 1, 2, 3].map(a => { const out = [], st = [1, 3, 9, 27][a]; for (let i = 0; i < CELLS; i++)if (coords(i)[a] === 0) out.push([i, i + st, i + 2 * st]); return out });
    function empties() { const e = []; for (let i = 0; i < CELLS; i++)if (!g[i]) e.push(i); return e }
    function spawn() { const e = empties(); if (!e.length) return; const i = e[rnd(e.length)]; g[i] = R() < .88 ? 1 : 2; anim[i] = -1 }
    function begin() { g.fill(0); anim.fill(0); score = 0; moves = 0; best = 1; lastDir = -1; for (let i = 0; i < 6; i++)spawn(); state = 'play' }
    function canMove() { if (empties().length) return true; for (let a = 0; a < 4; a++)for (const L of LINES[a]) for (let k = 0; k < 2; k++)if (g[L[k]] === g[L[k + 1]]) return true; return false }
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
    function key(k, down) { if (!down || state !== 'play') return false; const m = { ArrowLeft: [0, -1], a: [0, -1], ArrowRight: [0, 1], d: [0, 1], ArrowUp: [1, 1], w: [1, 1], ArrowDown: [1, -1], s: [1, -1], q: [2, -1], e: [2, 1], f: [3, -1], r: [3, 1] }[k]; if (!m) return false; move(m[0], m[1]); return true }
    let sw = null;
    S.cv.addEventListener('pointerdown', e => { sw = [e.clientX, e.clientY] });
    S.cv.addEventListener('pointerup', e => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return; if (Math.abs(dx) > Math.abs(dy)) move(0, dx > 0 ? 1 : -1); else move(1, dy < 0 ? 1 : -1) });
    const tileCol = v => v ? 'hsl(' + ((195 + v * 29) % 360) + ',' + (58 + Math.min(32, v * 3)) + '%,' + (32 + Math.min(30, v * 2.6)) + '%)' : 'rgba(255,255,255,.045)';
    function frame(dt) {
      const { cx, W, H } = S; S.bg('120,200,255');
      for (let i = 0; i < CELLS; i++) if (anim[i]) anim[i] = anim[i] > 0 ? Math.max(0, anim[i] - dt * 4) : Math.min(0, anim[i] + dt * 5);
      flash = Math.max(0, flash - dt * 2.5);
      const top = 62, room = H - top - 40, as = Math.max(180, Math.min(room, W - 70)), ax = (W - as) / 2, ay = top + (room - as) / 2;
      const gap = as * .05, bs = (as - gap * 2) / 3, c = bs / 3;
      for (let z = 0; z < 3; z++) for (let w = 0; w < 3; w++) {
        const bx = ax + z * (bs + gap), by = ay + (2 - w) * (bs + gap);
        cx.fillStyle = X.tint(z, w, 3, 9); rr(cx, bx - 4, by - 4, bs + 8, bs + 8, 12); cx.fill();
        for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
          const i = id4(x, y, z, w), v = g[i], a = anim[i], sc = a > 0 ? 1 + .2 * Math.sin(a * Math.PI) : a < 0 ? 1 + a : 1;
          const px = bx + x * c + c / 2, py = by + (2 - y) * c + c / 2, r = c * .44 * sc;
          if (r <= 0) continue;
          cx.fillStyle = tileCol(v); rr(cx, px - r, py - r, r * 2, r * 2, r * .3);
          if (v >= 6) { cx.shadowColor = tileCol(v); cx.shadowBlur = 8 + v * 1.5 } cx.fill(); cx.shadowBlur = 0;
          if (v) { cx.fillStyle = 'rgba(255,255,255,.12)'; rr(cx, px - r, py - r, r * 2, r * .8, r * .3); cx.fill(); const t = String(2 ** v); txt(cx, t, px, py + 1, '800 ' + Math.round(r * (t.length > 3 ? .52 : t.length > 2 ? .68 : .85)) + 'px ' + FONT, '#fff') }
        }
      }
      txt(cx, 'Z →', ax + as / 2, ay + as + 16, '700 12px ' + FONT, '#58a8ff');
      cx.save(); cx.translate(ax - 18, ay + as / 2); cx.rotate(-Math.PI / 2); txt(cx, 'W →', 0, 0, '700 12px ' + FONT, '#ffc94a'); cx.restore();
      if (flash > 0 && lastDir >= 0) { cx.globalAlpha = flash; txt(cx, ['+X', '−X', '+Y', '−Y', '+Z', '−Z', '+W', '−W'][lastDir], W - 44, top + 8, '800 24px ' + FONT, AX[lastDir >> 1]); cx.globalAlpha = 1 }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, top + 2, '800 16px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['SCORE', score.toLocaleString()], ['BIGGEST', (2 ** best).toLocaleString()], ['MOVES', moves], ['FREE', empties().length + ' / 81'], ['MODE', S.mode === 'daily' ? 'DAILY' : 'RUN']])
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
     A calm night garden of 4D flowers. It is saved on this device and keeps growing while you are away. */
  function hyperGarden(root) {
    const PLOTS = 8;
    const SPECIES = [['Tesse lily', 'Tesseract', 0, 320], ['Cell rose', '16-cell', 40, 200], ['Simplex bell', '5-cell', 120, 48], ['Lotus of 24', '24-cell', 300, 275]];
    const SH = SPECIES.map(s => mkShape(s[1]));
    const blank = () => ({ plots: Array(PLOTS).fill(null), light: 0, seeds: 3, unlocked: 1, blooms: 0, flies: 0, total: 0, t: Date.now() });
    let G = Object.assign(blank(), store.get('garden', {}));
    if (!Array.isArray(G.plots) || G.plots.length !== PLOTS) G.plots = Array(PLOTS).fill(null);
    let sel = 0, session = 0, flies = [], state = 'idle', msg = '', msgT = 0, saveT = 0, hover = -1;
    /* growth while you were away: a flower blooms in 30 minutes by itself */
    const away = clamp((Date.now() - (G.t || Date.now())) / 1000, 0, 86400);
    G.plots.forEach(p => { if (p && p.g < 1) p.g = Math.min(1, p.g + away / 1800) });
    G.seeds = Math.min(12, G.seeds + Math.floor(away / 600));
    const S = shell(root, {
      id: 'garden', tier: 'pro', name: 'Hyper Garden', title: 'HYPER GARDEN', music: 65, frame, key, start: begin, noDaily: true,
      intro: '<p>A quiet night garden where the flowers are four-dimensional. Plant a seed, water it, and watch it bloom into a slowly turning 4D shape. Tap a bloom to gather its light. Catch the fireflies for more seeds.</p><p>There is no way to lose. Your garden is saved, and it keeps growing while you are away. Come back later and it will have bloomed.</p>' + (away > 900 && G.plots.some(p => p) ? '<p><b>🌙 Your garden grew while you were away.</b></p>' : ''),
      keys: '<b>Tap</b> a plot to plant or water · tap a bloom to gather light · <b>1–4</b> choose a seed · catch fireflies',
      ach: [['first', 'First bloom', 'See your first flower bloom'], ['ten', 'Gardener', 'See 10 flowers bloom'], ['all4', 'Botanist of 4D', 'Grow all four kinds of flower'], ['full', 'Full moon garden', 'Have all 8 plots in bloom at once'], ['ff', 'Firefly friend', 'Catch 30 fireflies'], ['l500', 'Glowing', 'Gather 500 light in total']]
    });
    const seedG = S.group('Seed', SPECIES.map((s, i) => [s[0], () => pick(i)]), 'xgSeeds');
    S.group('', [['🌙 Rest', () => rest(), null, 'Finish for now. Your garden keeps growing.']]); S.tools(); S.menu();
    function seedUI() { [...seedG.querySelectorAll('button')].forEach((b, i) => { const open = i < G.unlocked; b.textContent = open ? SPECIES[i][0] : '🔒 ' + SPECIES[i][2] + ' ✦'; b.classList.toggle('on', i === sel && open); b.title = open ? 'Plant a ' + SPECIES[i][0] : 'Unlock with ' + SPECIES[i][2] + ' light' }) }
    seedUI();
    function save() { G.t = Date.now(); store.set('garden', G) }
    function say(s) { msg = s; msgT = 2.6 }
    function pick(i) {
      if (i < G.unlocked) { sel = i; seedUI(); S.sfx('click'); return }
      if (i === G.unlocked && G.light >= SPECIES[i][2]) { G.light -= SPECIES[i][2]; G.unlocked++; sel = i; G.seeds += 2; seedUI(); save(); say('New flower: ' + SPECIES[i][0] + '!'); S.sfx('level'); if (G.unlocked >= 4) S.ach('all4'); return }
      say(i > G.unlocked ? 'Unlock the flowers in order.' : 'You need ' + SPECIES[i][2] + ' light for the ' + SPECIES[i][0] + '.'); S.sfx('bump')
    }
    function begin() { session = 0; flies = []; state = 'play'; save() }
    function rest() { if (state !== 'play') return; state = 'idle'; save(); S.finish(session, 'GOOD NIGHT', 'You gathered <b>' + session + '</b> light this time. Your garden is saved and keeps growing while you are away.') }
    function key(k, down) { if (!down || state !== 'play') return false; if (/^[1-4]$/.test(k)) { pick(+k - 1); return true } return false }
    const plotPos = (i, W, H) => [W * (i + .5) / PLOTS, H * .84 + (i % 2 ? 8 : -4)];
    S.cv.addEventListener('pointermove', e => { const [x, y] = ptr(S, e); hover = -1; for (let i = 0; i < PLOTS; i++) { const [px, py] = plotPos(i, S.W, S.H); if (Math.abs(x - px) < S.W / PLOTS / 2 && y > py - S.H * .45 && y < py + 30) hover = i } });
    S.cv.addEventListener('pointerdown', e => {
      if (state !== 'play' || S.paused) return; const [x, y] = ptr(S, e);
      for (const f of flies) if (!f.got && Math.hypot(f.x - x, f.y - y) < 26) { f.got = 1; G.flies++; G.seeds = Math.min(12, G.seeds + 1); chime(8 + rnd(3), .07); S.burst(f.x, f.y, '#fff3a0', 12, 90); say('+1 seed'); if (G.flies >= 30) S.ach('ff'); save(); return }
      for (let i = 0; i < PLOTS; i++) {
        const [px, py] = plotPos(i, S.W, S.H); if (Math.abs(x - px) > S.W / PLOTS / 2 || y < py - S.H * .5 || y > py + 30) continue;
        const p = G.plots[i];
        if (!p) { if (G.seeds <= 0) { say('No seeds left. Catch a firefly!'); S.sfx('bump'); return } G.plots[i] = { sp: sel, g: 0, wet: 0, b: 0, ph: R() * 6 }; G.seeds--; chime(i, .08); S.burst(px, py, '#9be89b', 10, 60); save(); return }
        if (p.g < 1) { if (p.wet > 0) return; p.g = Math.min(1, p.g + .16); p.wet = 1.1; chime(i + 2, .07); for (let k = 0; k < 8; k++)S.burst(px + (Math.random() - .5) * 30, py - 40 - Math.random() * 40, '#7fc8ff', 1, 40); save(); return }
        const val = (p.sp + 1) * 6 + rnd(4); G.light += val; G.total += val; session += val; p.g = .55; chime(i + 4, .1); setTimeout(() => chime(i + 6, .07), 120);
        S.burst(px, py - S.H * .3, 'hsl(' + SPECIES[p.sp][3] + ',90%,75%)', 30, 160); say('+' + val + ' light'); if (G.total >= 500) S.ach('l500'); save(); return
      }
    });
    const W4 = [], E4 = [];
    function frame(dt) {
      const { cx, W, H } = S;
      /* sky */
      const sky = cx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0a0820'); sky.addColorStop(.55, '#1b1240'); sky.addColorStop(1, '#2a1a3d'); cx.fillStyle = sky; cx.fillRect(-20, -20, W + 40, H + 40);
      for (let i = 0; i < 90; i++) { const x = (i * 97.13 % 1) * W, y = (i * 53.71 % 1) * H * .6; cx.globalAlpha = .25 + .5 * Math.sin(S.time * .8 + i) ** 2; cx.fillStyle = '#fff'; cx.fillRect((x + i * 37) % W, y, 1.4, 1.4) } cx.globalAlpha = 1;
      const mx = W * .82, my = H * .18; const mg = cx.createRadialGradient(mx, my, 4, mx, my, 120); mg.addColorStop(0, 'rgba(255,240,210,.5)'); mg.addColorStop(1, 'rgba(255,240,210,0)'); cx.fillStyle = mg; cx.fillRect(mx - 130, my - 130, 260, 260);
      cx.fillStyle = '#fff4dc'; cx.beginPath(); cx.arc(mx, my, 26, 0, 7); cx.fill();
      /* hills */
      [[.62, '#1a1433', 0], [.72, '#151029', 2], [.8, '#100c20', 4]].forEach(([h, c, o]) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(0, H); for (let x = 0; x <= W; x += 12)cx.lineTo(x, H * h + Math.sin(x / W * 6 + o) * 18 + Math.sin(x / W * 15 + o * 2) * 6); cx.lineTo(W, H); cx.fill() });
      /* fireflies */
      if (state === 'play' && flies.filter(f => !f.got).length < 6 && Math.random() < dt * .5) flies.push({ x: Math.random() * W, y: H * (.35 + Math.random() * .35), a: Math.random() * 6, l: 14 });
      flies = flies.filter(f => (f.l -= dt) > 0 && !f.got);
      for (const f of flies) { f.a += dt * (Math.random() - .5) * 3; f.x += Math.cos(f.a) * 22 * dt; f.y += Math.sin(f.a) * 14 * dt; const b = .5 + .5 * Math.sin(S.time * 4 + f.a * 3), al = Math.min(1, f.l / 2); const fg = cx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 16); fg.addColorStop(0, 'rgba(255,243,160,' + (.75 * b * al) + ')'); fg.addColorStop(1, 'rgba(255,243,160,0)'); cx.fillStyle = fg; cx.fillRect(f.x - 16, f.y - 16, 32, 32) }
      /* plots and flowers */
      let bloomed = 0;
      for (let i = 0; i < PLOTS; i++) {
        const [px, py] = plotPos(i, W, H), p = G.plots[i];
        cx.fillStyle = hover === i && state === 'play' ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(px, py + 6, W / PLOTS * .34, 9, 0, 0, 7); cx.fill();
        if (!p) { if (state === 'play' && hover === i) txt(cx, G.seeds ? 'plant' : 'no seeds', px, py + 26, '600 11px ' + FONT, '#a9a4c8'); continue }
        if (state === 'play' && p.g < 1) p.g = Math.min(1, p.g + dt / 240);
        p.wet = Math.max(0, (p.wet || 0) - dt);
        if (p.g >= 1 && !p.b) { p.b = 1; G.blooms++; chime(i + 5, .1); S.burst(px, py - H * .3, 'hsl(' + SPECIES[p.sp][3] + ',90%,75%)', 26, 120); say(SPECIES[p.sp][0] + ' bloomed!'); S.ach('first'); if (G.blooms >= 10) S.ach('ten'); save() }
        if (p.g < 1) p.b = 0; if (p.g >= 1) bloomed++;
        const hgt = H * (.08 + .26 * Math.min(1, p.g)), sway = Math.sin(S.time * .9 + p.ph) * 6 * p.g, tx = px + sway, ty = py - hgt, hue = SPECIES[p.sp][3];
        cx.strokeStyle = 'hsl(' + (120 + p.sp * 8) + ',45%,' + (28 + p.g * 14) + '%)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(px, py); cx.quadraticCurveTo(px - sway, py - hgt * .5, tx, ty); cx.stroke();
        cx.fillStyle = 'hsl(130,40%,30%)'; [.35, .6].forEach((k, j) => { if (p.g < k) return; const lx = px + (tx - px) * k, ly = py - hgt * k, d = j ? 1 : -1; cx.beginPath(); cx.ellipse(lx + d * 9, ly, 10, 4, d * .5, 0, 7); cx.fill() });
        if (p.g < .6) { cx.fillStyle = 'hsl(' + hue + ',50%,' + (35 + p.g * 30) + '%)'; cx.beginPath(); cx.arc(tx, ty, 4 + p.g * 8, 0, 7); cx.fill() }
        else {
          const sh = SH[p.sp], size = (W / PLOTS) * .26 * (.5 + .5 * Math.min(1, (p.g - .6) / .4)), M = mul(rot(0, 3, S.time * .35 + p.ph), mul(rot(1, 3, S.time * .22), rot(0, 2, S.time * .17 + p.ph)));
          W4.length = 0; for (const v of sh.V) { const q = apply(M, v), f = 2.4 / (3.2 - q[3] * .45); W4.push([tx + q[0] * f * size * .5, ty + q[1] * f * size * .5, q[3]]) }
          const glow = p.g >= 1; cx.lineWidth = glow ? 1.6 : 1; if (glow) { cx.shadowColor = 'hsl(' + hue + ',90%,70%)'; cx.shadowBlur = 14 }
          for (const [a, b] of sh.E) { const A = W4[a], B = W4[b], ww = (A[2] + B[2]) / 4; cx.strokeStyle = 'hsla(' + (hue + ww * 40) + ',85%,' + (62 + ww * 12) + '%,' + (glow ? .9 : .5) + ')'; cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.stroke() }
          cx.shadowBlur = 0; if (glow) for (const q of W4) { cx.fillStyle = 'hsla(' + hue + ',100%,88%,.9)'; cx.beginPath(); cx.arc(q[0], q[1], 1.8, 0, 7); cx.fill() }
          if (glow && Math.random() < dt * 1.2) S.burst(tx, ty, 'hsl(' + hue + ',90%,80%)', 2, 30)
        }
        if (p.g < 1 && state === 'play') { cx.fillStyle = 'rgba(255,255,255,.12)'; cx.fillRect(px - 16, py + 16, 32, 3); cx.fillStyle = p.wet > 0 ? '#7fc8ff' : '#9be89b'; cx.fillRect(px - 16, py + 16, 32 * p.g, 3) }
        else if (p.g >= 1 && state === 'play' && hover === i) txt(cx, 'gather light', px, py + 26, '600 11px ' + FONT, '#fff3a0')
      }
      if (bloomed === PLOTS) S.ach('full');
      if ((saveT += dt) > 3 && state === 'play') { saveT = 0; save() }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, 78, '700 16px ' + FONT, '#fff3dc'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['LIGHT', '✦ ' + G.light], ['SEEDS', G.seeds + ' / 12'], ['IN BLOOM', bloomed + ' / ' + PLOTS], ['BLOOMS', G.blooms], ['THIS VISIT', '✦ ' + session]])
    }
  }

  /* ================= MAX · FOURFOLD SIEGE =================
     Tower defense across four worlds of W. Enemies phase between the worlds at the portals. */
  function fourfoldSiege(root) {
    const C = 11, RW = 7, WAVES = 25;
    const WAY = [[-1, 1], [8, 1], [8, 3], [2, 3], [2, 5], [11, 5]];
    const SEG = []; let PL = 0; for (let i = 0; i < WAY.length - 1; i++) { const a = WAY[i], b = WAY[i + 1], l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); SEG.push([a, b, PL, l]); PL += l }
    const at = s => { for (const [a, b, s0, l] of SEG) if (s <= s0 + l) { const t = (s - s0) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] } const e = WAY[WAY.length - 1]; return [e[0], e[1]] };
    const ON = new Set(); for (let s = 0; s <= PL; s += .5) { const [x, y] = at(s); const cx = Math.round(x), cy = Math.round(y); if (cx >= 0 && cx < C) ON.add(cx + ',' + cy) }
    const PORT = [5, 11, 17, 24].map(s => { const p = at(s); return { s, x: Math.round(p[0]), y: Math.round(p[1]) } });
    const WC = ['#58a8ff', '#5ee38a', '#ffc94a', '#ff6b9a'], WR = ['88,168,255', '94,227,138', '255,201,74', '255,107,154'];
    const TT = {
      pulse: { n: 'Pulse', cost: 50, rng: 2.3, dmg: 9, rate: 1.7, col: '#7fe7ff', tip: 'Fast single shots, in its own W' },
      nova: { n: 'Nova', cost: 90, rng: 2.0, dmg: 15, rate: .75, splash: 1, col: '#ff9a5e', tip: 'Blasts a whole group, in its own W' },
      rift: { n: 'Rift', cost: 120, rng: 2.5, dmg: 7, rate: 1.3, reach: 1, col: '#b28cff', tip: 'Shoots into its own W and the two next to it' },
      anchor: { n: 'Anchor', cost: 70, rng: 1.9, dmg: 2, rate: 2, slow: .5, col: '#ffd45e', tip: 'Slows enemies and stops them from changing W' }
    };
    const ORDER = ['pulse', 'nova', 'rift', 'anchor'];
    const ET = { drone: [30, 1.1, '#e8e4ff', 4], runner: [18, 2.0, '#7fffb2', 4], tank: [95, .62, '#ff8a6b', 9], phaser: [36, 1.2, '#c79bff', 6], boss: [640, .5, '#ff4d6d', 60] };
    let towers = [], foes = [], fx = [], queue = [], gold = 180, lives = 20, wave = 0, state = 'idle', fight = false, spawnT = 0, kills = 0, riftKills = 0, pick = 'pulse', selT = null, hover = null, fast = 1, msg = '', msgT = 0, cleanWaves = 0, autoT = 0, uid = 0;
    const S = shell(root, {
      id: 'siege', tier: 'max', name: 'Fourfold Siege', title: 'FOURFOLD SIEGE', music: 73, frame, key, start: begin,
      intro: '<p>Four worlds lie on top of each other, one for each layer of W. The same road runs through all four. Enemies march along it, and at the glowing portals they jump to the next W.</p><p>A tower only hits enemies in its own world, except the Rift, which shoots into the worlds next to it. Anchors stop enemies from changing W. Plan where they will be, not where they are. Hold out for 25 waves.</p>',
      keys: '<b>Tap</b> a free square to build · tap a tower to choose it · <b>1–4</b> tower type · <b>U</b> upgrade · <b>X</b> sell · <b>N</b> next wave · <b>Space</b> speed',
      ach: [['w5', 'Holding the line', 'Survive wave 5'], ['w15', 'Fortress', 'Survive wave 15'], ['win', 'Lord of four worlds', 'Win all 25 waves'], ['perfect', 'Untouched', 'Clear 10 waves in a row without losing a life'], ['rift', 'Rift master', '100 kills with Rift towers in one game'], ['rich', 'Treasurer', 'Hold 1,000 gold at once']]
    });
    const buildG = S.group('Build', ORDER.map((k, i) => [TT[k].n + ' ' + TT[k].cost, () => choose(k), null, (i + 1) + ': ' + TT[k].n + ', ' + TT[k].tip]), 'xgSeeds');
    S.group('', [['▶ Next wave', () => nextWave(), null, 'Start the next wave (N)'], ['⬆ Upgrade', () => upgrade(), null, 'Upgrade the chosen tower (U)'], ['✖ Sell', () => sell(), null, 'Sell the chosen tower (X)'], ['⏩ ×2', () => { fast = fast === 1 ? 2 : 1 }, null, 'Speed (Space)']]); S.tools(); S.menu();
    function buildUI() { [...buildG.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('on', ORDER[i] === pick)) } buildUI();
    function say(s) { msg = s; msgT = 2.4 }
    function choose(k) { pick = k; selT = null; buildUI(); S.sfx('click') }
    function begin() { towers = []; foes = []; fx = []; queue = []; gold = 180; lives = 20; wave = 0; fight = false; kills = 0; riftKills = 0; selT = null; fast = 1; cleanWaves = 0; autoT = 20; state = 'play'; say('Build towers, then start wave 1') }
    function nextWave() {
      if (state !== 'play' || fight || wave >= WAVES) return; wave++; fight = true; autoT = 0; spawnT = 0; const m = Math.pow(1.16, wave - 1), n = 6 + wave * 2;
      queue = []; for (let i = 0; i < n; i++) { let t = 'drone'; const r = R(); if (wave >= 3 && r < .3) t = 'runner'; else if (wave >= 5 && r < .48) t = 'tank'; else if (wave >= 7 && r < .66) t = 'phaser'; queue.push(t) }
      if (wave % 5 === 0) queue.push('boss'); queue.m = m; queue.lost = lives; say('Wave ' + wave + (wave % 5 === 0 ? ': a boss is coming!' : '')); S.sfx('level')
    }
    function spawn(t) { const [hp, sp, , gv] = ET[t], m = queue.m || 1; foes.push({ id: ++uid, t, s: -.6, l: rnd(4), dir: R() < .5 ? 1 : -1, hp: hp * m, max: hp * m, sp, gv: Math.round(gv + wave * .4), slow: 0, anc: 0, ph: 2 + R() * 2, flash: 0, port: 0 }) }
    function shiftW(f) { if (f.anc > 0) return; let n = f.l + f.dir; if (n < 0 || n > 3) { f.dir = -f.dir; n = f.l + f.dir } f.l = n; f.flash = .5 }
    function key(k, down) {
      if (!down || state !== 'play') return false;
      if (/^[1-4]$/.test(k)) { choose(ORDER[+k - 1]); return true }
      if (k === 'n') { nextWave(); return true } if (k === 'u') { upgrade(); return true } if (k === 'x') { sell(); return true } if (k === ' ') { fast = fast === 1 ? 2 : 1; return true } return false
    }
    function layout() { const { W, H } = S, top = 78, gap = 14, pw = (W - gap * 3) / 2, ph = (H - top - gap * 2 - 10) / 2, cs = Math.max(8, Math.min(pw / C, ph / RW)); return { cs, gap, top, pw, ph, ox: l => gap + (l % 2) * (pw + gap) + (pw - cs * C) / 2, oy: l => top + (l >> 1) * (ph + gap) + (ph - cs * RW) / 2 } }
    function cellAt(x, y) { const L = layout(); for (let l = 0; l < 4; l++) { const cx = Math.floor((x - L.ox(l)) / L.cs), cy = Math.floor((y - L.oy(l)) / L.cs); if (cx >= 0 && cx < C && cy >= 0 && cy < RW) return { l, x: cx, y: cy } } return null }
    const towerAt = c => towers.find(t => t.l === c.l && t.x === c.x && t.y === c.y);
    S.cv.addEventListener('pointermove', e => { const [x, y] = ptr(S, e); hover = cellAt(x, y) });
    S.cv.addEventListener('pointerleave', () => { hover = null });
    S.cv.addEventListener('pointerdown', e => {
      if (state !== 'play' || S.paused) return; const [x, y] = ptr(S, e), c = cellAt(x, y); if (!c) { selT = null; return }
      const t = towerAt(c); if (t) { selT = t; S.sfx('click'); return }
      if (ON.has(c.x + ',' + c.y)) { selT = null; say('You cannot build on the road'); return }
      const T = TT[pick]; if (gold < T.cost) { say('Not enough gold for a ' + T.n); S.sfx('bump'); return }
      gold -= T.cost; const nt = { l: c.l, x: c.x, y: c.y, k: pick, lv: 1, cd: 0, spent: T.cost, kills: 0, ang: 0 }; towers.push(nt); selT = nt; S.sfx('lock'); const L = layout(); S.burst(L.ox(c.l) + (c.x + .5) * L.cs, L.oy(c.l) + (c.y + .5) * L.cs, T.col, 16, 110)
    });
    const upCost = t => Math.round(TT[t.k].cost * .8 * t.lv);
    function upgrade() { const t = selT; if (!t || state !== 'play') return; if (t.lv >= 3) { say('This tower is at its top level'); return } const c = upCost(t); if (gold < c) { say('Upgrade needs ' + c + ' gold'); S.sfx('bump'); return } gold -= c; t.spent += c; t.lv++; S.sfx('pick'); say(TT[t.k].n + ' is now level ' + t.lv) }
    function sell() { const t = selT; if (!t || state !== 'play') return; gold += Math.round(t.spent * .6); towers = towers.filter(x => x !== t); selT = null; S.sfx('step') }
    const stat = (t, k) => { const T = TT[t.k]; return k === 'dmg' ? T.dmg * Math.pow(1.7, t.lv - 1) : k === 'rng' ? T.rng + (t.lv - 1) * .35 : k === 'rate' ? T.rate * (1 + (t.lv - 1) * .2) : T[k] };
    function damage(f, d, t) { f.hp -= d; f.flash = Math.max(f.flash, .12); if (f.hp <= 0 && !f.dead) { f.dead = 1; kills++; t.kills++; if (t.k === 'rift') { riftKills++; if (riftKills >= 100) S.ach('rift') } gold += f.gv; const L = layout(), p = at(f.s); S.burst(L.ox(f.l) + (p[0] + .5) * L.cs, L.oy(f.l) + (p[1] + .5) * L.cs, ET[f.t][2], f.t === 'boss' ? 60 : 14, f.t === 'boss' ? 240 : 110); S.sfx(f.t === 'boss' ? 'boom' : 'eat'); if (f.t === 'boss') S.shake(10) } }
    function step(dt) {
      if (!fight) { autoT -= dt; if (wave > 0 && autoT <= 0 && wave < WAVES) nextWave(); return }
      spawnT -= dt; if (queue.length && spawnT <= 0) { spawn(queue.shift()); spawnT = Math.max(.35, .85 - wave * .015) }
      for (const f of foes) {
        f.slow = Math.max(0, f.slow - dt); f.anc = Math.max(0, f.anc - dt); f.flash = Math.max(0, f.flash - dt);
        const s0 = f.s; f.s += f.sp * (f.slow > 0 ? .5 : 1) * dt;
        for (const p of PORT) if (s0 < p.s && f.s >= p.s) shiftW(f);
        if (f.t === 'phaser' && (f.ph -= dt) <= 0) { f.ph = 2 + R() * 1.5; shiftW(f) }
        if (f.s >= PL) { f.dead = 1; f.leak = 1; lives -= f.t === 'boss' ? 5 : 1; S.sfx('fail'); S.shake(6); say(f.t === 'boss' ? 'The boss broke through!' : 'An enemy got through') }
      }
      for (const t of towers) {
        t.cd -= dt; if (t.cd > 0) continue; const T = TT[t.k], rg = stat(t, 'rng'); let best = null;
        for (const f of foes) { if (f.dead || f.s < 0) continue; if (Math.abs(f.l - t.l) > (T.reach || 0)) continue; const p = at(f.s); if (Math.hypot(p[0] - t.x, p[1] - t.y) > rg) continue; if (!best || f.s > best.s) best = f }
        if (!best) continue; t.cd = 1 / stat(t, 'rate'); const p = at(best.s); t.ang = Math.atan2(p[1] - t.y, p[0] - t.x);
        fx.push({ l: t.l, tl: best.l, x1: t.x, y1: t.y, x2: p[0], y2: p[1], col: T.col, t: .14, k: t.k });
        if (T.slow) { for (const f of foes) { if (f.dead || f.l !== t.l) continue; const q = at(f.s); if (Math.hypot(q[0] - t.x, q[1] - t.y) <= rg) { f.slow = .5; f.anc = .5; damage(f, stat(t, 'dmg'), t) } } }
        else if (T.splash) { for (const f of foes) { if (f.dead || f.l !== best.l) continue; const q = at(f.s); if (Math.hypot(q[0] - p[0], q[1] - p[1]) <= T.splash) damage(f, stat(t, 'dmg'), t) } }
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
    function drawTower(cx, x, y, cs, t, al) {
      const T = TT[t.k]; cx.globalAlpha = al; cx.fillStyle = 'rgba(10,9,20,.9)'; cx.beginPath(); cx.arc(x, y, cs * .42, 0, 7); cx.fill();
      cx.strokeStyle = T.col; cx.fillStyle = T.col; cx.lineWidth = 2; const r = cs * .26;
      cx.save(); cx.translate(x, y); cx.rotate(t.k === 'pulse' ? t.ang : t.k === 'rift' ? S.time : 0); cx.beginPath();
      if (t.k === 'pulse') { cx.rect(-r * .8, -r * .8, r * 1.6, r * 1.6); cx.fill(); cx.fillRect(0, -r * .25, r * 1.5, r * .5) }
      else if (t.k === 'nova') { for (let i = 0; i < 6; i++) cx.lineTo(Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r); cx.closePath(); cx.fill() }
      else if (t.k === 'rift') { cx.moveTo(0, -r * 1.2); cx.lineTo(r, 0); cx.lineTo(0, r * 1.2); cx.lineTo(-r, 0); cx.closePath(); cx.fill() }
      else { cx.arc(0, 0, r * .7, 0, 7); cx.fill(); cx.beginPath(); cx.arc(0, 0, r * 1.15, S.time * 2, S.time * 2 + 4.5); cx.stroke() }
      cx.restore(); for (let i = 0; i < t.lv; i++) { cx.fillStyle = '#fff'; cx.fillRect(x - cs * .3 + i * cs * .22, y + cs * .3, cs * .14, cs * .08) } cx.globalAlpha = 1
    }
    function frame(dt) {
      const { cx, W, H } = S; const sdt = dt * fast;
      if (state === 'play') step(sdt);
      for (const e of fx) e.t -= dt; fx = fx.filter(e => e.t > 0);
      S.bg('140,120,255');
      const L = layout(), cs = L.cs;
      for (let l = 0; l < 4; l++) {
        const ox = L.ox(l), oy = L.oy(l);
        cx.fillStyle = 'rgba(' + WR[l] + ',.07)'; rr(cx, ox - 6, oy - 20, cs * C + 12, cs * RW + 26, 12); cx.fill();
        cx.strokeStyle = 'rgba(' + WR[l] + ',.35)'; cx.lineWidth = 1.5; rr(cx, ox - 6, oy - 20, cs * C + 12, cs * RW + 26, 12); cx.stroke();
        txt(cx, 'WORLD W = ' + l, ox + 4, oy - 10, '800 11px ' + FONT, WC[l], 'left');
        for (let y = 0; y < RW; y++)for (let x = 0; x < C; x++) { const on = ON.has(x + ',' + y); cx.fillStyle = on ? 'rgba(' + WR[l] + ',.16)' : 'rgba(255,255,255,.025)'; cx.fillRect(ox + x * cs + 1, oy + y * cs + 1, cs - 2, cs - 2) }
        cx.strokeStyle = 'rgba(' + WR[l] + ',.5)'; cx.lineWidth = 2; cx.setLineDash([cs * .2, cs * .2]); cx.lineDashOffset = -S.time * cs; cx.beginPath();
        WAY.forEach((p, i) => { const X0 = ox + (clamp(p[0], -.5, C - .5) + .5) * cs, Y0 = oy + (p[1] + .5) * cs; i ? cx.lineTo(X0, Y0) : cx.moveTo(X0, Y0) }); cx.stroke(); cx.setLineDash([]);
        for (const p of PORT) { const X0 = ox + (p.x + .5) * cs, Y0 = oy + (p.y + .5) * cs, pu = .5 + .5 * Math.sin(S.time * 3 + p.s); cx.strokeStyle = 'rgba(200,170,255,' + (.4 + .5 * pu) + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(X0, Y0, cs * (.32 + .08 * pu), 0, 7); cx.stroke(); txt(cx, '⇅', X0, Y0, '700 ' + Math.round(cs * .42) + 'px ' + FONT, '#e6dcff') }
        const ex = ox + (C - .5) * cs, ey = oy + 5.5 * cs; cx.fillStyle = lives > 5 ? '#7fe7ff' : '#ff5e6a'; cx.shadowColor = cx.fillStyle; cx.shadowBlur = 12; cx.beginPath(); cx.moveTo(ex, ey - cs * .35); cx.lineTo(ex + cs * .25, ey); cx.lineTo(ex, ey + cs * .35); cx.lineTo(ex - cs * .25, ey); cx.fill(); cx.shadowBlur = 0;
        /* ghosts of Rift towers from the worlds next door */
        for (const t of towers) if (t.k === 'rift' && Math.abs(t.l - l) === 1) drawTower(cx, ox + (t.x + .5) * cs, oy + (t.y + .5) * cs, cs, t, .18);
        for (const t of towers) if (t.l === l) drawTower(cx, ox + (t.x + .5) * cs, oy + (t.y + .5) * cs, cs, t, 1);
        /* enemies; the ones one W away show as faint ghosts */
        for (const f of foes) {
          if (f.s < -.5) continue; const d = Math.abs(f.l - l); if (d > 1) continue; const p = at(f.s), X0 = ox + (p[0] + .5) * cs, Y0 = oy + (p[1] + .5) * cs, E = ET[f.t], r = cs * (f.t === 'boss' ? .4 : f.t === 'tank' ? .3 : .22);
          if (d === 1) { cx.globalAlpha = .16; cx.strokeStyle = E[2]; cx.lineWidth = 1; cx.beginPath(); cx.arc(X0, Y0, r, 0, 7); cx.stroke(); cx.globalAlpha = 1; continue }
          cx.fillStyle = f.flash > .3 ? '#fff' : E[2]; if (f.t === 'boss' || f.t === 'phaser') { cx.shadowColor = E[2]; cx.shadowBlur = 12 } cx.beginPath();
          if (f.t === 'runner') { cx.moveTo(X0 + r, Y0); cx.lineTo(X0 - r, Y0 - r * .8); cx.lineTo(X0 - r, Y0 + r * .8); cx.closePath() } else if (f.t === 'tank') cx.rect(X0 - r, Y0 - r, r * 2, r * 2); else cx.arc(X0, Y0, r, 0, 7);
          cx.fill(); cx.shadowBlur = 0; if (f.slow > 0) { cx.strokeStyle = '#ffd45e'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X0, Y0, r + 3, 0, 7); cx.stroke() }
          cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(X0 - cs * .35, Y0 - r - 7, cs * .7, 4); cx.fillStyle = f.hp / f.max > .4 ? '#5ee38a' : '#ff5e6a'; cx.fillRect(X0 - cs * .35, Y0 - r - 7, cs * .7 * clamp(f.hp / f.max, 0, 1), 4)
        }
        for (const e of fx) { if (e.l !== l && e.tl !== l) continue; cx.globalAlpha = clamp(e.t / .14, 0, 1) * (e.l === l ? 1 : .5); cx.strokeStyle = e.col; cx.lineWidth = e.k === 'nova' ? 3 : 2; cx.beginPath(); cx.moveTo(ox + (e.x1 + .5) * cs, oy + (e.y1 + .5) * cs); cx.lineTo(ox + (e.x2 + .5) * cs, oy + (e.y2 + .5) * cs); cx.stroke(); if (e.k === 'nova' && e.tl === l) { cx.beginPath(); cx.arc(ox + (e.x2 + .5) * cs, oy + (e.y2 + .5) * cs, cs * (1 - e.t / .14 * .5), 0, 7); cx.stroke() } cx.globalAlpha = 1 }
      }
      /* range of the chosen tower, or of the tower you are about to build */
      const show = selT ? { l: selT.l, x: selT.x, y: selT.y, r: stat(selT, 'rng'), col: TT[selT.k].col, reach: TT[selT.k].reach } : hover && state === 'play' && !towerAt(hover) && !ON.has(hover.x + ',' + hover.y) ? { l: hover.l, x: hover.x, y: hover.y, r: TT[pick].rng, col: TT[pick].col, reach: TT[pick].reach, ghost: 1 } : null;
      if (show) for (let l = 0; l < 4; l++) { if (Math.abs(l - show.l) > (show.reach || 0)) continue; const X0 = L.ox(l) + (show.x + .5) * cs, Y0 = L.oy(l) + (show.y + .5) * cs; cx.strokeStyle = show.col; cx.globalAlpha = l === show.l ? .8 : .4; cx.setLineDash([5, 4]); cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X0, Y0, show.r * cs, 0, 7); cx.stroke(); cx.setLineDash([]); if (show.ghost && l === show.l) { cx.globalAlpha = .45; cx.fillStyle = show.col; cx.beginPath(); cx.arc(X0, Y0, cs * .3, 0, 7); cx.fill() } cx.globalAlpha = 1 }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, H / 2, '800 18px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      if (state === 'play' && !fight && wave > 0 && wave < WAVES) txt(cx, 'Next wave in ' + Math.ceil(autoT) + ' s  ·  press N to start now', W / 2, H - 10, '600 12px ' + FONT, '#cfcbe6');
      const sel = selT ? TT[selT.k].n + ' L' + selT.lv + (selT.lv < 3 ? ' · up ' + upCost(selT) : ' · max') : TT[pick].n + ' · ' + TT[pick].cost;
      S.hud(state === 'idle' ? [] : [['WAVE', wave + ' / ' + WAVES], ['GOLD', gold], ['LIVES', lives], ['KILLS', kills], [selT ? 'TOWER' : 'BUILD', sel], ['SPEED', '×' + fast]])
    }
  }

  X.register('merge', tesseraMerge, ['merge', 'tessera-merge', 'Tessera Merge', 'pro', '🧊', 'Slide and merge tiles in a 3×3×3×3 hypercube, in all eight directions of 4D.', 6, 'brain']);
  X.register('runner', foldRunner, ['runner', 'fold-runner', 'Fold Runner', 'pro', '🏃', 'Run a road that exists in four layers of W. Ghosts in the other layers cannot touch you.', 6, 'action']);
  X.register('garden', hyperGarden, ['garden', 'hyper-garden', 'Hyper Garden', 'pro', '🌸', 'A calm night garden of 4D flowers that keeps growing while you are away.', 6, 'relax']);
  X.register('siege', fourfoldSiege, ['siege', 'fourfold-siege', 'Fourfold Siege', 'max', '🏰', 'Tower defense across four worlds of W. Enemies jump between them at the portals.', 6, 'strategy']);
})();
