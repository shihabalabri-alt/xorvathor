/* XorVathor plan designs: Pro "Gold Observatory" and Max "Infinity". Styles in themes.css.
   Turns on by itself for Pro and Max members (html[data-plan]); Settings › Appearance › "My plan's design" turns it off. */
(function () {
  'use strict';
  const D = document, H = D.documentElement, KEY = 'xv-pd';
  let sparks = [], lastSpark = 0, cur = '', gl = null, prog = null, U = {}, raf = 0, last = 0, scale = .5, slow = 0, mouse = [.5, .5], fx = null, fxc = null, dust = [], t0 = performance.now();
  const off = () => { try { return localStorage.getItem(KEY) === 'off' } catch (e) { return false } };
  const reduce = () => H.dataset.motion === 'reduce' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches && H.dataset.motion !== 'full');
  const peek = () => { try { return +sessionStorage.getItem('xv-maxpeek') > Date.now() } catch (e) { return false } };
  const want = () => { const p = H.dataset.plan; if (p !== 'max' && peek()) return 'max'; const q = p === 'trial' ? 'pro' : p; return (q === 'pro' || q === 'max') && !off() ? q : '' };

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}';
  /* PRO: warm silk light flowing across a dark observatory */
  const FS_PRO = 'precision mediump float;uniform vec2 R;uniform float T;uniform vec2 M;' + NOISE + `
void main(){vec2 uv=gl_FragCoord.xy/R;vec2 p=(gl_FragCoord.xy-.5*R)/R.y;float t=T*.035;
 vec2 q=vec2(fbm(p*1.3+t),fbm(p*1.3-t+3.1));float f=fbm(p*1.05+q*1.7+vec2(t*.6,-t*.3));
 float band=sin((p.y+p.x*.38)*4.2+f*6.5+T*.12);float band2=sin((p.y-p.x*.2)*7.+f*4.-T*.09);
 float silk=smoothstep(.55,1.,band)*.85+smoothstep(.75,1.,band2)*.35+smoothstep(.25,1.,f)*.3;
 vec3 base=vec3(.032,.02,.012),gold=vec3(1.,.74,.34),rose=vec3(1.,.44,.38),copper=vec3(.72,.36,.13);
 vec3 c=base+silk*mix(copper,gold,f)*.30+smoothstep(.55,.95,f)*rose*.10;
 c+=gold*.15*exp(-2.6*length(p-vec2(.78,.48)));c+=rose*.05*exp(-3.*length(p-vec2(-.9,-.55)));
 c+=gold*.05*exp(-7.*length(p-(M-.5)*vec2(R.x/R.y,1.)));
 c*=1.-.5*length(uv-.5);c+=(h(gl_FragCoord.xy+fract(T)*91.)-.5)*.022;
 gl_FragColor=vec4(max(c,0.),1.);}`;
  /* MAX: flying forever through a lattice of 4D tesseracts, each sliced live as it turns through W */
  const FS_MAX = `precision highp float;uniform vec2 R;uniform float T;uniform vec2 M;
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float box4(vec4 q,float b){vec4 d=abs(q)-b;return length(max(d,0.))+min(max(max(d.x,d.y),max(d.z,d.w)),0.);}
vec3 iri(float t){return .55+.45*cos(6.2831*(t+vec3(0.,.33,.67)));}
float hs(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
 vec3 ro=vec3(sin(T*.07)*1.5,cos(T*.05)*1.2,T*1.1);
 vec3 rd=normalize(vec3(p+(M-.5)*.3,1.25));rd.xy*=r2(T*.04);
 vec3 col=vec3(0.);float t=.3;
 for(int i=0;i<60;i++){vec3 pos=ro+rd*t;vec3 id=floor(pos/5.+.5);vec3 c=pos-5.*id;float ph=dot(id,vec3(1.7,3.1,5.3));
  vec4 q=vec4(c,sin(T*.35+ph)*.55);q.xw*=r2(T*.22+ph);q.yz*=r2(T*.15+ph*.5);q.zw*=r2(T*.11);
  float d=abs(box4(q,.62))-.012;float g=.0028/(.010+d*d*60.);
  col+=g*iri(ph*.11+t*.018+T*.025)*exp(-t*.085);t+=max(abs(d)*.55,.07);if(t>46.)break;}
 vec3 sd=floor(rd*260.);float st=step(.9965,hs(sd));col+=st*vec3(.8,.85,1.)*.6*(.5+.5*sin(T*2.+hs(sd+1.)*40.));
 col+=vec3(.45,.35,1.)*.07/(1.+dot(p,p)*7.);
 col=1.-exp(-col*.8);col*=.78-.4*dot(p,p);
 gl_FragColor=vec4(col,1.);}`;

  function setupGL(fs) {
    let cv = D.getElementById('pdBg'); if (!cv) { cv = D.createElement('canvas'); cv.id = 'pdBg'; cv.setAttribute('aria-hidden', 'true'); D.body.prepend(cv) }
    gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false }); if (!gl) return false;
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o };
    try {
      prog = gl.createProgram(); gl.attachShader(prog, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
    } catch (e) { console.warn('plan design:', e); gl = null; return false }
    gl.useProgram(prog); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = { R: gl.getUniformLocation(prog, 'R'), T: gl.getUniformLocation(prog, 'T'), M: gl.getUniformLocation(prog, 'M') }; return true
  }
  function drawGL(t) {
    if (!gl) return; const cv = gl.canvas, w = Math.max(2, Math.round(innerWidth * scale)), h = Math.max(2, Math.round(innerHeight * scale));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } gl.viewport(0, 0, w, h);
    gl.uniform2f(U.R, w, h); gl.uniform1f(U.T, t); gl.uniform2f(U.M, mouse[0], 1 - mouse[1]); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  /* PRO: a golden tesseract turning in 4D, with gold dust */
  const TV = []; for (let i = 0; i < 16; i++) TV.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  const TE = []; for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) { const j = i ^ (1 << k); if (j > i) TE.push([i, j]) }
  function setupFx() {
    fx = D.getElementById('pdFx'); if (!fx) { fx = D.createElement('canvas'); fx.id = 'pdFx'; fx.setAttribute('aria-hidden', 'true'); (D.getElementById('pdBg') || D.body.firstChild).after(fx) }
    fxc = fx.getContext('2d'); dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: .4 + Math.random() * 1.6, v: .004 + Math.random() * .012, p: Math.random() * 6.3 }))
  }
  function drawFx(t, dt) {
    if (!fxc) return; const dpr = Math.min(1.5, devicePixelRatio || 1), W = innerWidth, Hh = innerHeight;
    if (fx.width !== Math.round(W * dpr) || fx.height !== Math.round(Hh * dpr)) { fx.width = Math.round(W * dpr); fx.height = Math.round(Hh * dpr) }
    const c = fxc; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hh);
    const small = W < 900, cx = small ? W * .5 : W * .74, cy = small ? Hh * .42 : Hh * .44, S = Math.min(W, Hh) * (small ? .2 : .19);
    const a1 = t * .23, a2 = t * .17, a3 = t * .11 + (mouse[0] - .5) * .6;
    const P = TV.map(v => { let [x, y, z, w] = v; let c1 = Math.cos(a1), s1 = Math.sin(a1); [x, w] = [x * c1 - w * s1, x * s1 + w * c1]; c1 = Math.cos(a2); s1 = Math.sin(a2); [y, z] = [y * c1 - z * s1, y * s1 + z * c1]; c1 = Math.cos(a3); s1 = Math.sin(a3); [x, z] = [x * c1 - z * s1, x * s1 + z * c1];
      const k4 = 2.6 / (3.4 - w), X3 = x * k4, Y3 = y * k4, Z3 = z * k4, k3 = 3.2 / (4.6 - Z3); return [cx + X3 * k3 * S, cy + Y3 * k3 * S, w] });
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const [i, j] of TE) { const A = P[i], B = P[j], ww = (A[2] + B[2]) / 2, al = (small ? .18 : .34) * (.55 + .45 * (ww + 1) / 2);
      const g = c.createLinearGradient(A[0], A[1], B[0], B[1]); g.addColorStop(0, `rgba(255,${200 + A[2] * 25 | 0},120,${al})`); g.addColorStop(1, `rgba(255,${200 + B[2] * 25 | 0},120,${al})`);
      c.strokeStyle = g; c.lineWidth = 1.2 + (ww + 1) * .6; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke() }
    for (const v of P) { const r = 2 + (v[2] + 1) * 1.3; const g = c.createRadialGradient(v[0], v[1], 0, v[0], v[1], r * 5); g.addColorStop(0, `rgba(255,226,160,${small ? .3 : .55})`); g.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = g; c.beginPath(); c.arc(v[0], v[1], r * 5, 0, 7); c.fill() }
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 40 * dt; s.l -= dt } sparks = sparks.filter(s => s.l > 0);
    for (const s of sparks) { c.fillStyle = `rgba(255,${200 + (s.l * 40 | 0)},${120 + (s.l * 60 | 0)},${Math.min(1, s.l * 1.6)})`; c.beginPath(); c.arc(s.x, s.y, 1.2 + s.l * 1.6, 0, 7); c.fill() }
    for (const d of dust) { d.y -= d.v * dt; d.x += Math.sin(t * .3 + d.p) * .0003; if (d.y < -.02) { d.y = 1.02; d.x = Math.random() } const tw = .35 + .65 * Math.abs(Math.sin(t * .8 + d.p)); c.fillStyle = `rgba(255,214,140,${.35 * tw})`; c.beginPath(); c.arc(d.x * W, d.y * Hh, d.s, 0, 7); c.fill() }
    c.globalCompositeOperation = 'source-over'
  }
  function loop(now) {
    raf = 0; if (!cur) return; if (D.hidden || (D.querySelector('.page.on .xgRoot') && D.querySelector('.page.on canvas')) || D.querySelector('#mc:not(.mc-hidden)')) { raf = requestAnimationFrame(loop); return } /* a game is on screen: give it the whole graphics card */
    const dt = Math.min(.1, (now - last) / 1000 || .016); if (now - last < 30) { raf = requestAnimationFrame(loop); return }
    const ms = now - last; last = now; const t = (now - t0) / 1000;
    if (ms > 55) { if (++slow > 20) { scale = Math.max(.28, scale * .85); slow = 0 } } else slow = Math.max(0, slow - 1);
    drawGL(t); if (cur === 'pro') drawFx(t, dt);
    if (!reduce()) raf = requestAnimationFrame(loop)
  }
  function fonts(p) {
    if (D.getElementById('pdFont-' + p)) return; const l = D.createElement('link'); l.id = 'pdFont-' + p; l.rel = 'stylesheet';
    l.href = p === 'pro' ? 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap' : 'https://fonts.googleapis.com/css2?family=Unbounded:wght@500;600;700&display=swap'; D.head.appendChild(l)
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; ['pdBg', 'pdFx', 'pdLight'].forEach(id => { const e = D.getElementById(id); if (e) e.remove() }); gl = null; fx = fxc = null; H.classList.remove('pd', 'pd-pro', 'pd-max') }
  function intro() {
    if (reduce()) return; try { if (sessionStorage.getItem('xv-pd-intro')) return; sessionStorage.setItem('xv-pd-intro', '1') } catch (e) { }
    const o = D.createElement('div'); o.id = 'pdIntro'; o.innerHTML = '<b>0D</b><small>XorVathor Max · from zero to infinity</small>'; D.body.appendChild(o);
    const b = o.querySelector('b'), steps = ['0D', '1D', '2D', '3D', '4D', '∞']; let i = 0;
    const done = () => { o.classList.add('gone'); setTimeout(() => o.remove(), 700) }; o.onclick = done;
    const tick = () => { i++; if (i < steps.length) { b.textContent = steps[i]; setTimeout(tick, i === steps.length - 1 ? 900 : 230) } else done() }; setTimeout(tick, 320)
  }
  function apply() {
    const p = want(); if (p === cur) { if (p && reduce() && !raf) { last = 0; loop(performance.now() + 40) } return }
    stop(); cur = p; syncRow(); if (!p) return;
    H.classList.add('pd', 'pd-' + p); fonts(p);
    if (!setupGL(p === 'pro' ? FS_PRO : FS_MAX)) { const cv = D.getElementById('pdBg'); if (cv) cv.style.background = p === 'pro' ? 'radial-gradient(ellipse at 78% 20%,#3a2410,#0a0604 60%)' : 'radial-gradient(ellipse at 50% 50%,#1a0d40,#020107 65%)' }
    if (p === 'pro') setupFx(); else intro();
    scale = innerWidth * innerHeight > 2.2e6 ? .4 : .5; last = 0; raf = requestAnimationFrame(loop)
  }
  let tilted = null;
  /* light on the card under the pointer, and the tilt */
  addEventListener('pointermove', e => {
    mouse = [e.clientX / innerWidth, e.clientY / innerHeight]; if (!cur) return;
    if (cur === 'pro' && !reduce()) { const n = performance.now(); if (n - lastSpark > 28 && sparks.length < 90) { lastSpark = n; sparks.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - .5) * 40, vy: -20 - Math.random() * 30, l: .7 + Math.random() * .5 }) } }
    if (cur === 'max') { let lt = D.getElementById('pdLight'); if (!lt) { lt = D.createElement('div'); lt.id = 'pdLight'; D.body.appendChild(lt) } lt.style.transform = `translate(${e.clientX - 160}px,${e.clientY - 160}px)` }
    const c = e.target.closest && e.target.closest('.info,.lcard,.prPlan,.xgCard,.tsLockBox'); if (tilted && tilted !== c) { tilted.style.transform = ''; tilted = null } if (!c || reduce()) return;
    const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5, k = cur === 'max' ? 7 : 4;
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); c.style.setProperty('--tx', (px + .5) * 100 + '%');
    c.style.transform = `perspective(900px) rotateX(${(-py * k).toFixed(2)}deg) rotateY(${(px * k).toFixed(2)}deg) translateY(-3px)`; tilted = c
  }, { passive: true });
  /* Settings › Appearance: switch the plan design off or on */
  function syncRow() {
    let row = D.getElementById('stPlanLookRow'); const p = H.dataset.plan, paid = p === 'pro' || p === 'max';
    if (!row) { const m = D.getElementById('stMotion'), anchor = m && m.closest('.stRow'); if (!anchor) return;
      row = D.createElement('div'); row.className = 'stRow'; row.id = 'stPlanLookRow';
      row.innerHTML = '<div class="stL"><b>My plan’s design</b><span>The Pro and Max look of the whole site, with its moving background</span></div><div class="stC"><label class="stSw"><input type="checkbox" id="stPlanLook" aria-label="My plan’s design"><span></span></label></div>';
      anchor.after(row); row.querySelector('input').addEventListener('change', e => { try { localStorage.setItem(KEY, e.target.checked ? 'on' : 'off') } catch (x) { } apply() }) }
    row.hidden = !paid; const i = row.querySelector('input'); if (i) i.checked = !off()
  }
  new MutationObserver(apply).observe(H, { attributes: true, attributeFilter: ['data-plan', 'data-motion'] });
  addEventListener('hashchange', syncRow);
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', apply); else apply();
  setInterval(() => { const w = want(); if (w !== cur) apply() }, 1000);
  window.XV_DESIGN = { apply, off: () => { try { localStorage.setItem(KEY, 'off') } catch (e) { } apply() }, on: () => { try { localStorage.setItem(KEY, 'on') } catch (e) { } apply() } };
})();
