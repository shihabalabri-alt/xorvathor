/* XorVathor Pro and Max games, v2.
   Pro (Pro, Max and the free trial): Shadow Lock, W-Drift.  Max only: Slice Diver, Orbit Zero, Hypersnake.
   v3: W-Drift, Slice Diver, Orbit Zero and Hypersnake rebuilt with levels, stars, tutorials and the six real 4D polytopes.
   Every game: sound and music, medals, pause, fullscreen, a daily challenge (same for every player) and a world top 10
   (Supabase table game_scores; the server only takes Max-game scores from Max accounts).
   Each game lives in <div class="xgRoot" data-xg="..."> inside its page; the Game Hall in <div class="xgHall">. */
(function () {
  'use strict';
  const D = document;
  let R = Math.random;                                   /* the game's dice: seeded on the daily challenge */
  const rnd = n => Math.floor(R() * n);
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T$ = () => window.TESSERRA || {};
  const plan = () => { try { return window.TESSERRA_PLAN ? window.TESSERRA_PLAN() : 'trial' } catch (e) { return 'trial' } };
  const can = tier => { if (tier === 'free') return true; const p = plan(); return tier === 'max' ? p === 'max' : (p === 'pro' || p === 'max' || p === 'trial') };
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('xv-game-' + k)); return v == null ? d : v } catch (e) { return d } },
    set(k, v) { try { localStorage.setItem('xv-game-' + k, JSON.stringify(v)) } catch (e) { } }
  };
  const today = () => new Date().toISOString().slice(0, 10);
  function seedOf(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19 } return h >>> 0 }
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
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
  const FONT = 'Inter,system-ui,sans-serif';

  /* 4x4 matrices */
  const I4 = () => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const mul = (A, B) => A.map(r => [0, 1, 2, 3].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j] + r[3] * B[3][j]));
  const apply = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2] + r[3] * v[3]);
  function rot(a, b, t) { const M = I4(), c = Math.cos(t), s = Math.sin(t); M[a][a] = c; M[b][b] = c; M[a][b] = -s; M[b][a] = s; return M }
  const d4 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);

  /* ---------------- sound: everything is made live, no files ---------------- */
  const AU = { ctx: null, out: null, on: store.get('sound', true), mus: null, hum: null };
  function actx() {
    if (!AU.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { AU.ctx = new C(); const comp = AU.ctx.createDynamicsCompressor(); AU.out = AU.ctx.createGain(); AU.out.gain.value = .55; AU.out.connect(comp); comp.connect(AU.ctx.destination) } catch (e) { AU.ctx = null; return null }
    }
    if (AU.ctx.state === 'suspended') AU.ctx.resume().catch(() => { });
    return AU.ctx
  }
  function tone(f, dur, type, vol, slide, delay) {
    if (!AU.on) return; const c = actx(); if (!c) return; const t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .15, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(AU.out); o.start(t); o.stop(t + dur + .05)
  }
  let NB = null;
  function noise(dur, vol, f0, f1, delay) {
    if (!AU.on) return; const c = actx(); if (!c) return; const t = c.currentTime + (delay || 0);
    if (!NB) { NB = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1 }
    const s = c.createBufferSource(); s.buffer = NB; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(AU.out); s.start(t); s.stop(t + dur + .05)
  }
  const SFX = {
    click: () => tone(700, .06, 'triangle', .1),
    turn: () => { noise(.25, .12, 600, 3200); tone(200, .22, 'sine', .07, 420) },
    lock: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .55, 'triangle', .13, 0, i * .065)),
    fail: () => { tone(330, .55, 'sawtooth', .09, 70); noise(.4, .08, 900, 100) },
    pick: () => { tone(988, .12, 'square', .06); tone(1480, .3, 'triangle', .11, 0, .06) },
    step: () => tone(170 + Math.random() * 30, .05, 'sine', .05),
    bump: () => tone(85, .1, 'square', .07),
    phase: () => { tone(180, .38, 'sine', .13, 950); noise(.32, .06, 300, 5000) },
    boom: () => { noise(.9, .35, 1500, 50); tone(90, .7, 'sine', .25, 28) },
    eat: () => tone(500, .09, 'square', .06, 820),
    level: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .4, 'triangle', .12, 0, i * .09)),
    ach: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .45, 'sine', .11, 0, i * .08)),
    near: () => { tone(1300, .09, 'sine', .07, 2400); noise(.15, .05, 4000, 9000) },
    orb: () => { tone(880, .25, 'sine', .12, 1760); tone(1320, .3, 'triangle', .06, 0, .05) },
    beacon: () => [660, 880, 1320].forEach((f, i) => tone(f, .35, 'sine', .11, 0, i * .07)),
    unlock: () => { tone(520, .08, 'square', .07); tone(780, .2, 'triangle', .1, 0, .07); noise(.12, .05, 2000, 6000) },
    key: () => [880, 1175, 1568].forEach((f, i) => tone(f, .22, 'triangle', .1, 0, i * .05)),
    power: () => { tone(300, .35, 'sawtooth', .05, 1200); [660, 990, 1320].forEach((f, i) => tone(f, .25, 'sine', .09, 0, .1 + i * .06)) },
    warn: () => { tone(880, .09, 'square', .07); tone(880, .09, 'square', .07, 0, .14) },
    gate: () => { tone(240, .4, 'triangle', .1, 720); noise(.3, .06, 500, 4000) },
    tick: () => tone(1200, .04, 'square', .05)
  };
  function music(on, root) {
    if (AU.mus) { AU.mus.stop(); AU.mus = null }
    if (!on || !AU.on) return; const c = actx(); if (!c) return; root = root || 110;
    const g = c.createGain(); g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.06, c.currentTime + 2.5); g.connect(AU.out);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 3; lp.connect(g);
    const oscs = [root, root * 1.5, root * 2.01, root * 1.19].map((f, i) => { const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = (i - 1.5) * 7; const og = c.createGain(); og.gain.value = i ? .22 : .4; o.connect(og); og.connect(lp); o.start(); return o });
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .06; lg.gain.value = 450; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const sc = [0, 3, 5, 7, 10, 12, 15, 17]; let alive = true, tm = 0;
    const tick = () => { if (!alive) return; const n = sc[Math.floor(Math.random() * sc.length)]; tone(root * 4 * Math.pow(2, n / 12), 1.4, 'sine', .028); if (Math.random() < .3) tone(root * 8 * Math.pow(2, n / 12), .9, 'sine', .012, 0, .18); tm = setTimeout(tick, 420 + Math.random() * 800) };
    tm = setTimeout(tick, 900);
    AU.mus = { stop() { alive = false; clearTimeout(tm); const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .5); setTimeout(() => { try { oscs.forEach(o => o.stop()); lfo.stop(); g.disconnect() } catch (e) { } }, 700) } }
  }
  function hum(v) {
    if (!AU.ctx && !(v > 0)) return; const c = actx(); if (!c) return;
    if (!AU.hum) {
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .7;
      const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AU.out); s.start(); AU.hum = g
    }
    AU.hum.gain.setTargetAtTime(AU.on ? clamp(v, 0, 1) * .13 : 0, c.currentTime, .06)
  }

  /* ---------------- the world ranking ---------------- */
  const sbc = () => { try { return T$().sb ? T$().sb() : Promise.resolve(null) } catch (e) { return Promise.resolve(null) } };
  async function topScores(game, mode) { try { const c = await sbc(); if (!c) return null; const { data, error } = await c.rpc('top_scores', { p_game: game, p_mode: mode }); return error ? null : (data || []) } catch (e) { return null } }
  async function sendScore(game, mode, score) {
    try {
      if (!(score > 0)) return 'zero'; const c = await sbc(); if (!c) return 'off';
      const { data: se } = await c.auth.getSession(); if (!se || !se.session) return 'nosession';
      const p = T$().profile ? T$().profile() : null; const name = (String(p && p.name || 'Explorer').trim().split(/\s+/)[0] || 'Explorer').slice(0, 24);
      const { error } = await c.from('game_scores').insert({ name, game, mode, score: Math.min(5e6, Math.round(score)) });
      return error ? 'err' : 'ok'
    } catch (e) { return 'err' }
  }

  /* ---------------- the frame every game sits in ---------------- */
  function shell(root, cfg) {
    root.classList.add('xg', 'xg-' + cfg.tier);
    root.innerHTML = '<div class="xgBox"><canvas class="xg2d" role="img" aria-label="' + esc(cfg.name) + '"></canvas><div class="xgHud"></div><div class="xgToasts" aria-live="polite"></div><div class="xgOver"></div></div><div class="xgPad"></div>';
    const box = root.querySelector('.xgBox'), cv = root.querySelector('canvas'), cx = cv.getContext('2d'), hud = root.querySelector('.xgHud'), over = root.querySelector('.xgOver'), pad = root.querySelector('.xgPad'), toasts = root.querySelector('.xgToasts');
    const page = root.closest('.page');
    const stars = []; for (let i = 0; i < 110; i++)stars.push([Math.random(), Math.random(), Math.random() * 1.3 + .2, Math.random()]);
    const S = { root, box, cv, cx, pad, W: 0, H: 0, time: 0, raw: 0, mode: 'normal', playing: false, paused: false };
    let hs = '', shake = 0, wasVis = false; const parts = [];
    S.hud = items => { const s = items.map(([k, v]) => '<div><span>' + k + '</span><b>' + v + '</b></div>').join(''); if (s !== hs) { hud.innerHTML = s; hs = s } };
    S.visible = () => !!page && page.classList.contains('on') && !page.classList.contains('tsLocked') && !D.hidden;
    S.sfx = k => { try { if (SFX[k]) SFX[k]() } catch (e) { } };
    S.shake = a => { shake = Math.max(shake, a) }; S.shakeNow = () => shake;
    S.burst = (x, y, col, n, sp) => { for (let i = 0; i < (n || 18); i++) { const a = Math.random() * 6.2832, v = (sp || 140) * (.25 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: col, s: 1.5 + Math.random() * 2.8 }) } if (parts.length > 500) parts.splice(0, parts.length - 500) };
    S.toast = (html, cls) => { const t = D.createElement('div'); t.className = 'xgToast ' + (cls || ''); t.innerHTML = html; toasts.appendChild(t); setTimeout(() => t.classList.add('out'), 2700); setTimeout(() => t.remove(), 3300) };
    const achKey = 'ach-' + cfg.id; const got = new Set(store.get(achKey, []));
    S.ach = id => { if (got.has(id)) return; const a = (cfg.ach || []).find(x => x[0] === id); if (!a) return; got.add(id); store.set(achKey, [...got]); S.toast('<b>🏅 Medal: ' + esc(a[1]) + '</b><span>' + esc(a[2]) + '</span>', 'xgTAch'); S.sfx('ach') };
    S.bg = rgb => {
      const { W, H } = S; cx.fillStyle = '#06050b'; cx.fillRect(-20, -20, W + 40, H + 40);
      const g = cx.createRadialGradient(W * .5, H * .5, 10, W * .5, H * .5, Math.max(W, H) * .75);
      g.addColorStop(0, 'rgba(' + rgb + ',.14)'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      for (const s of stars) { cx.globalAlpha = .2 + .4 * Math.sin(S.time * 1.3 + s[3] * 9) ** 2; cx.fillStyle = '#fff'; cx.fillRect(s[0] * W, s[1] * H, s[2], s[2]) }
      cx.globalAlpha = 1
    };
    const best = () => store.get(cfg.id, 0);
    function medalsHtml() { return '<div class="xgMedals">' + (cfg.ach || []).map(a => '<span class="' + (got.has(a[0]) ? 'on' : '') + '" title="' + esc(a[1] + ': ' + a[2]) + '">🏅<i>' + esc(a[1]) + '</i></span>').join('') + '<em>' + got.size + ' of ' + (cfg.ach || []).length + ' medals</em></div>' }
    async function loadBoard(mode) {
      const ol = over.querySelector('.xgList'); if (!ol) return; ol.innerHTML = '<li class="xgDim">Loading…</li>';
      const rows = await topScores(cfg.id, mode); if (!ol.isConnected) return;
      if (!rows) { ol.innerHTML = '<li class="xgDim">The world ranking needs an internet connection.</li>'; return }
      if (!rows.length) { ol.innerHTML = '<li class="xgDim">' + (mode === 'daily' ? 'Nobody has played today’s challenge yet. Be the first!' : 'No scores yet. Be the first on the board!') + '</li>'; return }
      ol.innerHTML = rows.map((r, i) => '<li class="' + (r.me ? 'me' : '') + '"><span>' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1)) + '</span><b>' + esc(r.name) + (r.me ? ' (you)' : '') + '</b><i>' + Number(r.score).toLocaleString() + '</i></li>').join('')
    }
    /* a small "get more games" offer on the game screens, matched to the player's plan (none for Max) */
    function upsell() {
      const p = D.documentElement.dataset.plan || 'free'; if (p === 'max') return '';
      const t = p === 'pro' ? '<b>Want every game?</b> Max unlocks all the Max games too, like XorCraft, Slice Diver and Fourfold Siege.'
        : '<b>Want more games?</b> Pro unlocks the Pro games, like Hyperdrift Rally. Max unlocks every game.';
      return '<div class="xgUp"><span>' + t + '</span><a class="btn" href="#pricing">' + (p === 'pro' ? 'Get Max' : 'See plans') + '</a></div>'
    }
    function overlay(inner, goLabel, boardMode) {
      over.innerHTML = '<div class="xgOverIn"><div class="xgMain"><div class="xgTier">' + (cfg.tier === 'max' ? 'MAX GAME' : cfg.tier === 'free' ? 'FREE GAME' : 'PRO GAME') + '</div>' + inner +
        '<div class="xgBtns"><button type="button" class="btn pri xgGo">' + goLabel + '</button>' + (cfg.noDaily ? '' : '<button type="button" class="btn xgDaily" title="The same game for every player today">📅 Daily challenge</button>') + '</div><div class="xgMsg" role="status"></div>' + upsell() + '</div>' +
        '<div class="xgSide"><div class="xgBoard"><div class="xgTabs"><button type="button" data-m="normal">🌍 World top 10</button>' + (cfg.noDaily ? '' : '<button type="button" data-m="daily">📅 Today</button>') + '</div><ol class="xgList"></ol></div>' + medalsHtml() + '</div></div>';
      over.hidden = false;
      const go = over.querySelector('.xgGo'), dl = over.querySelector('.xgDaily'), msg = over.querySelector('.xgMsg');
      const start = mode => {
        if (!can(cfg.tier)) { msg.innerHTML = (cfg.tier === 'max' ? 'This game is part of XorVathor Max.' : 'This game is part of XorVathor Pro.') + ' <a href="#pricing">See plans</a>'; return }
        if (cfg.check) { const e = cfg.check(); if (e) { msg.textContent = e; return } }
        over.hidden = true; S.begin(mode)
      };
      go.onclick = () => start('normal'); if (dl) dl.onclick = () => start('daily'); S.go = go;
      over.querySelectorAll('.xgTabs button').forEach(b => { b.classList.toggle('on', b.dataset.m === boardMode); b.onclick = () => { over.querySelectorAll('.xgTabs button').forEach(x => x.classList.toggle('on', x === b)); loadBoard(b.dataset.m) } });
      loadBoard(boardMode)
    }
    S.menu = () => overlay('<div class="xgTitle">' + esc(cfg.title) + '</div>' + cfg.intro + '<div class="xgKeys">' + cfg.keys + '</div><div class="xgBest">Your best: <b>' + best().toLocaleString() + '</b></div>', 'Play', 'normal');
    S.begin = mode => {
      S.mode = mode; R = mode === 'daily' ? mulberry(seedOf(today() + '/' + cfg.id)) : Math.random;
      S.playing = true; S.paused = false; actx(); music(true, cfg.music); S.sfx('click');
      cfg.start(mode); if (mode === 'daily') S.toast('<b>📅 Daily challenge</b><span>Every player gets this same game today.</span>');
      try { cv.focus({ preventScroll: true }) } catch (e) { }
    };
    S.finish = (score, title, lineHtml) => {
      S.playing = false; S.paused = false; music(false); hum(0); R = Math.random; score = Math.max(0, Math.round(score));
      const daily = S.mode === 'daily', k = daily ? 'daily-' + cfg.id + '-' + today() : cfg.id, prev = store.get(k, 0), nb = score > prev;
      if (nb) store.set(k, score);
      overlay('<div class="xgTitle">' + esc(title) + '</div><div class="xgScore">' + score.toLocaleString() + '</div><p>' + lineHtml + '</p>' +
        (nb && score > 0 ? '<div class="xgNew">★ New best' + (daily ? ' today' : '') + '!</div>' : '<div class="xgBest">Your best' + (daily ? ' today' : '') + ': <b>' + prev.toLocaleString() + '</b></div>') +
        '<div class="xgRank">Sending your score to the world ranking…</div>', 'Play again', S.mode);
      if (nb && score > 0) S.sfx('level');
      const rk = over.querySelector('.xgRank'), mode = S.mode;
      sendScore(cfg.id, mode, score).then(r => {
        if (!rk.isConnected) return;
        rk.textContent = r === 'ok' ? '✓ Saved to the world ranking' : r === 'nosession' ? 'Sign in with Google or email to join the world ranking.' : r === 'zero' ? '' : 'Your score is saved on this device. The world ranking could not take it right now.';
        if (r === 'ok') loadBoard(mode)
      })
    };
    /* controls */
    S.btn = (text, down, up, title) => {
      const b = D.createElement('button'); b.type = 'button'; b.textContent = text; if (title) { b.title = title; b.setAttribute('aria-label', title) }
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId) } catch (_) { } if (down) down() });
      const rel = () => { if (b.classList.contains('on')) { b.classList.remove('on'); if (up) up() } };
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && down) down() } });
      b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); if (up) up() } });
      return b
    };
    S.group = (label, btns, cls) => {
      const g = D.createElement('div'); g.className = 'xgGrp' + (cls ? ' ' + cls : '');
      if (label) { const s = D.createElement('span'); s.textContent = label; g.appendChild(s) }
      btns.forEach(b => g.appendChild(S.btn(b[0], b[1], b[2], b[3]))); pad.appendChild(g); return g
    };
    /* one line under the game that says how to use the fourth direction */
    S.wHint = html => { const p = D.createElement('p'); p.className = 'xgWHint'; p.style.cssText = 'flex-basis:100%;margin:0 0 2px;text-align:center;font:600 13px ' + FONT + ';color:#ffd27a;line-height:1.4'; p.innerHTML = html; pad.insertBefore(p, pad.firstChild); return p };
    /* a short first-play tutorial: steps = [{t: html, done: () => bool}]. Shown once per game (saved), skippable. Call .tick() each frame. */
    S.coach = (steps, force) => {
      const k = 'tut-' + cfg.id; if (!steps || !steps.length || (!force && store.get(k, 0))) return null;
      let i = 0; const el = D.createElement('div'); el.className = 'xgCoach';
      el.style.cssText = 'position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:max-content;max-width:min(92%,540px);background:rgba(12,9,24,.9);border:1px solid rgba(255,210,122,.6);border-radius:12px;padding:9px 14px;color:#fff;font:600 14px ' + FONT + ';line-height:1.42;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.5);z-index:4';
      const c = { on: true };
      const end = done => { if (done) store.set(k, 1); el.remove(); c.on = false };
      const render = () => { el.innerHTML = '<div style="font:800 11px ' + FONT + ';letter-spacing:.12em;color:#ffd27a;margin-bottom:2px">HOW TO PLAY · ' + (i + 1) + ' / ' + steps.length + '</div>' + steps[i].t + ' <button type="button" style="margin-left:6px;padding:2px 9px;border-radius:7px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#ddd;font:600 12px ' + FONT + ';cursor:pointer">Skip</button>'; el.querySelector('button').onclick = () => end(true) };
      c.tick = () => { if (!c.on) return; if (!S.playing) { end(false); return } let ok = false; try { ok = steps[i].done && steps[i].done() } catch (e) { } if (ok) { i++; if (i >= steps.length) { end(true); S.toast('<b>Tutorial done</b><span>You know the basics. Good luck!</span>'); S.sfx('ach'); return } S.sfx('pick'); render() } };
      c.end = () => end(true); render(); box.appendChild(el);
      if (Math.min(window.innerWidth || 1e4, box.getBoundingClientRect().width || 1e4) < 520) { el.style.fontSize = '12px'; el.style.padding = '6px 10px'; el.style.bottom = '6px'; el.style.lineHeight = '1.3' }   /* smaller on phones */
      return c
    };
    /* swipes on the game picture (for phones): fn('l' | 'r' | 'u' | 'd') */
    S.swipe = fn => {
      let sx = 0, sy = 0, on = false; cv.style.touchAction = 'none';
      cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; on = true });
      cv.addEventListener('pointerup', e => { if (!on) return; on = false; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24 || S.paused) return; fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')) })
    };
    S.tools = () => {
      const g = S.group('', [
        [AU.on ? '🔊' : '🔇', () => { AU.on = !AU.on; store.set('sound', AU.on); D.querySelectorAll('.xgSnd').forEach(x => x.textContent = AU.on ? '🔊' : '🔇'); if (!AU.on) { music(false); hum(0) } else if (S.playing) music(true, cfg.music) }, null, 'Sound on or off'],
        ['⏸', () => { if (S.playing) S.paused = !S.paused }, null, 'Pause (P)'],
        ['⛶', () => { try { if (D.fullscreenElement) D.exitFullscreen(); else root.requestFullscreen() } catch (e) { } }, null, 'Full screen']], 'xgTools');
      g.children[0].classList.add('xgSnd')
    };
    const norm = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    addEventListener('keydown', e => {
      if (!S.visible() || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target;
      if (t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]')) return;
      if (!over.hidden) { if (e.key === 'Enter' && S.go && !(t && t.closest && t.closest('button,a'))) { e.preventDefault(); S.go.click() } return }
      const k = norm(e);
      if (S.playing && (k === 'p' || k === 'Escape')) { S.paused = !S.paused; e.preventDefault(); return }
      if (S.paused) { if (/^Arrow|^ $/.test(k)) e.preventDefault(); return }
      if (cfg.key && cfg.key(k, true, e)) e.preventDefault()
    });
    addEventListener('keyup', e => { if (S.visible() && over.hidden && cfg.key) cfg.key(norm(e), false, e) });
    addEventListener('blur', () => { if (cfg.away) cfg.away() });
    cv.addEventListener('pointerdown', () => { if (S.paused) S.paused = false });
    let last = 0;
    function loop(t) {
      requestAnimationFrame(loop);
      if (!S.visible()) { if (wasVis) { wasVis = false; if (S.playing) S.paused = true; music(false); hum(0); if (cfg.away) cfg.away() } last = 0; return }
      if (!wasVis) { wasVis = true; if (S.playing && AU.on) music(true, cfg.music) }
      const raw = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; const dt = S.paused ? 0 : raw;
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width), h = Math.round(r.height);
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); S.W = w; S.H = h; S.time += dt; S.raw = raw;
      if (shake > 0) { cx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake = Math.max(0, shake - raw * 45) }
      try { cfg.frame(dt) } catch (err) { console.error(err) }
      if (parts.length) {
        cx.globalCompositeOperation = 'lighter';
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.l -= dt * 1.4; if (p.l <= 0) { parts.splice(i, 1); continue } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2; p.vy *= 1 - dt * 2; cx.globalAlpha = p.l; cx.fillStyle = p.c; cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s) }
        cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'
      }
      if (S.paused) { cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = 'rgba(6,5,11,.62)'; cx.fillRect(0, 0, w, h); txt(cx, 'PAUSED', w / 2, h / 2 - 12, '800 38px ' + FONT, '#fff'); txt(cx, 'Press P or tap to carry on', w / 2, h / 2 + 24, '600 14px ' + FONT, '#cfcbe6') }
    }
    requestAnimationFrame(loop);
    return S
  }

  /* ================= PRO · SHADOW LOCK =================
     Turn a 4D shape in the six planes of 4D until it fits its ghost. Four shapes: tesseract, 16-cell, 5-cell, 24-cell. */
  function mkShape(kind) {
    let V = [], key = 0;
    if (kind === 'Tesseract') { for (let i = 0; i < 16; i++)V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]); key = 15 }
    else if (kind === '16-cell') { for (let i = 0; i < 4; i++)for (const s of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = s; V.push(v) } }
    else if (kind === '5-cell') { const a = 1 / Math.sqrt(5); V = [[1, 1, 1, -a], [1, -1, -1, -a], [-1, 1, -1, -a], [-1, -1, 1, -a], [0, 0, 0, 4 * a]] }
    else { for (let i = 0; i < 4; i++)for (let j = i + 1; j < 4; j++)for (const si of [1, -1]) for (const sj of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = si; v[j] = sj; V.push(v) } }
    const sc = 2 / Math.hypot(...V[0]); V = V.map(v => v.map(x => x * sc));
    let md = 1e9; for (let i = 0; i < V.length; i++)for (let j = i + 1; j < V.length; j++)md = Math.min(md, d4(V[i], V[j]));
    const E = []; for (let i = 0; i < V.length; i++)for (let j = i + 1; j < V.length; j++)if (d4(V[i], V[j]) < md + 1e-6) { let k = 0, b = -1; for (let a = 0; a < 4; a++) { const d = Math.abs(V[i][a] - V[j][a]); if (d > b + 1e-9) { b = d; k = a } } E.push([i, j, k]) }
    return { name: kind, V, E, key }
  }
  const SHAPES = {}; ['Tesseract', '16-cell', '5-cell', '24-cell'].forEach(k => SHAPES[k] = mkShape(k));

  function shadowLock(root) {
    const PL = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], PN = ['XY', 'XZ', 'XW', 'YZ', 'YW', 'ZW'], STEP = Math.PI / 4;
    let sh = SHAPES.Tesseract, M = I4(), T = I4(), idleM = I4(), level = 1, score = 0, lives = 3, moves = 0, limit = 0, par = 1, sel = 0, anim = null, hist = [], clock = 0, state = 'idle';
    let fx = 0, fxText = '', fxCol = '#ffd27a', hint = null, hintsRun = 0, undone = false, lastShape = '';
    const S = shell(root, {
      id: 'shadow', tier: 'pro', name: 'Shadow Lock', title: 'SHADOW LOCK', music: 98, frame, key, start: begin,
      intro: '<p>A 4D shape is locked in the fourth dimension. Its glowing ghost shows the one position that opens the lock. Turn the shape in the six planes of 4D space until every corner sits on the ghost, and the gold corner on the gold ring.</p><p>XW, YW and ZW are the true 4D turns: the shape seems to turn inside out. You start with the tesseract, then the 16-cell, the 5-cell and the 24-cell. Spare moves are few.</p>',
      keys: '<b>1</b>–<b>6</b> or <b>↑</b> <b>↓</b> pick a plane · <b>←</b> <b>→</b> turn · <b>Z</b> undo · <b>H</b> hint · <b>P</b> pause',
      ach: [['first', 'Unlocked', 'Open your first lock'], ['perfect', 'Perfect turn', 'Open a lock in the fewest moves, no undo'], ['cell16', 'Cross-polytope', 'Open a 16-cell lock'], ['cell24', 'Icositetrachoron', 'Open a 24-cell lock'], ['pure', 'Pure mind', 'Reach level 8 with no hints'], ['master', 'Lockmaster', 'Score 6,000 in one run']]
    });
    const groups = PN.map((n, i) => S.group(n, [['↺', () => turn(i, -1), null, 'Turn ' + n + ' back'], ['↻', () => turn(i, 1), null, 'Turn ' + n + ' forward']]));
    S.group('', [['Undo', undo, null, 'Undo (Z)'], ['Hint', useHint, null, 'Hint (H), costs 30 points']]); S.tools();
    S.menu();
    function begin() { level = 1; score = 0; lives = 3; hintsRun = 0; lastShape = 'Tesseract'; fresh(); state = 'play' }
    function shapeFor(l) { return l <= 3 ? 'Tesseract' : l <= 6 ? '16-cell' : l <= 9 ? '5-cell' : l <= 12 ? '24-cell' : ['Tesseract', '16-cell', '5-cell', '24-cell'][rnd(4)] }
    function fresh() {
      sh = SHAPES[shapeFor(level)]; par = Math.min(9, 1 + Math.floor((level - 1) / 2)); let t;
      do {
        t = I4(); let lp = -1, ld = 0;
        for (let k = 0; k < par; k++) { let p, d; do { p = rnd(6); d = R() < .5 ? -1 : 1 } while (p === lp && d === -ld); lp = p; ld = d; t = mul(rot(PL[p][0], PL[p][1], d * STEP), t) }
      } while (fits(I4(), t));
      T = t; M = I4(); moves = 0; limit = par * 2 + 2; hist = []; clock = 0; hint = null; anim = null; undone = false;
      if (sh.name !== lastShape) { lastShape = sh.name; S.toast('<b>New shape: the ' + sh.name + '</b><span>' + ({ '16-cell': '8 corners, made of 16 tetrahedra', '5-cell': 'The simplest 4D shape: 5 corners', '24-cell': '24 corners. It only exists in 4D', Tesseract: '16 corners, made of 8 cubes' })[sh.name] + '</span>') }
    }
    function pts(A) { return sh.V.map(v => apply(A, v)) }
    function fits(A, B) {
      const P = pts(A), Q = pts(B); if (d4(P[sh.key], Q[sh.key]) > 1e-4) return false;
      return P.every(p => Q.some(q => d4(p, q) < 1e-4))
    }
    function gap(A, B) { const P = pts(A), Q = pts(B); let s = 0; for (const p of P) { let m = 1e9; for (const q of Q) m = Math.min(m, d4(p, q)); s += m } return s / P.length + d4(P[sh.key], Q[sh.key]) * .6 }
    function turn(p, d) { if (state !== 'play' || anim || S.paused) return; sel = p; hist.push(M); moves++; anim = { p, d, t: 0 }; S.sfx('turn') }
    function undo() { if (state !== 'play' || anim || !hist.length || S.paused) return; M = hist.pop(); moves++; undone = true; S.sfx('click'); check() }
    function useHint() {
      if (state !== 'play' || anim || S.paused) return; let bp = 0, bd = 1, bv = 1e9;
      for (let p = 0; p < 6; p++)for (const d of [-1, 1]) { const v = gap(mul(rot(PL[p][0], PL[p][1], d * STEP), M), T); if (v < bv - 1e-9) { bv = v; bp = p; bd = d } }
      hint = { p: bp, d: bd, t: 3 }; sel = bp; score = Math.max(0, score - 30); hintsRun++; S.sfx('click')
    }
    function check() {
      if (fits(M, T)) {
        const g = Math.round(100 * par * (1 + Math.floor((level - 1) / 3) * .25) + 25 * Math.max(0, limit - moves) + Math.max(0, Math.round(90 - clock)) * 2);
        score += g; fx = 1; fxText = 'LOCKED  +' + g; fxCol = '#ffd27a'; state = 'won'; S.sfx('lock'); S.shake(6);
        const kp = proj(apply(M, sh.V[sh.key])); S.burst(kp[0], kp[1], '#ffd27a', 40, 260); S.burst(S.W / 2, S.H / 2, '#fff1c9', 30, 200);
        S.ach('first'); if (moves === par && !undone) S.ach('perfect'); if (sh.name === '16-cell') S.ach('cell16'); if (sh.name === '24-cell') S.ach('cell24'); if (score >= 6000) S.ach('master');
        setTimeout(() => { level++; if (level >= 8 && hintsRun === 0) S.ach('pure'); fresh(); state = 'play' }, 1400); return
      }
      if (moves >= limit) {
        lives--; fx = 1; fxCol = '#ff8076'; fxText = lives > 0 ? 'OUT OF MOVES' : 'THE LOCK HOLDS'; state = 'fail'; S.sfx('fail'); S.shake(10);
        setTimeout(() => { if (lives <= 0) { state = 'idle'; S.finish(score, 'LOCK HELD', 'You reached level <b>' + level + '</b> (the ' + sh.name + ').') } else { fresh(); state = 'play' } }, 1500)
      }
    }
    function key(k, down) {
      if (!down) return false; if (state !== 'play') return /^[1-6adzh]$|^Arrow/.test(k);
      if (k >= '1' && k <= '6') { sel = +k - 1; S.sfx('click'); return true }
      if (k === 'ArrowLeft' || k === 'a') { turn(sel, -1); return true }
      if (k === 'ArrowRight' || k === 'd') { turn(sel, 1); return true }
      if (k === 'ArrowUp') { sel = (sel + 5) % 6; return true }
      if (k === 'ArrowDown') { sel = (sel + 1) % 6; return true }
      if (k === 'z' || k === 'Backspace') { undo(); return true }
      if (k === 'h') { useHint(); return true }
      return false
    }
    let view = { yaw: .55, pitch: .38 }, ox = 0, oy = 0, sc = 1;
    function proj(p) {
      const f = 3.2 / (3.2 - p[3] * .85); const x = p[0] * f, y = p[1] * f, z = p[2] * f;
      const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), x2 = x * cy + z * sy, z2 = -x * sy + z * cy;
      const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch), y2 = y * cp - z2 * sp, z3 = y * sp + z2 * cp;
      const g = 7 / (7 - z3); return [ox + x2 * g * sc, oy - y2 * g * sc, z3]
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      if (state === 'play') clock += dt;
      let Md = M;
      if (anim) { anim.t += dt / .26; const e = anim.t >= 1 ? 1 : ease(anim.t); Md = mul(rot(PL[anim.p][0], PL[anim.p][1], anim.d * STEP * e), M); if (anim.t >= 1) { M = Md; anim = null; check() } }
      if (state === 'idle') { idleM = mul(rot(0, 3, dt * .45), mul(rot(1, 2, dt * .25), idleM)); Md = idleM }
      S.bg(state === 'fail' ? '255,80,70' : '255,170,60');
      sc = Math.min(W, H) / 9; view = { yaw: .55 + .1 * Math.sin(t * .35), pitch: .38 + .05 * Math.sin(t * .27) }; ox = W / 2; oy = H / 2 + 14;
      cx.lineCap = 'round';
      if (state !== 'idle') {
        const G = pts(T).map(proj), pulse = .5 + .5 * Math.sin(t * 2.2);
        cx.strokeStyle = 'rgba(200,205,255,' + (.07 + .05 * pulse) + ')'; cx.lineWidth = 11; sh.E.forEach(([i, j]) => line(cx, G[i], G[j]));
        cx.strokeStyle = 'rgba(225,228,255,.34)'; cx.lineWidth = 1.4; cx.setLineDash([5, 6]); cx.lineDashOffset = -t * 12; sh.E.forEach(([i, j]) => line(cx, G[i], G[j])); cx.setLineDash([]);
        cx.strokeStyle = 'rgba(225,228,255,.5)'; cx.lineWidth = 1; G.forEach(g => { cx.beginPath(); cx.arc(g[0], g[1], 5, 0, 7); cx.stroke() });
        cx.strokeStyle = 'rgba(255,210,122,.9)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(G[sh.key][0], G[sh.key][1], 11 + 2 * pulse, 0, 7); cx.stroke()
      }
      const P = pts(Md).map(proj);
      const es = sh.E.map(e => [e, (P[e[0]][2] + P[e[1]][2]) / 2]).sort((a, b) => a[1] - b[1]);
      cx.shadowBlur = 10;
      for (const [[i, j, k], z] of es) { const d = clamp((z + 3) / 6, 0, 1); cx.strokeStyle = AX[k]; cx.shadowColor = AX[k]; cx.globalAlpha = .5 + .5 * d; cx.lineWidth = 1.5 + 1.8 * d; line(cx, P[i], P[j]) }
      cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.shadowColor = '#fff';
      P.forEach((p, i) => { if (i !== sh.key) { cx.beginPath(); cx.arc(p[0], p[1], 2.4, 0, 7); cx.fill() } });
      cx.fillStyle = '#fff6da'; cx.shadowColor = '#ffc94a'; cx.shadowBlur = 22; cx.beginPath(); cx.arc(P[sh.key][0], P[sh.key][1], 7, 0, 7); cx.fill(); cx.shadowBlur = 0;
      ['X', 'Y', 'Z', 'W'].forEach((n, i) => { const x = 18 + i * 40, y = H - 20; cx.strokeStyle = AX[i]; cx.lineWidth = 3; line(cx, [x, y], [x + 16, y]); txt(cx, n, x + 25, y, '700 12px ' + FONT, AX[i]) });
      if (state !== 'idle') {
        const a = PL[sel], bx = Math.max(W / 2, 220); txt(cx, 'Plane', bx - 34, H - 22, '600 13px ' + FONT, '#a9a4c8');
        txt(cx, 'XYZW'[a[0]], bx + 6, H - 22, '800 18px ' + FONT, AX[a[0]]); txt(cx, 'XYZW'[a[1]], bx + 22, H - 22, '800 18px ' + FONT, AX[a[1]]);
        if (a[1] === 3) txt(cx, '4D turn', bx + 64, H - 22, '600 12px ' + FONT, '#ffc94a');
        if (W > 520) txt(cx, 'the ' + sh.name, W - 16, H - 22, '700 13px ' + FONT, '#ffd27a', 'right')
      }
      groups.forEach((g, i) => { g.classList.toggle('sel', i === sel && state !== 'idle'); const hb = hint && hint.p === i ? (hint.d < 0 ? 1 : 2) : 0; g.children[1].classList.toggle('xgHint', hb === 1); g.children[2].classList.toggle('xgHint', hb === 2) });
      if (hint && (hint.t -= dt) <= 0) hint = null;
      if (fx > 0) {
        fx -= dt * .75; const a = clamp(fx, 0, 1);
        cx.strokeStyle = fxCol; cx.globalAlpha = a; cx.lineWidth = 3; cx.beginPath(); cx.arc(ox, oy, (1 - a) * Math.max(W, H) * .6 + 20, 0, 7); cx.stroke();
        txt(cx, fxText, W / 2, H / 2 - 4, '800 ' + Math.round(Math.min(W, H) / 11) + 'px ' + FONT, fxCol); cx.globalAlpha = 1
      }
      const lk = state === 'idle' ? 0 : Math.round(100 * clamp(1 - gap(Md, T) / 2.2, 0, 1));
      S.hud(state === 'idle' ? [] : [['LEVEL', level], ['SCORE', score.toLocaleString()], ['MOVES', moves + ' / ' + limit], ['LOCK', lk + '%'], ['LIVES', '●'.repeat(Math.max(0, lives)) + '○'.repeat(3 - Math.max(0, lives))], ['MODE', S.mode === 'daily' ? 'DAILY' : 'RUN']])
    }
  }

  /* ================= SHARED: the six regular 4D polytopes, built from their true 4D coordinates =================
     Each one is a list of 4D corners, edges and facets (a facet = its outward 4D normal n and offset r: the shape is every
     point q with n·q <= r for all facets). slice() cuts the real 4D shape with the flat 3D space at one W and returns the
     3D faces of that cut: this is exactly what a 3D being would see. Nothing here moves anything in W. */
  const POLY = (() => {
    const PHI = (1 + Math.sqrt(5)) / 2, nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const perms = []; (function pr(a, k) { if (k === 4) { perms.push(a.slice()); return } for (let i = k; i < 4; i++) { [a[k], a[i]] = [a[i], a[k]]; pr(a, k + 1); [a[k], a[i]] = [a[i], a[k]] } })([0, 1, 2, 3], 0);
    const odd = p => { let s = 0; for (let i = 0; i < 4; i++)for (let j = i + 1; j < 4; j++)if (p[i] > p[j]) s++; return s & 1 };
    const signs = v => { let o = [[]]; v.forEach(x => { o = x === 0 ? o.map(a => a.concat(0)) : o.flatMap(a => [a.concat(x), a.concat(-x)]) }); return o };
    const uniq = L => { const m = new Map(); L.forEach(v => m.set(v.map(x => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(5)).join(), v)); return [...m.values()] };
    const allP = v => uniq(perms.flatMap(p => signs(p.map(i => v[i])))), evenP = v => uniq(perms.filter(p => !odd(p)).flatMap(p => signs(p.map(i => v[i]))));
    function edges(V) { let md = 1e9; const n = V.length; for (let i = 0; i < n; i++)for (let j = i + 1; j < n; j++) { const d = d4(V[i], V[j]); if (d < md) md = d } const E = []; for (let i = 0; i < n; i++)for (let j = i + 1; j < n; j++)if (d4(V[i], V[j]) < md * 1.001) E.push([i, j]); return E }
    function build(V, Nr, E) {
      V = V.map(nrm); E = E || edges(V); const key = new Set(E.map(([a, b]) => a * 4096 + b));
      const F = Nr.map(n => { n = nrm(n); let r = -1e9; V.forEach(v => r = Math.max(r, dot(n, v))); const vs = []; V.forEach((v, i) => { if (dot(n, v) > r - 1e-5) vs.push(i) }); const e = []; for (let i = 0; i < vs.length; i++)for (let j = i + 1; j < vs.length; j++)if (key.has(vs[i] * 4096 + vs[j])) e.push([vs[i], vs[j]]); return { n, r, e } });
      return { V, E, F, r: F[0].r }
    }
    const a5 = 1 / Math.sqrt(5), v5 = [[1, 1, 1, -a5], [1, -1, -1, -a5], [-1, 1, -1, -a5], [-1, -1, 1, -a5], [0, 0, 0, 4 * a5]];
    const v8 = signs([1, 1, 1, 1]), v16 = allP([1, 0, 0, 0]), v24 = allP([1, 1, 0, 0]);
    const v600 = uniq(v16.concat(signs([.5, .5, .5, .5]), evenP([PHI / 2, .5, 1 / (2 * PHI), 0])));
    let c600 = null;
    function cells600() {   /* the 600 tetrahedra of the 600-cell; their centres are the 600 corners of the 120-cell */
      if (c600) return c600; const V = v600.map(nrm), E = edges(V), adj = V.map(() => new Set()); E.forEach(([a, b]) => { adj[a].add(b); adj[b].add(a) });
      const C = []; for (const [a, b] of E) for (const c of adj[a]) if (c > b && adj[b].has(c)) for (const d of adj[a]) if (d > c && adj[b].has(d) && adj[c].has(d)) C.push([a, b, c, d]);
      c600 = { E, cen: C.map(q => nrm([0, 1, 2, 3].map(k => q.reduce((s, i) => s + V[i][k], 0)))) }; return c600
    }
    const MK = {
      '5-cell': () => build(v5, v5.map(v => v.map(x => -x))),
      'Tesseract': () => build(v8, v16),
      '16-cell': () => build(v16, v8),
      '24-cell': () => build(v24, v16.concat(signs([.5, .5, .5, .5]))),
      '600-cell': () => { const c = cells600(); return build(v600, c.cen, c.E) },
      '120-cell': () => build(cells600().cen, v600)
    };
    const INFO = { '5-cell': '5 corners, 5 tetrahedra', 'Tesseract': '16 corners, 8 cubes', '16-cell': '8 corners, 16 tetrahedra', '24-cell': '24 corners, 24 octahedra', '600-cell': '120 corners, 600 tetrahedra', '120-cell': '600 corners, 120 dodecahedra' };
    const cache = {}; const get = k => cache[k] || (cache[k] = MK[k]());
    /* a copy of one polytope with a fixed lean into W (planes XW and YW). It is set once and never changes. */
    function inst(name, t1, t2) {
      const P = get(name), c1 = Math.cos(t1 || 0), s1 = Math.sin(t1 || 0), c2 = Math.cos(t2 || 0), s2 = Math.sin(t2 || 0);
      const tw = v => { let [x, y, z, w] = v; const x2 = c1 * x - s1 * w, w2 = s1 * x + c1 * w; const y2 = c2 * y - s2 * w2, w3 = s2 * y + c2 * w2; return [x2, y2, z, w3] };
      const V = P.V.map(tw), N = P.F.map(f => tw(f.n)); let ext = 0; V.forEach(v => ext = Math.max(ext, Math.abs(v[3])));
      return { name, P, V, N, r: P.r, ext }
    }
    /* cut the shape (scaled by s) with the 3D space at local W = h: returns 3D polygons, each with its outward normal */
    function slice(I, h, s) {
      const out = [], hs = h / s;
      for (let f = 0; f < I.P.F.length; f++) {
        const n = I.N[f], nl = Math.hypot(n[0], n[1], n[2]); if (nl < 1e-4) continue;
        const pts = [];
        for (const [a, b] of I.P.F[f].e) { const A = I.V[a], B = I.V[b], wa = A[3] - hs, wb = B[3] - hs; if ((wa < 0) !== (wb < 0)) { const t = wa / (wa - wb); pts.push([(A[0] + (B[0] - A[0]) * t) * s, (A[1] + (B[1] - A[1]) * t) * s, (A[2] + (B[2] - A[2]) * t) * s]) } }
        if (pts.length < 3) continue;
        const nx = n[0] / nl, ny = n[1] / nl, nz = n[2] / nl; let cx = 0, cy = 0, cz = 0; pts.forEach(p => { cx += p[0]; cy += p[1]; cz += p[2] }); cx /= pts.length; cy /= pts.length; cz /= pts.length;
        let ux = pts[0][0] - cx, uy = pts[0][1] - cy, uz = pts[0][2] - cz; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
        const an = pts.map(p => [Math.atan2((p[0] - cx) * vx + (p[1] - cy) * vy + (p[2] - cz) * vz, (p[0] - cx) * ux + (p[1] - cy) * uy + (p[2] - cz) * uz), p]).sort((a, b) => a[0] - b[0]);
        out.push({ n: [nx, ny, nz], p: an.map(a => a[1]), c: [cx, cy, cz] })
      }
      return out
    }
    /* how far a 4D point q (relative to the centre) is outside the shape: below 0 means inside the real 4D solid */
    function sdf(I, s, q) { let m = -1e9; const rs = I.r * s; for (const n of I.N) { const d = n[0] * q[0] + n[1] * q[1] + n[2] * q[2] + n[3] * q[3] - rs; if (d > m) m = d } return m }
    return { get, inst, slice, sdf, INFO, NAMES: ['5-cell', 'Tesseract', '16-cell', '24-cell', '600-cell', '120-cell'] }
  })();
  /* spin a 3D point in the ordinary planes XZ then YZ (never W), and its exact inverse */
  function spin3(p, a) { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(a * .7), sb = Math.sin(a * .7); const x2 = ca * p[0] + sa * p[2], z2 = -sa * p[0] + ca * p[2]; return [x2, cb * p[1] + sb * z2, -sb * p[1] + cb * z2] }
  function unspin3(p, a) { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(a * .7), sb = Math.sin(a * .7); const y = cb * p[1] - sb * p[2], z2 = sb * p[1] + cb * p[2]; return [ca * p[0] - sa * z2, y, sa * p[0] + ca * z2] }
  /* a row of level buttons inside a game's start screen */
  function lvPick(root, tag, n, ref, label) {
    const css = (on, lk) => 'min-width:46px;padding:5px 6px 3px;border-radius:9px;border:1px solid ' + (on ? '#ffd27a' : 'rgba(255,255,255,.18)') + ';background:' + (on ? 'rgba(255,190,80,.24)' : 'rgba(255,255,255,.05)') + ';color:' + (lk ? '#77738f' : '#fff') + ';font:700 14px ' + FONT + ';cursor:' + (lk ? 'default' : 'pointer') + ';line-height:1.1';
    root.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-' + tag + ']'); if (!b || b.disabled) return;
      ref.sel = +b.dataset[tag]; store.set(tag + '-sel', ref.sel); root.querySelectorAll('[data-' + tag + ']').forEach(x => x.style.cssText = css(+x.dataset[tag] === ref.sel, x.disabled)); SFX.click()
    });
    return () => {
      const st = store.get(tag + '-stars', []), u = Math.max(1, store.get(tag + '-unl', 1)); ref.sel = clamp(ref.sel || store.get(tag + '-sel', 1), 1, Math.min(u, n));
      let h = '<div style="margin:10px 0 2px;font:700 12px ' + FONT + ';letter-spacing:.08em;color:#ffd27a">' + label + '</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px">';
      for (let i = 1; i <= n; i++) { const lk = i > u, s = st[i] || 0; h += '<button type="button" data-' + tag + '="' + i + '"' + (lk ? ' disabled title="Clear the level before to open it"' : '') + ' style="' + css(i === ref.sel, lk) + '">' + (lk ? '🔒' : i) + '<small style="display:block;font-size:9px;color:#ffd27a;letter-spacing:1px">' + (lk ? '&nbsp;' : starH(s)) + '</small></button>' }
      return h + '</div>'
    }
  }
  const starH = s => '★'.repeat(s) + '<span style="opacity:.25">' + '★'.repeat(3 - s) + '</span>';
  function saveStars(tag, lv, s, n) { const st = store.get(tag + '-stars', []); if ((st[lv] || 0) < s) { st[lv] = s; store.set(tag + '-stars', st) } if (lv < n && store.get(tag + '-unl', 1) < lv + 1) store.set(tag + '-unl', lv + 1) }
  function starPath(cx, x, y, r, n, ir) { cx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i & 1 ? r * (ir || .45) : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) } cx.closePath() }
  /* the Omani eight-point star: a square and a diamond laid on top of each other */
  function star8(cx, x, y, r) { cx.beginPath(); cx.rect(x - r * .7, y - r * .7, r * 1.4, r * 1.4); cx.moveTo(x, y - r); cx.lineTo(x + r, y); cx.lineTo(x, y + r); cx.lineTo(x - r, y); cx.closePath() }

  /* ================= PRO · W-DRIFT: THE FALAJ LABYRINTH =================
     A real 4D maze (N×N×N×N rooms). You see the one flat slice at your own Z and W. Gold arches are W doors, blue stairs are
     Z doors. 12 fixed levels with keys and locks, dates, frankincense crystals, sand vents and djinn.
     Djinn walk only inside their own slice: nothing but you ever changes its W. */
  function wDrift(root) {
    const LV = 12, FL = [[222, 186, 128], [214, 128, 96], [86, 182, 170], [132, 122, 210], [214, 118, 170]], FN = ['Sand', 'Clay', 'Falaj', 'Dusk', 'Rose'];
    const KC = ['#ff6a5e', '#5cc8ff', '#9dff6a'], KN = ['red', 'blue', 'green'];
    let N = 3, open = null, lockE = new Map(), pos = [0, 0, 0, 0], dp = [0, 0], level = 1, score = 0, lives = 3, state = 'idle', cells = [];
    let dates = [], shards = [], keyl = [], have = [0, 0, 0], exit = [0, 0, 0, 0], got = 0, dGot = 0, dTot = 0, clock = 0, caught = false, djinn = [], vents = [], djT = 0, inv = 0;
    let held = -1, holdT = 0, trans = 0, transTxt = '', transCol = '#fff', msg = '', msgT = 0, bump = 0, red = 0, coach = null, wSteps = 0, steps = 0, opened = 0, cleared = 0, lastStars = 0;
    const id = p => ((p[3] * N + p[2]) * N + p[1]) * N + p[0], inb = p => p.every(v => v >= 0 && v < N);
    const eKey = (p, d) => { const a = id(p), b = id(add(p, d)); return a < b ? a * 8 + d : b * 8 + (d ^ 1) };
    const ref = { sel: store.get('wdl-sel', 1) }; let pick = null;
    const S = shell(root, {
      id: 'wdrift', tier: 'pro', name: 'W-Drift', title: 'W-DRIFT', music: 82, frame, key, start: begin, away: () => { held = -1 },
      get intro() {
        return '<p>An old <b>falaj labyrinth</b> runs through four dimensions, and your lantern lights one flat slice of it. <b style="color:#ffc94a">Gold arches are W doors</b>: step through one to change your own W and walk into another slice. Blue stairs are Z doors.</p>' +
          '<p>Collect the 3 frankincense crystals ✦, then reach the spring. Coloured keys open locked doors, dates give points, sand vents burst, and <b>djinn</b> haunt their own slice. Djinn can never cross W, so a W door is your escape. 12 levels, 3 stars each.</p>' + (pick ? pick() : '')
      },
      keys: '<b>←↑↓→</b> / <b>WASD</b> or swipe: walk (hold to run) · <b>Q</b> <b>E</b> stairs Z− / Z+ · <b>F</b> <b>R</b> W door W− / W+ · <b>P</b> pause',
      ach: [['portal', 'Escape artist', 'Clear your first level'], ['l3', 'Slice walker', 'Reach level 3'], ['ghost', 'Untouchable', 'Clear a level with djinn and never get caught'], ['fast', 'Speed drifter', 'Clear a level in under 25 seconds'], ['l6', 'Deep drifter', 'Reach level 6'], ['king', 'Drift king', 'Score 10,000 in one run'], ['stars3', 'Three stars', 'Get 3 stars on a level'], ['keys', 'Keymaster', 'Open 3 locked doors in one run'], ['dates', 'Date harvest', 'Collect every date on a level'], ['all12', 'Out of the labyrinth', 'Clear level 12']]
    });
    pick = lvPick(root, 'wdl', LV, ref, 'START AT LEVEL');
    const HD = d => [() => press(d), () => release(d)];
    S.group('Walk', [['←', ...HD(1), 'West'], ['↑', ...HD(3), 'North'], ['↓', ...HD(2), 'South'], ['→', ...HD(0), 'East']]);
    S.group('Z stairs', [['Q −', () => mv(5), null, 'Stairs down (Q)'], ['E +', () => mv(4), null, 'Stairs up (E)']]);
    S.group('W door', [['F −', () => mv(7), null, 'W door: W−1 (F)'], ['R +', () => mv(6), null, 'W door: W+1 (R)']]); S.tools();
    S.wHint('4th direction: stand on a gold arch and press <b>R</b> (W+) or <b>F</b> (W−) to step into the next W slice. Only your steps change your W; djinn stay in their own slice.');
    S.swipe(d => { if (state === 'play') mv({ l: 1, r: 0, u: 3, d: 2 }[d]) });
    root.xgState = () => ({ state, w: pos[3], z: pos[2], pos: pos.slice(), N, level, lives, got, open: open ? Array.from(open) : [], shards: shards.map(s => s.slice()), exit: exit.slice(), keys: keyl.map(k => ({ p: k.p.slice(), c: k.c })), have: have.slice(), locks: [...lockE.entries()], djinn: djinn.map(g => g.p.slice()) });
    S.menu();

    function gen() {
      const keepR = R; R = mulberry(seedOf((S.mode === 'daily' ? today() + '/' : '') + 'wdrift/' + level));
      N = level <= 2 ? 3 : level <= 7 ? 4 : 5; const n = N ** 4; open = new Uint8Array(n); lockE = new Map();
      const sn = new Uint8Array(n), st = [[0, 0, 0, 0]]; sn[0] = 1;
      while (st.length) { const c = st[st.length - 1], nb = []; for (let d = 0; d < 8; d++) { const q = add(c, d); if (inb(q) && !sn[id(q)]) nb.push([d, q]) } if (!nb.length) { st.pop(); continue } const [d, q] = nb[rnd(nb.length)]; open[id(c)] |= 1 << d; open[id(q)] |= 1 << (d ^ 1); sn[id(q)] = 1; st.push(q) }
      for (let k = 0, m = Math.floor(n * .06); k < m; k++) { const c = [rnd(N), rnd(N), rnd(N), rnd(N)], d = rnd(4), q = add(c, d); if (inb(q)) { open[id(c)] |= 1 << d; open[id(q)] |= 1 << (d ^ 1) } }
      const bfs = bl => { const dist = new Int16Array(n).fill(-1), par = new Int8Array(n).fill(-1), qu = [[0, 0, 0, 0]]; dist[0] = 0; for (let h = 0; h < qu.length; h++) { const c = qu[h], ic = id(c); for (let d = 0; d < 8; d++)if (open[ic] >> d & 1) { if (bl && bl.has(eKey(c, d))) continue; const q = add(c, d), iq = id(q); if (dist[iq] < 0) { dist[iq] = dist[ic] + 1; par[iq] = d; qu.push(q) } } } return { dist, par, qu } };
      const B0 = bfs(null); cells = B0.qu; exit = cells[cells.length - 1].slice();
      const path = []; { let c = exit.slice(); while (id(c) !== 0) { const d = B0.par[id(c)], pc = add(c, d ^ 1); path.unshift([pc, d]); c = pc } }
      const nL = level >= 10 ? 3 : level >= 6 ? 2 : level >= 3 ? 1 : 0, used = new Set([0, id(exit)]), LL = []; keyl = []; have = [0, 0, 0];
      for (let i = 0; i < nL && path.length > 3; i++) { const [c, d] = path[Math.min(path.length - 1, Math.floor(path.length * (nL === 1 ? .55 : .3 + .5 * i / (nL - 1))))], k = eKey(c, d); if (!lockE.has(k)) { lockE.set(k, LL.length); LL.push(k) } }
      for (let i = 0; i < LL.length; i++) {
        const reg = bfs(new Set(LL.slice(i))).qu.filter(c => !used.has(id(c))), prev = i ? new Set(bfs(new Set(LL.slice(i - 1))).qu.map(id)) : null;
        let pool = prev ? reg.filter(c => !prev.has(id(c))) : reg; if (!pool.length) pool = reg;
        const pk = pool[Math.min(pool.length - 1, Math.floor(pool.length * (.45 + R() * .55)))];
        if (pk) { keyl.push({ p: pk.slice(), c: lockE.get(LL[i]) }); used.add(id(pk)) } else lockE.delete(LL[i])
      }
      shards = []; const far = cells.slice(Math.floor(cells.length * .3)).filter(c => !used.has(id(c)));
      for (let t = 0; t < 80 && shards.length < 3 && far.length; t++) { const i = rnd(far.length), c = far[i]; if (t < 50 && shards.some(s => s[2] === c[2] && s[3] === c[3])) continue; shards.push(c.slice()); used.add(id(c)); far.splice(i, 1) }
      dTot = Math.min(24, Math.round(n * .08)); dates = [];
      for (let t = 0; t < 400 && dates.length < dTot; t++) { const c = cells[1 + rnd(cells.length - 1)]; if (!used.has(id(c))) { dates.push(c.slice()); used.add(id(c)) } } dTot = dates.length;
      djinn = []; const nd = level < 2 ? 0 : Math.min(5, 1 + Math.floor((level - 2) / 2));
      for (let t = 0; t < 400 && djinn.length < nd; t++) { const c = cells[rnd(cells.length)]; if (c.reduce((s, x) => s + x, 0) >= N + 1 && !djinn.some(g => same(g.p, c))) djinn.push({ p: c.slice(), last: -1 }) }
      vents = []; const nv = level < 5 ? 0 : Math.min(8, level - 3);
      for (let t = 0; t < 400 && vents.length < nv; t++) { const c = cells[2 + rnd(cells.length - 2)]; if (!used.has(id(c))) { vents.push({ p: c.slice(), off: R() * 3.2, was: false }); used.add(id(c)) } }
      R = keepR
    }
    function startLevel() { gen(); pos = [0, 0, 0, 0]; dp = [0, 0]; got = 0; dGot = 0; clock = 0; caught = false; inv = 1.5; djT = 0; held = -1; trans = 1.4; transCol = '#ffd27a'; transTxt = 'LEVEL ' + level + '  ·  ' + N + '⁴ = ' + N ** 4 + ' rooms' }
    function begin() {
      level = ref.sel || 1; score = 0; lives = 3; opened = 0; cleared = 0; wSteps = 0; steps = 0; startLevel(); state = 'play';
      const s0 = { t: 0 };
      coach = level === 1 ? S.coach([
        { t: 'Walk with the <b>arrow keys</b> or <b>WASD</b>. On a phone, swipe or use the arrow buttons. Hold to keep walking.', done: () => steps >= 3 },
        { t: 'A <b style="color:#ffc94a">gold arch</b> in a room is a W door. Stand in that room and press <b>R</b> (W+) or <b>F</b> (W−) to step into the next W slice.', done: () => wSteps >= 1 },
        { t: 'Every W slice has its own colour. The <b>4D map</b> shows all the slices: Z goes right, W goes up. The bright one is where you are.', done: () => (s0.t += S.raw) > 6 },
        { t: 'Find the 3 <b>frankincense crystals</b> ✦, then walk into the spring. Faint rings show crystals one door away in Z or W.', done: () => got >= 1 }]) : null
    }
    function say(s, d) { msg = s; msgT = d || 2.4 }
    function scr(x, y) { return [L.gx + (x + .5) * L.cs, L.gy + (y + .5) * L.cs] }
    function press(d) { if (held === d) return; held = d; holdT = .24; mv(d) }
    function release(d) { if (held === d) held = -1 }
    function mv(d) {
      if (state !== 'play' || S.paused) return false;
      if (!(open[id(pos)] >> d & 1)) { bump = .18; S.sfx('bump'); if (d >= 4) say('No ' + (d >= 6 ? 'W door' : 'stairs') + ' here: look for a ' + (d >= 6 ? 'gold arch' : 'blue stair') + ' marked ' + ['', '', '', '', 'Z+', 'Z−', 'W+', 'W−'][d], 1.8); return false }
      const k = eKey(pos, d);
      if (lockE.has(k)) { const c = lockE.get(k); if (!have[c]) { bump = .18; S.sfx('bump'); say('Locked. Find the ' + KN[c] + ' key'); return false } lockE.delete(k); opened++; if (opened >= 3) S.ach('keys'); S.sfx('unlock'); say('Unlocked!', 1.4) }
      pos = add(pos, d); steps++;
      if (d >= 4) { trans = 1; transCol = d >= 6 ? '#ffc94a' : '#58a8ff'; transTxt = (d >= 6 ? 'W ' : 'Z ') + (d % 2 ? '−1' : '+1') + '   ·   ' + FN[pos[3] % 5] + ' slice  w' + pos[3] + ' z' + pos[2]; dp = [pos[0], pos[1]]; S.sfx('phase'); if (d >= 6) wSteps++ } else S.sfx('step');
      const s = scr(pos[0], pos[1]);
      for (let i = dates.length - 1; i >= 0; i--)if (same(dates[i], pos)) { dates.splice(i, 1); dGot++; score += 25; S.sfx('eat'); S.burst(s[0], s[1], '#e0a050', 14, 120); if (!dates.length) { say('Every date collected!'); S.ach('dates') } }
      for (let i = keyl.length - 1; i >= 0; i--)if (same(keyl[i].p, pos)) { const c = keyl[i].c; have[c] = 1; keyl.splice(i, 1); S.sfx('key'); S.burst(s[0], s[1], KC[c], 30, 200); say('You found the ' + KN[c] + ' key') }
      for (let i = shards.length - 1; i >= 0; i--)if (same(shards[i], pos)) { shards.splice(i, 1); got++; S.sfx('pick'); S.burst(s[0], s[1], '#fff1c9', 34, 220); say(got < 3 ? 'Frankincense crystal ' + got + ' of 3' : 'All 3 crystals! The spring is flowing.') }
      if (same(pos, exit)) { if (got >= 3) win(); else say('The spring is dry. Bring 3 crystals (' + got + ' / 3)') }
      touch(); return true
    }
    function farInSlice(g) { let b = g.p, bv = -1; for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const v = Math.abs(x - pos[0]) + Math.abs(y - pos[1]); if (v > bv) { bv = v; b = [x, y, g.p[2], g.p[3]] } } return b.slice() }
    function hurt(why) {
      if (inv > 0 || state !== 'play') return; lives--; inv = 2; caught = true; red = 1; S.sfx('boom'); S.shake(12); const s = scr(pos[0], pos[1]); S.burst(s[0], s[1], '#b48cff', 40, 220);
      if (lives <= 0) { state = 'over'; say(why, 2); setTimeout(() => { state = 'idle'; S.finish(score, 'LOST IN THE LABYRINTH', why + ' on level <b>' + level + '</b>. You cleared <b>' + cleared + '</b> level' + (cleared === 1 ? '' : 's') + '.') }, 1400) }
      else say(why + '  −1 heart', 2)
    }
    function touch() {
      for (const g of djinn) if (same(g.p, pos)) { hurt('A djinn caught you'); g.p = farInSlice(g) }
      for (const v of vents) if (v.act && same(v.p, pos)) hurt('A sand vent burst under you')
    }
    function stepDj(g) {
      const o = open[id(g.p)], opts = []; for (let d = 0; d < 4; d++)if (o >> d & 1 && !lockE.has(eKey(g.p, d))) opts.push(d); if (!opts.length) return;
      let d = -1;
      if (g.p[2] === pos[2] && g.p[3] === pos[3] && Math.random() < Math.min(.9, .55 + level * .03)) {   /* chase inside the slice only */
        const seen = new Map([[g.p[0] + ',' + g.p[1], -1]]), qu = [g.p];
        for (let h = 0; h < qu.length && d < 0; h++) { const c = qu[h], oc = open[id(c)]; for (let k = 0; k < 4; k++)if (oc >> k & 1 && !lockE.has(eKey(c, k))) { const q = add(c, k), kk = q[0] + ',' + q[1]; if (seen.has(kk)) continue; seen.set(kk, h ? seen.get(c[0] + ',' + c[1]) : k); if (q[0] === pos[0] && q[1] === pos[1]) { d = seen.get(kk); break } qu.push(q) } }
      }
      if (d < 0) { const f = opts.filter(x => x !== (g.last ^ 1)); const L2 = f.length ? f : opts; d = L2[Math.floor(Math.random() * L2.length)] }
      g.p = add(g.p, d); g.last = d
    }
    function win() {
      state = 'won'; cleared++;
      const n = N ** 4, par = Math.round(25 + n * .22), allD = dGot >= dTot, fast = clock <= par && !caught, st = 1 + (allD ? 1 : 0) + (fast ? 1 : 0); lastStars = st;
      const b = 500 * level + Math.max(0, Math.round(par - clock)) * 10 + st * 150; score += b;
      saveStars('wdl', level, st, LV); say('Level ' + level + ' cleared  +' + b + '   ' + '★ ' + st + ' / 3', 2.2); S.sfx('level'); S.shake(5);
      const s = scr(pos[0], pos[1]); S.burst(s[0], s[1], '#5ee38a', 60, 300); S.burst(s[0], s[1], '#ffd27a', 40, 240);
      S.ach('portal'); if (clock < 25) S.ach('fast'); if (djinn.length && !caught) S.ach('ghost'); if (st === 3) S.ach('stars3'); if (score >= 10000) S.ach('king');
      S.toast('<b>Level ' + level + ' · ' + starH(st) + '</b><span>' + (allD ? '✓ every date' : '✗ dates ' + dGot + '/' + dTot) + ' · ' + (fast ? '✓ under ' + par + ' s, untouched' : '✗ ' + par + ' s untouched') + '</span>');
      setTimeout(() => {
        if (level >= LV) { S.ach('all12'); state = 'idle'; S.finish(score, 'OUT OF THE LABYRINTH', 'You cleared all <b>12</b> levels of the falaj labyrinth.'); return }
        level++; if (level >= 3) S.ach('l3'); if (level >= 6) S.ach('l6'); startLevel(); state = 'play'
      }, 1900)
    }
    function key(k, down) {
      if (state === 'idle') return false;
      const m = { ArrowLeft: 1, a: 1, ArrowRight: 0, d: 0, ArrowUp: 3, w: 3, ArrowDown: 2, s: 2, q: 5, e: 4, f: 7, r: 6 }[k];
      if (m == null) return false;
      if (m < 4) { if (down) press(m); else release(m) } else if (down) mv(m);
      return true
    }
    /* ---------- drawing ---------- */
    let L = { gx: 0, gy: 0, cs: 1 };
    const fl = (w, k, a) => { const c = FL[w % 5]; return 'rgba(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ',' + (a == null ? 1 : a) + ')' };
    function arch(cx, x, y, s, col, lab, lockC) {
      cx.beginPath(); cx.moveTo(x - s * .5, y + s * .55); cx.lineTo(x - s * .5, y); cx.quadraticCurveTo(x - s * .5, y - s * .55, x, y - s * .8); cx.quadraticCurveTo(x + s * .5, y - s * .55, x + s * .5, y); cx.lineTo(x + s * .5, y + s * .55); cx.closePath();
      cx.fillStyle = 'rgba(40,22,8,.85)'; cx.fill(); cx.strokeStyle = col; cx.lineWidth = Math.max(1.5, s * .14); cx.stroke();
      txt(cx, lab, x, y + s * .08, '800 ' + Math.max(7, Math.round(s * .42)) + 'px ' + FONT, col);
      if (lockC != null) { cx.strokeStyle = KC[lockC]; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(x, y, s * .85, 0, 7); cx.stroke() }
    }
    function stairs(cx, x, y, s, lab, up, lockC) {
      cx.fillStyle = 'rgba(10,26,48,.85)'; cx.fillRect(x - s * .55, y - s * .55, s * 1.1, s * 1.1);
      cx.fillStyle = '#58a8ff'; for (let i = 0; i < 3; i++) { const h = s * .22 * (i + 1); cx.fillRect(x - s * .45 + i * s * .3, (up ? y + s * .45 - h : y - s * .45), s * .27, h) }
      txt(cx, lab, x, y + s * .9, '800 ' + Math.max(7, Math.round(s * .38)) + 'px ' + FONT, '#9fd0ff');
      if (lockC != null) { cx.strokeStyle = KC[lockC]; cx.lineWidth = 2.5; cx.strokeRect(x - s * .7, y - s * .7, s * 1.4, s * 1.4) }
    }
    function keyIcon(cx, x, y, s, col) { cx.strokeStyle = col; cx.fillStyle = col; cx.lineWidth = Math.max(2, s * .22); cx.beginPath(); cx.arc(x - s * .35, y, s * .32, 0, 7); cx.stroke(); line(cx, [x - s * .05, y], [x + s * .65, y]); line(cx, [x + s * .45, y], [x + s * .45, y + s * .3]); line(cx, [x + s * .65, y], [x + s * .65, y + s * .25]) }
    function djinnIcon(cx, X, Y, r, t, al) {
      cx.save(); cx.globalAlpha = al; const g = cx.createRadialGradient(X, Y, 0, X, Y, r * 1.6); g.addColorStop(0, 'rgba(190,150,255,.9)'); g.addColorStop(1, 'rgba(120,80,255,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(X, Y, r * 1.6, 0, 7); cx.fill();
      cx.fillStyle = '#9b7bff'; cx.beginPath(); cx.moveTo(X - r * .8, Y); cx.quadraticCurveTo(X - r * .8, Y - r * 1.1, X, Y - r * 1.1); cx.quadraticCurveTo(X + r * .8, Y - r * 1.1, X + r * .8, Y);
      cx.quadraticCurveTo(X + r * .4, Y + r * .5, X + Math.sin(t * 5) * r * .4, Y + r * 1.2); cx.quadraticCurveTo(X - r * .5, Y + r * .4, X - r * .8, Y); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(X - r * .3, Y - r * .45, r * .17, 0, 7); cx.arc(X + r * .3, Y - r * .45, r * .17, 0, 7); cx.fill(); cx.restore()
    }
    function crystal(cx, X, Y, r, t, al) { cx.save(); cx.globalAlpha = al; cx.translate(X, Y); cx.rotate(Math.sin(t * 1.5) * .25); cx.shadowColor = '#ffe9b0'; cx.shadowBlur = 16; cx.fillStyle = '#fff4d6'; cx.beginPath(); cx.moveTo(0, -r); cx.lineTo(r * .6, -r * .2); cx.lineTo(r * .35, r * .8); cx.lineTo(-r * .35, r * .8); cx.lineTo(-r * .6, -r * .2); cx.closePath(); cx.fill(); cx.shadowBlur = 0; cx.fillStyle = 'rgba(230,170,60,.7)'; cx.beginPath(); cx.moveTo(0, -r); cx.lineTo(r * .6, -r * .2); cx.lineTo(0, r * .1); cx.closePath(); cx.fill(); cx.restore() }
    function drawSlice(cx, gx, gy, gs, z, w, t) {
      const cs = gs / N;
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const X = gx + x * cs, Y = gy + y * cs; cx.fillStyle = fl(w, (x + y) & 1 ? .6 : .52); cx.fillRect(X, Y, cs + .6, cs + .6); cx.fillStyle = fl(w, .68); star8(cx, X + cs / 2, Y + cs / 2, cs * .16); cx.fill() }
      const bs = Math.max(9, cs * .2);
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) {
        const c = [x, y, z, w], o = open[id(c)], X = gx + x * cs, Y = gy + y * cs, lk = d => lockE.has(eKey(c, d)) ? lockE.get(eKey(c, d)) : null;
        if (o & 16) stairs(cx, X + cs * .2, Y + cs * .2, bs, 'Z+', true, lk(4)); if (o & 32) stairs(cx, X + cs * .2, Y + cs * .7, bs, 'Z−', false, lk(5));
        if (o & 64) arch(cx, X + cs * .8, Y + cs * .27, bs * 1.1, '#ffc94a', 'W+', lk(6)); if (o & 128) arch(cx, X + cs * .8, Y + cs * .77, bs * 1.1, '#ffc94a', 'W−', lk(7))
      }
      for (const v of vents) if (v.p[2] === z && v.p[3] === w) {
        const X = gx + (v.p[0] + .5) * cs, Y = gy + (v.p[1] + .5) * cs, ph = (clock + v.off) % 3.2, warn = ph > 2.6;
        cx.strokeStyle = v.act ? '#ffb347' : warn ? 'rgba(255,170,70,' + (.5 + .5 * Math.sin(t * 30)) + ')' : 'rgba(80,50,30,.9)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(X, Y, cs * .2, 0, 7); cx.stroke();
        for (let i = -1; i <= 1; i++)line(cx, [X - cs * .14, Y + i * cs * .07], [X + cs * .14, Y + i * cs * .07]);
        if (v.act) { const g = cx.createRadialGradient(X, Y, 0, X, Y, cs * .48); g.addColorStop(0, 'rgba(255,200,110,.85)'); g.addColorStop(1, 'rgba(255,140,40,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(X, Y, cs * .48, 0, 7); cx.fill() }
      }
      for (const d of dates) if (d[2] === z && d[3] === w) { const X = gx + (d[0] + .5) * cs, Y = gy + (d[1] + .5) * cs; cx.fillStyle = '#7a3e12'; cx.beginPath(); cx.ellipse(X, Y, cs * .07, cs * .11, .5, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,200,140,.6)'; cx.beginPath(); cx.ellipse(X - cs * .02, Y - cs * .04, cs * .02, cs * .04, .5, 0, 7); cx.fill() }
      for (const k of keyl) if (k.p[2] === z && k.p[3] === w) { const X = gx + (k.p[0] + .5) * cs, Y = gy + (k.p[1] + .5) * cs + Math.sin(t * 3) * cs * .03; cx.shadowColor = KC[k.c]; cx.shadowBlur = 14; keyIcon(cx, X, Y, cs * .22, KC[k.c]); cx.shadowBlur = 0 }
      for (const s of shards) { const dz = s[2] - z, dw = s[3] - w, X = gx + (s[0] + .5) * cs, Y = gy + (s[1] + .5) * cs; if (!dz && !dw) crystal(cx, X, Y, cs * .2, t, 1); else if (Math.abs(dz) + Math.abs(dw) === 1) { cx.strokeStyle = 'rgba(255,240,200,.5)'; cx.lineWidth = 1.5; cx.setLineDash([3, 4]); cx.beginPath(); cx.arc(X, Y, cs * .22, 0, 7); cx.stroke(); cx.setLineDash([]); txt(cx, dz ? (dz > 0 ? 'Z+' : 'Z−') : (dw > 0 ? 'W+' : 'W−'), X, Y, '700 ' + Math.max(8, Math.round(cs * .13)) + 'px ' + FONT, 'rgba(255,240,200,.85)') } }
      if (exit[2] === z && exit[3] === w) {
        const X = gx + (exit[0] + .5) * cs, Y = gy + (exit[1] + .5) * cs, ok = got >= 3;
        for (let i = 0; i < 4; i++) { cx.strokeStyle = ok ? 'rgba(110,230,210,' + (.9 - i * .2) + ')' : 'rgba(150,120,90,' + (.7 - i * .15) + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(X, Y, cs * (.1 + i * .07) + (ok ? Math.sin(t * 3 - i) * 2 : 0), t * (ok ? 2 : .3) + i, t * (ok ? 2 : .3) + i + 4.4); cx.stroke() }
        txt(cx, ok ? 'SPRING' : got + '/3', X, Y + cs * .38, '800 ' + Math.max(8, Math.round(cs * .12)) + 'px ' + FONT, ok ? '#8ff5df' : '#d8b890')
      }
      /* walls: sandstone with a shadow and a sunlit top */
      const th = Math.max(3, cs * .13), segs = [];
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const o = open[id([x, y, z, w])], X = gx + x * cs, Y = gy + y * cs; if (x < N - 1 && !(o & 1)) segs.push([X + cs, Y, X + cs, Y + cs]); if (y < N - 1 && !(o & 4)) segs.push([X, Y + cs, X + cs, Y + cs]) }
      cx.lineCap = 'square';
      [[3, 4, th, 'rgba(0,0,0,.35)'], [0, 0, th, '#7a4a28'], [-1, -1, th * .4, '#d39a5e']].forEach(([ox, oy, lw, c]) => { cx.strokeStyle = c; cx.lineWidth = lw; cx.beginPath(); segs.forEach(s => { cx.moveTo(s[0] + ox, s[1] + oy); cx.lineTo(s[2] + ox, s[3] + oy) }); cx.stroke() });
      /* locked passages inside the slice */
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++)for (const d of [0, 2]) { const c = [x, y, z, w]; if (!(open[id(c)] >> d & 1)) continue; const k = eKey(c, d); if (!lockE.has(k)) continue; const X = gx + x * cs, Y = gy + y * cs, col = KC[lockE.get(k)]; cx.strokeStyle = col; cx.lineWidth = th * .8; cx.lineCap = 'butt'; if (d === 0) line(cx, [X + cs, Y + cs * .12], [X + cs, Y + cs * .88]); else line(cx, [X + cs * .12, Y + cs], [X + cs * .88, Y + cs]); cx.fillStyle = '#1a0e05'; cx.beginPath(); cx.arc(d === 0 ? X + cs : X + cs / 2, d === 0 ? Y + cs / 2 : Y + cs, th * .5, 0, 7); cx.fill() }
      cx.lineCap = 'round'
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      if (!open) gen();
      if (state === 'play') {
        clock += dt; if (inv > 0) inv -= dt;
        if (held >= 0 && (holdT -= dt) <= 0) { holdT = .13; mv(held) }
        djT += dt; if (djT >= Math.max(.42, .85 - level * .035)) { djT = 0; djinn.forEach(stepDj); touch() }
        for (const v of vents) { v.act = (clock + v.off) % 3.2 < .9; if (v.act && !v.was && v.p[2] === pos[2] && v.p[3] === pos[3]) { const s = scr(v.p[0], v.p[1]); S.burst(s[0], s[1], '#ffb347', 16, 140); noise(.3, .05, 1200, 300) } v.was = v.act }
        touch(); if (coach) coach.tick()
      }
      if (bump > 0) bump -= dt;
      dp[0] += (pos[0] - dp[0]) * Math.min(1, dt * 14); dp[1] += (pos[1] - dp[1]) * Math.min(1, dt * 14);
      /* night sky over the desert */
      S.bg(red > 0 ? '255,60,80' : '255,190,110'); if (red > 0) red -= dt;
      const top = 62, wide = W > H * 1.15;
      let gs, as, gx, gy, ax, ay;
      if (wide) { gs = Math.max(150, Math.min(H - top - 34, W * .56)); as = Math.max(110, Math.min(W - gs - 80, gs * .78, 320)); gx = (W - gs - 46 - as) / 2; gy = top + Math.max(0, (H - top - 30 - gs) / 2); ax = gx + gs + 46; ay = gy + (gs - as) / 2 }
      else { as = Math.max(96, Math.min(W * .44, (H - top) * .3)); gs = Math.max(140, Math.min(W - 24, H - top - as - 46)); gx = (W - gs) / 2; gy = top; ax = (W - as) / 2; ay = gy + gs + 24 }
      const cs = gs / N, z = pos[2], w = pos[3]; L = { gx, gy, cs };
      cx.save(); let bx = bump > 0 ? Math.sin(bump * 70) * 3 : 0; cx.translate(bx, 0);
      drawSlice(cx, gx, gy, gs, z, w, t);
      /* fort wall around the slice, with crenellations */
      cx.strokeStyle = '#5c341a'; cx.lineWidth = Math.max(5, cs * .16); cx.strokeRect(gx, gy, gs, gs);
      cx.fillStyle = '#8a5530'; const cr = Math.max(6, gs / 16); for (let i = 0; i < gs / cr - .5; i += 2) { cx.fillRect(gx + i * cr, gy - cr * .55, cr, cr * .55); cx.fillRect(gx + i * cr, gy + gs, cr, cr * .45) }
      /* djinn: solid in your slice, faint where they wait one W or Z step away */
      for (const g of djinn) { const dz = g.p[2] - z, dw = g.p[3] - w, X = gx + (g.p[0] + .5) * cs, Y = gy + (g.p[1] + .5) * cs; if (!dz && !dw) djinnIcon(cx, X, Y, cs * .22, t, 1); else if (Math.abs(dz) + Math.abs(dw) === 1) { djinnIcon(cx, X, Y, cs * .18, t, .28); txt(cx, dz ? (dz > 0 ? 'Z+' : 'Z−') : (dw > 0 ? 'W+' : 'W−'), X, Y + cs * .32, '700 ' + Math.max(8, Math.round(cs * .12)) + 'px ' + FONT, 'rgba(200,170,255,.85)') } }
      if (state !== 'idle') {
        const X = gx + (dp[0] + .5) * cs, Y = gy + (dp[1] + .5) * cs, r = cs * .2;
        /* lantern: everything far from you sinks into the night */
        const lg = cx.createRadialGradient(X, Y, cs * .7, X, Y, cs * (level > 6 ? 2.4 : 3.2)); lg.addColorStop(0, 'rgba(8,4,14,0)'); lg.addColorStop(1, 'rgba(8,4,14,' + (level > 6 ? .72 : .55) + ')');
        cx.save(); cx.beginPath(); cx.rect(gx, gy, gs, gs); cx.clip(); cx.fillStyle = lg; cx.fillRect(gx, gy, gs, gs); cx.restore();
        cx.globalAlpha = inv > 0 && state === 'play' ? .45 + .45 * Math.sin(t * 25) : 1;
        const lgl = cx.createRadialGradient(X, Y, 0, X, Y, r * 3); lgl.addColorStop(0, 'rgba(255,210,120,.5)'); lgl.addColorStop(1, 'rgba(255,170,60,0)'); cx.fillStyle = lgl; cx.beginPath(); cx.arc(X, Y, r * 3, 0, 7); cx.fill();
        cx.fillStyle = '#f6f1e6'; cx.beginPath(); cx.arc(X, Y + r * .25, r * .8, 0, 7); cx.fill();   /* white dishdasha */
        cx.fillStyle = '#c98b5a'; cx.beginPath(); cx.arc(X, Y - r * .45, r * .45, 0, 7); cx.fill();
        cx.fillStyle = '#e94f4f'; cx.beginPath(); cx.arc(X, Y - r * .62, r * .47, Math.PI, 0); cx.fill();   /* massar */
        cx.fillStyle = '#ffd27a'; cx.shadowColor = '#ffb347'; cx.shadowBlur = 12; cx.beginPath(); cx.arc(X + r * .85, Y + r * .1, r * .22, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.globalAlpha = 1
      }
      if (trans > 0) {
        cx.globalAlpha = clamp(trans, 0, 1) * .45; cx.fillStyle = transCol; cx.fillRect(gx, gy, gs, gs); cx.globalAlpha = clamp(trans * 1.5, 0, 1);
        cx.font = '800 ' + Math.round(Math.max(13, gs / 17)) + 'px ' + FONT; const tw = cx.measureText(transTxt).width + 28; cx.fillStyle = 'rgba(10,6,18,.8)'; cx.fillRect(gx + gs / 2 - tw / 2, gy + gs / 2 - 20, tw, 40);
        txt(cx, transTxt, gx + gs / 2, gy + gs / 2, '800 ' + Math.round(Math.max(13, gs / 17)) + 'px ' + FONT, '#fff'); cx.globalAlpha = 1; trans -= dt * 1.2
      }
      cx.restore();
      /* the 4D map: every slice of the labyrinth, Z to the right, W upwards */
      const gp = as * .045, ms = (as - gp * (N - 1)) / N, mc = ms / N;
      txt(cx, '4D MAP · ALL ' + N * N + ' SLICES', ax + as / 2, ay - 11, '800 10px ' + FONT, '#e8d2a8');
      for (let zz = 0; zz < N; zz++)for (let ww = 0; ww < N; ww++) {
        const X = ax + zz * (ms + gp), Y = ay + (N - 1 - ww) * (ms + gp), here = zz === z && ww === w;
        cx.fillStyle = fl(ww, here ? .62 : .36); cx.fillRect(X, Y, ms, ms);
        cx.strokeStyle = 'rgba(40,18,6,.9)'; cx.lineWidth = 1; cx.beginPath();
        for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const o = open[id([x, y, zz, ww])]; if (x < N - 1 && !(o & 1)) { cx.moveTo(X + (x + 1) * mc, Y + y * mc); cx.lineTo(X + (x + 1) * mc, Y + (y + 1) * mc) } if (y < N - 1 && !(o & 4)) { cx.moveTo(X + x * mc, Y + (y + 1) * mc); cx.lineTo(X + (x + 1) * mc, Y + (y + 1) * mc) } }
        cx.stroke();
        const dot = (p, col, r) => { cx.fillStyle = col; cx.beginPath(); cx.arc(X + (p[0] + .5) * mc, Y + (p[1] + .5) * mc, Math.max(1.4, mc * r), 0, 7); cx.fill() };
        for (const s of shards) if (s[2] === zz && s[3] === ww) dot(s, '#fff4d6', .22);
        for (const k of keyl) if (k.p[2] === zz && k.p[3] === ww) dot(k.p, KC[k.c], .22);
        for (const g of djinn) if (g.p[2] === zz && g.p[3] === ww) dot(g.p, '#9b7bff', .2);
        if (exit[2] === zz && exit[3] === ww) { cx.strokeStyle = got >= 3 ? '#8ff5df' : '#a08060'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X + (exit[0] + .5) * mc, Y + (exit[1] + .5) * mc, Math.max(2.5, mc * .32), 0, 7); cx.stroke() }
        if (here) { cx.strokeStyle = '#fff'; cx.shadowColor = '#ffd27a'; cx.shadowBlur = 10; cx.lineWidth = 2; cx.strokeRect(X - 1, Y - 1, ms + 2, ms + 2); cx.shadowBlur = 0; if (state !== 'idle') dot(pos, '#ffffff', .26) }
      }
      /* from your room: which neighbouring slices a door leads to */
      if (state !== 'idle') {
        const o = open[id(pos)], X0 = ax + z * (ms + gp) + ms / 2, Y0 = ay + (N - 1 - w) * (ms + gp) + ms / 2;
        [[4, 1, 0, '#58a8ff', 'E'], [5, -1, 0, '#58a8ff', 'Q'], [6, 0, 1, '#ffc94a', 'R'], [7, 0, -1, '#ffc94a', 'F']].forEach(([d, dz, dw, col, k]) => {
          if (!(o >> d & 1)) return; const X1 = X0 + dz * (ms + gp) * .62, Y1 = Y0 - dw * (ms + gp) * .62;
          cx.strokeStyle = col; cx.fillStyle = col; cx.lineWidth = 2.5; line(cx, [X0 + dz * ms * .3, Y0 - dw * ms * .3], [X1, Y1]); tri(cx, X1, Y1, 5, Math.atan2(-dw, dz));
          cx.fillStyle = 'rgba(8,5,14,.85)'; cx.beginPath(); cx.arc(X1 + dz * 9, Y1 - dw * 9, 7, 0, 7); cx.fill(); txt(cx, k, X1 + dz * 9, Y1 - dw * 9, '800 9px ' + FONT, col)
        })
      }
      txt(cx, 'Z →', ax + as / 2, ay + as + 10, '700 10px ' + FONT, '#7fb8ff');
      cx.save(); cx.translate(ax - 10, ay + as / 2); cx.rotate(-Math.PI / 2); txt(cx, 'W →', 0, 0, '700 10px ' + FONT, '#ffc94a'); cx.restore();
      if (wide) { txt(cx, 'You are in the ' + FN[w % 5] + ' slice (W ' + w + ')', ax + as / 2, ay + as + 28, '700 12px ' + FONT, fl(w, 1)); if (have.some(x => x)) { txt(cx, 'Keys:', ax + 8, ay + as + 48, '700 12px ' + FONT, '#e8d2a8', 'left'); have.forEach((h, i) => { if (h) keyIcon(cx, ax + 56 + i * 30, ay + as + 48, 9, KC[i]) }) } }
      if (msgT > 0 && state !== 'idle') { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '700 14px ' + FONT; const mw = cx.measureText(msg).width + 26; cx.fillStyle = 'rgba(12,7,20,.86)'; cx.fillRect(gx + gs / 2 - mw / 2, gy + 10, mw, 28); txt(cx, msg, gx + gs / 2, gy + 24, '700 14px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      const keysH = have.map((h, i) => h ? '<span style="color:' + KC[i] + '">⚿</span>' : '').join('') || '–';
      S.hud(state === 'idle' ? [] : [['LEVEL', level + ' / ' + LV], ['CRYSTALS', got + ' / 3'], ['YOUR W', '▮'.repeat(w + 1) + '▯'.repeat(N - 1 - w) + ' ' + w], ['Z', z], ['KEYS', keysH], ['HEARTS', '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(3 - Math.max(0, lives))], ['DATES', dGot + ' / ' + dTot], ['SCORE', score.toLocaleString()]])
    }
  }

  /* ================= MAX · SLICE DIVER =================
     Dive down an endless tunnel through five zones. The obstacles are the six regular 4D polytopes, cut live at your W:
     what you see is the true 3D slice of each one (POLY.slice). They spin only in ordinary 3D planes and keep a fixed lean
     into W, so their slice changes only when YOU change your W. The tunnel is drawn on the graphics card. */
  const DIVE_FS = `precision highp float;
uniform vec2 uRes;uniform float uZ,uHit,uRoll,uW;uniform vec2 uP;uniform vec3 uBase,uLine,uFog;
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;float cr=cos(uRoll),sr=sin(uRoll);uv=mat2(cr,-sr,sr,cr)*uv;
 vec3 rd=normalize(vec3(uv,1.25));vec3 ro=vec3(uP,0.);
 float sx=rd.x>=0.?1.:-1.,sy=rd.y>=0.?1.:-1.;
 float tx=(3.3-sx*ro.x)/max(abs(rd.x),1e-5),ty=(2.3-sy*ro.y)/max(abs(rd.y),1e-5);
 float t=min(tx,ty);vec3 p=ro+rd*t;bool side=tx<ty;
 vec2 g=side?vec2(p.y,p.z+uZ):vec2(p.x,p.z+uZ);
 vec2 f=fract(g/1.6)-.5;vec2 a=abs(f);
 float sq=max(a.x,a.y),dm=(a.x+a.y)*.7071,st=min(sq,dm);
 float aa=.02+t*.004;
 float ln=1.-smoothstep(0.,aa,abs(st-.27));
 float ln2=1.-smoothstep(0.,aa,abs(st-.15));
 float edge=smoothstep(.5-aa*1.5,.5,sq);
 float band=pow(.5+.5*cos((p.z+uZ)*.2618),24.);
 vec3 col=uBase*(side?1.:.7)*(1.+.25*sin(g.x*.7))+uLine*(ln*.42+ln2*.12+edge*.16)+uLine*band*.4;
 float wv=clamp(uW/3.2,-1.,1.);vec3 wc=wv<0.?vec3(.45,.7,1.):vec3(1.,.8,.35);col=mix(col,col*wc*1.5,abs(wv)*.3);
 col=mix(col,uFog,1.-exp(-t*.085));
 col+=uLine*.12*exp(-dot(uv,uv)*40.);
 col+=uHit*vec3(.8,.05,.12);
 col*=1.-.35*dot(uv,uv);
 gl_FragColor=vec4(pow(max(col,0.),vec3(.4545)),1.);
}`;
  function sliceDiver(root) {
    const ZL = 1400, WMAX = 3.2, GS = 3.4;
    const ZN = [
      { n: 'Muscat Night', base: [.02, .045, .085], line: [.15, .7, 1], fog: [.01, .03, .07], shapes: ['5-cell', 'Tesseract'] },
      { n: 'Wahiba Sands', base: [.09, .055, .02], line: [1, .7, .3], fog: [.09, .05, .02], shapes: ['5-cell', 'Tesseract', '16-cell'] },
      { n: 'Hajar Canyon', base: [.085, .03, .02], line: [1, .38, .22], fog: [.07, .02, .02], shapes: ['Tesseract', '16-cell', '24-cell'] },
      { n: 'Frankincense Nebula', base: [.05, .02, .085], line: [.75, .45, 1], fog: [.04, .015, .07], shapes: ['16-cell', '24-cell', '600-cell'] },
      { n: 'Zero Core', base: [.075, .055, .028], line: [1, .84, .5], fog: [.06, .045, .025], shapes: ['24-cell', '600-cell', '120-cell'] }];
    const BOSS = ['24-cell', '600-cell', '120-cell'];
    const SC = { '5-cell': [255, 120, 95], 'Tesseract': [90, 210, 255], '16-cell': [150, 255, 120], '24-cell': [255, 190, 80], '600-cell': [205, 145, 255], '120-cell': [255, 238, 205] };
    const PWK = { shield: ['+', '#7dff9a', 'Shield +1'], mag: ['M', '#ff8af0', 'Orb magnet · 8 s'], slow: ['⌛', '#7fc8ff', 'Slow time · 6 s'], sight: ['◎', '#ffe08a', 'W-sight · 8 s'] };
    let px = 0, py = 0, vx = 0, vy = 0, W4 = 0, vw = 0, dist = 0, speed = 10, shields = 3, inv = 0, score = 0, orbs = 0, nears = 0, streak = 0, state = 'idle', nextZ = 18, hitFx = 0, zone = 1, msg = '', msgT = 0, phases = 0;
    let lastGate = 0, eff = { mag: 0, slow: 0, sight: 0 }, bossN = 0, seen = new Set(), coach = null, wMoved = 0, steerT = 0, flash = 0, bosses = 0;
    let objs = []; const keys = {}, streaks = []; for (let i = 0; i < 46; i++)streaks.push({ a: Math.random() * 6.283, r: Math.random() });
    let gl = null, prog = null; const U = {};
    const S = shell(root, {
      id: 'diver', tier: 'max', name: 'Slice Diver', title: 'SLICE DIVER', music: 73, frame, key, start: begin, away: () => { for (const k in keys) keys[k] = 0; hum(0) },
      check: () => gl ? '' : 'Slice Diver needs WebGL, and this browser has it switched off.',
      intro: '<p>Dive through five zones, from <b>Muscat Night</b> to the <b>Zero Core</b>. The crystals in your way are the <b>six regular 4D polytopes</b>: the 5-cell, tesseract, 16-cell, 24-cell, 600-cell and 120-cell. You see the true 3D slice of each one at your W.</p><p>Shift your W and every slice grows, shrinks or vanishes. Red <b>phase gates</b> block all W but one window. At the end of each zone a giant <b>guardian</b> fills the tunnel: find the W where its slice is small. Grab power-ups: shield, orb magnet, slow time, W-sight.</p>',
      keys: '<b>←↑↓→</b> or <b>WASD</b> steer · <b>Q</b> <b>E</b> shift W · <b>P</b> pause',
      ach: [['m1k', 'Diver', 'Dive 1,000 metres'], ['m5k', 'Abyss', 'Dive 5,000 metres'], ['phase', 'Ghost', 'Fly through a phase gate'], ['orbs', 'Collector', 'Collect 25 orbs in one dive'], ['near', 'Daredevil', '10 close calls in one dive'], ['legend', 'Legend', 'Score 50,000'], ['boss', 'Guardian slayer', 'Get past a guardian'], ['z3', 'Canyon runner', 'Reach zone 3'], ['z5', 'Zero Core', 'Reach zone 5'], ['six', 'All six', 'Meet all six regular 4D polytopes in one dive']]
    });
    const hold = k => [() => { keys[k] = 1 }, () => { keys[k] = 0 }];
    S.group('Steer', [['←', ...hold('l')], ['↑', ...hold('u')], ['↓', ...hold('d')], ['→', ...hold('r')]]);
    S.group('W', [['Q −', ...hold('wm'), 'Shift W down (Q)'], ['E +', ...hold('wp'), 'Shift W up (E)']]); S.tools();
    S.wHint('4th direction: hold <b>Q</b> / <b>E</b> (or the W buttons) to shift your W. Every crystal shows its true slice at your W, so it grows, shrinks or vanishes. Let go and your W stays.');
    let fpsA = .016, maxF = 0;
    root.xgState = () => ({ state, w: W4, vw, dist, zone, shields, fps: Math.round(1 / fpsA), maxFrame: (() => { const m = maxF; maxF = 0; return Math.round(m * 1000) })(), keys: Object.assign({}, keys), objs: objs.map(o => ({ k: o.k, type: o.I ? o.I.name : o.t || o.k, w: o.w != null ? o.w : o.win, size: o.size, z: o.z - dist, boss: !!o.boss })) });
    root.xgJump = (d, sh) => { if (state !== 'play') return; if (sh) shields = sh; dist = d; nextZ = d + 14; objs = []; zone = 1 + Math.floor(d / ZL); bossN = zone - 1 };   /* test hook: jump to a depth */
    const gc = D.createElement('canvas'); gc.className = 'xgGL'; S.box.insertBefore(gc, S.cv);
    try {
      gl = gc.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }) || gc.getContext('experimental-webgl');
      if (gl) {
        const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s };
        prog = gl.createProgram(); gl.attachShader(prog, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, DIVE_FS)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        ['uRes', 'uZ', 'uHit', 'uRoll', 'uW', 'uP', 'uBase', 'uLine', 'uFog'].forEach(n => U[n] = gl.getUniformLocation(prog, n))
      }
    } catch (e) { console.error(e); gl = null }
    S.menu();
    const zd = () => ZN[(zone - 1) % ZN.length];
    function addPoly(z, name, opt) {
      const big = opt && opt.boss, I = POLY.inst(name, big ? 0 : R() * 1.3, big ? 0 : R() * 1.1);
      if (state === 'play') { seen.add(name); if (seen.size >= 6) S.ach('six') }
      const o = Object.assign({ k: 'poly', z, x: (R() * 2 - 1) * 2.1, y: (R() * 2 - 1) * 1.3, w: (R() * 2 - 1) * 2.4, I, size: .78 + R() * .42 + Math.min(.35, zone * .05), ang: R() * 6, spin: (R() * 2 - 1) * 1.1, minD: 9, min0: 9, done: false, fw: null, faces: [], f0: null }, opt || {});
      objs.push(o); return o
    }
    function spawn(z) {
      const r = R(), Z = zd();
      if (dist > (coach ? 110 : 240) && z - lastGate > 22 && r < Math.min(.13, .06 + dist / 40000)) { lastGate = z; objs.push({ k: 'gate', z, win: (R() * 2 - 1) * 2.4, half: Math.max(.38, .62 - zone * .04), done: false }); return }
      if (r < .4) { const w = (R() * 2 - 1) * 2.4, x = (R() * 2 - 1) * 2.2, y = (R() * 2 - 1) * 1.4, n = R() < .45 ? 3 : 1; for (let i = 0; i < n; i++)objs.push({ k: 'orb', z: z + i * 2.6, x, y, w, r: .42 }); return }
      if (r < .46 && !objs.some(o => o.k === 'pow')) { const ks = Object.keys(PWK); objs.push({ k: 'pow', z, x: (R() * 2 - 1) * 2, y: (R() * 2 - 1) * 1.2, w: (R() * 2 - 1) * 2.2, r: .48, t: ks[rnd(ks.length)] }); return }
      addPoly(z, Z.shapes[rnd(Z.shapes.length)])
    }
    function spawnBoss(z) {
      const name = BOSS[(zone - 1) % BOSS.length];
      addPoly(z, name, { boss: true, x: 0, y: 0, w: 0, size: 3.8, spin: .22, ang: 0 });
      objs.push({ k: 'gate', z: z + 16, win: (R() < .5 ? -1 : 1) * (1 + R() * 1.4), half: .5, done: false });
      objs.push({ k: 'gate', z: z + 28, win: (R() * 2 - 1) * 2.2, half: .5, done: false });
      if (state === 'play') { S.toast('<b>⚠ Guardian ahead: the ' + name + '</b><span>It fills the tunnel. Shift your W to where its slice is small.</span>'); S.sfx('warn') }
    }
    function reset() { px = py = vx = vy = W4 = vw = 0; dist = 0; speed = 10; shields = 3; inv = 0; score = 0; orbs = 0; nears = 0; streak = 0; phases = 0; nextZ = 18; lastGate = 0; zone = 1; bossN = 0; bosses = 0; eff = { mag: 0, slow: 0, sight: 0 }; objs = []; seen = new Set() }
    function begin() {
      reset(); state = 'play'; wMoved = 0; steerT = 0; say('Zone 1: ' + ZN[0].n, 2.5); setTimeout(() => { try { POLY.get('600-cell'); POLY.get('120-cell') } catch (e) { } }, 600);
      const s0 = { a: 0, b: 0 };
      coach = S.coach([
        { t: 'Steer with the <b>arrow keys</b> or <b>WASD</b> (on a phone: the Steer buttons). Crystals hurt your shield.', done: () => steerT > 1 },
        { t: 'Hold <b>E</b> or <b>Q</b> to shift your <b style="color:#ffc94a">W</b>. Watch a crystal: its 3D slice grows, shrinks and vanishes. The gauge on the right shows your W.', done: () => wMoved > 1.5 },
        { t: 'A red <b>phase gate</b> blocks every W except its <b style="color:#7dff9a">green window</b> on the gauge. Match it and fly through.', done: () => phases >= 1 || (s0.a += S.raw) > 16 },
        { t: 'Gold orbs give points. Coloured orbs are power-ups. Each orb exists only near one W: match it to grab it.', done: () => (s0.b += S.raw) > 6 }])
    }
    function say(s, d) { msg = s; msgT = d || 1.8 }
    function key(k, down) {
      const m = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', q: 'wm', e: 'wp' }[k];
      if (!m) return false; keys[m] = down ? 1 : 0; return true
    }
    function hit(why) {
      if (inv > 0) return false; shields--; inv = 1.4; hitFx = 1; streak = 0; S.sfx('boom'); S.shake(16);
      if (shields <= 0) { state = 'dead'; hum(0); setTimeout(() => { state = 'idle'; S.finish(score, 'HULL BREACH', 'You dove <b>' + Math.round(dist).toLocaleString() + ' m</b> into zone <b>' + zone + '</b> (' + esc(zd().n) + '), collected <b>' + orbs + '</b> orbs and flew through <b>' + phases + '</b> phase gates.') }, 1300) }
      else say((why || 'Shield hit!') + '  ' + shields + ' left', 1.4);
      return true
    }
    function power(t) {
      S.sfx('power'); say(PWK[t][2], 1.6); flash = .4;
      if (t === 'shield') shields = Math.min(5, shields + 1); else eff[t] = t === 'slow' ? 6 : 8
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time, live = state === 'play';
      const ax = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), ay = (keys.u ? 1 : 0) - (keys.d ? 1 : 0), aw = (keys.wp ? 1 : 0) - (keys.wm ? 1 : 0); fpsA += ((S.raw || .016) - fpsA) * .05; maxF = Math.max(maxF, S.raw || 0);
      if (live) {
        vx += (ax * 9 - vx * 4) * dt; vy += (ay * 9 - vy * 4) * dt; vw += (aw * 6 - vw * (aw ? 5 : 16)) * dt; if (!aw && Math.abs(vw) < .02) vw = 0;   /* let go of Q/E and your W settles at once */
        const ow = W4; px = clamp(px + vx * dt, -2.85, 2.85); py = clamp(py + vy * dt, -1.85, 1.85); W4 = clamp(W4 + vw * dt, -WMAX, WMAX); wMoved += Math.abs(W4 - ow); if (ax || ay) steerT += dt;
        for (const k in eff) if (eff[k] > 0) eff[k] = Math.max(0, eff[k] - dt);
        speed = Math.min(30, 10 + dist / 160) * (eff.slow > 0 ? .55 : 1); dist += speed * dt; score += speed * dt * (1 + Math.floor(streak / 5) * .5);
        if (dt > 0) hum(.22 + speed / 60);
        if (dist > zone * ZL) {
          zone++; const Z = zd(); S.sfx('level'); flash = .7; say('Zone ' + zone + ': ' + Z.n, 2.6);
          const nw = Z.shapes.filter(s => !seen.has(s)); S.toast('<b>Zone ' + zone + ': ' + Z.n + '</b><span>' + (nw.length ? 'New: the ' + nw.join(' and the ') + ' (' + nw.map(s => POLY.INFO[s]).join('; ') + ')' : 'Faster, with more gates') + '</span>');
          if (zone >= 3) S.ach('z3'); if (zone >= 5) S.ach('z5')
        }
        if (dist >= 1000) S.ach('m1k'); if (dist >= 5000) S.ach('m5k'); if (score >= 50000) S.ach('legend')
      } else if (state === 'idle') { dist += 6 * dt; px = Math.sin(t * .4) * 1.2; py = Math.sin(t * .3) * .6; vw = 0; vx = 0 }   /* the menu fly-by never moves W */
      while (nextZ < dist + 52) {
        if (live && nextZ > zone * ZL - 220 && bossN < zone) { bossN = zone; spawnBoss(zone * ZL - 170); nextZ = zone * ZL - 170 + 40; continue }
        spawn(nextZ); if (R() < .35 + Math.min(.3, dist / 8000)) spawn(nextZ + 1.5); nextZ += Math.max(3.8, 6.4 - dist / 900) * (.8 + R() * .5)
      }
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]; if (o.k === 'poly') o.ang += o.spin * dt;
        const zr = o.z - dist; if (zr < -5) { objs.splice(i, 1); continue }
        if (!live) continue;
        if (o.k === 'poly') {
          const reach = o.size * 1.05 + .2;
          if (Math.abs(zr) < reach) {
            const q = [px - o.x, py - o.y, -zr];
            if (Math.hypot(...q) < reach) {
              const u = unspin3(q, o.ang), d = POLY.sdf(o.I, o.size, [u[0], u[1], u[2], W4 - o.w]), d0 = POLY.sdf(o.I, o.size, [u[0], u[1], u[2], 0]);
              o.minD = Math.min(o.minD, d); o.min0 = Math.min(o.min0, d0);
              if (d < .1 && !o.done) { o.done = true; o.hit = true; hit(o.boss ? 'The guardian hit you!' : 'Hit a ' + o.I.name + '!') }
            }
          }
          if (!o.done && zr < -reach) {
            o.done = true;
            if (o.boss) { bosses++; score += 1000; S.sfx('lock'); flash = .6; say('GUARDIAN PASSED  +1000', 2.2); S.ach('boss'); S.burst(W / 2, H / 2, '#ffd27a', 50, 320) }
            else if (o.min0 < .1) { streak++; score += 150; S.sfx('phase'); say('Phased through the ' + o.I.name + '  +150') }
            else if (o.minD < .55) { nears++; streak++; score += 50; S.sfx('near'); say('Close call  +50'); if (nears >= 10) S.ach('near') }
          }
        } else if (o.k === 'gate') {
          if (!o.done && zr <= 0) { o.done = true; if (Math.abs(W4 - o.win) < o.half) { phases++; streak++; score += 250; S.sfx('gate'); say('PHASE GATE  +250'); S.ach('phase'); S.burst(W / 2, H / 2, '#7dff9a', 30, 300) } else hit('Hit a phase gate!') }
        } else {
          if (eff.mag > 0 && o.k === 'orb' && zr > 0 && zr < 16 && Math.abs(o.w - W4) < .5) { o.x += (px - o.x) * Math.min(1, dt * 4); o.y += (py - o.y) * Math.min(1, dt * 4) }   /* pulls in X and Y only: never in W */
          if (Math.abs(zr) < 1 && Math.hypot(o.x - px, o.y - py, zr, o.w - W4) < (o.k === 'pow' ? .72 : .62)) {
            objs.splice(i, 1);
            if (o.k === 'orb') { orbs++; streak++; const g = Math.round(100 * (1 + Math.floor(streak / 5) * .5)); score += g; S.sfx('orb'); S.burst(W / 2, H / 2, '#ffd27a', 22, 240); say('Orb  +' + g); if (orbs >= 25) S.ach('orbs') }
            else power(o.t)
          }
        }
      }
      if (live && coach) coach.tick();
      if (inv > 0) inv -= dt; if (hitFx > 0) hitFx -= dt * 2.2;
      const Z = zd(), roll = -vx * .035;
      if (gl) {
        const r = gc.getBoundingClientRect(), dpr = Math.min(1.5, devicePixelRatio || 1), gw = Math.max(64, Math.round(r.width * dpr)), gh = Math.max(48, Math.round(r.height * dpr));
        if (gc.width !== gw || gc.height !== gh) { gc.width = gw; gc.height = gh }
        gl.viewport(0, 0, gw, gh); const shk = S.shakeNow() * .004;
        gl.uniform2f(U.uRes, gw, gh); gl.uniform1f(U.uZ, dist); gl.uniform1f(U.uHit, Math.max(0, hitFx) * .6); gl.uniform1f(U.uW, W4); gl.uniform1f(U.uRoll, roll + (Math.random() - .5) * shk);
        gl.uniform2f(U.uP, px + (Math.random() - .5) * shk, py + (Math.random() - .5) * shk); gl.uniform3fv(U.uBase, Z.base); gl.uniform3fv(U.uLine, Z.line); gl.uniform3fv(U.uFog, Z.fog);
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      cx.clearRect(-30, -30, W + 60, H + 60);
      if (!gl) { cx.fillStyle = '#06050b'; cx.fillRect(0, 0, W, H); txt(cx, 'WebGL is switched off in this browser', W / 2, H / 2, '700 16px ' + FONT, '#ff8076') }
      const cr = Math.cos(roll), sr = Math.sin(roll), FOC = 1.25 * H;
      const P3 = (x, y, z) => { if (z < .3) return null; const u = (x - px) / z, v = (y - py) / z; return [W / 2 + (u * cr - v * sr) * FOC, H / 2 - (u * sr + v * cr) * FOC] };
      /* speed lines */
      const lc = 'rgba(' + Z.line.map(c => Math.round(c * 255)).join(',') + ',';
      cx.lineWidth = 1.5;
      for (const s of streaks) { s.r += dt * (speed / 18) * (s.r + .08); if (s.r > 1.25) { s.r = .05 + Math.random() * .1; s.a = Math.random() * 6.283 } const R1 = s.r * Math.max(W, H) * .62, R2 = R1 * (1 + speed / 130); cx.strokeStyle = lc + (clamp((s.r - .15) * .5, 0, .35)) + ')'; line(cx, [W / 2 + Math.cos(s.a) * R1, H / 2 + Math.sin(s.a) * R1], [W / 2 + Math.cos(s.a) * R2, H / 2 + Math.sin(s.a) * R2]) }
      const LGT = [.45, .75, -.5], ll = Math.hypot(...LGT); LGT[0] /= ll; LGT[1] /= ll; LGT[2] /= ll;
      const vis = objs.filter(o => { const zr = o.z - dist; return zr > .3 && zr < 62 }).sort((a, b) => b.z - a.z);
      let danger = false;
      for (const o of vis) {
        const zr = o.z - dist, fade = clamp((62 - zr) / 14, 0, 1);
        if (o.k === 'poly') {
          if (o.fw !== W4) { o.faces = POLY.slice(o.I, W4 - o.w, o.size); o.fw = W4 }
          const col = SC[o.I.name], tint = clamp((W4 - o.w) / 2, -1, 1);
          let dg = false; if (live && zr < 26 && !o.done) { const u = unspin3([px - o.x, py - o.y, 0], o.ang); dg = POLY.sdf(o.I, o.size, [u[0], u[1], u[2], W4 - o.w]) < .12; if (dg) danger = true }
          if (eff.sight > 0) {   /* W-sight: the dashed outline of the slice through the shape's own centre */
            if (!o.f0) o.f0 = POLY.slice(o.I, 0, o.size);
            cx.strokeStyle = 'rgba(255,224,138,' + .45 * fade + ')'; cx.lineWidth = 1; cx.setLineDash([3, 4]);
            for (const f of o.f0) { cx.beginPath(); let ok = true; f.p.forEach((q, i) => { const r = spin3(q, o.ang), s = P3(o.x + r[0], o.y + r[1], zr + r[2]); if (!s) { ok = false; return } i ? cx.lineTo(s[0], s[1]) : cx.moveTo(s[0], s[1]) }); if (ok) { cx.closePath(); cx.stroke() } }
            cx.setLineDash([])
          }
          for (const f of o.faces) {
            const n = spin3(f.n, o.ang), c = spin3(f.c, o.ang), wc = [o.x + c[0], o.y + c[1], zr + c[2]];
            if (n[0] * (px - wc[0]) + n[1] * (py - wc[1]) + n[2] * (0 - wc[2]) <= 0) continue;
            const pts = []; let ok = true; for (const q of f.p) { const r = spin3(q, o.ang), s = P3(o.x + r[0], o.y + r[1], zr + r[2]); if (!s) { ok = false; break } pts.push(s) } if (!ok) continue;
            const b = .42 + .7 * Math.max(0, n[0] * LGT[0] + n[1] * LGT[1] + n[2] * LGT[2]) + .4 * Math.pow(1 - Math.abs(n[2]), 2);
            const cc = col.map((v, i) => Math.round(clamp(v * b * (1 + (tint > 0 ? [.15, .05, -.2][i] : [-.15, 0, .2][i]) * Math.abs(tint)), 0, 255)));
            cx.beginPath(); pts.forEach((s, i) => i ? cx.lineTo(s[0], s[1]) : cx.moveTo(s[0], s[1])); cx.closePath();
            cx.globalAlpha = fade * (o.boss ? .8 : .9); cx.fillStyle = 'rgb(' + cc.join(',') + ')'; cx.fill();
            cx.globalAlpha = fade; cx.strokeStyle = dg ? 'rgba(255,90,90,' + (.6 + .4 * Math.sin(t * 20)) + ')' : 'rgba(255,255,255,.5)'; cx.lineWidth = dg ? 2 : 1; cx.stroke()
          }
          cx.globalAlpha = 1;
          if (o.boss && zr < 50) { const s = P3(o.x, o.y + o.size * .9, zr); if (s) txt(cx, 'GUARDIAN · the ' + o.I.name + (o.faces.length ? '' : ' (not in your slice)'), s[0], Math.max(70, s[1] - 14), '800 13px ' + FONT, '#ffd27a') }
        } else if (o.k === 'gate') {
          const c = [P3(-3.3, 2.3, zr), P3(3.3, 2.3, zr), P3(3.3, -2.3, zr), P3(-3.3, -2.3, zr)]; if (c.some(x => !x)) continue;
          const open = Math.abs(W4 - o.win) < o.half;
          cx.beginPath(); c.forEach((s, i) => i ? cx.lineTo(s[0], s[1]) : cx.moveTo(s[0], s[1])); cx.closePath();
          if (!open) {
            cx.globalAlpha = fade; cx.fillStyle = 'rgba(255,50,80,.26)'; cx.fill(); cx.strokeStyle = '#ff4d6a'; cx.lineWidth = 3; cx.stroke();
            const gw = c[1][0] - c[0][0], gh = c[3][1] - c[0][1]; cx.strokeStyle = 'rgba(255,140,150,.35)'; cx.lineWidth = 1;   /* a mashrabiya lattice */
            for (let gy = 1; gy < 4; gy++)for (let gx = 1; gx < 6; gx++) { star8(cx, c[0][0] + gw * gx / 6, c[0][1] + gh * gy / 4, Math.min(gw / 14, gh / 9)); cx.stroke() }
            txt(cx, 'WINDOW AT W ' + (o.win >= 0 ? '+' : '−') + Math.abs(o.win).toFixed(1), (c[0][0] + c[1][0]) / 2, c[0][1] + gh * .5, '800 ' + Math.round(clamp(gw / 16, 10, 22)) + 'px ' + FONT, '#ffd0d6')
          } else { cx.globalAlpha = fade; cx.strokeStyle = '#7dff9a'; cx.lineWidth = 3; cx.setLineDash([10, 8]); cx.stroke(); cx.setLineDash([]); txt(cx, 'OPEN', (c[0][0] + c[1][0]) / 2, c[0][1] + 16, '800 13px ' + FONT, '#7dff9a') }
          cx.globalAlpha = 1
        } else {
          const dw = o.w - W4, rs = Math.sqrt(Math.max(0, o.r * o.r - dw * dw)), s = P3(o.x, o.y, zr); if (!s) continue;
          const col = o.k === 'orb' ? '#ffd27a' : PWK[o.t][1], pr = FOC / zr;
          if (rs > 0) { const rr = Math.max(2, rs * pr), g = cx.createRadialGradient(s[0], s[1], 0, s[0], s[1], rr * 1.8); g.addColorStop(0, '#fff'); g.addColorStop(.35, col); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.globalAlpha = fade; cx.fillStyle = g; cx.beginPath(); cx.arc(s[0], s[1], rr * 1.8, 0, 7); cx.fill(); if (o.k === 'pow') txt(cx, PWK[o.t][0], s[0], s[1], '800 ' + Math.round(clamp(rr, 9, 30)) + 'px ' + FONT, '#141022') }
          else if (zr < 30) { cx.globalAlpha = .45 * fade; cx.strokeStyle = col; cx.setLineDash([3, 4]); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(s[0], s[1], Math.max(3, o.r * pr), 0, 7); cx.stroke(); cx.setLineDash([]); txt(cx, 'W' + (dw > 0 ? '+' : '−') + Math.abs(dw).toFixed(1), s[0], s[1] - o.r * pr - 8, '700 10px ' + FONT, col) }
          cx.globalAlpha = 1
        }
      }
      if (state !== 'idle') {
        const c = danger ? '#ff5a5a' : wCol(W4 / WMAX); cx.strokeStyle = c; cx.lineWidth = 2; cx.globalAlpha = inv > 0 ? .4 + .4 * Math.sin(t * 30) : .9;
        cx.beginPath(); cx.arc(W / 2, H / 2, 16, 0, 7); cx.stroke(); [0, 1, 2, 3].forEach(k => { const a = k * 1.5708; line(cx, [W / 2 + Math.cos(a) * 20, H / 2 + Math.sin(a) * 20], [W / 2 + Math.cos(a) * 27, H / 2 + Math.sin(a) * 27]) });
        cx.beginPath(); cx.arc(W / 2, H / 2, 2, 0, 7); cx.fillStyle = c; cx.fill(); cx.globalAlpha = 1;
        if (danger && live) txt(cx, 'COLLISION COURSE: steer or shift W', W / 2, H / 2 + 44, '800 13px ' + FONT, '#ff8a8a')
      }
      if (flash > 0) { flash -= dt; cx.fillStyle = 'rgba(255,245,220,' + flash * .3 + ')'; cx.fillRect(0, 0, W, H) }
      /* the W gauge: what blocks which W ahead of you */
      const gh2 = Math.min(H * .56, 300), gy0 = H / 2 - gh2 / 2 + 16, gx0 = W - 52, Yw = w => gy0 + gh2 / 2 - clamp(w / GS, -1, 1) * gh2 / 2;
      cx.fillStyle = 'rgba(6,5,11,.6)'; cx.fillRect(gx0 - 28, gy0 - 30, 66, gh2 + 54);
      txt(cx, 'W', gx0 + 5, gy0 - 16, '800 13px ' + FONT, '#ffc94a');
      for (const o of objs) {
        const zr = o.z - dist; if (zr < 0 || zr > 34) continue; const a = clamp(1 - zr / 34, .15, 1);
        if (o.k === 'gate') { cx.fillStyle = 'rgba(255,50,80,' + a * .7 + ')'; cx.fillRect(gx0 - 10, gy0, 30, gh2); cx.fillStyle = 'rgba(125,255,154,' + a + ')'; const y1 = Yw(o.win + o.half), y2 = Yw(o.win - o.half); cx.fillRect(gx0 - 12, y1, 34, y2 - y1) }
        else if (o.k === 'poly') { const e = o.I.ext * o.size, y1 = Yw(o.w + e), y2 = Yw(o.w - e); cx.fillStyle = o.boss ? 'rgba(255,210,120,' + a * .7 + ')' : 'rgba(' + SC[o.I.name].join(',') + ',' + a * .55 + ')'; cx.fillRect(o.boss ? gx0 - 6 : gx0 - 1, y1, o.boss ? 22 : 12, Math.max(2, y2 - y1)) }
        else { cx.fillStyle = o.k === 'orb' ? 'rgba(255,210,90,' + a + ')' : PWK[o.t][1]; cx.beginPath(); cx.arc(gx0 + 18, Yw(o.w), 4, 0, 7); cx.fill() }
      }
      cx.strokeStyle = 'rgba(255,255,255,.3)'; cx.lineWidth = 1; cx.strokeRect(gx0 - 10, gy0, 30, gh2); cx.fillStyle = 'rgba(255,255,255,.3)'; cx.fillRect(gx0 - 10, Yw(0), 30, 1);
      cx.fillStyle = wCol(W4 / WMAX); tri(cx, gx0 - 18, Yw(W4), 7, 0); cx.fillRect(gx0 - 10, Yw(W4) - 1, 30, 2);
      txt(cx, (W4 >= 0 ? '+' : '−') + Math.abs(W4).toFixed(1), gx0 + 5, gy0 + gh2 + 12, '700 11px ' + FONT, '#fff');
      /* zone progress */
      if (state !== 'idle') { const zw = Math.min(260, W * .4), zx = W / 2 - zw / 2, zy = H - 16, f = clamp((dist - (zone - 1) * ZL) / ZL, 0, 1); cx.fillStyle = 'rgba(255,255,255,.12)'; cx.fillRect(zx, zy, zw, 5); cx.fillStyle = lc + '.9)'; cx.fillRect(zx, zy, zw * f, 5); txt(cx, 'ZONE ' + zone + ' · ' + Z.n.toUpperCase() + ' → GUARDIAN', W / 2, zy - 9, '700 10px ' + FONT, lc + '.95)') }
      if (msgT > 0 && state !== 'idle') { msgT -= dt; cx.globalAlpha = clamp(msgT * 1.5, 0, 1); txt(cx, msg, W / 2, H * .28, '800 ' + Math.round(clamp(W / 30, 14, 22)) + 'px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      const effs = Object.keys(eff).filter(k => eff[k] > 0).map(k => '<span style="color:' + PWK[k][1] + '">' + PWK[k][0] + ' ' + Math.ceil(eff[k]) + '</span>').join(' ') || '–';
      S.hud(state === 'idle' ? [] : [['DEPTH', Math.round(dist).toLocaleString() + ' m'], ['ZONE', zone], ['YOUR W', (W4 >= 0 ? '+' : '−') + Math.abs(W4).toFixed(2)], ['SCORE', Math.round(score).toLocaleString()], ['SHIELDS', '◆'.repeat(clamp(shields, 0, 5)) + '◇'.repeat(Math.max(0, 3 - shields))], ['POWER', effs], ['COMBO', '×' + (1 + Math.floor(streak / 5) * .5).toFixed(1)]])
    }
  }

  /* ================= MAX · ORBIT ZERO =================
     Real 4D gravity: it weakens with the cube of the distance, so no orbit is stable. 10 missions, then deep space.
     Asteroids are true 4D polytopes (you see their 3D slice at your W); they circle the star at a fixed W of their own.
     Only you move through W: thrusting with Q / E, or coasting on the W speed you gave yourself. */
  function orbitZero(root) {
    const R0 = 3, CRASH = .32, LOST = 14, THR = .026, SPEED = 7, CATCH = .5, NM = 10;
    const MIS = [
      { n: 'First orbit', d: 'Touch 3 beacons. They all sit in your plane.', b: 3 },
      { n: 'Rising plane', d: 'Beacons rise off in Z. Thrust in Z with A and D.', b: 4, z: 1 },
      { n: 'Into W', d: 'Beacons hide in W. Match the W gauge with Q and E.', b: 4, z: 1, w: 1 },
      { n: 'Fuel run', d: 'Low fuel. Grab the green fuel cells on the way.', b: 4, z: 1, w: 1, fuel: 55, cells: 3 },
      { n: 'Rocks of four', d: 'Tumbling 4D asteroids. You see only their slice at your W.', b: 4, z: 1, w: 1, ast: 3 },
      { n: 'Hidden mines', d: 'Dark-matter mines wait off in W.', b: 5, z: 1, w: 1, mines: 3, cells: 1 },
      { n: 'W-gates', d: 'Fly through each golden arch at its exact W.', b: 2, gates: 3, z: 1, w: 1, cells: 1 },
      { n: 'The belt', d: 'A belt of 4D asteroids circles the star.', b: 4, z: 1, w: 1, ast: 7, cells: 2 },
      { n: 'Deep field', d: 'Far beacons and little fuel.', b: 5, z: 1, w: 1, far: 1, fuel: 70, cells: 3, mines: 2 },
      { n: 'Zero point', d: 'Everything at once.', b: 5, z: 1, w: 1, ast: 5, mines: 3, gates: 2, cells: 2 }];
    const misDef = lv => lv <= NM ? MIS[lv - 1] : { n: 'Deep space ' + (lv - NM), d: 'Endless missions. Each one is harder.', b: 5 + Math.min(3, (lv - NM) >> 1), z: 1, w: 1, ast: 4 + Math.min(6, lv - NM), mines: 2 + Math.min(4, (lv - NM) >> 1), gates: 1 + ((lv - NM) % 3), cells: 2, fuel: 85, far: (lv - NM) % 2 };
    let p = [R0, 0, 0, 0], v = [0, 1 / R0, 0, 0], fuel = 100, level = 1, score = 0, lives = 3, bea = [], gates = [], fcs = [], mines = [], ast = [], state = 'idle', thr = {}, trail = [], trailT = 0, msg = '', msgT = 0, boom = null, grazed = false;
    let crashed = false, thrustT = 0, assistT = 0, dry = 0, camE = 7, neb = null, nebKey = '', coach = null, flash = 0;
    const ref = { sel: store.get('ozm-sel', 1) }; let pick = null;
    const S = shell(root, {
      id: 'orbit', tier: 'max', name: 'Orbit Zero', title: 'ORBIT ZERO', music: 65, frame, key, start: begin, away: () => { thr = {}; hum(0) },
      get intro() {
        return '<p>In our world, planets circle the Sun for billions of years. In 4D they can\'t: gravity weakens with the <b>cube</b> of the distance, so every orbit slowly spirals in or flies away. This is real 4D physics.</p>' +
          '<p>Fly a probe around a 4D star through <b>10 missions</b>: beacons off in Z and W, fuel cells, golden W-gates, dark-matter mines and tumbling asteroids that are real 4D polytopes. You see each thing only where it cuts your W. Press <b>C</b> for an assisted round orbit.</p>' + (pick ? pick() : '')
      },
      keys: '<b>←↑↓→</b> thrust X Y · <b>A</b> <b>D</b> thrust Z · <b>Q</b> <b>E</b> thrust W · <b>Space</b> brake · <b>C</b> assist (round orbit) · <b>P</b> pause',
      ach: [['first', 'First contact', 'Touch your first beacon'], ['l1', 'Orbiter', 'Clear mission 1'], ['l3', 'Phase pilot', 'Clear mission 3, the first with W'], ['graze', 'Sun-grazer', 'Fly within 0.6 of the star and live'], ['miser', 'Fuel miser', 'Clear a mission with 60% fuel left'], ['l6', 'Deep space', 'Reach mission 6'], ['rock', 'Rock dodger', 'Clear mission 5 without a crash'], ['gate', 'Gatekeeper', 'Fly through a W-gate'], ['m10', 'Zero point', 'Clear mission 10'], ['stars', 'Ace pilot', 'Get 3 stars on 5 missions']]
    });
    pick = lvPick(root, 'ozm', NM, ref, 'START AT MISSION');
    const hold = k => [() => { thr[k] = 1 }, () => { thr[k] = 0 }];
    S.group('X Y', [['←', ...hold('xl')], ['↑', ...hold('yu')], ['↓', ...hold('yd')], ['→', ...hold('xr')]]);
    S.group('Z', [['A −', ...hold('zm')], ['D +', ...hold('zp')]]);
    S.group('W', [['Q −', ...hold('wm')], ['E +', ...hold('wp')]]);
    S.group('', [['Brake', ...hold('br'), 'Brake (Space)'], ['Assist', ...hold('as'), 'Assist: burn for a round orbit (C)']]); S.tools();
    S.wHint('4th direction: thrust in W with <b>Q</b> / <b>E</b> (or the W buttons). Each beacon, mine and asteroid is a real 4D body: you see its slice at your W, so it grows, shrinks or vanishes as your W changes.');
    root.xgState = () => ({ state, w: p[3], vw: v[3], p: p.slice(), level, fuel, bea: bea.map(b => ({ p: b.p.slice(), got: b.got })), ast: ast.map(a => ({ c: apos(a), w: a.w0, kind: a.I.name })), gates: gates.map(g => ({ p: g.p.slice(), got: g.got })) });
    S.menu();
    const gauss = () => { let u = 0, w = 0; while (!u) u = R(); while (!w) w = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * w) };
    function resetShip() { p = [R0, 0, 0, 0]; v = [0, 1 / R0, 0, 0]; trail = []; dry = 0 }
    function place(M, minD, r0, r1) {
      for (let g = 0; g < 500; g++) {
        const r = r0 + R() * (r1 - r0); let u = [gauss(), gauss(), M.z ? gauss() * .8 : 0, M.w ? gauss() * .9 : 0]; const l = Math.hypot(...u) || 1; u = u.map(x => x / l * r);
        if ([...bea, ...gates, ...fcs, ...mines].every(b => d4(b.p, u) > minD) && d4(u, [R0, 0, 0, 0]) > 1.2) return u
      } return null
    }
    const apos = a => { const c = Math.cos(a.th), s = Math.sin(a.th); return [a.r * c, a.r * s * Math.cos(a.inc), a.r * s * Math.sin(a.inc), a.w0] };
    function newMission() {
      const M = misDef(level); fuel = M.fuel || 100; resetShip(); bea = []; gates = []; fcs = []; mines = []; ast = []; grazed = false; crashed = false;
      const far = M.far ? [3.6, 6] : [2, 5];
      for (let i = 0; i < M.b; i++) { const u = place(M, 1.3, far[0], far[1]); if (u) bea.push({ p: u, got: false }) }
      for (let i = 0; i < (M.gates || 0); i++) { const u = place(M, 1.3, 2.2, 4.6); if (u) gates.push({ p: u, got: false, a: R() * 3 }) }
      for (let i = 0; i < (M.cells || 0); i++) { const u = place(M, 1.1, 2, 5.5); if (u) fcs.push({ p: u, got: false }) }
      for (let i = 0; i < (M.mines || 0); i++) { const u = place({ z: 1, w: 1 }, 1.1, 2, 5.5); if (u) mines.push({ p: u }) }
      const kinds = ['16-cell', 'Tesseract', '24-cell', '5-cell'];
      for (let i = 0; i < (M.ast || 0); i++) { const belt = level === 8, r = belt ? 4.1 + R() * .7 : 2.3 + R() * 3; ast.push({ r, th: R() * 6.283, dir: R() < .5 ? -1 : 1, inc: belt ? .15 : (R() - .5) * 1.2, w0: M.w ? (R() * 2 - 1) * 1.1 : 0, I: POLY.inst(kinds[rnd(kinds.length)], R() * 1.2, R() * 1.2), size: .42 + R() * .2, ang: R() * 6, spin: (R() * 2 - 1) * 1.2 }) }
      say('Mission ' + level + ': ' + M.n + '. ' + M.d, 4.5)
    }
    function begin() {
      level = ref.sel || 1; score = 0; lives = 3; newMission(); state = 'play'; thrustT = 0; assistT = 0;
      const s0 = { t: 0 };
      coach = level === 1 ? S.coach([
        { t: 'Hold the <b>arrow keys</b> to fire your thrusters. The star\'s gravity bends your path: the dotted line shows where you will go.', done: () => thrustT > 1.2 },
        { t: 'Fly into a glowing <b>beacon</b>. Short burns work best: watch the dotted line move.', done: () => bea.some(b => b.got) },
        { t: 'Press <b>C</b> (Assist) to burn for a round orbit. In 4D, even a round orbit drifts away soon: keep correcting.', done: () => assistT > .6 || (s0.t += S.raw) > 9 }]) : null
    }
    function say(s, d) { msg = s; msgT = d || 2.4 }
    const acc = q => { const r2 = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3], r4 = r2 * r2; return q.map(x => -x / r4) };
    function crash(why) {
      const pp = pj(p); boom = { x: pp[0], y: pp[1], t: 1 }; lives--; crashed = true; state = 'dead'; thr = {}; hum(0); say(why, 1.8); S.sfx('boom'); S.shake(18); S.burst(pp[0], pp[1], '#ffb060', 60, 320);
      setTimeout(() => { if (lives <= 0) { state = 'idle'; resetShip(); S.finish(score, 'SIGNAL LOST', 'You reached mission <b>' + level + '</b>: ' + esc(misDef(level).n) + '.') } else { resetShip(); fuel = Math.max(fuel, 45); state = 'play' } }, 1500)
    }
    function key(k, down) {
      const m = { ArrowLeft: 'xl', ArrowRight: 'xr', ArrowUp: 'yu', ArrowDown: 'yd', a: 'zm', d: 'zp', q: 'wm', e: 'wp', ' ': 'br', c: 'as' }[k];
      if (!m) return false; thr[m] = down ? 1 : 0; return true
    }
    const TILT = .5, ct = Math.cos(TILT), st = Math.sin(TILT), VIEW = [0, -st, ct];
    let ox = 0, oy = 0, sc = 1;
    const pj = q => [ox + q[0] * sc, oy - (q[1] * ct + q[2] * st) * sc];
    function sim(dt) {
      let tv = [(thr.xr ? 1 : 0) - (thr.xl ? 1 : 0), (thr.yu ? 1 : 0) - (thr.yd ? 1 : 0), (thr.zp ? 1 : 0) - (thr.zm ? 1 : 0), (thr.wp ? 1 : 0) - (thr.wm ? 1 : 0)];
      if (thr.br) { const vl = Math.hypot(...v) || 1; tv = tv.map((x, i) => x - v[i] / vl) }
      if (thr.as) {   /* assist: burn toward the round-orbit speed 1/r, along the way you are already going */
        const r = Math.hypot(...p), rh = p.map(x => x / r), vr = v[0] * rh[0] + v[1] * rh[1] + v[2] * rh[2] + v[3] * rh[3]; let tg = v.map((x, i) => x - vr * rh[i]); const tl = Math.hypot(...tg);
        tg = tl < 1e-6 ? [-rh[1], rh[0], 0, 0] : tg.map(x => x / tl); const want = tg.map(x => x / r); tv = tv.map((x, i) => x + (want[i] - v[i]) * 30); if (dt > 0 && state === 'play') assistT += dt
      }
      let tl = Math.hypot(...tv); if (tl > 1) { tv = tv.map(x => x / tl); tl = 1 }
      if (state !== 'play' || fuel <= 0) { tv = [0, 0, 0, 0]; tl = 0 }
      if (!(dt > 0)) return tv;
      if (tl > .05 && state === 'play') thrustT += dt;
      fuel = Math.max(0, fuel - tl * dt * 9); if (state === 'play') hum(tl);
      const T = dt * SPEED, n = Math.ceil(T / .006), h = T / n;
      for (let s = 0; s < n; s++) {
        const a = acc(p); for (let i = 0; i < 4; i++) { v[i] += (a[i] + tv[i] * THR) * h; p[i] += v[i] * h }
        const r = Math.hypot(...p);
        if (r < .6 && state === 'play') grazed = true;
        if (r < CRASH) { if (state === 'play') crash('Burned up in the star'); else resetShip(); return tv }
        if (r > LOST) { if (state === 'play') crash('Lost in deep 4D space'); else resetShip(); return tv }
        if (state === 'play') for (const m of mines) if (d4(m.p, p) < .35) { crash('Hit a dark-matter mine'); return tv }
      }
      for (const a of ast) { a.th += a.dir * dt * SPEED / (a.r * a.r) * .9; a.ang += a.spin * dt }
      if (grazed && Math.hypot(...p) > 1.2 && state === 'play') { S.ach('graze'); grazed = false }
      if (state === 'play') {
        for (const a of ast) { const c = apos(a), q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; if (Math.hypot(...q) > a.size * 1.1) continue; const u = unspin3(q, a.ang); if (POLY.sdf(a.I, a.size, [u[0], u[1], u[2], p[3] - a.w0]) < .05) { crash('Smashed into a 4D asteroid (a ' + a.I.name + ')'); return tv } }
        if (fuel <= 0) { dry += dt; if (dry > 15) { crash('Out of fuel: the probe drifted away'); return tv } } else dry = 0;
        for (const b of bea) if (!b.got && d4(b.p, p) < CATCH) { b.got = true; score += 250; say('Beacon  +250'); S.sfx('beacon'); flash = .5; const s = pj(b.p); S.burst(s[0], s[1], wCol(b.p[3] / 3), 40, 220); S.ach('first') }
        for (const g of gates) if (!g.got && Math.hypot(g.p[0] - p[0], g.p[1] - p[1], g.p[2] - p[2]) < .55 && Math.abs(g.p[3] - p[3]) < .22) { g.got = true; score += 400; say('W-gate  +400'); S.sfx('gate'); flash = .6; const s = pj(g.p); S.burst(s[0], s[1], '#ffd27a', 50, 260); S.ach('gate') }
        for (const f of fcs) if (!f.got && d4(f.p, p) < .45) { f.got = true; fuel = Math.min(100, fuel + 40); score += 50; say('Fuel cell  +40% fuel'); S.sfx('power'); const s = pj(f.p); S.burst(s[0], s[1], '#7dff9a', 30, 180) }
        if (bea.length && bea.every(b => b.got) && gates.every(g => g.got)) {
          const stn = 1 + (fuel >= 40 ? 1 : 0) + (crashed ? 0 : 1), bonus = Math.round(fuel) * 3 + level * 150 + stn * 100; score += bonus; state = 'won'; hum(0); S.sfx('level');
          say('Mission ' + level + ' complete  +' + bonus + '  ' + '★ ' + stn + ' / 3', 2.4);
          if (level <= NM) saveStars('ozm', level, stn, NM);
          S.toast('<b>Mission ' + level + ' · ' + starH(stn) + '</b><span>' + (fuel >= 40 ? '✓ fuel left' : '✗ keep 40% fuel') + ' · ' + (crashed ? '✗ crashed' : '✓ no crash') + '</span>');
          if (level === 1) S.ach('l1'); if (level === 3) S.ach('l3'); if (level === 5 && !crashed) S.ach('rock'); if (level === NM) S.ach('m10'); if (fuel >= 60) S.ach('miser');
          if (store.get('ozm-stars', []).filter(x => x === 3).length >= 5) S.ach('stars');
          setTimeout(() => { level++; if (level >= 6) S.ach('l6'); newMission(); state = 'play' }, 2000)
        }
      }
      return tv
    }
    /* a 4D ball of radius r seen at your W: its slice is a ball of radius √(r² − ΔW²). Out of your slice: a faint dashed ghost. */
    function phased(cx, q, r, col, t) {
      const s = pj(q), dw = q[3] - p[3], rs = Math.sqrt(Math.max(0, r * r - dw * dw));
      cx.strokeStyle = col; cx.lineWidth = 1.2; cx.globalAlpha = .35; cx.setLineDash([4, 5]); cx.lineDashOffset = t * 10; cx.beginPath(); cx.arc(s[0], s[1], r * sc, 0, 7); cx.stroke(); cx.setLineDash([]);
      if (rs > 0) { cx.globalAlpha = 1; cx.lineWidth = 2.5; cx.shadowColor = col; cx.shadowBlur = 16; cx.beginPath(); cx.arc(s[0], s[1], Math.max(1.5, rs * sc), 0, 7); cx.stroke(); cx.globalAlpha = .2; cx.fillStyle = col; cx.fill(); cx.shadowBlur = 0 }
      cx.globalAlpha = 1; return s
    }
    function wTag(cx, s, dw, col, off) { if (Math.abs(dw) > .05) txt(cx, 'W ' + (dw > 0 ? '+' : '−') + Math.abs(dw).toFixed(1), s[0], s[1] - off, '700 11px ' + FONT, col) }
    function buildNeb(W, H) {
      neb = D.createElement('canvas'); neb.width = W + 120; neb.height = H + 120; const c = neb.getContext('2d');
      c.fillStyle = '#04030b'; c.fillRect(0, 0, neb.width, neb.height);
      [[.2, .3, '90,40,150'], [.8, .25, '30,110,130'], [.65, .8, '150,70,30'], [.15, .85, '40,60,140'], [.5, .5, '110,40,110']].forEach(([x, y, rgb]) => { const g = c.createRadialGradient(x * neb.width, y * neb.height, 0, x * neb.width, y * neb.height, Math.max(W, H) * .5); g.addColorStop(0, 'rgba(' + rgb + ',.32)'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.fillRect(0, 0, neb.width, neb.height) });
      for (let i = 0; i < 420; i++) { const r = Math.random() ** 3 * 1.6 + .3; c.globalAlpha = .3 + Math.random() * .7; c.fillStyle = ['#fff', '#ffe9c8', '#cfe0ff'][i % 3]; c.beginPath(); c.arc(Math.random() * neb.width, Math.random() * neb.height, r, 0, 7); c.fill() }
      const px = neb.width * .86, py = neb.height * .18, pr = Math.min(W, H) * .07; const pg = c.createRadialGradient(px - pr * .4, py - pr * .4, pr * .1, px, py, pr); pg.addColorStop(0, '#6d8fb0'); pg.addColorStop(1, '#141a2a'); c.globalAlpha = .75; c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill();
      c.globalAlpha = .45; c.strokeStyle = '#9fb6d0'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * .35, -.3, 0, 7); c.stroke(); c.globalAlpha = 1
    }
    function drawAst(cx, a, t) {
      const c = apos(a), dw = p[3] - a.w0, F = POLY.slice(a.I, dw, a.size), s = pj(c);
      if (!F.length) { cx.globalAlpha = .4; cx.strokeStyle = '#c9a27a'; cx.setLineDash([3, 5]); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(s[0], s[1], a.I.ext * a.size * sc, 0, 7); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1; wTag(cx, s, a.w0 - p[3], '#d9b48a', a.I.ext * a.size * sc + 8); return }
      const L = (() => { const l = Math.hypot(...c.slice(0, 3)) || 1; return [-c[0] / l, -c[1] / l, -c[2] / l] })();
      for (const f of F) {
        const n = spin3(f.n, a.ang); if (n[0] * VIEW[0] + n[1] * VIEW[1] + n[2] * VIEW[2] <= 0) continue;
        const b = .18 + .82 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
        cx.beginPath(); f.p.forEach((q, i) => { const r = spin3(q, a.ang), w = pj([c[0] + r[0], c[1] + r[1], c[2] + r[2], 0]); i ? cx.lineTo(w[0], w[1]) : cx.moveTo(w[0], w[1]) }); cx.closePath();
        cx.fillStyle = 'rgb(' + Math.round(70 + 150 * b) + ',' + Math.round(50 + 105 * b) + ',' + Math.round(40 + 70 * b) + ')'; cx.fill(); cx.strokeStyle = 'rgba(255,220,170,.35)'; cx.lineWidth = 1; cx.stroke()
      }
      if (Math.abs(dw) > .05) wTag(cx, s, a.w0 - p[3], '#d9b48a', a.size * sc + 10)
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      const vis = Math.hypot(p[0], p[1] * ct + p[2] * st); camE += (clamp(vis + 2.4, 5.2, 9.5) - camE) * Math.min(1, dt * 1.5);
      sc = Math.min(W * .8, H) / (2 * camE); ox = W * .45; oy = H * .55;
      const tv = state === 'dead' ? [0, 0, 0, 0] : sim(dt);
      if ((trailT += dt) > .05) { trailT = 0; trail.push(p.slice()); if (trail.length > 160) trail.shift() }
      if (nebKey !== W + 'x' + H) { nebKey = W + 'x' + H; buildNeb(W, H) }
      cx.drawImage(neb, -60 - p[0] * 4, -60 + p[1] * 4);
      cx.lineWidth = 1;
      for (let r = 1; r <= 8; r++) { cx.strokeStyle = 'rgba(190,180,255,' + (r === R0 ? .13 : .05) + ')'; cx.beginPath(); cx.ellipse(ox, oy, r * sc, r * sc * ct, 0, 0, 7); cx.stroke() }
      /* the star: a 4D ball of light at W = 0. Away from W = 0 you see a smaller slice of it */
      const k = Math.sqrt(Math.max(.06, 1 - (p[3] / 1.6) ** 2)), pul = (1 + .06 * Math.sin(t * 3)) * k;
      cx.save(); cx.translate(ox, oy); cx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { const a = i * .5236 + t * .05 * (i % 2 ? 1 : -1), l = sc * (1.2 + .5 * Math.sin(t * 1.3 + i)) * pul * 1.6; cx.fillStyle = 'rgba(255,170,90,.08)'; cx.beginPath(); cx.moveTo(Math.cos(a - .06) * sc * .3 * pul, Math.sin(a - .06) * sc * .3 * pul); cx.lineTo(Math.cos(a) * l, Math.sin(a) * l); cx.lineTo(Math.cos(a + .06) * sc * .3 * pul, Math.sin(a + .06) * sc * .3 * pul); cx.fill() }
      const g = cx.createRadialGradient(0, 0, 0, 0, 0, sc * 1.8 * pul); g.addColorStop(0, 'rgba(255,246,225,1)'); g.addColorStop(.16, 'rgba(255,200,120,.95)'); g.addColorStop(.42, 'rgba(255,120,60,.28)'); g.addColorStop(1, 'rgba(255,90,40,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, sc * 1.8 * pul, 0, 7); cx.fill(); cx.restore();
      /* where you will fall: the dotted future, coloured by its W */
      { const q = p.slice(), u = v.slice(); for (let i = 0; i < 520; i++) { const a = acc(q); for (let kk = 0; kk < 4; kk++) { u[kk] += a[kk] * .03; q[kk] += u[kk] * .03 } const r = Math.hypot(...q); if (r < CRASH || r > LOST) break; if (i % 5 === 0) { const s = pj(q); cx.fillStyle = wCol(q[3] / 3, .6 * (1 - i / 520)); cx.fillRect(s[0] - 1, s[1] - 1, 2, 2) } } }
      for (let i = 1; i < trail.length; i++) { cx.strokeStyle = wCol(trail[i][3] / 3, i / trail.length * .8); cx.lineWidth = 2; line(cx, pj(trail[i - 1]), pj(trail[i])) }
      for (const a of ast) drawAst(cx, a, t);
      for (const m of mines) {
        const s = phased(cx, m.p, .35, '#ff4d5e', t), inph = Math.abs(m.p[3] - p[3]) < .35;
        cx.globalAlpha = inph ? 1 : .45; cx.strokeStyle = '#ff4d5e'; cx.lineWidth = 1.5;
        for (let kk = 0; kk < 8; kk++) { const a = kk * .785 + t; line(cx, [s[0] + Math.cos(a) * .35 * sc, s[1] + Math.sin(a) * .35 * sc], [s[0] + Math.cos(a) * .5 * sc, s[1] + Math.sin(a) * .5 * sc]) }
        cx.globalAlpha = 1; if (!inph) wTag(cx, s, m.p[3] - p[3], '#ff8a95', .62 * sc)
      }
      for (const f of fcs) if (!f.got) { const s = phased(cx, f.p, .35, '#7dff9a', t); txt(cx, '⛽', s[0], s[1], '700 ' + Math.round(clamp(sc * .3, 10, 18)) + 'px ' + FONT, '#7dff9a'); if (Math.abs(f.p[3] - p[3]) >= .35) wTag(cx, s, f.p[3] - p[3], '#9dffb4', .5 * sc) }
      for (const g2 of gates) if (!g2.got) {
        const s = pj(g2.p), dw = g2.p[3] - p[3], on = Math.abs(dw) < .22, r = .55 * sc;
        cx.save(); cx.translate(s[0], s[1]); cx.globalAlpha = on ? 1 : .4; cx.strokeStyle = '#ffd27a'; cx.shadowColor = '#ffb347'; cx.shadowBlur = on ? 18 : 0; cx.lineWidth = on ? 4 : 2; if (!on) cx.setLineDash([5, 5]);
        cx.beginPath(); cx.moveTo(-r * .7, r * .8); cx.lineTo(-r * .7, 0); cx.quadraticCurveTo(-r * .7, -r * .7, 0, -r * 1.05); cx.quadraticCurveTo(r * .7, -r * .7, r * .7, 0); cx.lineTo(r * .7, r * .8); cx.stroke(); cx.setLineDash([]); cx.restore(); cx.globalAlpha = 1;
        txt(cx, on ? 'GO!' : 'W ' + (dw > 0 ? '+' : '−') + Math.abs(dw).toFixed(2), s[0], s[1] + r * 1.15, '800 11px ' + FONT, on ? '#fff' : '#ffd27a')
      }
      let tgt = null, td = 1e9;
      for (const b of bea) {
        if (b.got) continue; const d = d4(b.p, p); if (d < td) { td = d; tgt = b }
        const col = wCol(b.p[3] / 3), s = phased(cx, b.p, CATCH, col, t);
        cx.fillStyle = col; cx.beginPath(); cx.arc(s[0], s[1], 3, 0, 7); cx.fill();
        if (Math.abs(b.p[3] - p[3]) >= CATCH) wTag(cx, s, b.p[3] - p[3], col, CATCH * sc + 9)
      }
      const ps = pj(p);
      if (tgt && state === 'play') { const s = pj(tgt.p); cx.strokeStyle = 'rgba(255,255,255,.14)'; cx.setLineDash([2, 6]); cx.lineWidth = 1; line(cx, ps, s); cx.setLineDash([]) }
      if (state !== 'dead') {
        const fl = 12 + 5 * Math.random(), sx = tv[0], sy = -(tv[1] * ct + tv[2] * st);
        if (Math.hypot(sx, sy) > .05) { const gr = cx.createLinearGradient(ps[0], ps[1], ps[0] - sx * fl, ps[1] - sy * fl); gr.addColorStop(0, 'rgba(255,240,200,.95)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); cx.strokeStyle = gr; cx.lineWidth = 4; line(cx, ps, [ps[0] - sx * fl, ps[1] - sy * fl]); if (Math.random() < .6) S.burst(ps[0] - sx * fl, ps[1] - sy * fl, '#ffb060', 1, 40) }
        if (Math.abs(tv[3]) > .05) { cx.strokeStyle = wCol(tv[3], .9); cx.lineWidth = 2; cx.beginPath(); cx.arc(ps[0], ps[1], 10 + 4 * Math.sin(t * 30), 0, 7); cx.stroke() }
        const vs = [v[0], -(v[1] * ct + v[2] * st)], va = Math.atan2(vs[1], vs[0]);
        cx.save(); cx.translate(ps[0], ps[1]); cx.rotate(va); cx.shadowColor = wCol(p[3] / 3); cx.shadowBlur = 18; cx.fillStyle = '#f4f2ff'; cx.beginPath(); cx.moveTo(9, 0); cx.lineTo(-6, -5.5); cx.lineTo(-3, 0); cx.lineTo(-6, 5.5); cx.closePath(); cx.fill(); cx.shadowBlur = 0; cx.fillStyle = wCol(p[3] / 3); cx.fillRect(-2, -1.5, 4, 3); cx.restore()
      }
      if (boom) { boom.t -= dt * .8; if (boom.t <= 0) boom = null; else for (let kk = 0; kk < 3; kk++) { cx.strokeStyle = 'rgba(255,' + (150 + kk * 40) + ',80,' + boom.t + ')'; cx.lineWidth = 3 - kk; cx.beginPath(); cx.arc(boom.x, boom.y, (1 - boom.t) * (60 + kk * 30), 0, 7); cx.stroke() } }
      if (flash > 0) { flash -= dt; cx.fillStyle = 'rgba(255,240,200,' + flash * .25 + ')'; cx.fillRect(0, 0, W, H) }
      /* gauges: your Z and W against the nearest beacon */
      const gh = Math.min(H * .5, 260), gy0 = H / 2 - gh / 2 + 20;
      cx.fillStyle = 'rgba(6,5,14,.55)'; cx.fillRect(W - 102, gy0 - 30, 96, gh + 60);
      [['Z', 2, '#58a8ff'], ['W', 3, '#ffc94a']].forEach(([n, i, c], j) => {
        const x = W - 74 + j * 40, Y = val => gy0 + gh / 2 - clamp(val / 6, -1, 1) * gh / 2;
        cx.fillStyle = 'rgba(255,255,255,.07)'; cx.fillRect(x - 5, gy0, 10, gh); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(x - 8, gy0 + gh / 2, 16, 1);
        txt(cx, n, x, gy0 - 14, '800 13px ' + FONT, c);
        for (const m of mines) { cx.fillStyle = 'rgba(255,77,94,.75)'; cx.fillRect(x - 6, Y(m.p[i]) - 1, 12, 2) }
        if (i === 3) for (const a of ast) { cx.fillStyle = 'rgba(217,180,138,.35)'; const e = a.I.ext * a.size; cx.fillRect(x - 4, Y(a.w0 + e), 8, Math.max(2, Y(a.w0 - e) - Y(a.w0 + e))) }
        for (const g2 of gates) if (!g2.got) { cx.strokeStyle = '#ffd27a'; cx.lineWidth = 1.5; cx.strokeRect(x - 7, Y(g2.p[i]) - 3, 14, 6) }
        if (tgt) { cx.strokeStyle = c; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, Y(tgt.p[i]), 7, 0, 7); cx.stroke() }
        cx.fillStyle = '#fff'; tri(cx, x - 12, Y(p[i]), 6, 0)
      });
      txt(cx, '▸ you  ○ beacon', W - 54, gy0 + gh + 16, '600 10px ' + FONT, '#a9a4c8');
      txt(cx, '▭ gate  ▬ mine', W - 54, gy0 + gh + 30, '600 10px ' + FONT, '#a9a4c8');
      /* fuel bar */
      if (state !== 'idle') { const fw = Math.min(220, W * .35), fx = 16, fy = H - 26; cx.fillStyle = 'rgba(255,255,255,.1)'; cx.fillRect(fx, fy, fw, 9); cx.fillStyle = fuel > 40 ? '#7dff9a' : fuel > 15 ? '#ffd27a' : '#ff6b5e'; cx.fillRect(fx, fy, fw * fuel / 100, 9); txt(cx, 'FUEL ' + Math.round(fuel) + '%', fx, fy - 9, '700 11px ' + FONT, '#e6e2ff', 'left') }
      if (msgT > 0 && state !== 'idle') { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '700 15px ' + FONT; const mw = Math.min(W - 20, cx.measureText(msg).width + 26); cx.fillStyle = 'rgba(8,6,18,.8)'; cx.fillRect(W * .45 - mw / 2, 70, mw, 28); txt(cx, msg, W * .45, 84, '700 15px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      if (state === 'play' && fuel <= 0) txt(cx, 'OUT OF FUEL: drifting · signal lost in ' + Math.ceil(15 - dry) + ' s', W * .45, H - 48, '700 13px ' + FONT, '#ff8076');
      if (state === 'play' && coach) coach.tick();
      const n = bea.filter(b => b.got).length + gates.filter(g2 => g2.got).length;
      S.hud(state === 'idle' ? [] : [['MISSION', level + (level <= NM ? ' / ' + NM : '')], ['TARGETS', n + ' / ' + (bea.length + gates.length)], ['YOUR W', (p[3] >= 0 ? '+' : '−') + Math.abs(p[3]).toFixed(2)], ['FUEL', Math.round(fuel) + '%'], ['LIVES', '●'.repeat(Math.max(0, lives)) + '○'.repeat(3 - Math.max(0, lives))], ['SCORE', score.toLocaleString()]])
    }
  }

  /* ================= MAX · HYPERSNAKE: THE DESERT SERPENT =================
     Snake on a 5×5×5×5 board: 625 rooms in 25 flat slices, eight ways to turn. 10 levels with rocks, power-ups,
     a ready count before every start, and one beat of grace before any crash. Only your own turns change your W. */
  function hyperSnake(root) {
    const N = 5, LV = 10, CAR = [[46, 52, 120], [128, 34, 48], [30, 98, 70], [150, 104, 30], [96, 44, 110]], CN = ['Indigo', 'Crimson', 'Oasis', 'Saffron', 'Plum'];
    const PW = { slow: ['⌛', '#7fc8ff', 'Slow time · 8 s'], ghost: ['◌', '#c8b4ff', 'Ghost body · 7 s'], shrink: ['✂', '#9dff9a', 'Tail −3'], dbl: ['×2', '#ffd27a', 'Double points · 10 s'], prism: ['◆', '#ff8af0', 'Prism +60'] };
    let sn = [], dir = 0, queue = [], foods = [], pw = null, eff = { slow: 0, ghost: 0, dbl: 0 }, rocks = new Set(), level = 1, need = 7, ate = 0, eaten = 0, acc = 0, intv = .44, score = 0, lives = 3, state = 'idle';
    let ready = 0, dead = 0, grace = false, msg = '', msgT = 0, visited = new Set(), coach = null, turnsXY = 0, wMoves = 0, pwN = 0, lostLife = false, lvT = 0, since = 0, hp = [0, 0], warnT = 0;
    const k4 = p => p.join(','), inb = p => p.every(v => v >= 0 && v < N);
    const ref = { sel: store.get('hsl-sel', 1) }; let pick = null;
    const S = shell(root, {
      id: 'snake', tier: 'max', name: 'Hypersnake', title: 'HYPERSNAKE', music: 87, frame, key, start: begin,
      get intro() {
        return '<p>A desert serpent in four dimensions. The board is 5 × 5 × 5 × 5: 625 rooms in 25 flat slices, and the map shows them all. Slices side by side are steps in <b style="color:#58a8ff">Z</b>; slices above and below are steps in <b style="color:#ffc94a">W</b>.</p>' +
          '<p>Eat the fruit to clear each level. Every start has a ready count, and if you head into a wall, a rock or your tail the serpent <b>waits one beat</b> so you can turn. On levels 1 to 3 the edges are soft bumpers. Power-ups: slow time, ghost body, tail cut, double points. 10 levels, 3 lives.</p>' + (pick ? pick() : '')
      },
      keys: '<b>←↑↓→</b> / <b>WASD</b> or swipe: turn in X and Y · <b>Q</b> <b>E</b> Z− / Z+ · <b>F</b> <b>R</b> W− / W+ · <b>P</b> pause',
      ach: [['l10', 'Hatchling', 'Grow to length 10'], ['l25', 'Serpent', 'Grow to length 25'], ['lv3', 'Slice hunter', 'Clear level 3'], ['lv6', 'Rock dancer', 'Clear level 6'], ['lv10', 'Leviathan', 'Clear all 10 levels'], ['prism', 'Prismatic', 'Eat a rainbow prism'], ['tour', 'Tourist of 4D', 'Visit all 25 slices in one game'], ['blur', 'Blur', 'Reach top speed'], ['clean', 'Flawless', 'Clear a level without losing a life'], ['power', 'Power serpent', 'Use 5 power-ups in one game']]
    });
    pick = lvPick(root, 'hsl', LV, ref, 'START AT LEVEL');
    S.group('X Y', [['←', () => turn(1), null, '−X'], ['↑', () => turn(2), null, '+Y'], ['↓', () => turn(3), null, '−Y'], ['→', () => turn(0), null, '+X']]);
    S.group('Z', [['Q −', () => turn(5), null, 'Z− (Q)'], ['E +', () => turn(4), null, 'Z+ (E)']]);
    S.group('W', [['F −', () => turn(7), null, 'W− (F)'], ['R +', () => turn(6), null, 'W+ (R)']]); S.tools();
    S.wHint('4th direction: turn into W with <b>R</b> (W+) or <b>F</b> (W−). On the map that moves you one row up or down. Your W changes only on the steps you choose.');
    S.swipe(d => turn({ r: 0, l: 1, u: 2, d: 3 }[d]));
    root.xgState = () => ({ state, w: sn[0] ? sn[0][3] : null, head: sn[0] ? sn[0].slice() : null, body: sn.map(s => s.slice()), dir, queue: queue.slice(), len: sn.length, food: foods[0] ? foods[0].slice() : null, foods: foods.map(f => f.slice()), lives, level, ready, grace });
    S.menu();
    const isSnake = c => sn.some(s => same(s, c));
    function free(nearHead) {
      for (let k = 0; k < 4000; k++) {
        let c = [rnd(N), rnd(N), rnd(N), rnd(N)];
        if (nearHead && sn[0] && k < 2000) { const h = sn[0]; c[2] = h[2]; c[3] = h[3]; if (R() < .6) { const ax = 2 + rnd(2); c[ax] = clamp(h[ax] + (R() < .5 ? -1 : 1), 0, N - 1) } }
        if (!isSnake(c) && !rocks.has(k4(c)) && !foods.some(f => same(f, c)) && !(pw && same(pw.p, c)) && !(sn[0] && d4(c, sn[0]) < 1.5)) return c
      } return [0, 0, 0, 0]
    }
    function placeSnake() { sn = [[2, 2, 2, 2], [1, 2, 2, 2], [0, 2, 2, 2]]; dir = 0; queue = []; ready = 2.4; grace = false; acc = 0; since = 0; visited.add('2,2') }
    function setupLevel() {
      need = 5 + level * 2; ate = 0; lvT = 0; lostLife = false; eff = { slow: 0, ghost: 0, dbl: 0 }; pw = null; rocks = new Set(); foods = [];
      intv = Math.max(.17, .44 - (level - 1) * .028);
      const nr = level < 3 ? 0 : (level - 2) * 5;
      for (let k = 0; k < 4000 && rocks.size < nr; k++) { const c = [rnd(N), rnd(N), rnd(N), rnd(N)]; if (c[1] === 2 && c[2] === 2 && c[3] === 2) continue; if (d4(c, [2, 2, 2, 2]) < 2.3) continue; rocks.add(k4(c)) }
      placeSnake(); foods.push(free(false)); foods.push(free(true));
      say('Level ' + level + ': eat ' + need + ' fruit' + (rocks.size ? ' · ' + rocks.size + ' rocks' : ''), 2.6)
    }
    function begin() {
      level = ref.sel || 1; score = 0; lives = 3; eaten = 0; pwN = 0; turnsXY = 0; wMoves = 0; visited = new Set(); setupLevel(); state = 'play';
      const s0 = { t: 0 };
      coach = level === 1 ? S.coach([
        { t: 'The serpent never stops. Turn with the <b>arrow keys</b>, <b>WASD</b> or a swipe. Take your time: the count gives you a moment.', done: () => turnsXY >= 1 },
        { t: 'Press <b>R</b> to turn into <b style="color:#ffc94a">W+</b> (or <b>F</b> for W−). Watch the bright slice on the map jump one row.', done: () => wMoves >= 1 },
        { t: 'Eat the pink fruit. On the map, a fruit\'s slice glows pink, and the line at the bottom says how far it is in X, Y, Z and W.', done: () => ate >= 1 },
        { t: 'Heading into a wall, a rock or your tail? The serpent <b>waits one beat</b> and flashes red: turn away fast!', done: () => (s0.t += S.raw) > 6 }]) : null
    }
    function turn(d) {
      if (state !== 'play' || S.paused) return; const l = queue.length ? queue[queue.length - 1] : dir; if (d === l || d === (l ^ 1)) return;
      if (queue.length < 3) { queue.push(d); S.sfx('click'); if (d < 4) turnsXY++ }
    }
    function say(s, d) { msg = s; msgT = d || 2 }
    function fatal(h) { if (!inb(h)) return 'edge'; if (rocks.has(k4(h))) return 'rock'; if (!eff.ghost && sn.slice(0, -1).some(s => same(s, h))) return 'tail'; return '' }
    function step() {
      if (queue.length) dir = queue.shift();
      const h = add(sn[0], dir), f = fatal(h);
      if (f) {
        if (!grace) { grace = true; warnT = 1; acc -= intv * .7; S.sfx('warn'); say(f === 'edge' ? 'The edge of 4D space! Turn!' : f === 'rock' ? 'A rock! Turn!' : 'Your own tail! Turn!', 1.2); return }
        if (f === 'edge' && level <= 3) {   /* bumper edges on the first levels: slide along the wall inside this XY slice (never changes W) */
          const fd = foods[0], opts = [0, 1, 2, 3].filter(d => d !== (dir ^ 1) && d !== dir && !fatal(add(sn[0], d)));
          if (opts.length) { opts.sort((a, b) => (fd ? d4(add(sn[0], a), fd) - d4(add(sn[0], b), fd) : 0)); dir = opts[0]; queue = []; grace = false; S.sfx('gate'); say('Bumped! Edges turn deadly at level 4.', 1.6); return step() }
        }
        crash(f); return
      }
      grace = false;
      if (dir >= 6 && sn[0][3] !== h[3]) wMoves++;
      const fi = foods.findIndex(x => same(x, h)), gp = pw && same(pw.p, h);
      sn.unshift(h); visited.add(h[2] + ',' + h[3]); if (visited.size >= 25) S.ach('tour');
      if (dir >= 4) S.sfx('step');
      if (fi >= 0) {
        ate++; eaten++; const g = (10 + level * 5) * (eff.dbl > 0 ? 2 : 1); score += g; intv = Math.max(.12, intv * .975); S.sfx('eat'); S.burst(hp[0], hp[1], '#ff5e8a', 18, 140);
        foods.splice(fi, 1); if (ate < need) foods.push(free(R() < .5));
        if (eaten % 4 === 0 && !pw) { const ks = ['slow', 'ghost', 'shrink', 'dbl', 'prism'], k = ks[rnd(ks.length)]; pw = { p: free(true), k, t: 14 }; say('A power-up appeared: ' + PW[k][2]) }
        if (sn.length >= 10) S.ach('l10'); if (sn.length >= 25) S.ach('l25'); if (intv <= .125) S.ach('blur');
        if (ate >= need) { clear(); return }
      } else sn.pop();
      if (gp) {
        const k = pw.k; pw = null; pwN++; if (pwN >= 5) S.ach('power'); S.sfx('power'); S.burst(hp[0], hp[1], PW[k][1], 30, 200);
        if (k === 'slow') eff.slow = 8; else if (k === 'ghost') eff.ghost = 7; else if (k === 'dbl') eff.dbl = 10;
        else if (k === 'shrink') { for (let i = 0; i < 3 && sn.length > 3; i++)sn.pop() } else { score += 60; S.ach('prism') }
        say(PW[k][2])
      }
    }
    function crash(f) {
      lives--; lostLife = true; dead = 1; S.sfx('boom'); S.shake(14); S.burst(hp[0], hp[1], '#ff5050', 40, 240);
      if (lives <= 0) { state = 'over'; say(f === 'edge' ? 'Hit the edge of 4D space' : f === 'rock' ? 'Hit a rock' : 'Bit your own tail', 2); setTimeout(() => { state = 'idle'; S.finish(score, 'GAME OVER', 'You reached level <b>' + level + '</b>, ate <b>' + eaten + '</b> fruit and visited <b>' + visited.size + '</b> of 25 slices.') }, 1400); return }
      say('Ouch! ' + lives + ' ' + (lives === 1 ? 'life' : 'lives') + ' left', 2); placeSnake(); foods = foods.map(f => isSnake(f) ? free(false) : f)
    }
    function clear() {
      state = 'clear'; const st = 1 + (lostLife ? 0 : 1) + (lvT < need * 4.5 ? 1 : 0), b = 200 * level + (lostLife ? 0 : 300) + st * 100; score += b;
      saveStars('hsl', level, st, LV); S.sfx('level'); S.shake(6); say('Level ' + level + ' cleared  +' + b + '  ' + '★ ' + st + ' / 3', 2.4);
      S.toast('<b>Level ' + level + ' · ' + starH(st) + '</b><span>' + (lostLife ? '✗ lost a life' : '✓ no lives lost') + ' · ' + (lvT < need * 4.5 ? '✓ fast' : '✗ under ' + Math.round(need * 4.5) + ' s') + '</span>');
      if (!lostLife) S.ach('clean'); if (level >= 3) S.ach('lv3'); if (level >= 6) S.ach('lv6');
      setTimeout(() => { if (level >= LV) { S.ach('lv10'); state = 'idle'; S.finish(score, 'LEVIATHAN', 'You cleared all <b>10</b> levels of the 4D desert.'); return } level++; setupLevel(); state = 'play' }, 2000)
    }
    function key(k, down) {
      if (!down || state === 'idle') return false;
      const m = { ArrowRight: 0, d: 0, ArrowLeft: 1, a: 1, ArrowUp: 2, w: 2, ArrowDown: 3, s: 3, e: 4, q: 5, r: 6, f: 7 }[k];
      if (m == null) return false; turn(m); return true
    }
    const DN = ['+X', '−X', '+Y', '−Y', '+Z', '−Z', '+W', '−W'];
    const car = (w, k, a) => { const c = CAR[w % 5]; return 'rgba(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ',' + (a == null ? 1 : a) + ')' };
    function segCol(i) { const f = i / Math.max(1, sn.length - 1); return 'hsl(' + (78 - f * 40) + ',' + (75 - f * 20) + '%,' + (58 - f * 22) + '%)' }
    function drawBoard(cx, bx, by, bs, z, w, big, t) {
      const c = bs / N, at = (x, y) => [bx + (x + .5) * c, by + (N - 1 - y + .5) * c];
      cx.fillStyle = car(w, big ? .42 : .3); cx.fillRect(bx, by, bs, bs);
      /* carpet border and diamonds */
      cx.strokeStyle = car(w, big ? 1.1 : .8, .9); cx.lineWidth = big ? 3 : 1.2; cx.strokeRect(bx + (big ? 4 : 1.5), by + (big ? 4 : 1.5), bs - (big ? 8 : 3), bs - (big ? 8 : 3));
      if (big) { cx.fillStyle = car(w, .55); for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) { const q = at(x, y); star8(cx, q[0], q[1], c * .14); cx.fill() } }
      else { cx.strokeStyle = 'rgba(255,255,255,.05)'; cx.lineWidth = 1; for (let i = 1; i < N; i++) { line(cx, [bx + i * c, by], [bx + i * c, by + bs]); line(cx, [bx, by + i * c], [bx + bs, by + i * c]) } }
      for (const r of rocks) { const p = r.split(',').map(Number); if (p[2] !== z || p[3] !== w) continue; const q = at(p[0], p[1]); cx.fillStyle = '#3b3430'; cx.beginPath(); cx.moveTo(q[0] - c * .38, q[1] + c * .3); cx.lineTo(q[0] - c * .25, q[1] - c * .3); cx.lineTo(q[0] + c * .1, q[1] - c * .38); cx.lineTo(q[0] + c * .38, q[1] - c * .05); cx.lineTo(q[0] + c * .3, q[1] + c * .34); cx.closePath(); cx.fill(); if (big) { cx.fillStyle = '#6b5e55'; cx.beginPath(); cx.moveTo(q[0] - c * .25, q[1] - c * .3); cx.lineTo(q[0] + c * .1, q[1] - c * .38); cx.lineTo(q[0] + c * .05, q[1] - c * .05); cx.closePath(); cx.fill() } }
      if (big) {   /* what waits one step away in Z or W */
        sn.forEach(s => { const dz = s[2] - z, dw = s[3] - w; if (Math.abs(dz) + Math.abs(dw) === 1) { const q = at(s[0], s[1]); cx.strokeStyle = dz ? 'rgba(88,168,255,.55)' : 'rgba(255,201,74,.6)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q[0], q[1], c * .3, 0, 7); cx.stroke() } });
        foods.forEach(f => { const dz = f[2] - z, dw = f[3] - w; if (Math.abs(dz) + Math.abs(dw) === 1) { const q = at(f[0], f[1]); cx.strokeStyle = 'rgba(255,94,138,.6)'; cx.setLineDash([3, 3]); cx.lineWidth = 2; cx.beginPath(); cx.arc(q[0], q[1], c * .24, 0, 7); cx.stroke(); cx.setLineDash([]); txt(cx, dz ? (dz > 0 ? 'Z+' : 'Z−') : (dw > 0 ? 'W+' : 'W−'), q[0], q[1], '800 ' + Math.max(8, Math.round(c * .2)) + 'px ' + FONT, '#ff9ab8') } })
      }
      for (const f of foods) if (f[2] === z && f[3] === w) { const q = at(f[0], f[1]), r = c * (.26 + .04 * Math.sin(t * 6)); cx.fillStyle = '#ff5e8a'; if (big) { cx.shadowColor = '#ff5e8a'; cx.shadowBlur = 16 } cx.beginPath(); cx.arc(q[0], q[1] + r * .1, r, 0, 7); cx.fill(); cx.shadowBlur = 0; if (big) { cx.fillStyle = '#7bd96a'; cx.beginPath(); cx.ellipse(q[0] + r * .3, q[1] - r * .9, r * .35, r * .15, -.5, 0, 7); cx.fill() } }
      if (pw && pw.p[2] === z && pw.p[3] === w) { const q = at(pw.p[0], pw.p[1]), P = PW[pw.k]; cx.save(); cx.translate(q[0], q[1]); cx.rotate(t * 1.5); cx.fillStyle = pw.k === 'prism' ? 'hsl(' + (t * 200 % 360) + ',90%,65%)' : P[1]; if (big) { cx.shadowColor = cx.fillStyle; cx.shadowBlur = 16 } starPath(cx, 0, 0, c * .36, 6, .55); cx.fill(); cx.restore(); if (big) txt(cx, P[0], q[0], q[1], '800 ' + Math.round(c * .26) + 'px ' + FONT, '#141022') }
      const ghost = eff.ghost > 0;
      cx.globalAlpha = ghost ? .55 : 1;
      for (let i = sn.length - 1; i >= 0; i--) {
        const s = sn[i]; if (s[2] !== z || s[3] !== w) continue; const q = at(s[0], s[1]), r = c * (i === 0 ? .42 : .36 - .1 * i / Math.max(1, sn.length));
        const nx = sn[i - 1]; if (nx && nx[2] === z && nx[3] === w) { const q2 = at(nx[0], nx[1]); cx.strokeStyle = segCol(i); cx.lineWidth = r * 1.6; cx.lineCap = 'round'; line(cx, q, q2) }
        cx.fillStyle = segCol(i); cx.beginPath(); cx.arc(q[0], q[1], r, 0, 7); cx.fill();
        if (big && i > 0) { cx.fillStyle = 'rgba(30,40,10,.35)'; cx.beginPath(); cx.moveTo(q[0], q[1] - r * .45); cx.lineTo(q[0] + r * .35, q[1]); cx.lineTo(q[0], q[1] + r * .45); cx.lineTo(q[0] - r * .35, q[1]); cx.closePath(); cx.fill() }
        /* where the body leaves this slice: a ring that says which way it went */
        for (const o of [sn[i - 1], sn[i + 1]]) if (o && (o[2] !== z || o[3] !== w) && big) { const isW = o[3] !== w; cx.strokeStyle = isW ? '#ffc94a' : '#58a8ff'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(q[0], q[1], r + 4, 0, 7); cx.stroke(); txt(cx, (isW ? 'W' : 'Z') + ((isW ? o[3] - w : o[2] - z) > 0 ? '+' : '−'), q[0] + r + 8, q[1] - r - 4, '800 ' + Math.max(8, Math.round(c * .18)) + 'px ' + FONT, isW ? '#ffc94a' : '#58a8ff') }
        if (i === 0) {
          if (!big) hp = q;
          if (big) {
            const dv = queue.length ? queue[0] : dir;
            if (dv < 4) { const ex = dv === 0 ? 1 : dv === 1 ? -1 : 0, ey = dv === 2 ? -1 : dv === 3 ? 1 : 0; cx.fillStyle = '#fff'; [-1, 1].forEach(sg => { cx.beginPath(); cx.arc(q[0] + ex * r * .35 - ey * sg * r * .4, q[1] + ey * r * .35 + ex * sg * r * .4, r * .2, 0, 7); cx.fill() }); cx.fillStyle = '#111'; [-1, 1].forEach(sg => { cx.beginPath(); cx.arc(q[0] + ex * r * .45 - ey * sg * r * .4, q[1] + ey * r * .45 + ex * sg * r * .4, r * .1, 0, 7); cx.fill() }) }
            else txt(cx, DN[dv], q[0], q[1], '800 ' + Math.round(c * .24) + 'px ' + FONT, dv >= 6 ? '#5a3a00' : '#0a2a55')
          }
        }
      }
      cx.globalAlpha = 1;
      if (big && sn[0] && sn[0][2] === z && sn[0][3] === w && state === 'play') {   /* the next room: red if it would hurt */
        const dv = queue.length ? queue[0] : dir, nx = add(sn[0], dv);
        if (nx[2] === z && nx[3] === w && inb(nx)) { const q = at(nx[0], nx[1]), bad = fatal(nx); cx.strokeStyle = bad ? 'rgba(255,70,70,' + (.6 + .4 * Math.sin(t * 20)) + ')' : 'rgba(255,255,255,.25)'; cx.lineWidth = 2; cx.strokeRect(q[0] - c * .45, q[1] - c * .45, c * .9, c * .9) }
      }
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      if (state === 'play') {
        if (ready > 0) { const before = Math.ceil(ready); ready -= dt; if (Math.ceil(ready) !== before && ready > 0) S.sfx('tick'); if (ready <= 0) S.sfx('click') }
        else {
          lvT += dt; since += dt; for (const k in eff) if (eff[k] > 0) eff[k] = Math.max(0, eff[k] - dt);
          const iv = intv * (eff.slow > 0 ? 1.6 : 1) * (since < 3 ? 1.35 - since * .117 : 1);   /* a gentle start after every ready count */
          acc += dt; while (acc >= iv && state === 'play') { acc -= iv; step() }
          if (pw && (pw.t -= dt) <= 0) pw = null
        }
        if (coach) coach.tick()
      }
      S.bg(dead > 0 ? '255,60,60' : '255,170,90');
      const top = 62, wide = W > H * 1.25, hd = sn[0];
      let as, ax, ay, fs, fx, fy;
      if (wide) { const avail = H - top - 40; as = Math.max(150, Math.min(avail, W * .5)); fs = Math.max(120, Math.min(avail - 30, W - as - 90)); ax = (W - as - 50 - fs) / 2; ay = top + (avail - as) / 2; fx = ax + as + 50; fy = top + (avail - fs) / 2 + 6 }
      else { fs = Math.max(140, Math.min(W - 24, (H - top - 40) * .56)); fx = (W - fs) / 2; fy = top + 8; as = Math.max(110, Math.min(W - 40, H - fy - fs - 52)); ax = (W - as) / 2; ay = fy + fs + 24 }
      const gp = as * .03, bs = (as - gp * (N - 1)) / N;
      for (let z = 0; z < N; z++)for (let w = 0; w < N; w++) {
        const bx = ax + z * (bs + gp), by = ay + (N - 1 - w) * (bs + gp);
        drawBoard(cx, bx, by, bs, z, w, false, t);
        if (foods.some(f => f[2] === z && f[3] === w)) { cx.strokeStyle = 'rgba(255,94,138,' + (.55 + .3 * Math.sin(t * 5)) + ')'; cx.lineWidth = 2; cx.strokeRect(bx, by, bs, bs) }
        if (hd && hd[2] === z && hd[3] === w) { cx.strokeStyle = '#fff'; cx.shadowColor = '#ffd27a'; cx.shadowBlur = 12; cx.lineWidth = 2; cx.strokeRect(bx - 1.5, by - 1.5, bs + 3, bs + 3); cx.shadowBlur = 0 }
      }
      if (hd && state !== 'idle') {   /* the keys that lead to the neighbouring slices */
        const X0 = ax + hd[2] * (bs + gp) + bs / 2, Y0 = ay + (N - 1 - hd[3]) * (bs + gp) + bs / 2;
        [[1, 0, '#58a8ff', 'E'], [-1, 0, '#58a8ff', 'Q'], [0, 1, '#ffc94a', 'R'], [0, -1, '#ffc94a', 'F']].forEach(([dz, dw, col, k]) => {
          const z2 = hd[2] + dz, w2 = hd[3] + dw; if (z2 < 0 || z2 >= N || w2 < 0 || w2 >= N) return; const X = X0 + dz * (bs / 2 + gp / 2), Y = Y0 - dw * (bs / 2 + gp / 2);
          cx.fillStyle = 'rgba(8,5,14,.9)'; cx.beginPath(); cx.arc(X, Y, 7.5, 0, 7); cx.fill(); cx.strokeStyle = col; cx.lineWidth = 1.5; cx.stroke(); txt(cx, k, X, Y + .5, '800 9px ' + FONT, col)
        })
      }
      txt(cx, 'Z →', ax + as / 2, ay + as + 11, '700 11px ' + FONT, '#7fb8ff');
      cx.save(); cx.translate(ax - 12, ay + as / 2); cx.rotate(-Math.PI / 2); txt(cx, 'W →', 0, 0, '700 11px ' + FONT, '#ffc94a'); cx.restore();
      if (hd) {
        drawBoard(cx, fx, fy, fs, hd[2], hd[3], true, t);
        cx.strokeStyle = warnT > 0 ? 'rgba(255,70,70,' + (.5 + .5 * Math.sin(t * 25)) + ')' : '#ffe2a8'; cx.lineWidth = 2.5; cx.strokeRect(fx, fy, fs, fs); if (warnT > 0) warnT -= dt * 1.5;
        txt(cx, 'YOUR SLICE · ' + CN[hd[3]] + ' (W ' + hd[3] + ', Z ' + hd[2] + ')', fx + fs / 2, fy - 11, '700 11px ' + FONT, '#e8d2a8');
        if (ready > 0 && state === 'play') { cx.fillStyle = 'rgba(8,5,14,.55)'; cx.fillRect(fx, fy, fs, fs); const n = Math.ceil(ready); txt(cx, n > 2 ? 'READY' : String(n), fx + fs / 2, fy + fs / 2 - 8, '800 ' + Math.round(fs / 6) + 'px ' + FONT, '#ffe2a8'); txt(cx, 'heading ' + DN[queue.length ? queue[queue.length - 1] : dir] + ' · you may turn now', fx + fs / 2, fy + fs / 2 + fs / 9, '600 13px ' + FONT, '#cfc6e6') }
      }
      if (hd && foods.length) {
        const f = foods.slice().sort((a, b) => d4(a, hd) - d4(b, hd))[0]; let x = W / 2 - 160; const y = H - 15;
        txt(cx, 'NEAREST FRUIT', x, y, '800 11px ' + FONT, '#ff7aa0', 'left'); x += 98;
        ['X', 'Y', 'Z', 'W'].forEach((n, i) => { const d = f[i] - hd[i]; txt(cx, n + (d > 0 ? '+' + d : d < 0 ? '−' + (-d) : ' 0'), x, y, '700 13px "JetBrains Mono",ui-monospace,monospace', d ? AX[i] : '#6f6a8c', 'left'); x += 44 });
        txt(cx, 'heading ' + DN[dir], x + 4, y, '700 12px ' + FONT, AX[dir >> 1], 'left')
      }
      if (dead > 0) { dead -= dt * .8; cx.fillStyle = 'rgba(255,60,60,' + clamp(dead, 0, 1) * .25 + ')'; cx.fillRect(0, 0, W, H) }
      if (msgT > 0 && state !== 'idle') { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '700 15px ' + FONT; const mw = cx.measureText(msg).width + 26; cx.fillStyle = 'rgba(12,7,20,.86)'; cx.fillRect(fx + fs / 2 - mw / 2, fy + 10, mw, 28); txt(cx, msg, fx + fs / 2, fy + 24, '700 15px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      const effs = Object.keys(eff).filter(k => eff[k] > 0).map(k => '<span style="color:' + PW[k][1] + '">' + PW[k][0] + ' ' + Math.ceil(eff[k]) + '</span>').join(' ') || '–';
      S.hud(state === 'idle' ? [] : [['LEVEL', level + ' / ' + LV], ['FRUIT', ate + ' / ' + need], ['LENGTH', sn.length], ['YOUR W', hd ? '▮'.repeat(hd[3] + 1) + '▯'.repeat(N - 1 - hd[3]) + ' ' + hd[3] : '-'], ['LIVES', '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(3 - Math.max(0, lives))], ['POWER', effs], ['SCORE', score.toLocaleString()]])
    }
  }

  /* ================= THE GAME HALL ================= */
  const CATS = [['real4d', '🔷 Real 4D', 'Solid 4D shapes, drawn live in 3D slices'], ['brain', '🧩 Puzzle and brain', 'Think in four dimensions'], ['action', '⚡ Action and speed', 'Fast hands, fast eyes'], ['explore', '🌌 Explore and build', 'Big 4D worlds to wander and make'], ['strategy', '♟️ Strategy', 'Plan, build and defend'], ['relax', '🌙 Relax and feel good', 'Slow, calm and beautiful']];
  /* id, page, name, tier, icon, blurb, medals, category, outside (a game that is not made by this file) */
  const META = [
    ['wdrift', 'w-drift', 'W-Drift', 'pro', '🌀', 'A falaj labyrinth in four dimensions: 12 levels of W doors, keys, crystals and djinn, seen one slice at a time.', 10, 'explore'],
    ['diver', 'slice-diver', 'Slice Diver', 'max', '🚀', 'Dive through five zones past live slices of all six regular 4D polytopes, phase gates and giant guardians.', 10, 'action'],
    ['orbit', 'orbit-zero', 'Orbit Zero', 'max', '🪐', 'Real 4D gravity, where no orbit is stable. 10 missions with W-gates, fuel cells, mines and 4D asteroids.', 10, 'explore'],
    ['snake', 'hypersnake', 'Hypersnake', 'max', '🐍', 'A desert serpent on a 5×5×5×5 board: 10 levels, power-ups and a map of all 25 slices.', 10, 'action'],
    ['craft', 'craft', 'XorCraft', 'max', '🧱', 'The full block world: mine, build and survive in 0D, 1D, 2D, 3D and 4D. Endless worlds.', 0, 'explore', 1],
    ['wscan', 'game', 'W-Scanner', 'free', '📡', 'Move your own W to find the 4D object, then name it from its 3D slice. Free for everyone.', 0, 'action', 1]];
  const HALLS = [];
  function hall(root) {
    let cat = store.get('hall-cat', 'all');
    function card([id, pg, name, tier, ic, blurb, na, , ext]) {
      const g = ext ? 0 : store.get('ach-' + id, []).length, open = can(tier), b = ext ? 0 : store.get(id, 0), db = ext ? 0 : store.get('daily-' + id + '-' + today(), 0);
      return '<a class="xgCard xgC-' + tier + (open ? '' : ' xgCLocked') + '" href="#' + pg + '"><div class="xgCArt"><span>' + ic + '</span></div><div class="xgCBody"><div class="xgCTop"><h3>' + name + '</h3><em>' + tier.toUpperCase() + '</em></div><p>' + blurb + '</p>' +
        (ext ? '<div class="xgCStats"><span>' + (tier === 'free' ? 'Free game' : 'Big world') + '<b>' + (tier === 'free' ? 'Play now' : 'Survival · Creative') + '</b></span></div>' : '<div class="xgCStats"><span>Best<b>' + b.toLocaleString() + '</b></span><span>Today<b>' + db.toLocaleString() + '</b></span><span>Medals<b>' + g + '/' + na + '</b></span></div>') +
        (open ? '<div class="xgCGo">Play →</div>' : '<div class="xgCGo xgCNeed">' + (tier === 'max' ? '💎 Max only' : '🔒 Pro') + '</div>') + '</div></a>'
    }
    function render() {
      const n = new Date(), ms = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime(), left = Math.floor(ms / 36e5) + ' h ' + Math.floor(ms % 36e5 / 6e4) + ' min';
      let medals = 0, total = 0; META.forEach(m => { if (!m[8]) { medals += store.get('ach-' + m[0], []).length; total += m[6] } });
      const tabs = '<div class="xgCats" role="tablist">' + [['all', '✨ All games']].concat(CATS.map(c => [c[0], c[1]])).concat([['max', '💎 Max only']]).map(([k, l]) => '<button type="button" role="tab" data-c="' + k + '" aria-selected="' + (k === cat) + '" class="' + (k === cat ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
      let body = '';
      if (cat === 'all') body = CATS.map(([k, l, sub]) => { const list = META.filter(m => m[7] === k); return list.length ? '<section class="xgCat"><h2>' + l + '<span>' + sub + '</span></h2><div class="xgCards">' + list.map(card).join('') + '</div></section>' : '' }).join('');
      else { const list = META.filter(m => cat === 'max' ? m[3] === 'max' : m[7] === cat), c = CATS.find(x => x[0] === cat); body = '<section class="xgCat"><h2>' + (c ? c[1] + '<span>' + c[2] + '</span>' : '💎 Max only<span>The biggest games, for XorVathor Max</span>') + '</h2><div class="xgCards">' + list.map(card).join('') + '</div></section>' }
      root.innerHTML = '<div class="xgHallTop"><div><b>🎮 ' + META.length + ' games</b><span>In six categories</span></div><div><b>🏅 ' + medals + ' of ' + total + ' medals</b><span>Win medals in every game</span></div><div><b>📅 Daily challenge</b><span>New one in ' + left + '. The same game for every player.</span></div><div><b>🌍 World top 10</b><span>In every game, for signed-in players</span></div></div>' + tabs + body;
      root.querySelectorAll('.xgCats button').forEach(b => b.onclick = () => { cat = b.dataset.c; store.set('hall-cat', cat); render() })
    }
    HALLS.push(render); render(); addEventListener('hashchange', () => { if (location.hash === '#arcade') render() }); setInterval(() => { if (location.hash === '#arcade' && !D.hidden) render() }, 60000)
  }

  const GAMES = { shadow: shadowLock, wdrift: wDrift, diver: sliceDiver, orbit: orbitZero, snake: hyperSnake };
  function boot() {
    D.querySelectorAll('.xgRoot[data-xg]').forEach(r => { const f = GAMES[r.dataset.xg]; if (f && !r.dataset.on) { r.dataset.on = '1'; try { f(r) } catch (e) { console.error(e) } } });
    D.querySelectorAll('.xgHall').forEach(r => { if (!r.dataset.on) { r.dataset.on = '1'; hall(r) } })
  }
  /* the engine, for the games in games4d-plus.js */
  window.XG = {
    shell, SFX, tone, noise, music, hum, store, clamp, ease, esc, txt, line, tri, mmss, tint, mix, wCol, FONT, AX, DIRS, I4, mul, apply, rot, mkShape, today, can,
    rand: () => R(), rnd: n => Math.floor(R() * n),
    sound(v) { if (v != null) { AU.on = !!v; store.set('sound', AU.on); D.querySelectorAll('.xgSnd').forEach(x => x.textContent = AU.on ? '🔊' : '🔇'); if (!AU.on) { music(false); hum(0) } } return AU.on },
    register(id, fn, meta) { GAMES[id] = fn; if (meta && !META.some(m => m[0] === id)) META.push(meta); boot(); HALLS.forEach(h => h()) }
  };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
