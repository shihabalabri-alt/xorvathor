/* XorVathor Pro and Max games, v2.
   Pro (Pro, Max and the free trial): Shadow Lock, W-Drift.  Max only: Slice Diver, Orbit Zero, Hypersnake.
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
    beacon: () => [660, 880, 1320].forEach((f, i) => tone(f, .35, 'sine', .11, 0, i * .07))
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

  /* ================= PRO · W-DRIFT =================
     A maze in four dimensions, seen one flat slice at a time. Phantoms hunt you through every slice. */
  function wDrift(root) {
    const EMAX = 6;
    let N = 3, open = null, pos = [0, 0, 0, 0], dp = [0, 0], shards = [], exit = [0, 0, 0, 0], got = 0, level = 1, score = 0, clock = 0, runT = 0, state = 'idle';
    let trans = 0, transTxt = '', energy = EMAX, regen = 0, msg = '', msgT = 0, bump = null, pop = 0, ph = [], phT = 0, caught = false, red = 0, cells = [];
    const id = p => ((p[3] * N + p[2]) * N + p[1]) * N + p[0];
    const inb = p => p.every(v => v >= 0 && v < N);
    let L = { gx: 0, gy: 0, cs: 1 };
    const S = shell(root, {
      id: 'wdrift', tier: 'pro', name: 'W-Drift', title: 'W-DRIFT', music: 82, frame, key, start: begin,
      intro: '<p>You are lost in a maze with four directions, and you can only see one flat slice of it. Blue doors lead up and down in Z, gold doors lead across in W, into other slices.</p><p>Find the 3 shards, then reach the portal before the drift clock runs out. From level 2, <b>phantoms</b> roam the maze through all four dimensions. You feel them in the slices next to yours before you see them.</p>',
      keys: '<b>←↑↓→</b> or <b>WASD</b> move · <b>Q</b> <b>E</b> Z down / up · <b>F</b> <b>R</b> W down / up · <b>P</b> pause',
      ach: [['portal', 'Escape artist', 'Reach your first portal'], ['l3', 'Slice walker', 'Reach level 3'], ['ghost', 'Untouchable', 'Clear a level with phantoms without being caught'], ['fast', 'Speed drifter', 'Reach a portal in under 25 seconds'], ['l6', 'Deep drifter', 'Reach level 6'], ['king', 'Drift king', 'Score 10,000 in one run']]
    });
    S.group('X Y', [['←', () => mv(1)], ['→', () => mv(0)], ['↑', () => mv(3)], ['↓', () => mv(2)]]);
    S.group('Z', [['Q −', () => mv(5)], ['E +', () => mv(4)]]);
    S.group('W', [['F −', () => mv(7)], ['R +', () => mv(6)]]); S.tools();
    S.wHint('4th direction: step through a gold door with <b>F</b> / <b>R</b> (or the W buttons) to move your own W. You see only the slice at your W; your W never changes unless you step.');
    root.xgState = () => ({ state, w: pos[3], z: pos[2], pos: pos.slice(), N, level, energy, open: open ? Array.from(open) : [], shards: shards.map(s => s.slice()), exit: exit.slice() });
    S.menu();
    function gen() {
      const n = N ** 4; open = new Uint8Array(n); const sn = new Uint8Array(n), st = [[0, 0, 0, 0]]; sn[0] = 1;
      while (st.length) {
        const c = st[st.length - 1], nb = [];
        for (let d = 0; d < 8; d++) { const q = add(c, d); if (inb(q) && !sn[id(q)]) nb.push([d, q]) }
        if (!nb.length) { st.pop(); continue }
        const [d, q] = nb[rnd(nb.length)]; open[id(c)] |= 1 << d; open[id(q)] |= 1 << (d ^ 1); sn[id(q)] = 1; st.push(q)
      }
      for (let k = 0, m = Math.floor(n * .08); k < m; k++) { const c = [rnd(N), rnd(N), rnd(N), rnd(N)], d = rnd(8), q = add(c, d); if (inb(q)) { open[id(c)] |= 1 << d; open[id(q)] |= 1 << (d ^ 1) } }
      const dist = new Int16Array(n).fill(-1), qu = [[0, 0, 0, 0]]; dist[0] = 0;
      for (let h = 0; h < qu.length; h++) { const c = qu[h]; for (let d = 0; d < 8; d++)if (open[id(c)] >> d & 1) { const q = add(c, d); if (dist[id(q)] < 0) { dist[id(q)] = dist[id(c)] + 1; qu.push(q) } } }
      cells = qu; exit = qu[qu.length - 1];
      const far = qu.slice(Math.floor(qu.length * .35), qu.length - 1); shards = [];
      while (shards.length < 3 && far.length) shards.push(far.splice(rnd(far.length), 1)[0]);
      ph = []; const np = level < 2 ? 0 : Math.min(4, level - 1);
      for (let i = 0; i < np; i++) ph.push({ p: farCell() })
    }
    function farCell() { for (let k = 0; k < 200; k++) { const c = cells[Math.floor(cells.length * .4) + rnd(Math.ceil(cells.length * .6))]; if (c && c.reduce((s, x, i) => s + Math.abs(x - pos[i]), 0) >= Math.max(3, N)) return c.slice() } return cells[cells.length - 1].slice() }
    const par = () => 30 + N ** 4 * .25;
    function begin() { level = 1; score = 0; runT = 150; startLevel(); state = 'play' }
    function startLevel() { N = level < 3 ? 3 : level < 5 ? 4 : 5; pos = [0, 0, 0, 0]; gen(); dp = [0, 0]; got = 0; clock = 0; energy = EMAX; regen = 0; caught = false; phT = 0; trans = 1; transTxt = 'LEVEL ' + level + '  ·  ' + N + '×' + N + '×' + N + '×' + N + (ph.length ? '  ·  ' + ph.length + ' phantom' + (ph.length > 1 ? 's' : '') : '') }
    function say(s) { msg = s; msgT = 2.6 }
    function scr(x, y) { return [L.gx + (x + .5) * L.cs, L.gy + (y + .5) * L.cs] }
    function mv(d) {
      if (state !== 'play' || S.paused) return;
      if (!(open[id(pos)] >> d & 1)) { bump = { t: .18 }; S.sfx('bump'); return }
      if (d >= 4) { if (energy < 1) { say('Phase drive recharging…'); bump = { t: .18 }; S.sfx('bump'); return } energy--; regen = 0; S.sfx('phase') } else S.sfx('step');
      pos = add(pos, d);
      if (d >= 4) { dp = [pos[0], pos[1]]; trans = 1; transTxt = ['Z +1', 'Z −1', 'W +1', 'W −1'][d - 4] + '   ·   slice z' + pos[2] + ' w' + pos[3] }
      for (let i = shards.length - 1; i >= 0; i--)if (same(shards[i], pos)) { shards.splice(i, 1); got++; pop = 1; S.sfx('pick'); const s = scr(pos[0], pos[1]); S.burst(s[0], s[1], '#ff7ad9', 30, 180); say(got < 3 ? 'Shard ' + got + ' of 3' : 'All 3 shards! The portal is open.') }
      if (same(pos, exit)) { if (got >= 3) win(); else say('The portal is sealed. Find all 3 shards first.') }
      hitCheck()
    }
    function hitCheck() {
      for (const g of ph) if (same(g.p, pos) && state === 'play') {
        runT -= 15; caught = true; red = 1; S.sfx('boom'); S.shake(14); const s = scr(pos[0], pos[1]); S.burst(s[0], s[1], '#ff4d5e', 40, 220); say('A phantom caught you!  −15 seconds'); g.p = farCell()
      }
    }
    function stepPh() {
      for (const g of ph) {
        const o = open[id(g.p)], opts = []; for (let d = 0; d < 8; d++)if (o >> d & 1) opts.push(d); if (!opts.length) continue;
        let d;
        if (R() < .5) { let bv = 1e9; for (const dd of opts) { const q = add(g.p, dd), v = q.reduce((s, x, i) => s + Math.abs(x - pos[i]), 0); if (v < bv) { bv = v; d = dd } } } else d = opts[rnd(opts.length)];
        g.p = add(g.p, d)
      }
      hitCheck()
    }
    function win() {
      const clean = ph.length && !caught, b = 400 * level + Math.max(0, Math.round(par() - clock)) * 5 + (clean ? 300 : 0); score += b; runT += 45 + level * 15; state = 'won';
      say('Portal reached  +' + b + (clean ? '  (untouched +300)' : '') + '   ·   +' + (45 + level * 15) + 's'); pop = 1; S.sfx('level'); S.shake(5);
      const s = scr(pos[0], pos[1]); S.burst(s[0], s[1], '#5ee38a', 60, 300);
      S.ach('portal'); if (clock < 25) S.ach('fast'); if (clean) S.ach('ghost'); if (score >= 10000) S.ach('king');
      setTimeout(() => { level++; if (level >= 3) S.ach('l3'); if (level >= 6) S.ach('l6'); startLevel(); state = 'play' }, 1500)
    }
    function key(k, down) {
      if (!down || state === 'idle') return false;
      const m = { ArrowLeft: 1, a: 1, ArrowRight: 0, d: 0, ArrowUp: 3, w: 3, ArrowDown: 2, s: 2, q: 5, e: 4, f: 7, r: 6 }[k];
      if (m == null) return false; mv(m); return true
    }
    function ghost(cx, X, Y, r, t) {
      cx.save(); cx.fillStyle = '#ff4d5e'; cx.shadowColor = '#ff4d5e'; cx.shadowBlur = 20; cx.beginPath();
      cx.arc(X, Y - r * .15, r, Math.PI, 0); for (let i = 0; i <= 6; i++) { const x = X + r - i * (2 * r / 6); cx.lineTo(x, Y + r * .75 + Math.sin(t * 8 + i * 1.7) * r * .15 * (i % 2 ? 1 : -1)) } cx.closePath(); cx.fill();
      cx.shadowBlur = 0; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(X - r * .35, Y - r * .2, r * .2, 0, 7); cx.arc(X + r * .35, Y - r * .2, r * .2, 0, 7); cx.fill(); cx.restore()
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      if (state === 'play') {
        clock += dt; runT -= dt;
        if (ph.length && (phT += dt) >= Math.max(.5, 1.05 - level * .06)) { phT = 0; stepPh() }
        if (runT <= 0) { runT = 0; state = 'idle'; S.finish(score, 'LOST IN THE DRIFT', 'The clock ran out on level <b>' + level + '</b>.') }
      }
      if (energy < EMAX && (regen += dt) >= 2.5) { energy++; regen = 0 }
      dp[0] += (pos[0] - dp[0]) * Math.min(1, dt * 16); dp[1] += (pos[1] - dp[1]) * Math.min(1, dt * 16);
      S.bg(red > 0 ? '255,60,80' : '120,170,255'); if (red > 0) red -= dt;
      if (!open) gen();
      const top = 64, wide = W > H * 1.2, nas = Math.min(100, W * .28);
      const gs = Math.max(120, wide ? Math.min(H - top - 44, W * .6) : Math.min(W - 30, H - top - 58 - nas));
      let as, gx, ax, ay; const gy = top + (wide ? Math.max(0, (H - top - 30 - gs) / 2) : 0);
      if (wide) { as = Math.max(90, Math.min(W - gs - 90, gs * .62, 280)); const tot = gs + 46 + as; gx = (W - tot) / 2; ax = gx + gs + 46; ay = gy + (gs - as) / 2 } else { as = nas; gx = (W - gs) / 2; ax = gx + gs - as; ay = gy + gs + 26 }
      const cs = gs / N, z = pos[2], w = pos[3]; L = { gx, gy, cs };
      cx.fillStyle = tint(z, w, N); cx.fillRect(gx, gy, gs, gs);
      cx.strokeStyle = 'rgba(255,255,255,.04)'; cx.lineWidth = 1;
      for (let i = 1; i < N; i++) { line(cx, [gx + i * cs, gy], [gx + i * cs, gy + gs]); line(cx, [gx, gy + i * cs], [gx + gs, gy + i * cs]) }
      const ts = Math.max(4, cs * .12);
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) {
        const o = open[id([x, y, z, w])], X = gx + x * cs, Y = gy + y * cs;
        cx.fillStyle = '#58a8ff'; if (o & 16) tri(cx, X + cs * .24, Y + cs * .27, ts, -Math.PI / 2); if (o & 32) tri(cx, X + cs * .24, Y + cs * .73, ts, Math.PI / 2);
        cx.fillStyle = '#ffc94a'; if (o & 64) tri(cx, X + cs * .76, Y + cs * .27, ts, 0); if (o & 128) tri(cx, X + cs * .76, Y + cs * .73, ts, Math.PI)
      }
      /* shards one door away in Z or W shimmer faintly where they are, with the step that reaches them */
      for (const s of shards) { const dz = s[2] - z, dw = s[3] - w; if (Math.abs(dz) + Math.abs(dw) === 1) { const [X, Y] = scr(s[0], s[1]); cx.strokeStyle = 'rgba(255,122,217,.45)'; cx.lineWidth = 1.5; cx.setLineDash([3, 4]); cx.beginPath(); cx.arc(X, Y, cs * .2, 0, 7); cx.stroke(); cx.setLineDash([]); txt(cx, dz ? (dz > 0 ? 'Z+' : 'Z−') : (dw > 0 ? 'W+' : 'W−'), X, Y + cs * .3, '700 ' + Math.max(8, Math.round(cs * .1)) + 'px ' + FONT, 'rgba(255,150,225,.8)') } }
      for (const s of shards) if (s[2] === z && s[3] === w) {
        const [X, Y] = scr(s[0], s[1]), r = cs * .17;
        cx.save(); cx.translate(X, Y); cx.rotate(t * 1.6); cx.fillStyle = '#ff7ad9'; cx.shadowColor = '#ff7ad9'; cx.shadowBlur = 18;
        cx.beginPath(); cx.moveTo(0, -r); cx.lineTo(r * .7, 0); cx.lineTo(0, r); cx.lineTo(-r * .7, 0); cx.closePath(); cx.fill(); cx.restore()
      }
      if (exit[2] === z && exit[3] === w) {
        const [X, Y] = scr(exit[0], exit[1]), ok = got >= 3, c = ok ? '#5ee38a' : '#ff8076';
        cx.strokeStyle = c; cx.shadowColor = c; cx.shadowBlur = ok ? 20 : 6; cx.lineWidth = 3; cx.setLineDash([cs * .1, cs * .07]); cx.lineDashOffset = t * 20;
        cx.beginPath(); cx.arc(X, Y, cs * .3, 0, 7); cx.stroke(); cx.setLineDash([]); cx.shadowBlur = 0;
        txt(cx, ok ? 'EXIT' : got + '/3', X, Y, '800 ' + Math.max(9, Math.round(cs * .13)) + 'px ' + FONT, c)
      }
      for (const g of ph) {
        const dz = g.p[2] - z, dw = g.p[3] - w, [X, Y] = scr(g.p[0], g.p[1]);
        if (!dz && !dw) ghost(cx, X, Y, cs * .22, t);
        else if (Math.abs(dz) + Math.abs(dw) === 1) {
          cx.strokeStyle = 'rgba(255,77,94,' + (.35 + .25 * Math.sin(t * 6)) + ')'; cx.lineWidth = 2; cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(X, Y, cs * .3, 0, 7); cx.stroke(); cx.setLineDash([]);
          txt(cx, dz ? (dz > 0 ? 'Z+' : 'Z−') : (dw > 0 ? 'W+' : 'W−'), X, Y, '800 ' + Math.max(9, Math.round(cs * .12)) + 'px ' + FONT, 'rgba(255,120,130,.85)')
        }
      }
      cx.strokeStyle = 'rgba(235,240,255,.8)'; cx.lineWidth = Math.max(2, cs * .06); cx.lineCap = 'round';
      cx.strokeRect(gx, gy, gs, gs);
      for (let y = 0; y < N; y++)for (let x = 0; x < N; x++) {
        const o = open[id([x, y, z, w])], X = gx + x * cs, Y = gy + y * cs;
        if (x < N - 1 && !(o & 1)) line(cx, [X + cs, Y], [X + cs, Y + cs]);
        if (y < N - 1 && !(o & 4)) line(cx, [X, Y + cs], [X + cs, Y + cs])
      }
      if (state !== 'idle') {
        let bx = 0; if (bump && (bump.t -= dt) > 0) bx = Math.sin(bump.t * 60) * cs * .05; else bump = null;
        const X = gx + (dp[0] + .5) * cs + bx, Y = gy + (dp[1] + .5) * cs, r = cs * .2;
        cx.fillStyle = '#eaffff'; cx.shadowColor = '#7fe7ff'; cx.shadowBlur = 24; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); cx.shadowBlur = 0;
        if (pop > 0) { cx.strokeStyle = 'rgba(255,122,217,' + pop + ')'; cx.lineWidth = 2; cx.beginPath(); cx.arc(X, Y, r + (1 - pop) * cs, 0, 7); cx.stroke(); pop -= dt * 1.5 }
      }
      if (trans > 0) {
        cx.globalAlpha = clamp(trans, 0, 1) * .75; cx.fillStyle = tint(z, w, N, 20); cx.fillRect(gx, gy, gs, gs); cx.globalAlpha = clamp(trans * 1.4, 0, 1);
        txt(cx, transTxt, gx + gs / 2, gy + gs / 2, '800 ' + Math.round(Math.max(13, gs / 15)) + 'px ' + FONT, '#fff'); cx.globalAlpha = 1; trans -= dt * 1.3
      }
      const ac = as / N;
      txt(cx, '4D MAP', ax + as / 2, ay - 9, '700 10px ' + FONT, '#a9a4c8');
      for (let zz = 0; zz < N; zz++)for (let ww = 0; ww < N; ww++) {
        const X = ax + zz * ac, Y = ay + (N - 1 - ww) * ac;
        cx.fillStyle = tint(zz, ww, N, 14); cx.fillRect(X + 1, Y + 1, ac - 2, ac - 2);
        if (zz === z && ww === w) { cx.strokeStyle = '#eaffff'; cx.lineWidth = 2; cx.strokeRect(X + 1, Y + 1, ac - 2, ac - 2); cx.fillStyle = '#7fe7ff'; cx.beginPath(); cx.arc(X + 3 + (pos[0] + .5) / N * (ac - 6), Y + 3 + (pos[1] + .5) / N * (ac - 6), Math.max(1.5, ac * .08), 0, 7); cx.fill() }
        let k = 0; for (const s of shards) if (s[2] === zz && s[3] === ww) { cx.fillStyle = '#ff7ad9'; cx.beginPath(); cx.arc(X + ac * .25 + k * ac * .2, Y + ac * .78, Math.max(1.5, ac * .07), 0, 7); cx.fill(); k++ }
        for (const g of ph) if (g.p[2] === zz && g.p[3] === ww) { cx.fillStyle = '#ff4d5e'; cx.beginPath(); cx.arc(X + 3 + (g.p[0] + .5) / N * (ac - 6), Y + 3 + (g.p[1] + .5) / N * (ac - 6), Math.max(1.5, ac * .07), 0, 7); cx.fill() }
        if (exit[2] === zz && exit[3] === ww) { cx.strokeStyle = got >= 3 ? '#5ee38a' : '#ff8076'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(X + ac * .75, Y + ac * .25, Math.max(2, ac * .13), 0, 7); cx.stroke() }
      }
      txt(cx, 'Z →', ax + as / 2, ay + as + 10, '700 10px ' + FONT, '#58a8ff');
      cx.save(); cx.translate(ax - 10, ay + as / 2); cx.rotate(-Math.PI / 2); txt(cx, 'W →', 0, 0, '700 10px ' + FONT, '#ffc94a'); cx.restore();
      const lx2 = wide ? 142 : 22, ly1 = wide ? H - 17 : H - 34;
      cx.fillStyle = '#58a8ff'; tri(cx, 22, ly1, 5, -Math.PI / 2); txt(cx, 'Z doors (Q/E)', 32, ly1, '600 12px ' + FONT, '#9fc8ff', 'left');
      cx.fillStyle = '#ffc94a'; tri(cx, lx2, H - 17, 5, 0); txt(cx, 'W doors (F/R)', lx2 + 10, H - 17, '600 12px ' + FONT, '#ffe09a', 'left');
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); cx.font = '700 14px ' + FONT; const mw = cx.measureText(msg).width + 24; cx.fillStyle = 'rgba(6,5,11,.8)'; cx.fillRect(gx + gs / 2 - mw / 2, gy + 8, mw, 26); txt(cx, msg, gx + gs / 2, gy + 21, '700 14px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['LEVEL', level], ['SHARDS', got + ' / 3'], ['YOUR W', '▮'.repeat(w + 1) + '▯'.repeat(N - 1 - w) + ' ' + w], ['Z', z], ['CLOCK', mmss(runT)], ['PHASE', '◆'.repeat(energy) + '◇'.repeat(EMAX - energy)], ['SCORE', score.toLocaleString()], ['MODE', S.mode === 'daily' ? 'DAILY' : 'RUN']])
    }
  }

  /* ================= MAX · SLICE DIVER =================
     A real 3D world drawn on the graphics card. Every object in it is a 4D shape; you see its 3D slice at your W.
     Shift your W and the objects grow, shrink and vanish: dodge through the fourth dimension. */
  const DIVER_FS = `precision highp float;
uniform vec2 uRes;uniform float uT,uW,uZ,uHit,uHue,uRoll;uniform vec2 uP;uniform vec4 uO[10];uniform vec4 uQ[10];
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float box4(vec4 p,vec4 b){vec4 d=abs(p)-b;return length(max(d,0.))+min(max(max(d.x,d.y),max(d.z,d.w)),0.);}
float sd4(vec4 q,float ty,float s){
 if(ty<.5)return length(q)-s;
 if(ty<1.5)return box4(q,vec4(s*.6))-.04;
 if(ty<2.5)return max(length(q.xy)-s*.6,length(q.zw)-s*.6);
 if(ty<3.5)return length(vec2(length(q.xyz)-s*.72,q.w))-s*.3;
 if(ty<4.5)return length(q)-s;
 return box4(q,vec4(3.6,2.6,.22,.42))-.3;}
vec4 qOf(vec3 p,vec4 o,vec4 k){vec4 q=vec4(p-o.xyz,uW-o.w);if(k.x<4.5){q.xz=r2(k.z)*q.xz;q.yz=r2(k.z*.7)*q.yz;q.xw=r2(k.w-1.)*q.xw;}return q;}
float tun(vec3 p){return min(3.3-abs(p.x),2.3-abs(p.y));}
float map(vec3 p){float d=tun(p);for(int i=0;i<10;i++){vec4 k=uQ[i];if(k.w>.5){d=min(d,sd4(qOf(p,uO[i],k),k.x,k.y));}}return d;}
vec3 nor(vec3 p){vec2 e=vec2(.002,-.002);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
vec3 pal(float h){return .5+.5*cos(6.2831*(h+vec3(0.,.33,.67)));}
vec3 wcol(float t){t=clamp(t,-1.,1.);return t<0.?mix(vec3(.92),vec3(.35,.66,1.),-t):mix(vec3(.92),vec3(1.,.79,.29),t);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;uv=r2(uRoll)*uv;
 vec3 ro=vec3(uP,0.),rd=normalize(vec3(uv,1.25));
 float t=.05,d=1.;vec3 p=ro;bool hit=false;float glow=0.;
 for(int s=0;s<72;s++){p=ro+rd*t;d=map(p);if(d<.0015*t){hit=true;break;}glow+=.012/(1.+d*d*30.);t+=d;if(t>48.)break;}
 vec3 bgc=vec3(.012,.008,.03);vec3 col=bgc;
 if(hit){
  vec3 n=nor(p);float best=tun(p);vec3 base;float emi=0.;
  vec2 g=abs(p.x)>3.24?vec2(p.y,p.z+uZ):vec2(p.x,p.z+uZ);
  vec2 f=abs(fract(g*vec2(1.,.5))-.5);float ln=smoothstep(.475,.5,max(f.x,f.y));
  base=mix(vec3(.018,.015,.04),pal(uHue+(p.z+uZ)*.003)*.75,ln);emi=ln*.6;
  for(int i=0;i<10;i++){vec4 k=uQ[i];if(k.w>.5){float di=sd4(qOf(p,uO[i],k),k.x,k.y);if(di<best){best=di;float dw=uW-uO[i].w;
   vec3 c=k.x<.5?vec3(.2,.9,1.):k.x<1.5?vec3(1.,.3,.85):k.x<2.5?vec3(.5,1.,.3):k.x<3.5?vec3(1.,.55,.2):k.x<4.5?vec3(1.,.85,.35):vec3(1.,.18,.32);
   base=mix(c,wcol(-dw*.8),.3);emi=k.x>3.5&&k.x<4.5?1.3:k.x>4.5?.45:.1;}}}
  vec3 L=normalize(vec3(.5,.8,-.4));float dif=max(dot(n,L),0.),rim=pow(1.-max(dot(n,-rd),0.),3.);
  col=base*(.16+.8*dif)+base*rim*1.3+base*emi;col+=pow(max(dot(reflect(rd,n),L),0.),24.)*.45;
 }
 col=mix(col,bgc,1.-exp(-t*.045));
 col+=glow*pal(uHue+.5)*.35;
 col+=uHit*vec3(.75,.05,.12);
 col*=1.-.4*dot(uv,uv);
 gl_FragColor=vec4(pow(max(col,0.),vec3(.4545)),1.);
}`;
  function sliceDiver(root) {
    const NO = 10;
    let px = 0, py = 0, vx = 0, vy = 0, W4 = 0, vw = 0, dist = 0, speed = 9, shields = 3, inv = 0, score = 0, orbs = 0, nears = 0, streak = 0, state = 'idle', nextZ = 18, hitFx = 0, sector = 1, msg = '', msgT = 0, phases = 0;
    const objs = []; for (let i = 0; i < NO; i++)objs.push({ on: false });
    const keys = {};
    let gl = null, prog = null; const U = {};
    const S = shell(root, {
      id: 'diver', tier: 'max', name: 'Slice Diver', title: 'SLICE DIVER', music: 73, frame, key, start: begin, away: () => { for (const k in keys) keys[k] = 0; hum(0) },
      check: () => gl ? '' : 'Slice Diver needs WebGL, and this browser has it switched off.',
      intro: '<p>Dive down an endless tunnel filled with <b>real 4D objects</b>: hyperspheres, tesseracts, duocylinders and spheritori, drawn live on your graphics card. You only ever see their 3D slice at your W.</p><p>Shift your W and they grow, shrink and vanish. Red <b>phase walls</b> fill the whole tunnel, and the only way past is through the fourth dimension. Gold orbs exist at only one W. The W gauge on the right shows which W is blocked ahead.</p>',
      keys: '<b>←↑↓→</b> or <b>WASD</b> steer · <b>Q</b> <b>E</b> shift W · <b>P</b> pause',
      ach: [['m1k', 'Diver', 'Dive 1,000 metres'], ['m5k', 'Abyss', 'Dive 5,000 metres'], ['phase', 'Ghost', 'Pass through a phase wall'], ['orbs', 'Collector', 'Collect 25 orbs in one dive'], ['near', 'Daredevil', '10 close calls in one dive'], ['legend', 'Legend', 'Score 50,000']]
    });
    const hold = k => [() => { keys[k] = 1 }, () => { keys[k] = 0 }];
    S.group('Steer', [['←', ...hold('l')], ['→', ...hold('r')], ['↑', ...hold('u')], ['↓', ...hold('d')]]);
    S.group('W', [['Q −', ...hold('wm')], ['E +', ...hold('wp')]]); S.tools();
    S.wHint('4th direction: hold <b>Q</b> / <b>E</b> (or the W buttons) to shift your W. Each shape shows its true slice at your W, so it grows, shrinks or vanishes. Let go and your W stays.');
    root.xgState = () => ({ state, w: W4, vw, dist, shields, objs: objs.filter(o => o.on).map(o => ({ type: o.type, w: o.w, size: o.size, tilt: o.tilt, z: o.z - dist })) });
    const gc = D.createElement('canvas'); gc.className = 'xgGL'; S.box.insertBefore(gc, S.cv);
    try {
      gl = gc.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }) || gc.getContext('experimental-webgl');
      if (gl) {
        const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s };
        prog = gl.createProgram(); gl.attachShader(prog, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, DIVER_FS)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        ['uRes', 'uT', 'uW', 'uZ', 'uHit', 'uHue', 'uRoll', 'uP', 'uO', 'uQ'].forEach(n => U[n] = gl.getUniformLocation(prog, n))
      }
    } catch (e) { console.error(e); gl = null }
    S.menu();
    let quality = .6, perfT = 0, perfN = 0;
    const UO = new Float32Array(NO * 4), UQ = new Float32Array(NO * 4);
    const r2 = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * x + s * y, -s * x + c * y] };
    function box4(q, b) { let o = 0, m = -1e9; for (let i = 0; i < 4; i++) { const d = Math.abs(q[i]) - b[i]; o += Math.max(d, 0) ** 2; m = Math.max(m, d) } return Math.sqrt(o) + Math.min(m, 0) }
    function sd4(q, ty, s) {
      if (ty === 0 || ty === 4) return Math.hypot(q[0], q[1], q[2], q[3]) - s;
      if (ty === 1) return box4(q, [s * .6, s * .6, s * .6, s * .6]) - .04;
      if (ty === 2) return Math.max(Math.hypot(q[0], q[1]) - s * .6, Math.hypot(q[2], q[3]) - s * .6);
      if (ty === 3) return Math.hypot(Math.hypot(q[0], q[1], q[2]) - s * .72, q[3]) - s * .3;
      return box4(q, [3.6, 2.6, .22, .42]) - .3
    }
    /* the same 4D distance the graphics card uses: q = (point − centre). Each shape spins only in the ordinary 3D planes XZ and YZ,
       then has a fixed tilt into W (XW). The spin never touches W, so while your W stays put, every slice keeps its size and shape:
       only your own W changes what you see. */
    function sdAt(o, x, y, zr, w) { const q = [x - o.x, y - o.y, zr, w - o.w]; if (o.type < 5) { let [a, b] = r2(q[0], q[2], o.ang); q[0] = a; q[2] = b; [a, b] = r2(q[1], q[2], o.ang * .7); q[1] = a; q[2] = b; [a, b] = r2(q[0], q[3], o.tilt || 0); q[0] = a; q[3] = b } return sd4(q, o.type, o.size) }
    /* how far each shape reaches in W from its centre (exact for the tilted shapes): the W gauge draws these bands */
    const wExt = o => { const s = Math.abs(Math.sin(o.tilt || 0)), c = Math.abs(Math.cos(o.tilt || 0)); return o.type === 5 ? .72 : o.type === 4 || o.type === 0 ? o.size : o.type === 3 ? o.size * (.72 * s + .3) : o.type === 1 ? o.size * .6 * (s + c) + .04 : o.size * .6 * (s + c) };
    function spawn(z) {
      const o = objs.find(x => !x.on); if (!o) return;
      const wall = dist > 250 && R() < Math.min(.3, .12 + dist / 20000), orb = !wall && R() < .3;
      Object.assign(o, { on: true, z, x: wall ? 0 : (R() * 2 - 1) * 2.3, y: wall ? 0 : (R() * 2 - 1) * 1.5, w: wall ? (R() * 2 - 1) * 1.4 : (R() * 2 - 1) * 1.8, type: wall ? 5 : orb ? 4 : rnd(4), size: orb ? .34 : .8 + R() * (.45 + Math.min(.5, dist / 6000)), ang: R() * 6, spin: wall ? 0 : (R() * 2 - 1) * 1.3, minD: 9, done: false });
      o.tilt = wall || orb ? 0 : R() * 1.2   /* a fixed lean into W: it never changes while the shape flies */
    }
    function reset() { px = py = vx = vy = W4 = vw = 0; dist = 0; speed = 9; shields = 3; inv = 0; score = 0; orbs = 0; nears = 0; streak = 0; phases = 0; nextZ = 18; sector = 1; objs.forEach(o => o.on = false) }
    function begin() { reset(); state = 'play'; say('Shift W with Q and E to slip past objects', 3) }
    function say(s, d) { msg = s; msgT = d || 1.8 }
    function key(k, down) {
      const m = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', q: 'wm', e: 'wp' }[k];
      if (!m) return false; keys[m] = down ? 1 : 0; return true
    }
    function hit() {
      if (inv > 0) return; shields--; inv = 1.4; hitFx = 1; streak = 0; S.sfx('boom'); S.shake(16);
      if (shields <= 0) { state = 'dead'; hum(0); setTimeout(() => { state = 'idle'; S.finish(score, 'HULL BREACH', 'You dove <b>' + Math.round(dist).toLocaleString() + ' m</b>, collected <b>' + orbs + '</b> orbs and slipped through <b>' + phases + '</b> phase walls.') }, 1300) }
      else say('Shield hit!  ' + shields + ' left', 1.4)
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time, live = state === 'play';
      if (live || state === 'idle') {
        const ax = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), ay = (keys.u ? 1 : 0) - (keys.d ? 1 : 0), aw = (keys.wp ? 1 : 0) - (keys.wm ? 1 : 0);
        if (live) {
          vx += (ax * 9 - vx * 4) * dt; vy += (ay * 9 - vy * 4) * dt; vw += (aw * 6 - vw * (aw ? 5 : 16)) * dt; if (!aw && Math.abs(vw) < .02) vw = 0;   /* let go of Q/E and your W settles at once */
          px = clamp(px + vx * dt, -2.85, 2.85); py = clamp(py + vy * dt, -1.85, 1.85); W4 = clamp(W4 + vw * dt, -2.4, 2.4);
          speed = Math.min(25, 9 + dist / 140); dist += speed * dt; score += speed * dt * (1 + Math.floor(streak / 5) * .5);
          if (dt > 0) hum(.25 + speed / 50)
        } else { dist += 6 * dt; px = Math.sin(t * .4) * 1.2; py = Math.sin(t * .3) * .6; vw = 0 }   /* the menu's fly-by never moves W: W moves only when you press Q or E */
        while (nextZ < dist + 46) { spawn(nextZ); nextZ += Math.max(4.2, 7.5 - dist / 700) * (.8 + R() * .5) }
        for (const o of objs) {
          if (!o.on) continue; o.ang += o.spin * dt;
          const zr = o.z - dist;
          if (zr < -3) { o.on = false; continue }
          if (!live) continue;
          if (Math.abs(zr) < 1.6) {
            const d = sdAt(o, px, py, -zr, W4); o.minD = Math.min(o.minD, d);
            if (o.type === 4) { if (d < .45) { o.on = false; orbs++; streak++; const g = Math.round(100 * (1 + Math.floor(streak / 5) * .5)); score += g; S.sfx('orb'); S.burst(W / 2, H / 2, '#ffd27a', 26, 260); say('Orb  +' + g); if (orbs >= 25) S.ach('orbs'); continue } }
            else if (d < .28) { hit(); o.done = true }
          }
          if (!o.done && zr < 0 && o.type !== 4) {
            o.done = true;
            if (o.minD >= .28) {
              let d3 = 9; for (const dz of [-.3, 0, .3]) d3 = Math.min(d3, sdAt(o, px, py, dz, o.w));
              if (o.type === 5) { phases++; streak++; score += 250; S.sfx('phase'); say('PHASE WALL  +250'); S.ach('phase'); S.burst(W / 2, H / 2, '#ff6b8a', 30, 300) }
              else if (d3 < .28) { streak++; score += 150; S.sfx('phase'); say('Phased through  +150') }
              else if (o.minD < .7) { nears++; streak++; score += 50; S.sfx('near'); say('Close call  +50'); if (nears >= 10) S.ach('near') }
            }
          }
        }
        if (live) {
          const sec = 1 + Math.floor(dist / 1000); if (sec > sector) { sector = sec; S.sfx('level'); S.toast('<b>Sector ' + sector + '</b><span>Faster, with more phase walls</span>') }
          if (dist >= 1000) S.ach('m1k'); if (dist >= 5000) S.ach('m5k'); if (score >= 50000) S.ach('legend')
        }
      }
      if (inv > 0) inv -= dt; if (hitFx > 0) hitFx -= dt * 2.2;
      if (gl) {
        const r = gc.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
        perfT += S.raw || 0; perfN++; if (perfT > 1.2) { const avg = perfT / perfN; if (avg > .028 && quality > .32) quality -= .06; else if (avg < .019 && quality < .85) quality += .04; perfT = 0; perfN = 0 }
        const gw = Math.max(64, Math.round(r.width * dpr * quality)), gh = Math.max(48, Math.round(r.height * dpr * quality));
        if (gc.width !== gw || gc.height !== gh) { gc.width = gw; gc.height = gh }
        gl.viewport(0, 0, gw, gh);
        objs.forEach((o, i) => { UO[i * 4] = o.x || 0; UO[i * 4 + 1] = o.y || 0; UO[i * 4 + 2] = (o.z || 0) - dist; UO[i * 4 + 3] = o.w || 0; UQ[i * 4] = o.type || 0; UQ[i * 4 + 1] = o.size || 1; UQ[i * 4 + 2] = o.ang || 0; UQ[i * 4 + 3] = o.on ? 1 + (o.tilt || 0) : 0 });
        const shk = S.shakeNow() * .004;
        gl.uniform2f(U.uRes, gw, gh); gl.uniform1f(U.uT, t); gl.uniform1f(U.uW, W4); gl.uniform1f(U.uZ, dist); gl.uniform1f(U.uHit, Math.max(0, hitFx) * .6);
        gl.uniform1f(U.uHue, .62 + sector * .13); gl.uniform1f(U.uRoll, -vx * .035 + (Math.random() - .5) * shk); gl.uniform2f(U.uP, px + (Math.random() - .5) * shk, py + (Math.random() - .5) * shk);
        gl.uniform4fv(U.uO, UO); gl.uniform4fv(U.uQ, UQ); gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      cx.clearRect(-30, -30, W + 60, H + 60);
      if (!gl) { cx.fillStyle = '#06050b'; cx.fillRect(0, 0, W, H); txt(cx, 'WebGL is switched off in this browser', W / 2, H / 2, '700 16px ' + FONT, '#ff8076') }
      if (state !== 'idle') {
        const c = wCol(W4 / 2.4); cx.strokeStyle = c; cx.lineWidth = 2; cx.globalAlpha = inv > 0 ? .4 + .4 * Math.sin(t * 30) : .85;
        cx.beginPath(); cx.arc(W / 2, H / 2, 16, 0, 7); cx.stroke(); cx.beginPath(); cx.arc(W / 2, H / 2, 2, 0, 7); cx.fillStyle = c; cx.fill(); cx.globalAlpha = 1
      }
      const gh2 = Math.min(H * .56, 300), gy0 = H / 2 - gh2 / 2 + 16, gx0 = W - 52, Yw = w => gy0 + gh2 / 2 - clamp(w / 2.6, -1, 1) * gh2 / 2;
      cx.fillStyle = 'rgba(6,5,11,.55)'; cx.fillRect(gx0 - 26, gy0 - 30, 62, gh2 + 52);
      txt(cx, 'W', gx0 + 5, gy0 - 16, '800 13px ' + FONT, '#ffc94a');
      const ahead = objs.filter(o => o.on && o.z - dist > 0 && o.z - dist < 30).sort((a, b) => a.z - b.z);
      for (const o of ahead) {
        const zr = o.z - dist, a = clamp(1 - zr / 30, .12, 1), e = wExt(o), y1 = Yw(o.w + e), y2 = Yw(o.w - e);
        if (o.type === 4) { cx.fillStyle = 'rgba(255,210,90,' + a + ')'; cx.beginPath(); cx.arc(gx0 + 18, Yw(o.w), 4, 0, 7); cx.fill() }
        else { cx.fillStyle = o.type === 5 ? 'rgba(255,50,80,' + a + ')' : 'rgba(200,190,255,' + a * .6 + ')'; cx.fillRect(o.type === 5 ? gx0 - 8 : gx0 - 2, y1, o.type === 5 ? 26 : 14, Math.max(2, y2 - y1)) }
      }
      cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 1; cx.strokeRect(gx0 - 8, gy0, 26, gh2);
      cx.fillStyle = wCol(W4 / 2.4); tri(cx, gx0 - 16, Yw(W4), 7, 0); cx.fillRect(gx0 - 8, Yw(W4) - 1, 26, 2);
      txt(cx, (W4 >= 0 ? '+' : '−') + Math.abs(W4).toFixed(1), gx0 + 5, gy0 + gh2 + 12, '700 11px ' + FONT, '#fff');
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT * 1.5, 0, 1); txt(cx, msg, W / 2, H * .3, '800 ' + Math.round(clamp(W / 30, 14, 22)) + 'px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['DEPTH', Math.round(dist).toLocaleString() + ' m'], ['YOUR W', (W4 >= 0 ? '+' : '−') + Math.abs(W4).toFixed(2)], ['SCORE', Math.round(score).toLocaleString()], ['SPEED', Math.round(speed * 3.6) + ' km/h'], ['SHIELDS', '◆'.repeat(Math.max(0, shields)) + '◇'.repeat(3 - Math.max(0, shields))], ['ORBS', orbs], ['COMBO', '×' + (1 + Math.floor(streak / 5) * .5).toFixed(1)]])
    }
  }

  /* ================= MAX · ORBIT ZERO =================
     4D gravity: it weakens with the cube of the distance, so no orbit is stable. Touch every beacon, avoid the mines. */
  function orbitZero(root) {
    const R0 = 3, CRASH = .32, LOST = 13, THR = .022, SPEED = 8, CATCH = .5;
    let p = [R0, 0, 0, 0], v = [0, 1 / R0, 0, 0], fuel = 100, level = 1, score = 0, lives = 3, bea = [], mines = [], state = 'idle', thr = {}, trail = [], trailT = 0, msg = '', msgT = 0, boom = null, grazed = false;
    const S = shell(root, {
      id: 'orbit', tier: 'max', name: 'Orbit Zero', title: 'ORBIT ZERO', music: 65, frame, key, start: begin, away: () => { thr = {}; hum(0) },
      intro: '<p>In our world, planets circle the Sun for billions of years. In 4D they can\'t: gravity weakens with the <b>cube</b> of the distance, and every orbit slowly spirals in or flies away. This is real 4D physics.</p><p>Fly a probe around a 4D star and touch every beacon. Beacons hide off in Z and W, where you can\'t see them. From level 4, dark-matter mines hide in the fourth dimension too. Watch the gauges and the dotted line that shows where you\'re falling.</p>',
      keys: '<b>←↑↓→</b> thrust X Y · <b>A</b> <b>D</b> thrust Z · <b>Q</b> <b>E</b> thrust W · <b>Space</b> brake · <b>P</b> pause',
      ach: [['first', 'First contact', 'Touch your first beacon'], ['l1', 'Orbiter', 'Clear level 1'], ['l3', 'Phase pilot', 'Clear level 3, the first with W'], ['graze', 'Sun-grazer', 'Fly within 0.6 of the star and live'], ['miser', 'Fuel miser', 'Clear a level with 60% fuel left'], ['l6', 'Deep space', 'Reach level 6']]
    });
    const hold = k => [() => { thr[k] = 1 }, () => { thr[k] = 0 }];
    S.group('X Y', [['←', ...hold('xl')], ['→', ...hold('xr')], ['↑', ...hold('yu')], ['↓', ...hold('yd')]]);
    S.group('Z', [['A −', ...hold('zm')], ['D +', ...hold('zp')]]);
    S.group('W', [['Q −', ...hold('wm')], ['E +', ...hold('wp')]]);
    S.group('', [['Brake', ...hold('br'), 'Brake (Space)']]); S.tools();
    S.wHint('4th direction: thrust in W with <b>Q</b> / <b>E</b> (or the W buttons). Each beacon and mine is a 4D ball: you see its slice at your W, radius √(r² − ΔW²). Only the star\'s real 4D gravity moves you when you let go.');
    root.xgState = () => ({ state, w: p[3], vw: v[3], p: p.slice(), level, fuel, bea: bea.map(b => ({ p: b.p.slice(), got: b.got })) });
    S.menu();
    const gauss = () => { let u = 0, w = 0; while (!u) u = R(); while (!w) w = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * w) };
    function resetShip() { p = [R0, 0, 0, 0]; v = [0, 1 / R0, 0, 0]; trail = [] }
    function place(lv, minD) {
      for (let g = 0; g < 400; g++) {
        const r = 2 + R() * 3; let u = [gauss(), gauss(), lv >= 2 ? gauss() * .8 : 0, lv >= 3 ? gauss() * .9 : 0]; const L = Math.hypot(...u) || 1; u = u.map(x => x / L * r);
        if (bea.every(b => d4(b.p, u) > minD) && mines.every(m => d4(m.p, u) > minD) && d4(u, [R0, 0, 0, 0]) > 1.2) return u
      } return null
    }
    function newLevel() {
      fuel = 100; resetShip(); bea = []; mines = []; grazed = false;
      const n = Math.min(7, 2 + level); for (let i = 0; i < n; i++) { const u = place(level, 1.3); if (u) bea.push({ p: u, got: false }) }
      const nm = level < 4 ? 0 : Math.min(4, level - 3); for (let i = 0; i < nm; i++) { const u = place(3, 1.1); if (u) mines.push({ p: u }) }
      say(level === 1 ? 'No orbit is stable in 4D. Keep correcting!' : level === 2 ? 'New: beacons off in Z. Use A and D.' : level === 3 ? 'New: beacons in W. Match the W gauge with Q and E.' : level === 4 ? 'New: dark-matter mines. Red rings are deadly.' : 'Level ' + level, 4)
    }
    function begin() { level = 1; score = 0; lives = 3; newLevel(); state = 'play' }
    function say(s, d) { msg = s; msgT = d || 2.4 }
    const acc = q => { const r2 = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3], r4 = r2 * r2; return q.map(x => -x / r4) };
    function crash(why) {
      const pp = pj(p); boom = { x: pp[0], y: pp[1], t: 1 }; lives--; state = 'dead'; thr = {}; hum(0); say(why, 1.6); S.sfx('boom'); S.shake(18); S.burst(pp[0], pp[1], '#ffb060', 60, 320);
      setTimeout(() => { if (lives <= 0) { state = 'idle'; resetShip(); S.finish(score, 'SIGNAL LOST', 'You reached level <b>' + level + '</b>.') } else { resetShip(); fuel = Math.max(fuel, 40); state = 'play' } }, 1500)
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
      if (!(dt > 0)) return tv;
      fuel = Math.max(0, fuel - tl * dt * 11); if (state === 'play') hum(tl);
      const T = dt * SPEED, n = Math.ceil(T / .006), h = T / n;
      for (let s = 0; s < n; s++) {
        const a = acc(p); for (let i = 0; i < 4; i++) { v[i] += (a[i] + tv[i] * THR) * h; p[i] += v[i] * h }
        const r = Math.hypot(...p);
        if (r < .6 && state === 'play') grazed = true;
        if (r < CRASH) { if (state === 'play') crash('Burned up in the star'); else resetShip(); return tv }
        if (r > LOST) { if (state === 'play') crash('Lost in deep 4D space'); else resetShip(); return tv }
        if (state === 'play') for (const m of mines) if (d4(m.p, p) < .35) { crash('Hit a dark-matter mine'); return tv }
      }
      if (grazed && Math.hypot(...p) > 1.2 && state === 'play') { S.ach('graze'); grazed = false }
      if (state === 'play') {
        for (const b of bea) if (!b.got && d4(b.p, p) < CATCH) { b.got = true; score += 250; say('Beacon  +250'); S.sfx('beacon'); const s = pj(b.p); S.burst(s[0], s[1], wCol(b.p[3] / 3), 40, 220); S.ach('first') }
        if (bea.length && bea.every(b => b.got)) {
          const bonus = Math.round(fuel) * 3 + level * 100; score += bonus; state = 'won'; hum(0); say('All beacons!  Fuel bonus +' + bonus, 2); S.sfx('level');
          if (level === 1) S.ach('l1'); if (level === 3) S.ach('l3'); if (fuel >= 60) S.ach('miser');
          setTimeout(() => { level++; if (level >= 6) S.ach('l6'); newLevel(); state = 'play' }, 1800)
        }
      }
      return tv
    }
    /* a 4D ball of radius r seen at your W: its slice is a ball of radius √(r² − ΔW²). Out of your slice it shows only as a faint dashed ghost. */
    function phased(cx, q, r, col, solid, t) {
      const s = pj(q), dw = q[3] - p[3], rs = Math.sqrt(Math.max(0, r * r - dw * dw));
      cx.strokeStyle = col; cx.lineWidth = 1.2; cx.globalAlpha = .35; cx.setLineDash([4, 5]); cx.lineDashOffset = t * 10; cx.beginPath(); cx.arc(s[0], s[1], r * sc, 0, 7); cx.stroke(); cx.setLineDash([]);
      if (rs > 0) { cx.globalAlpha = 1; cx.lineWidth = 2.5; cx.shadowColor = col; cx.shadowBlur = 16; cx.beginPath(); cx.arc(s[0], s[1], Math.max(1.5, rs * sc), 0, 7); cx.stroke(); cx.globalAlpha = .18; cx.fillStyle = col; cx.fill(); cx.shadowBlur = 0 }
      cx.globalAlpha = solid ? 1 : .5; return s
    }
    function frame(dt) {
      const { cx, W, H } = S, t = S.time;
      sc = Math.min(W * .8, H) / 14; ox = W * .45; oy = H * .55;
      const tv = state === 'dead' ? [0, 0, 0, 0] : sim(dt);
      if ((trailT += dt) > .05) { trailT = 0; trail.push(p.slice()); if (trail.length > 160) trail.shift() }
      S.bg('140,120,255');
      cx.lineWidth = 1;
      for (let r = 1; r <= 6; r++) { cx.strokeStyle = 'rgba(190,180,255,' + (r === R0 ? .12 : .05) + ')'; cx.beginPath(); cx.ellipse(ox, oy, r * sc, r * sc * ct, 0, 0, 7); cx.stroke() }
      /* the star is a 4D ball of light at W = 0: away from W = 0 you see a smaller slice of it */
      const pul = (1 + .06 * Math.sin(t * 3)) * Math.sqrt(Math.max(.06, 1 - (p[3] / 1.6) ** 2));
      const g = cx.createRadialGradient(ox, oy, 0, ox, oy, sc * 1.6 * pul); g.addColorStop(0, 'rgba(255,240,210,1)'); g.addColorStop(.18, 'rgba(255,190,110,.9)'); g.addColorStop(.45, 'rgba(255,120,60,.25)'); g.addColorStop(1, 'rgba(255,90,40,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(ox, oy, sc * 1.6 * pul, 0, 7); cx.fill();
      { const q = p.slice(), u = v.slice(); for (let i = 0; i < 520; i++) { const a = acc(q); for (let k = 0; k < 4; k++) { u[k] += a[k] * .03; q[k] += u[k] * .03 } const r = Math.hypot(...q); if (r < CRASH || r > LOST) break; if (i % 5 === 0) { const s = pj(q); cx.fillStyle = wCol(q[3] / 3, .55 * (1 - i / 520)); cx.fillRect(s[0] - 1, s[1] - 1, 2, 2) } } }
      for (let i = 1; i < trail.length; i++) { cx.strokeStyle = wCol(trail[i][3] / 3, i / trail.length * .8); cx.lineWidth = 2; line(cx, pj(trail[i - 1]), pj(trail[i])) }
      for (const m of mines) {
        const dw = m.p[3] - p[3], inph = Math.abs(dw) < .35, s = phased(cx, m.p, .35, '#ff4d5e', inph, t);
        cx.globalAlpha = inph ? 1 : .5; cx.strokeStyle = '#ff4d5e'; cx.lineWidth = 1.5;
        for (let k = 0; k < 8; k++) { const a = k * .785 + t; line(cx, [s[0] + Math.cos(a) * .35 * sc, s[1] + Math.sin(a) * .35 * sc], [s[0] + Math.cos(a) * .5 * sc, s[1] + Math.sin(a) * .5 * sc]) }
        if (!inph) txt(cx, 'W ' + (dw > 0 ? '+' : '−') + Math.abs(dw).toFixed(1), s[0], s[1] - .62 * sc, '700 10px ' + FONT, '#ff8a95'); cx.globalAlpha = 1
      }
      let tgt = null, td = 1e9;
      for (const b of bea) {
        if (b.got) continue; const d = d4(b.p, p); if (d < td) { td = d; tgt = b }
        const dw = b.p[3] - p[3], inph = Math.abs(dw) < CATCH, col = wCol(b.p[3] / 3), s = phased(cx, b.p, CATCH, col, inph, t);
        cx.fillStyle = col; cx.beginPath(); cx.arc(s[0], s[1], 3, 0, 7); cx.fill();
        if (!inph) txt(cx, 'W ' + (dw > 0 ? '+' : '−') + Math.abs(dw).toFixed(1), s[0], s[1] - CATCH * sc - 9, '700 11px ' + FONT, col);
        cx.globalAlpha = 1
      }
      const ps = pj(p);
      if (tgt && state === 'play') { const s = pj(tgt.p); cx.strokeStyle = 'rgba(255,255,255,.12)'; cx.setLineDash([2, 6]); cx.lineWidth = 1; line(cx, ps, s); cx.setLineDash([]) }
      if (state !== 'dead') {
        const fl = 10 + 4 * Math.random();
        cx.strokeStyle = 'rgba(255,170,90,.9)'; cx.lineWidth = 3;
        const sx = tv[0], sy = -(tv[1] * ct + tv[2] * st); if (Math.hypot(sx, sy) > .05) { line(cx, ps, [ps[0] - sx * fl, ps[1] - sy * fl]); if (Math.random() < .5) S.burst(ps[0] - sx * fl, ps[1] - sy * fl, '#ffb060', 1, 40) }
        if (Math.abs(tv[3]) > .05) { cx.strokeStyle = wCol(tv[3], .9); cx.lineWidth = 2; cx.beginPath(); cx.arc(ps[0], ps[1], 9 + 4 * Math.sin(t * 30), 0, 7); cx.stroke() }
        cx.fillStyle = '#fff'; cx.shadowColor = wCol(p[3] / 3); cx.shadowBlur = 18; cx.beginPath(); cx.arc(ps[0], ps[1], 5, 0, 7); cx.fill(); cx.shadowBlur = 0
      }
      if (boom) { boom.t -= dt * .8; if (boom.t <= 0) boom = null; else for (let k = 0; k < 3; k++) { cx.strokeStyle = 'rgba(255,' + (150 + k * 40) + ',80,' + boom.t + ')'; cx.lineWidth = 3 - k; cx.beginPath(); cx.arc(boom.x, boom.y, (1 - boom.t) * (60 + k * 30), 0, 7); cx.stroke() } }
      const gh = Math.min(H * .5, 260), gy0 = H / 2 - gh / 2 + 20;
      [['Z', 2, '#58a8ff'], ['W', 3, '#ffc94a']].forEach(([n, i, c], j) => {
        const x = W - 74 + j * 40;
        cx.fillStyle = 'rgba(255,255,255,.06)'; cx.fillRect(x - 5, gy0, 10, gh); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(x - 8, gy0 + gh / 2, 16, 1);
        txt(cx, n, x, gy0 - 14, '800 13px ' + FONT, c);
        const Y = val => gy0 + gh / 2 - clamp(val / 6, -1, 1) * gh / 2;
        for (const m of mines) { cx.fillStyle = 'rgba(255,77,94,.7)'; cx.fillRect(x - 6, Y(m.p[i]) - 1, 12, 2) }
        if (tgt) { cx.strokeStyle = c; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, Y(tgt.p[i]), 7, 0, 7); cx.stroke() }
        cx.fillStyle = '#fff'; tri(cx, x - 12, Y(p[i]), 6, 0)
      });
      txt(cx, 'you ▸  ○ beacon', W - 54, gy0 + gh + 16, '600 10px ' + FONT, '#a9a4c8');
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W * .45, 82, '700 15px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      if (state !== 'idle' && fuel <= 0) txt(cx, 'OUT OF FUEL: drifting', W * .45, H - 22, '700 13px ' + FONT, '#ff8076');
      const n = bea.filter(b => b.got).length;
      S.hud(state === 'idle' ? [] : [['LEVEL', level], ['BEACONS', n + ' / ' + bea.length], ['YOUR W', (p[3] >= 0 ? '+' : '−') + Math.abs(p[3]).toFixed(2)], ['FUEL', Math.round(fuel) + '%'], ['LIVES', '●'.repeat(Math.max(0, lives)) + '○'.repeat(3 - Math.max(0, lives))], ['SCORE', score.toLocaleString()], ['MODE', S.mode === 'daily' ? 'DAILY' : 'RUN']])
    }
  }

  /* ================= MAX · HYPERSNAKE =================
     Snake on a 5×5×5×5 grid: 625 rooms, eight ways to turn. The map shows all 25 slices at once. */
  function hyperSnake(root) {
    const N = 5;
    let sn = [], dir = 0, queue = [], food = null, prism = null, prismT = 0, eaten = 0, acc = 0, intv = .32, score = 0, state = 'idle', dead = 0, msg = '', msgT = 0, visited = new Set(), hp = [0, 0];
    const inb = p => p.every(v => v >= 0 && v < N);
    const S = shell(root, {
      id: 'snake', tier: 'max', name: 'Hypersnake', title: 'HYPERSNAKE', music: 87, frame, key, start: begin,
      intro: '<p>A snake in four dimensions. The board is 5 × 5 × 5 × 5: 625 rooms in 25 flat slices, all shown at once. Slices side by side are steps in Z; slices above and below are steps in W.</p><p>You can turn eight ways. Food in another slice may be just one step away in W. Rings show your body in the slices next to you, so you don\'t bite yourself from another dimension. Rainbow prisms give bonus points and cut your tail.</p>',
      keys: '<b>←↑↓→</b> or <b>WASD</b> X and Y · <b>Q</b> <b>E</b> Z · <b>F</b> <b>R</b> W · <b>P</b> pause',
      ach: [['l10', 'Hatchling', 'Grow to length 10'], ['l25', 'Serpent', 'Grow to length 25'], ['l50', 'Leviathan', 'Grow to length 50'], ['prism', 'Prismatic', 'Eat a rainbow prism'], ['tour', 'Tourist of 4D', 'Visit all 25 slices in one game'], ['blur', 'Blur', 'Reach top speed']]
    });
    S.group('X Y', [['←', () => turn(1)], ['→', () => turn(0)], ['↑', () => turn(2)], ['↓', () => turn(3)]]);
    S.group('Z', [['Q −', () => turn(5)], ['E +', () => turn(4)]]);
    S.group('W', [['F −', () => turn(7)], ['R +', () => turn(6)]]); S.tools();
    S.wHint('4th direction: turn into W with <b>F</b> / <b>R</b> (or the W buttons). Your W changes only on the steps you choose to take in W; the big board is the slice at your W.');
    root.xgState = () => ({ state, w: sn[0] ? sn[0][3] : null, head: sn[0] ? sn[0].slice() : null, body: sn.map(s => s.slice()), dir, queue: queue.slice(), len: sn.length, food: food && food.slice() });
    S.menu();
    function free() { for (let k = 0; k < 5000; k++) { const c = [rnd(N), rnd(N), rnd(N), rnd(N)]; if (!sn.some(s => same(s, c)) && !(food && same(food, c)) && !(prism && same(prism, c))) return c } return [0, 0, 0, 0] }
    function begin() { sn = [[2, 2, 2, 2], [1, 2, 2, 2], [0, 2, 2, 2]]; dir = 0; queue = []; eaten = 0; intv = .32; score = 0; acc = 0; prism = null; food = null; food = free(); visited = new Set(['2,2']); state = 'play' }
    function turn(d) { if (state !== 'play' || S.paused) return; const l = queue.length ? queue[queue.length - 1] : dir; if (d === l || d === (l ^ 1)) return; if (queue.length < 3) { queue.push(d); S.sfx('click') } }
    function say(s) { msg = s; msgT = 2 }
    function step() {
      if (queue.length) dir = queue.shift();
      const h = add(sn[0], dir), grow = food && same(h, food), gp = prism && same(h, prism);
      const body = grow ? sn : sn.slice(0, -1);
      if (!inb(h) || body.some(s => same(s, h))) { die(!inb(h) ? 'Hit the edge of 4D space' : 'Bit your own tail'); return }
      sn.unshift(h); visited.add(h[2] + ',' + h[3]); if (visited.size >= 25) S.ach('tour');
      if (dir >= 4) S.sfx('step');
      if (grow) {
        eaten++; score += 10 + Math.floor(eaten / 3) * 5; intv = Math.max(.11, intv * .965); food = free(); S.sfx('eat'); S.burst(hp[0], hp[1], '#ff5e8a', 16, 120);
        if (eaten % 5 === 0 && !prism) { prism = free(); prismT = 14; say('A prism appeared!') }
        if (sn.length >= 10) S.ach('l10'); if (sn.length >= 25) S.ach('l25'); if (sn.length >= 50) S.ach('l50'); if (intv <= .115) S.ach('blur')
      } else sn.pop();
      if (gp) { score += 60; prism = null; for (let i = 0; i < 2 && sn.length > 3; i++)sn.pop(); say('Prism  +60  ·  tail −2'); S.sfx('pick'); S.burst(hp[0], hp[1], '#b28cff', 30, 200); S.ach('prism') }
    }
    function die(why) { state = 'dead'; dead = 1; say(why); S.sfx('boom'); S.shake(14); setTimeout(() => { state = 'idle'; S.finish(score, 'GAME OVER', 'Your hypersnake grew to <b>' + sn.length + '</b> and visited <b>' + visited.size + '</b> of 25 slices.') }, 1300) }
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
      if (big) sn.forEach(s => { const dz = s[2] - z, dw = s[3] - w; if (Math.abs(dz) + Math.abs(dw) === 1) { const q = at(s[0], s[1]); cx.strokeStyle = dz ? 'rgba(88,168,255,.55)' : 'rgba(255,201,74,.55)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q[0], q[1], c * .3, 0, 7); cx.stroke() } });
      if (food && food[2] === z && food[3] === w) { const q = at(food[0], food[1]); cx.fillStyle = '#ff5e8a'; cx.shadowColor = '#ff5e8a'; cx.shadowBlur = big ? 18 : 8; cx.beginPath(); cx.arc(q[0], q[1], c * (.28 + .05 * Math.sin(S.time * 6)), 0, 7); cx.fill(); cx.shadowBlur = 0 }
      if (prism && prism[2] === z && prism[3] === w) { const q = at(prism[0], prism[1]); cx.save(); cx.translate(q[0], q[1]); cx.rotate(S.time * 2); cx.fillStyle = 'hsl(' + (S.time * 200 % 360) + ',90%,65%)'; cx.shadowColor = cx.fillStyle; cx.shadowBlur = 14; cx.fillRect(-c * .25, -c * .25, c * .5, c * .5); cx.restore() }
      for (let i = sn.length - 1; i >= 0; i--) { const s = sn[i]; if (s[2] !== z || s[3] !== w) continue; const q = at(s[0], s[1]); cx.fillStyle = segCol(i); const r = c * (i === 0 ? .42 : .34); cx.fillRect(q[0] - r, q[1] - r, r * 2, r * 2); if (i === 0 && !big) hp = q }
      if (big && sn[0] && sn[0][2] === z && sn[0][3] === w) { const q = at(sn[0][0], sn[0][1]); cx.fillStyle = '#06050b'; cx.beginPath(); cx.arc(q[0], q[1], c * .08, 0, 7); cx.fill() }
    }
    function frame(dt) {
      const { cx, W, H } = S;
      if (state === 'play') { acc += dt; while (acc >= intv && state === 'play') { acc -= intv; step() } if (prism && (prismT -= dt) <= 0) prism = null }
      S.bg(dead > 0 ? '255,60,60' : '150,110,255');
      const top = 64, wide = W > H * 1.3, avail = H - top - 40;
      const as = Math.max(150, wide ? Math.min(avail, W * .56) : Math.min(W - 30, avail - 10));
      const fs = wide ? Math.max(100, Math.min(avail - 40, W - as - 90)) : 0;
      const ax = wide ? (W - as - 40 - fs) / 2 : (W - as) / 2, ay = top + (avail - as) / 2;
      const gap = as * .025, bs = (as - gap * (N - 1)) / N, hd = sn[0];
      for (let z = 0; z < N; z++)for (let w = 0; w < N; w++) {
        const bx = ax + z * (bs + gap), by = ay + (N - 1 - w) * (bs + gap);
        drawBoard(cx, bx, by, bs, z, w, false);
        if (visited.has(z + ',' + w) && state !== 'idle') { cx.fillStyle = 'rgba(127,231,255,.05)'; cx.fillRect(bx, by, bs, bs) }
        if (food && food[2] === z && food[3] === w) { cx.strokeStyle = 'rgba(255,94,138,.7)'; cx.lineWidth = 1.5; cx.strokeRect(bx, by, bs, bs) }
        if (hd && hd[2] === z && hd[3] === w) { cx.strokeStyle = '#7fe7ff'; cx.shadowColor = '#7fe7ff'; cx.shadowBlur = 12; cx.lineWidth = 2; cx.strokeRect(bx - 1, by - 1, bs + 2, bs + 2); cx.shadowBlur = 0 }
      }
      txt(cx, 'Z →', ax + as / 2, ay + as + 12, '700 11px ' + FONT, '#58a8ff');
      cx.save(); cx.translate(ax - 12, ay + as / 2); cx.rotate(-Math.PI / 2); txt(cx, 'W →', 0, 0, '700 11px ' + FONT, '#ffc94a'); cx.restore();
      if (wide && hd) {
        const fx = ax + as + 40, fy = top + (avail - fs) / 2 - 10;
        drawBoard(cx, fx, fy, fs, hd[2], hd[3], true);
        cx.strokeStyle = '#7fe7ff'; cx.lineWidth = 2; cx.strokeRect(fx, fy, fs, fs);
        txt(cx, 'YOUR SLICE  z' + hd[2] + ' w' + hd[3], fx + fs / 2, fy - 12, '700 11px ' + FONT, '#a9a4c8')
      }
      if (hd && food) {
        let x = W / 2 - 150; const y = H - 18;
        txt(cx, 'FOOD', x, y, '800 12px ' + FONT, '#ff5e8a', 'left'); x += 46;
        ['X', 'Y', 'Z', 'W'].forEach((n, i) => { const d = food[i] - hd[i]; txt(cx, n + ' ' + (d > 0 ? '+' + d : d < 0 ? '−' + (-d) : '0'), x, y, '700 13px "JetBrains Mono",ui-monospace,monospace', d ? AX[i] : '#6f6a8c', 'left'); x += 52 });
        txt(cx, 'heading ' + DN[dir], x + 8, y, '700 12px ' + FONT, DC[dir], 'left')
      }
      if (dead > 0) { dead -= dt * .8; cx.fillStyle = 'rgba(255,60,60,' + clamp(dead, 0, 1) * .25 + ')'; cx.fillRect(0, 0, W, H) }
      if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT, 0, 1); txt(cx, msg, W / 2, top + 6, '700 15px ' + FONT, '#fff'); cx.globalAlpha = 1 }
      S.hud(state === 'idle' ? [] : [['LENGTH', sn.length], ['YOUR W', hd ? '▮'.repeat(hd[3] + 1) + '▯'.repeat(N - 1 - hd[3]) + ' ' + hd[3] : '-'], ['SCORE', score.toLocaleString()], ['SPEED', (1 / intv).toFixed(1) + '/s'], ['SLICES', visited.size + ' / 25'], ['MODE', S.mode === 'daily' ? 'DAILY' : 'RUN']])
    }
  }

  /* ================= THE GAME HALL ================= */
  const CATS = [['real4d', '🔷 Real 4D', 'Solid 4D shapes, drawn live in 3D slices'], ['brain', '🧩 Puzzle and brain', 'Think in four dimensions'], ['action', '⚡ Action and speed', 'Fast hands, fast eyes'], ['explore', '🌌 Explore and build', 'Big 4D worlds to wander and make'], ['strategy', '♟️ Strategy', 'Plan, build and defend'], ['relax', '🌙 Relax and feel good', 'Slow, calm and beautiful']];
  /* id, page, name, tier, icon, blurb, medals, category, outside (a game that is not made by this file) */
  const META = [
    ['wdrift', 'w-drift', 'W-Drift', 'pro', '🌀', 'A 4D maze seen one slice at a time, with phantoms that hunt you through every dimension.', 6, 'explore'],
    ['diver', 'slice-diver', 'Slice Diver', 'max', '🚀', 'Fly through a real-time 3D world of 4D objects. Dodge through the fourth dimension.', 6, 'action'],
    ['orbit', 'orbit-zero', 'Orbit Zero', 'max', '🪐', 'Real 4D gravity: no orbit is stable. Touch every beacon, avoid the mines.', 6, 'explore'],
    ['snake', 'hypersnake', 'Hypersnake', 'max', '🐍', 'Snake on a 5×5×5×5 board with eight directions to turn.', 6, 'action'],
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
