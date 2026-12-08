/* XorVathor: the real 4D games.
   One shared renderer draws true 4D shapes on the graphics card: the screen shows the solid, lit 3D slice of each shape at the
   viewer's W, so shapes grow, shrink, change form and vanish as they move through the fourth dimension.
   Shapes: hypersphere, tesseract, 16-cell, 24-cell, 5-cell, duocylinder, spheritorus, tiger, ditorus.
   Surfaces are tinted by their own 4th coordinate: gold on the +W side, blue on the −W side.
   Pro: Tesseract Tower, Cell Breaker, Pin Cell.   Max: Hyperpool, Slice Sculptor, Polytope Storm. */
(function () {
  'use strict';
  const X = window.XG; if (!X) return;
  const { shell, store, clamp, txt, tone, FONT, rot, mul } = X;
  const D = document, rnd = X.rnd, R = X.rand;
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const T = { sphere: 0, tess: 1, cell16: 2, cell24: 3, cell5: 4, duo: 5, sphtor: 6, tiger: 7, ditor: 8 };
  const NAMES = ['Hypersphere', 'Tesseract', '16-cell', '24-cell', '5-cell', 'Duocylinder', 'Spheritorus', 'Tiger', 'Ditorus'];
  const MAXO = 32;
  const I = () => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  const flat = M => { const a = new Float32Array(16); for (let r = 0; r < 4; r++)for (let c = 0; c < 4; c++)a[r * 4 + c] = M[r][c]; return a };
  const tmul = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2] + r[3] * v[3]); /* the shader's q*uA is M·q for the matrix sent row by row */
  function rr(cx, x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath() }
  const wcss = (t, a) => { t = clamp(t, -1, 1); const c = t < 0 ? [235 + (88 - 235) * -t, 235 + (168 - 235) * -t, 245 + (255 - 245) * -t] : [235 + 20 * t, 235 - 34 * t, 245 - 171 * t]; return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')' };

  /* ---------- the same distance functions as the shader, for game logic ---------- */
  function box4(q, b) { let o = 0, m = -1e9; for (let i = 0; i < 4; i++) { const d = Math.abs(q[i]) - b[i]; o += Math.max(d, 0) ** 2; m = Math.max(m, d) } return Math.sqrt(o) + Math.min(m, 0) }
  const A5 = 1 / Math.sqrt(5), L5 = Math.sqrt(3.2), V5 = [[1, 1, 1, -A5], [1, -1, -1, -A5], [-1, 1, -1, -A5], [-1, -1, 1, -A5], [0, 0, 0, 4 * A5]];
  function sdT(q, t, s) {
    const [x, y, z, w] = q, sum = Math.abs(x) + Math.abs(y) + Math.abs(z) + Math.abs(w);
    switch (t) {
      case 0: return Math.hypot(x, y, z, w) - s[0];
      case 1: return box4(q, s.map(v => v - .04)) - .04;
      case 2: return (sum - s[0]) * .5;
      case 3: { const k = s[0] * .7071; return Math.max(box4(q, [k, k, k, k]), (sum - 2 * k) * .5) }
      case 4: { let m = -1e9; for (const v of V5) m = Math.max(m, -(x * v[0] + y * v[1] + z * v[2] + w * v[3]) / L5); return m - s[0] * .25 }
      case 5: return Math.max(Math.hypot(x, y) - s[0], Math.hypot(z, w) - s[1]);
      case 6: return Math.hypot(Math.hypot(x, y, z) - s[0], w) - s[1];
      case 7: return Math.hypot(Math.hypot(x, z) - s[0], Math.hypot(y, w) - s[1]) - s[2];
      default: return Math.hypot(Math.hypot(Math.hypot(x, z) - s[0], y) - s[1], w) - s[2]
    }
  }
  /* how far a shape reaches in W from its centre (for "is it in my slice?") */
  const wReach = o => o.t === 0 || o.t === 2 || o.t === 3 ? o.s[0] : o.t === 1 ? o.s[3] : o.t === 4 ? o.s[0] : o.t === 5 ? o.s[1] : o.t === 6 ? o.s[1] : o.t === 7 ? o.s[1] + o.s[2] : o.s[2];

  /* ---------- the shader ---------- */
  const FS = `precision highp float;
uniform vec2 uRes;uniform float uT,uW,uFov,uFloor,uGrid;uniform vec3 uCam,uTgt,uBg,uFC;uniform int uN;
uniform vec4 uP[${MAXO}],uS[${MAXO}],uK[${MAXO}],uC[${MAXO}];uniform mat4 uA,uB;
float box4(vec4 q,vec4 b){vec4 d=abs(q)-b;return length(max(d,0.))+min(max(max(d.x,d.y),max(d.z,d.w)),0.);}
float sdT(vec4 q,float t,vec4 s){
 float sm=abs(q.x)+abs(q.y)+abs(q.z)+abs(q.w);
 if(t<.5)return length(q)-s.x;
 if(t<1.5)return box4(q,s-.04)-.04;
 if(t<2.5)return (sm-s.x)*.5;
 if(t<3.5){float k=s.x*.7071;return max(box4(q,vec4(k)),(sm-2.*k)*.5);}
 if(t<4.5){float a=.4472136;float m=max(max(dot(q,-vec4(1.,1.,1.,-a)),dot(q,-vec4(1.,-1.,-1.,-a))),max(dot(q,-vec4(-1.,1.,-1.,-a)),dot(q,-vec4(-1.,-1.,1.,-a))));m=max(m,dot(q,-vec4(0.,0.,0.,4.*a)));return m/1.7888544-s.x*.25;}
 if(t<5.5)return max(length(q.xy)-s.x,length(q.zw)-s.y);
 if(t<6.5)return length(vec2(length(q.xyz)-s.x,q.w))-s.y;
 if(t<7.5)return length(vec2(length(q.xz)-s.x,length(q.yw)-s.y))-s.z;
 return length(vec2(length(vec2(length(q.xz)-s.x,q.y))-s.y,q.w))-s.z;}
vec4 loc(vec3 p,int i,vec4 P,vec4 K){vec4 q=vec4(p,uW)-P;float m=floor(K.x/16.);
 if(m>.5&&m<1.5)q=q*uA;else if(m>1.5)q=q*uB;
 float c=cos(K.z),s=sin(K.z);q.xw=mat2(c,-s,s,c)*q.xw;c=cos(K.w);s=sin(K.w);q.yz=mat2(c,-s,s,c)*q.yz;return q;}
float map(vec3 p){float d=uFloor>-50.?p.y-uFloor:1e3;
 for(int i=0;i<${MAXO};i++){if(i>=uN)break;vec4 K=uK[i];float k=sdT(loc(p,i,uP[i],K),mod(K.x,16.),uS[i]);d=min(d,k);}return d;}
vec3 nor(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
vec3 wcol(float t){t=clamp(t,-1.,1.);return t<0.?mix(vec3(.92,.92,.96),vec3(.35,.66,1.),-t):mix(vec3(.92,.92,.96),vec3(1.,.79,.29),t);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
 vec3 f=normalize(uTgt-uCam),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);
 vec3 rd=normalize(uv.x*r+uv.y*u+uFov*f),ro=uCam;
 float t=0.,d=1.;bool hit=false;float glow=0.;
 for(int s=0;s<90;s++){vec3 p=ro+rd*t;d=map(p);if(d<.001*(1.+t)){hit=true;break;}glow+=.008/(1.+d*d*40.);t+=d*.9;if(t>70.)break;}
 vec3 sky=mix(uBg*1.6,uBg*.35,clamp(uv.y+.5,0.,1.));
 vec2 sg=floor((rd.xy/(abs(rd.z)+.6))*140.);float st=step(.996,hash(sg))*(.4+.6*hash(sg+3.));
 vec3 col=sky+st*.6;
 if(hit){vec3 p=ro+rd*t;vec3 n=nor(p);
  float best=uFloor>-50.?p.y-uFloor:1e3;vec3 base=uFC;float emi=0.;
  if(uFloor>-50.){vec2 g=abs(fract(p.xz*uGrid)-.5);float ln=smoothstep(.465,.5,max(g.x,g.y));base=mix(uFC,uFC*2.6+.08,ln);emi=ln*.25;}
  for(int i=0;i<${MAXO};i++){if(i>=uN)break;vec4 K=uK[i];vec4 q=loc(p,i,uP[i],K);float k=sdT(q,mod(K.x,16.),uS[i]);
   if(k<best){best=k;vec4 C=uC[i];float ws=fract(C.a)*2.;emi=floor(C.a)*.25;base=mix(C.rgb,C.rgb*wcol(q.w/max(.2,uS[i].x)),ws);}}
  vec3 L=normalize(vec3(.45,.85,.3));float dif=max(dot(n,L),0.);
  float ao=1.;for(int k=1;k<5;k++){float h=float(k)*.09;ao-=(h-map(p+n*h))*.55/float(k);}ao=clamp(ao,.25,1.);
  float rim=pow(1.-max(dot(n,-rd),0.),3.);float sp=pow(max(dot(reflect(rd,n),L),0.),32.);
  col=base*(.14+.85*dif)*ao+base*rim*.9+base*emi+sp*.5*ao+vec3(.06,.05,.12)*max(-n.y,0.);
  col=mix(col,sky,1.-exp(-t*t*.0006));}
 col+=glow*vec3(.35,.3,.8)*.5;
 col*=1.-.35*dot(uv,uv);
 gl_FragColor=vec4(pow(max(col,0.),vec3(.4545)),1.);}`;

  /* ---------- the renderer that each game uses ---------- */
  function R4(S) {
    const gc = D.createElement('canvas'); gc.className = 'xgGL'; S.box.insertBefore(gc, S.cv);
    let gl = null, U = {};
    try {
      gl = gc.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }) || gc.getContext('experimental-webgl');
      if (gl) {
        const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s };
        const prog = gl.createProgram(); gl.attachShader(prog, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        ['uRes', 'uT', 'uW', 'uFov', 'uFloor', 'uGrid', 'uCam', 'uTgt', 'uBg', 'uFC', 'uN', 'uP', 'uS', 'uK', 'uC', 'uA', 'uB'].forEach(n => U[n] = gl.getUniformLocation(prog, n))
      }
    } catch (e) { console.error(e); gl = null }
    const P = new Float32Array(MAXO * 4), Sz = new Float32Array(MAXO * 4), K = new Float32Array(MAXO * 4), C = new Float32Array(MAXO * 4);
    const r = { ok: !!gl, cam: [0, 4, -8], tgt: [0, 0, 0], fov: 1.5, w: 0, floor: -99, grid: 1, bg: [.03, .02, .07], fc: [.03, .03, .06], A: I(), B: I(), q: .7 };
    let perf = 0, pn = 0;
    /* o = {p:[x,y,z,w], t:type, s:[a,b,c,d], c:[r,g,b], e:glow 0..3, ws:W-tint 0..0.49, m:0|1|2 (matrix A or B), a1: XW turn, a2: YZ turn} */
    r.draw = objs => {
      if (!gl) return;
      if (S.raw > 0) { perf += S.raw; pn++; if (pn >= 20) { const ms = perf / pn; r.q = ms > 1 / 38 ? Math.max(.33, r.q * .88) : ms < 1 / 56 ? Math.min(1, r.q * 1.06) : r.q; perf = 0; pn = 0 } }
      const w = Math.max(1, Math.round(S.W * r.q)), h = Math.max(1, Math.round(S.H * r.q));
      if (gc.width !== w || gc.height !== h) { gc.width = w; gc.height = h }
      gl.viewport(0, 0, w, h);
      const n = Math.min(MAXO, objs.length);
      for (let i = 0; i < n; i++) {
        const o = objs[i], s = o.s || [1, 1, 1, 1], c = o.c || [1, 1, 1];
        P.set([o.p[0], o.p[1], o.p[2], o.p[3]], i * 4); Sz.set([s[0], s[1] == null ? s[0] : s[1], s[2] == null ? s[0] : s[2], s[3] == null ? s[0] : s[3]], i * 4);
        K.set([o.t + 16 * (o.m || 0), 0, o.a1 || 0, o.a2 || 0], i * 4); C.set([c[0], c[1], c[2], Math.floor(clamp(o.e || 0, 0, 12)) + clamp(o.ws == null ? .2 : o.ws, 0, .49)], i * 4)
      }
      gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uT, S.time); gl.uniform1f(U.uW, r.w); gl.uniform1f(U.uFov, r.fov); gl.uniform1f(U.uFloor, r.floor); gl.uniform1f(U.uGrid, r.grid);
      gl.uniform3fv(U.uCam, r.cam); gl.uniform3fv(U.uTgt, r.tgt); gl.uniform3fv(U.uBg, r.bg); gl.uniform3fv(U.uFC, r.fc); gl.uniform1i(U.uN, n);
      gl.uniform4fv(U.uP, P); gl.uniform4fv(U.uS, Sz); gl.uniform4fv(U.uK, K); gl.uniform4fv(U.uC, C);
      gl.uniformMatrix4fv(U.uA, false, flat(r.A)); gl.uniformMatrix4fv(U.uB, false, flat(r.B));
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    };
    /* a 3D point to the screen, the same way the shader casts its rays */
    r.proj = p => {
      const f = norm3(sub3(r.tgt, r.cam)), rt = norm3(cross3(f, [0, 1, 0])), u = cross3(rt, f), d = sub3(p, r.cam);
      const z = dot3(d, f); if (z < .05) return null; const x = dot3(d, rt) / z * r.fov, y = dot3(d, u) / z * r.fov;
      return [S.W / 2 + x * S.H, S.H / 2 - y * S.H, z]
    };
    /* the ray through a screen point */
    r.ray = (sx, sy) => { const f = norm3(sub3(r.tgt, r.cam)), rt = norm3(cross3(f, [0, 1, 0])), u = cross3(rt, f), ux = (sx - S.W / 2) / S.H, uy = -(sy - S.H / 2) / S.H; return norm3([ux * rt[0] + uy * u[0] + r.fov * f[0], ux * rt[1] + uy * u[1] + r.fov * f[1], ux * rt[2] + uy * u[2] + r.fov * f[2]]) };
    return r
  }
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] };
  const hsl = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0), f(8), f(4)] };
  const NEEDGL = 'This game draws real 4D shapes on your graphics card, and this browser has WebGL switched off.';
  /* the W ruler every game shows: where things are in the fourth dimension, and your slice */
  function wRuler(cx, x, y, h, lo, hi, w, marks, label) {
    rr(cx, x - 12, y - 6, 24, h + 12, 10); cx.fillStyle = 'rgba(8,7,18,.7)'; cx.fill();
    const g = cx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,201,74,.55)'); g.addColorStop(.5, 'rgba(235,235,245,.25)'); g.addColorStop(1, 'rgba(88,168,255,.55)'); cx.fillStyle = g; cx.fillRect(x - 2, y, 4, h);
    const Y = v => y + (hi - v) / (hi - lo) * h;
    for (const m of marks) { cx.fillStyle = m.c; cx.globalAlpha = m.a == null ? 1 : m.a; cx.beginPath(); cx.arc(x + (m.dx || 0), Y(clamp(m.w, lo, hi)), m.r || 4, 0, 7); cx.fill(); cx.globalAlpha = 1 }
    cx.fillStyle = '#fff'; cx.beginPath(); const yy = Y(clamp(w, lo, hi)); cx.moveTo(x - 16, yy - 6); cx.lineTo(x - 8, yy); cx.lineTo(x - 16, yy + 6); cx.fill();
    cx.strokeStyle = '#fff'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(x - 9, yy); cx.lineTo(x + 9, yy); cx.stroke();
    txt(cx, label || 'W', x, y - 16, '800 11px ' + FONT, '#cfcbe6'); txt(cx, '+', x + 18, y + 4, '700 11px ' + FONT, '#ffc94a'); txt(cx, '−', x + 18, y + h - 4, '700 11px ' + FONT, '#58a8ff')
  }
  function say(st, s, d) { st.msg = s; st.msgT = d || 2 }
  function drawMsg(S, st, dt, y) { if (st.msgT > 0) { st.msgT -= dt; S.cx.globalAlpha = clamp(st.msgT, 0, 1); txt(S.cx, st.msg, S.W / 2, y || 92, '800 18px ' + FONT, '#fff'); S.cx.globalAlpha = 1 } }

  /* ================= MAX · HYPERPOOL =================
     Billiards on a 4D table. The balls are hyperspheres rolling in X, Z and W. You see the slice at your W:
     a ball that is off in W looks smaller, and vanishes when it is a whole radius away. 12 pockets sit on the edges of the 4D table. */
  function hyperpool(root) {
    const TX = 4, TZ = 2.4, TW = 2.4, BR = .42, PR = .78;
    const POCK = []; for (const x of [-TX, 0, TX]) for (const z of [-TZ, TZ]) for (const w of [-TW, TW]) POCK.push([x, z, w]);
    const COLS = [[1, .3, .3], [1, .75, .2], [.3, .9, .45], [.3, .6, 1], [.8, .4, 1], [1, .45, .75], [.3, .95, .95], [.95, .95, .4], [1, .55, .25]];
    let balls = [], ang = 0, tilt = 0, power = 0, charging = false, moving = false, state = 'idle', shots = 0, pots = 0, score = 0, potNow = 0, peek = 0, viewW = 0, left = 0, cueIn = false;
    const st = { msg: '', msgT: 0 }, keys = {};
    const S = shell(root, {
      id: 'pool', tier: 'max', name: 'Hyperpool', title: 'HYPERPOOL', music: 82, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL, away: () => { for (const k in keys) keys[k] = 0 },
      intro: '<p>Billiards on a four-dimensional table. The nine balls are <b>hyperspheres</b>, and they roll in X, Z and W. You see the slice at your W. A ball that sits off in W looks smaller, and when it is a whole radius away, it vanishes.</p><p>Aim left and right, and tilt your shot into W. The 12 pockets are on the edges of the 4D table, so most of them are only visible from the right W. Sink all nine in as few shots as you can.</p>',
      keys: '<b>← →</b> aim · <b>↑ ↓</b> tilt into W · hold <b>Space</b> for power, let go to shoot · <b>Q</b> <b>E</b> look into W · <b>P</b> pause',
      ach: [['first', 'First pot', 'Sink a ball'], ['double', 'Double', 'Sink two balls with one shot'], ['wpot', 'Through W', 'Sink a ball with a shot tilted far into W'], ['clear', 'Table cleared', 'Sink all nine balls'], ['sharp', 'Sharpshooter', 'Clear the table in 12 shots or fewer'], ['pro', 'Pool of 4D', 'Score 2,500']]
    });
    const hold = k => [() => { keys[k] = 1 }, () => { keys[k] = 0 }];
    S.group('Aim', [['←', ...hold('l')], ['→', ...hold('r')]]); S.group('Tilt W', [['↑', ...hold('u')], ['↓', ...hold('d')]]);
    S.group('', [['● Shoot', () => charge(true), () => charge(false), 'Hold, then let go']]); S.group('Look W', [['Q', ...hold('q')], ['E', ...hold('e')]]); S.tools();
    const r = R4(S); r.floor = 0; r.grid = .5; r.fc = [.02, .07, .05]; r.bg = [.02, .03, .05]; r.fov = 1.45;
    S.menu();
    function rack() {
      balls = [{ x: -2.6, z: 0, w: 0, vx: 0, vz: 0, vw: 0, c: [1, 1, 1], cue: 1 }];
      const rows = [[[0, 0]], [[-.43, -.25], [.43, -.25], [0, .5]], [[-.86, -.5], [0, -.5], [.86, -.5], [-.43, .25], [.43, .25]]];
      let k = 0; rows.forEach((row, i) => row.forEach(([z, w]) => { balls.push({ x: 1.4 + i * .82, z, w, vx: 0, vz: 0, vw: 0, c: COLS[k], n: ++k }) }))
    }
    function begin() { rack(); ang = 0; tilt = 0; power = 0; charging = false; moving = false; shots = 0; pots = 0; score = 0; peek = 0; left = 20; state = 'play'; say(st, 'Hold Space to charge, let go to shoot', 3) }
    function charge(down) { if (state !== 'play' || moving || S.paused) return; if (down) { charging = true; power = 0 } else if (charging) { charging = false; shoot() } }
    function shoot() {
      const cue = balls[0], sp = 1.5 + power * 9.5, ca = Math.cos(tilt);
      cue.vx = Math.cos(ang) * ca * sp; cue.vz = Math.sin(ang) * ca * sp; cue.vw = Math.sin(tilt) * sp; moving = true; potNow = 0; cueIn = false; shots++; left--;
      tone(140 + power * 120, .12, 'triangle', .12); S.sfx('click')
    }
    function key(k, down) {
      if (state !== 'play') return false;
      if (k === ' ') { if (!(down && charging)) charge(down); return true }
      const m = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', q: 'q', e: 'e' }[k]; if (!m) return false; keys[m] = down ? 1 : 0; return true
    }
    function physics(dt) {
      const n = 6, h = dt / n;
      for (let it = 0; it < n; it++) {
        for (const b of balls) {
          if (b.in) continue; b.x += b.vx * h; b.z += b.vz * h; b.w += b.vw * h;
          const sp = Math.hypot(b.vx, b.vz, b.vw); if (sp > 0) { const ns = Math.max(0, sp - 1.1 * h) * (1 - .25 * h); const k = ns / sp; b.vx *= k; b.vz *= k; b.vw *= k }
          const lim = [[0, TX], [1, TZ], [2, TW]];
          for (const [ax, L] of lim) {
            const key = ax === 0 ? 'x' : ax === 1 ? 'z' : 'w', vk = 'v' + key;
            if (Math.abs(b[key]) > L - BR) {
              let pot = false; for (const p of POCK) if (Math.hypot(b.x - p[0], b.z - p[1], b.w - p[2]) < PR) pot = true;
              if (pot) { b.in = 1; b.vx = b.vz = b.vw = 0; potted(b); break }
              b[key] = Math.sign(b[key]) * (L - BR); b[vk] = -b[vk] * .82; if (Math.abs(b[vk]) > .6) tone(90, .06, 'sine', .05)
            }
          }
        }
        for (let i = 0; i < balls.length; i++)for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i], b = balls[j]; if (a.in || b.in) continue; const dx = b.x - a.x, dz = b.z - a.z, dw = b.w - a.w, d = Math.hypot(dx, dz, dw);
          if (d < 2 * BR && d > 1e-6) {
            const nx = dx / d, nz = dz / d, nw = dw / d, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz + (a.vw - b.vw) * nw, ov = (2 * BR - d) / 2;
            a.x -= nx * ov; a.z -= nz * ov; a.w -= nw * ov; b.x += nx * ov; b.z += nz * ov; b.w += nw * ov;
            if (rel > 0) { a.vx -= rel * nx; a.vz -= rel * nz; a.vw -= rel * nw; b.vx += rel * nx; b.vz += rel * nz; b.vw += rel * nw; tone(900 + rel * 60, .05, 'sine', Math.min(.12, .03 + rel * .02)) }
          }
        }
      }
    }
    function potted(b) {
      const p = r.proj([b.x, BR, b.z]); if (p) S.burst(p[0], p[1], 'rgb(' + b.c.map(v => v * 255 | 0) + ')', 26, 160);
      if (b.cue) { cueIn = true; S.sfx('fail'); return }
      pots++; potNow++; score += 100 * potNow; S.sfx('pick'); S.ach('first'); if (potNow >= 2) S.ach('double'); if (Math.abs(tilt) > .55) S.ach('wpot');
      say(st, potNow > 1 ? potNow + ' in one shot!  +' + 100 * potNow : 'Ball ' + b.n + ' down  +100', 1.6)
    }
    function settle() {
      moving = false;
      if (cueIn) { score = Math.max(0, score - 150); const cue = balls[0]; cue.in = 0; cue.x = -2.6; cue.z = 0; cue.w = 0; say(st, 'The white ball fell in.  −150', 1.8) }
      if (pots >= 9) { S.ach('clear'); if (shots <= 12) S.ach('sharp'); const bonus = left * 120; score += bonus; if (score >= 2500) S.ach('pro'); end('TABLE CLEARED', 'All nine down in <b>' + shots + '</b> shots. Shots left over: +' + bonus + '.'); return }
      if (left <= 0) { if (score >= 2500) S.ach('pro'); end('OUT OF SHOTS', 'You sank <b>' + pots + '</b> of 9 balls in 20 shots.') }
    }
    function end(t, l) { state = 'over'; S.sfx('level'); setTimeout(() => { state = 'idle'; S.finish(score, t, l) }, 1200) }
    let camA = 0;
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      const cue = balls[0] || { x: -2.6, z: 0, w: 0 };
      if (state === 'play') {
        if (!moving) { ang += ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * 1.4 * dt; tilt = clamp(tilt + ((keys.u ? 1 : 0) - (keys.d ? 1 : 0)) * .9 * dt, -1.1, 1.1) }
        peek = clamp(peek + ((keys.e ? 1 : 0) - (keys.q ? 1 : 0)) * 1.6 * dt, -2.4, 2.4);
        if (charging) power = Math.min(1, power + dt * .8);
        if (moving) { physics(dt); if (balls.every(b => b.in || Math.hypot(b.vx, b.vz, b.vw) < .03)) { balls.forEach(b => { b.vx = b.vz = b.vw = 0 }); settle() } }
      } else { camA += dt * .15; if (!balls.length) rack() }
      viewW += ((state === 'play' ? cue.w + peek : Math.sin(S.time * .4) * 1.2) - viewW) * Math.min(1, dt * 4); r.w = viewW;
      const a = state === 'play' ? ang : camA;
      const cam = state === 'play' ? [cue.x - Math.cos(a) * 6.2, 3.6, cue.z - Math.sin(a) * 6.2] : [Math.cos(a) * 9, 5.5, Math.sin(a) * 9];
      r.cam = r.cam.map((v, i) => v + (cam[i] - v) * Math.min(1, dt * 3)); const tg = state === 'play' ? [cue.x + Math.cos(a) * 2, 0, cue.z + Math.sin(a) * 2] : [0, 0, 0]; r.tgt = r.tgt.map((v, i) => v + (tg[i] - v) * Math.min(1, dt * 3));
      const objs = balls.filter(b => !b.in).map(b => ({ p: [b.x, BR, b.z, b.w], t: 0, s: [BR], c: b.c, e: b.cue ? 1 : 0, ws: .3 }));
      objs.push({ p: [TX + .3, .3, 0, 0], t: 1, s: [.2, .3, TZ + .5, TW + .5], c: [.35, .2, .12], ws: 0 }, { p: [-TX - .3, .3, 0, 0], t: 1, s: [.2, .3, TZ + .5, TW + .5], c: [.35, .2, .12], ws: 0 });
      objs.push({ p: [0, .3, TZ + .3, 0], t: 1, s: [TX + .5, .3, .2, TW + .5], c: [.35, .2, .12], ws: 0 }, { p: [0, .3, -TZ - .3, 0], t: 1, s: [TX + .5, .3, .2, TW + .5], c: [.35, .2, .12], ws: 0 });
      r.draw(objs);
      /* pockets near your W */
      for (const p of POCK) { const dw = Math.abs(p[2] - viewW); if (dw > PR + .4) continue; const q = r.proj([p[0], .02, p[1]]); if (!q) continue; cx.globalAlpha = clamp(1 - dw / (PR + .4), .15, 1); cx.strokeStyle = '#ffb3c6'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(q[0], q[1], 260 / q[2], 90 / q[2], 0, 0, 7); cx.stroke(); cx.globalAlpha = 1 }
      if (state === 'play' && !moving) {
        cx.setLineDash([6, 6]); cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 2; cx.beginPath(); let ok = false;
        for (let s = 0; s <= 6; s += .25) { const q = r.proj([cue.x + Math.cos(ang) * Math.cos(tilt) * s, BR, cue.z + Math.sin(ang) * Math.cos(tilt) * s]); if (!q) continue; ok ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); ok = true } cx.stroke(); cx.setLineDash([]);
        { const d = [Math.cos(ang) * Math.cos(tilt), Math.sin(ang) * Math.cos(tilt), Math.sin(tilt)]; let hb = null, hs = 1e9; for (const b of balls) { if (b.cue || b.in) continue; const o = [b.x - cue.x, b.z - cue.z, b.w - cue.w], tc = o[0] * d[0] + o[1] * d[1] + o[2] * d[2]; if (tc <= 0) continue; const q2 = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - tc * tc, R2 = 4 * BR * BR; if (q2 > R2) continue; const sh = tc - Math.sqrt(R2 - q2); if (sh < hs) { hs = sh; hb = b } }
          if (hb) { const gx = cue.x + d[0] * hs, gz = cue.z + d[1] * hs, gw = cue.w + d[2] * hs, q = r.proj([gx, BR, gz]); if (q) { cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(q[0], q[1], Math.max(6, 300 * BR / q[2]), 0, 7); cx.stroke() } txt(cx, 'This shot hits ball ' + hb.n + (Math.abs(hb.w - gw) > .05 || Math.abs(hb.w - viewW) > BR ? ' (off in W: ' + (hb.w - viewW >= 0 ? '+' : '−') + Math.abs(hb.w - viewW).toFixed(1) + ')' : ''), W / 2, H - 84, '800 14px ' + FONT, 'rgb(' + hb.c.map(v => v * 255 | 0) + ')') } else txt(cx, 'This shot hits no ball', W / 2, H - 84, '700 13px ' + FONT, '#a9a4c8') }
        const bw = 160, bx = W / 2 - bw / 2, by = H - 34; rr(cx, bx, by, bw, 10, 5); cx.fillStyle = 'rgba(255,255,255,.12)'; cx.fill(); rr(cx, bx, by, bw * power, 10, 5); cx.fillStyle = power > .8 ? '#ff6b5e' : '#ffd45e'; cx.fill(); txt(cx, 'POWER', W / 2, by - 10, '700 11px ' + FONT, '#cfcbe6');
        txt(cx, 'W tilt ' + (tilt >= 0 ? '+' : '−') + Math.abs(Math.round(tilt * 57)) + '°', W / 2, by - 28, '700 12px ' + MONO, wcss(tilt * 1.4))
      }
      wRuler(cx, W - 34, 90, Math.min(260, H - 170), -TW, TW, viewW, balls.filter(b => !b.in).map((b, i) => ({ w: b.w, c: 'rgb(' + b.c.map(v => v * 255 | 0) + ')', dx: ((i % 3) - 1) * 6, r: b.cue ? 5 : 4 })).concat([{ w: TW, c: '#ffb3c6', r: 3, dx: -8 }, { w: -TW, c: '#ffb3c6', r: 3, dx: -8 }]), 'W');
      drawMsg(S, st, dt);
      S.hud(state === 'idle' ? [] : [['SCORE', score.toLocaleString()], ['SUNK', pots + ' / 9'], ['SHOTS LEFT', left], ['YOUR W', (viewW >= 0 ? '+' : '') + viewW.toFixed(2)]])
    }
  }

  /* ================= PRO · TESSERACT TOWER =================
     Stack tesseracts. Each one slides along X, Z or W; drop it on the tower and what hangs over is cut off, in four dimensions. */
  function tesseractTower(root) {
    const HH = .2, AXES = ['x', 'z', 'w'];
    let tower = [], mv = null, debris = [], level = 0, state = 'idle', combo = 0, perfects = 0, score = 0, camY = 0, viewW = 0, spin = 0;
    const st = { msg: '', msgT: 0 };
    const S = shell(root, {
      id: 'tower', tier: 'pro', name: 'Tesseract Tower', title: 'TESSERACT TOWER', music: 110, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL,
      intro: '<p>Build a tower of <b>tesseracts</b>. Each new one slides back and forth along X, Z or W. Drop it on the tower, and the part that hangs over is cut off, in four dimensions.</p><p>When a block slides in W you cannot see it move in 3D: it only grows into your slice and fades out again. Watch the <b>W view</b> on the right to time it. Perfect drops make the tower grow back.</p>',
      keys: '<b>Space</b>, <b>Enter</b> or <b>tap</b> to drop · <b>P</b> pause',
      ach: [['l10', 'Ten high', 'Stack 10 tesseracts'], ['l25', 'Skyscraper', 'Stack 25 tesseracts'], ['l50', 'Into the clouds', 'Stack 50 tesseracts'], ['perfect', 'Perfect', 'Make a perfect drop'], ['combo5', 'In the zone', '5 perfect drops in a row'], ['wmaster', 'W-master', 'A perfect drop on a block sliding in W']]
    });
    S.group('', [['⬇ Drop', () => drop(), null, 'Drop (Space)']]); S.tools();
    const r = R4(S); r.floor = -HH; r.grid = .5; r.fc = [.03, .025, .07]; r.bg = [.05, .03, .09]; r.fov = 1.5;
    S.menu();
    S.cv.addEventListener('pointerdown', () => { if (state === 'play' && !S.paused) drop() });
    const col = i => hsl((200 + i * 17) % 360, 75, 60);
    function begin() { tower = [{ x: 0, z: 0, w: 0, sx: 1.4, sz: 1.4, sw: 1.4, y: 0, c: col(0) }]; debris = []; level = 0; combo = 0; perfects = 0; score = 0; state = 'play'; next() }
    function next() { const top = tower[tower.length - 1], ax = AXES[level % 3]; level++; mv = Object.assign({}, top, { y: top.y + HH * 2, c: col(level), ax, t: 0, sp: .75 + Math.min(1.5, level * .04) }); mv[ax] = -2.6 }
    function key(k, down) { if (!down || state !== 'play') return false; if (k === ' ' || k === 'Enter') { drop(); return true } return false }
    function drop() {
      if (state !== 'play' || !mv || S.paused) return; const top = tower[tower.length - 1], ax = mv.ax, sk = 's' + ax, d = mv[ax] - top[ax];
      if (Math.abs(d) < .07) { mv[ax] = top[ax]; combo++; perfects++; score += 2 + combo; S.ach('perfect'); if (combo >= 5) S.ach('combo5'); if (ax === 'w') S.ach('wmaster'); tone(523 * Math.pow(2, Math.min(combo, 12) / 12), .3, 'triangle', .12); say(st, combo > 1 ? 'PERFECT ×' + combo : 'PERFECT', 1.2); if (combo >= 3) { mv.sx = Math.min(1.4, mv.sx + .08); mv.sz = Math.min(1.4, mv.sz + .08); mv.sw = Math.min(1.4, mv.sw + .08) } }
      else {
        combo = 0; const keep = top[sk] * 2 - Math.abs(d);
        if (keep <= 0) { debris.push(Object.assign({}, mv, { vy: 0, life: 3 })); mv = null; state = 'over'; S.sfx('fail'); S.shake(8); setTimeout(() => { state = 'idle'; S.finish(score, 'THE TOWER IS DONE', 'You stacked <b>' + (level - 1) + '</b> tesseracts with <b>' + perfects + '</b> perfect drops.') }, 1600); return }
        const cut = Object.assign({}, mv); cut[sk] = (mv[sk] * 2 - keep) / 2; cut[ax] = mv[ax] + Math.sign(d) * (keep / 2); cut.vy = 0; cut.life = 2.5; debris.push(cut);
        mv[sk] = keep / 2; mv[ax] = top[ax] + d / 2; score += 1; tone(260, .12, 'square', .06); S.sfx('step')
      }
      const n = level; tower.push(mv); mv = null; if (n >= 10) S.ach('l10'); if (n >= 25) S.ach('l25'); if (n >= 50) S.ach('l50'); next()
    }
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      if (state === 'play' && mv) { mv.t += dt * mv.sp; mv[mv.ax] = -2.6 * Math.cos(mv.t * 1.3) }
      for (const d of debris) { d.vy -= 9 * dt; d.y += d.vy * dt; d.life -= dt } debris = debris.filter(d => d.life > 0);
      const topY = tower.length ? tower[tower.length - 1].y : 0; camY += (topY - camY) * Math.min(1, dt * 3); spin += dt * .2;
      const top = tower[tower.length - 1] || { w: 0 }; viewW += (top.w - viewW) * Math.min(1, dt * 3); r.w = viewW;
      r.cam = [Math.cos(spin) * 7.5, camY + 4.2, Math.sin(spin) * 7.5]; r.tgt = [0, camY - .6, 0];
      const blocks = tower.slice(-22).concat(mv ? [mv] : [], debris.slice(-6));
      r.draw(blocks.map(b => ({ p: [b.x, b.y, b.z, b.w], t: 1, s: [b.sx, HH, b.sz, b.sw], c: b.c, ws: .45, e: b === mv ? 1 : 0 })));
      /* the W view: the tower seen from the side, with W across */
      const pw = Math.min(170, W * .26), ph = Math.min(260, H - 150), px = W - pw - 16, py = 76;
      rr(cx, px, py, pw, ph, 12); cx.fillStyle = 'rgba(8,7,18,.72)'; cx.fill(); txt(cx, 'W VIEW', px + pw / 2, py + 14, '800 11px ' + FONT, '#cfcbe6');
      const sc = pw / 8, base = py + ph - 14, Y = y => base - (y - camY) * sc * 1.1 - ph * .45, Xw = w => px + pw / 2 + w * sc;
      cx.save(); rr(cx, px, py + 24, pw, ph - 26, 10); cx.clip();
      for (const b of blocks) { const y0 = Y(b.y + HH), y1 = Y(b.y - HH); cx.fillStyle = 'rgba(' + b.c.map(v => v * 255 | 0) + ',' + (b === mv ? .95 : .6) + ')'; cx.fillRect(Xw(b.w - b.sw), y0, b.sw * 2 * sc, y1 - y0) }
      cx.strokeStyle = 'rgba(255,255,255,.8)'; cx.setLineDash([4, 4]); cx.beginPath(); cx.moveTo(Xw(viewW), py + 24); cx.lineTo(Xw(viewW), py + ph); cx.stroke(); cx.setLineDash([]); cx.restore();
      txt(cx, '− W +', px + pw / 2, py + ph + 12, '700 11px ' + FONT, '#a9a4c8');
      if (mv) txt(cx, 'sliding in ' + mv.ax.toUpperCase(), px + pw / 2, py + ph + 28, '800 12px ' + FONT, mv.ax === 'w' ? '#ffc94a' : mv.ax === 'x' ? '#ff6b5e' : '#58a8ff');
      if (state === 'play' && mv) { const tp = tower[tower.length - 1], sk = 's' + mv.ax, ov = clamp((tp[sk] * 2 - Math.abs(mv[mv.ax] - tp[mv.ax])) / (tp[sk] * 2), 0, 1); const pc = Math.round(ov * 100); txt(cx, pc >= 95 ? 'LINED UP ' + pc + '%' : 'OVERLAP ' + pc + '%', W / 2, H - 30, '900 20px ' + FONT, pc >= 95 ? '#5ee38a' : pc > 60 ? '#ffd45e' : '#ff8a6b'); const bw = Math.min(240, W * .4); rr(cx, W / 2 - bw / 2, H - 18, bw, 6, 3); cx.fillStyle = 'rgba(255,255,255,.12)'; cx.fill(); rr(cx, W / 2 - bw / 2, H - 18, bw * ov, 6, 3); cx.fillStyle = pc >= 95 ? '#5ee38a' : '#ffd45e'; cx.fill() }
      drawMsg(S, st, dt);
      S.hud(state === 'idle' ? [] : [['HEIGHT', level - (mv ? 1 : 0)], ['SCORE', score], ['PERFECT', perfects], ['COMBO', '×' + combo]])
    }
  }

  /* ================= PRO · CELL BREAKER =================
     Break-out in a 4D room. The ball is a hypersphere, the bricks are 16-cells, your paddle is a tesseract you move in X, Z and W. */
  function cellBreaker(root) {
    const RX = 3, RY = 8, BRd = .32;
    let bricks = [], ball = null, pad = { x: 0, z: 0, w: 0 }, lives = 3, score = 0, state = 'idle', stuck = true, round = 1, hits = 0, streak = 0;
    const st = { msg: '', msgT: 0 }, keys = {};
    const S = shell(root, {
      id: 'breaker', tier: 'pro', name: 'Cell Breaker', title: 'CELL BREAKER', music: 96, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL, away: () => { for (const k in keys) keys[k] = 0 },
      intro: '<p>Break-out in a four-dimensional room. The bricks are <b>16-cells</b>, the ball is a <b>hypersphere</b>, and your paddle is a <b>tesseract</b>. The ball flies in X, Y, Z and W.</p><p>You see the slice at your paddle\'s W. When the ball drifts off in W it shrinks and disappears, so follow it with Q and E. The shadow on the floor shows where it will land, and the W ruler shows how far off it is.</p>',
      keys: '<b>← →</b> X · <b>↑ ↓</b> Z · <b>Q</b> <b>E</b> W · <b>Space</b> launch · <b>P</b> pause',
      ach: [['b10', 'Cracker', 'Break 10 cells'], ['b54', 'Clean room', 'Clear every cell of a round'], ['r3', 'Deep in', 'Reach round 3'], ['streak', 'Chain', 'Break 5 cells without touching the paddle'], ['wcatch', 'Blind catch', 'Catch the ball while it is out of your slice'], ['s5k', 'Breaker', 'Score 5,000']]
    });
    const hold = k => [() => { keys[k] = 1 }, () => { keys[k] = 0 }];
    S.group('X', [['←', ...hold('l')], ['→', ...hold('r')]]); S.group('Z', [['↑', ...hold('u')], ['↓', ...hold('d')]]); S.group('W', [['Q −', ...hold('q')], ['E +', ...hold('e')]]);
    S.group('', [['🚀', () => launch(), null, 'Launch (Space)']]); S.tools();
    const r = R4(S); r.floor = 0; r.grid = .5; r.fc = [.02, .02, .06]; r.bg = [.04, .02, .08]; r.fov = 1.35;
    build(); S.menu();
    function build() { bricks = []; const ys = round >= 2 ? [5.4, 6.5, 7.4] : [5.6, 6.8]; for (const y of ys) for (const x of [-2, 0, 2]) for (const z of [-2, 0, 2]) for (const w of [-2, 0, 2]) bricks.push({ x, y, z, w, hp: round >= 3 && y > 7 ? 2 : 1, c: hsl(y > 7 ? 30 : y > 6 ? 320 : 190, 80, 62), sp: (R() - .5) * 2 }) }
    function begin() { round = 1; lives = 3; score = 0; hits = 0; streak = 0; pad = { x: 0, z: 0, w: 0 }; build(); reset(); state = 'play' }
    function reset() { stuck = true; ball = { x: pad.x, y: .9, z: pad.z, w: pad.w, vx: 0, vy: 0, vz: 0, vw: 0 }; say(st, 'Press Space to launch', 2.5) }
    function launch() { if (state !== 'play' || !stuck || S.paused) return; stuck = false; const sp = 5.2 + round * .4; ball.vx = (R() - .5) * 1.6; ball.vz = (R() - .5) * 1.6; ball.vw = (R() - .5) * .8; ball.vy = Math.sqrt(sp * sp - ball.vx ** 2 - ball.vz ** 2 - ball.vw ** 2); S.sfx('turn') }
    function key(k, down) { if (state !== 'play') return false; if (k === ' ') { if (down) launch(); return true } const m = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', q: 'q', e: 'e' }[k]; if (!m) return false; keys[m] = down ? 1 : 0; return true }
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      if (state === 'play') {
        const sp = 4.2 * dt; pad.x = clamp(pad.x + ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * sp, -2.2, 2.2); pad.z = clamp(pad.z + ((keys.d ? 1 : 0) - (keys.u ? 1 : 0)) * sp, -2.2, 2.2); pad.w = clamp(pad.w + ((keys.e ? 1 : 0) - (keys.q ? 1 : 0)) * sp, -2.2, 2.2);
        if (stuck) Object.assign(ball, { x: pad.x, z: pad.z, w: pad.w, y: .9 });
        else {
          const n = 4, h = dt / n;
          for (let i = 0; i < n; i++) {
            ball.x += ball.vx * h; ball.y += ball.vy * h; ball.z += ball.vz * h; ball.w += ball.vw * h;
            for (const k of ['x', 'z', 'w']) if (Math.abs(ball[k]) > RX - BRd) { ball[k] = Math.sign(ball[k]) * (RX - BRd); ball['v' + k] *= -1; tone(300, .04, 'sine', .04) }
            if (ball.y > RY - BRd) { ball.y = RY - BRd; ball.vy = -Math.abs(ball.vy) }
            for (const b of bricks) {
              const dx = ball.x - b.x, dy = ball.y - b.y, dz = ball.z - b.z, dw = ball.w - b.w, d = Math.hypot(dx, dy, dz, dw);
              if (d < .62 + BRd) {
                const nx = dx / d, ny = dy / d, nz = dz / d, nw = dw / d, dot = ball.vx * nx + ball.vy * ny + ball.vz * nz + ball.vw * nw;
                if (dot < 0) { ball.vx -= 2 * dot * nx; ball.vy -= 2 * dot * ny; ball.vz -= 2 * dot * nz; ball.vw -= 2 * dot * nw }
                b.hp--; if (b.hp <= 0) { b.dead = 1; hits++; streak++; score += 50 * (1 + Math.floor(streak / 3)); const p = r.proj([b.x, b.y, b.z]); if (p && Math.abs(b.w - r.w) < .7) S.burst(p[0], p[1], 'rgb(' + b.c.map(v => v * 255 | 0) + ')', 22, 150); tone(600 + streak * 40, .12, 'triangle', .1); if (hits >= 10) S.ach('b10'); if (streak >= 5) S.ach('streak'); if (score >= 5000) S.ach('s5k') } else tone(200, .08, 'square', .06)
                break
              }
            }
            bricks = bricks.filter(b => !b.dead);
            if (ball.vy < 0 && ball.y < .4 + .12 + BRd && ball.y > .1 && Math.abs(ball.x - pad.x) < .9 + BRd && Math.abs(ball.z - pad.z) < .9 + BRd && Math.abs(ball.w - pad.w) < 1.15 + BRd) {
              const s = Math.hypot(ball.vx, ball.vy, ball.vz, ball.vw); ball.vx += (ball.x - pad.x) * 2.2; ball.vz += (ball.z - pad.z) * 2.2; ball.vw += (ball.w - pad.w) * 1.1; ball.vy = Math.abs(ball.vy) + 1.5;
              const k = s / Math.hypot(ball.vx, ball.vy, ball.vz, ball.vw); ball.vx *= k; ball.vy *= k; ball.vz *= k; ball.vw *= k; if (ball.vy < s * .45) { ball.vy = s * .45 }
              if (Math.abs(ball.w - r.w) > BRd) S.ach('wcatch'); streak = 0; S.sfx('click')
            }
          }
          if (ball.y < -1) { lives--; S.sfx('fail'); S.shake(8); if (lives <= 0) { state = 'over'; setTimeout(() => { state = 'idle'; S.finish(score, 'GAME OVER', 'You broke <b>' + hits + '</b> cells and reached round <b>' + round + '</b>.') }, 1200) } else reset() }
          if (!bricks.length) { S.ach('b54'); round++; if (round >= 3) S.ach('r3'); score += 500; say(st, 'Round ' + round + '!', 2); S.sfx('level'); build(); reset() }
        }
      }
      r.w += (pad.w - r.w) * Math.min(1, dt * 8);
      r.cam = [Math.sin(S.time * .05) * 1.5, 9.6, 8.2]; r.tgt = [0, 3.4, 0];
      const vis = bricks.filter(b => Math.abs(b.w - r.w) < .7).sort((a, b) => Math.abs(a.w - r.w) - Math.abs(b.w - r.w)).slice(0, 28);
      const objs = vis.map(b => ({ p: [b.x, b.y, b.z, b.w], t: 2, s: [.7], c: b.c, ws: .45, a1: S.time * .4 * b.sp, a2: S.time * .3 }));
      objs.push({ p: [pad.x, .4, pad.z, pad.w], t: 1, s: [.9, .12, .9, 1.15], c: [.85, .9, 1], e: 1, ws: .3 });
      if (state !== 'idle') objs.push({ p: [ball.x, ball.y, ball.z, ball.w], t: 0, s: [BRd], c: [1, .95, .8], e: 3, ws: .45 });
      r.draw(objs);
      /* the ball's shadow on the floor: where it will come down */
      if (state === 'play') { const q = r.proj([ball.x, 0, ball.z]); if (q) { const dw = ball.w - pad.w; cx.fillStyle = wcss(dw / 1.5, .55); cx.beginPath(); cx.ellipse(q[0], q[1], 300 / q[2], 110 / q[2], 0, 0, 7); cx.fill(); cx.strokeStyle = wcss(dw / 1.5, .9); cx.lineWidth = 1.5; cx.stroke() } }
      wRuler(cx, W - 34, 90, Math.min(240, H - 170), -RX, RX, pad.w, [{ w: ball ? ball.w : 0, c: '#fff6d0', r: 6 }].concat([-2, 0, 2].map(w => ({ w, c: 'rgba(200,160,255,.8)', r: 3, dx: -10, a: bricks.some(b => b.w === w) ? 1 : .2 }))), 'W');
      if (state === 'play' && ball && !stuck) { const dw = ball.w - pad.w; if (Math.abs(dw) > BRd) txt(cx, 'Ball is ' + (dw > 0 ? '+' : '−') + Math.abs(dw).toFixed(1) + ' in W  ' + (dw > 0 ? '→ E' : '→ Q'), W / 2, H - 22, '800 14px ' + FONT, wcss(dw)) }
      drawMsg(S, st, dt);
      S.hud(state === 'idle' ? [] : [['SCORE', score.toLocaleString()], ['CELLS LEFT', bricks.length], ['LIVES', '♥'.repeat(Math.max(0, lives))], ['ROUND', round], ['YOUR W', (pad.w >= 0 ? '+' : '') + pad.w.toFixed(1)]])
    }
  }

  /* ================= MAX · SLICE SCULPTOR =================
     A 4D shape is turned and cut by a hidden 3D slice. Turn your own copy in the six planes of 4D, and move its slice, until your slice is the same. */
  function sliceSculptor(root) {
    const SHAPES = [
      { t: T.tess, s: [.95, .95, .95, .95] }, { t: T.cell16, s: [1.5] }, { t: T.cell5, s: [1.7] }, { t: T.cell24, s: [1.35] },
      { t: T.duo, s: [.9, .9] }, { t: T.sphtor, s: [.95, .42] }, { t: T.tiger, s: [.85, .85, .32] }, { t: T.ditor, s: [1, .45, .2] }];
    const PL = [[0, 1, 'XY', 'q', 'a'], [0, 2, 'XZ', 'w', 's'], [0, 3, 'XW', 'e', 'd'], [1, 2, 'YZ', 'r', 'f'], [1, 3, 'YW', 't', 'g'], [2, 3, 'ZW', 'y', 'h']];
    let rnd8 = 0, shape = null, Mt = I(), wt = 0, Mp = I(), wp = 0, match = 0, time = 0, score = 0, state = 'idle', solved = 0, hold = {}, frameN = 0, wins = 0;
    const st = { msg: '', msgT: 0 };
    const S = shell(root, {
      id: 'sculpt', tier: 'max', name: 'Slice Sculptor', title: 'SLICE SCULPTOR', music: 69, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL, away: () => { hold = {} },
      intro: '<p>On the left, a 4D shape has been turned and cut by a hidden 3D slice. On the right is your copy. Turn it in the <b>six planes of 4D</b> and move its slice in W until your slice looks exactly the same.</p><p>Eight shapes: the tesseract, 16-cell, 5-cell, 24-cell, duocylinder, spheritorus, tiger and ditorus. Their slices can look nothing like the shape you expect. The match meter tells you how close you are.</p>',
      keys: 'Turn: <b>Q/A</b> XY · <b>W/S</b> XZ · <b>E/D</b> XW · <b>R/F</b> YZ · <b>T/G</b> YW · <b>Y/H</b> ZW · <b>← →</b> move the slice in W',
      ach: [['one', 'Sculptor', 'Match your first slice'], ['round4', 'Halfway', 'Match 4 slices in one game'], ['all8', 'Master sculptor', 'Match all 8 shapes in one game'], ['fast', 'Quick eye', 'Match a slice in under 15 seconds'], ['torus', 'Ring reader', 'Match a tiger or a ditorus'], ['s6k', 'Gallery', 'Score 6,000']]
    });
    PL.forEach(([a, b, n, k1, k2]) => S.group(n, [['+', () => { hold[n] = 1 }, () => { hold[n] = 0 }], ['−', () => { hold[n] = -1 }, () => { hold[n] = 0 }]]));
    S.group('W', [['←', () => { hold.W = -1 }, () => { hold.W = 0 }], ['→', () => { hold.W = 1 }, () => { hold.W = 0 }]]);
    S.group('', [['💡 Hint', () => hint(), null, 'Which turn helps most (Enter). Costs 100 points']]); S.tools();
    let hintT = 0, hintTxt = '';
    function hint() {
      if (state !== 'play' || S.paused) return; const M0 = Mp, w0 = wp; let bestS = match, bestN = 'You are close: try small turns';
      for (const p of PL) for (const sg of [1, -1]) { Mp = mul(M0, rot(p[0], p[1], sg * .35)); const v = similarity(); if (v > bestS) { bestS = v; bestN = 'Turn ' + p[2] + ' ' + (sg > 0 ? '+ (' + p[3].toUpperCase() + ')' : '− (' + p[4].toUpperCase() + ')') } }
      Mp = M0; for (const sg of [1, -1]) { wp = clamp(w0 + sg * .25, -1.6, 1.6); const v = similarity(); if (v > bestS) { bestS = v; bestN = 'Move the slice ' + (sg > 0 ? 'up in W (→)' : 'down in W (←)') } } wp = w0;
      score = Math.max(0, score - 100); hintTxt = bestN; hintT = 3.5; S.sfx('click')
    }
    const r = R4(S); r.floor = -99; r.bg = [.04, .03, .09]; r.fov = 1.5;
    S.menu();
    function randRot(k) { let M = I(); for (let i = 0; i < k; i++) { const p = PL[rnd(6)]; M = mul(M, rot(p[0], p[1], (R() * 2 - 1) * 1.4)) } return M }
    function newRound() { shape = SHAPES[rnd8 % 8]; Mt = randRot(2 + Math.min(4, rnd8)); wt = (R() * 2 - 1) * .35 * (shape.s[0]); Mp = I(); wp = 0; time = 75; match = 0; say(st, 'Shape ' + (rnd8 + 1) + ' of 8: ' + NAMES[shape.t], 2.4) }
    function begin() { rnd8 = 0; score = 0; wins = 0; state = 'play'; newRound() }
    function key(k, down) {
      if (state !== 'play') return false; if (k === 'Enter') { if (down) hint(); return true } if (k === 'ArrowLeft' || k === 'ArrowRight') { hold.W = down ? (k === 'ArrowRight' ? 1 : -1) : 0; return true }
      for (const p of PL) { if (k === p[3]) { hold[p[2]] = down ? 1 : 0; return true } if (k === p[4]) { hold[p[2]] = down ? -1 : 0; return true } } return false
    }
    /* how alike two slices are: sample a grid of points, compare inside and outside */
    function similarity() {
      let both = 0, any = 0; const n = 9, ext = 1.7 * shape.s[0];
      for (let i = 0; i < n; i++)for (let j = 0; j < n; j++)for (let k = 0; k < n; k++) {
        const x = (i / (n - 1) * 2 - 1) * ext, y = (j / (n - 1) * 2 - 1) * ext, z = (k / (n - 1) * 2 - 1) * ext;
        const a = sdT(tmul(Mt, [x, y, z, wt]), shape.t, sz()) < 0, b = sdT(tmul(Mp, [x, y, z, wp]), shape.t, sz()) < 0;
        if (a && b) both++; if (a || b) any++
      }
      return any ? both / any : 0
    }
    const sz = () => [shape.s[0], shape.s[1] == null ? shape.s[0] : shape.s[1], shape.s[2] == null ? shape.s[0] : shape.s[2], shape.s[3] == null ? shape.s[0] : shape.s[3]];
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      if (state === 'play') {
        for (const p of PL) if (hold[p[2]]) Mp = mul(Mp, rot(p[0], p[1], hold[p[2]] * 1.1 * dt));
        if (hold.W) wp = clamp(wp + hold.W * .6 * dt, -1.6, 1.6);
        time -= dt; if ((frameN++ % 5) === 0) match = similarity();
        if (match >= .86) {
          const pts = 400 + Math.round(time * 12); score += pts; wins++; S.sfx('lock'); S.burst(W * .75, H * .5, '#ffd45e', 50, 220); say(st, 'Matched!  +' + pts, 2);
          S.ach('one'); if (wins >= 4) S.ach('round4'); if (75 - time < 15) S.ach('fast'); if (shape.t === T.tiger || shape.t === T.ditor) S.ach('torus'); if (score >= 6000) S.ach('s6k');
          rnd8++; if (rnd8 >= 8) { if (wins >= 8) S.ach('all8'); end() } else newRound()
        } else if (time <= 0) { say(st, 'Time is up for this shape', 2); S.sfx('fail'); rnd8++; if (rnd8 >= 8) end(); else newRound() }
      }
      const sp = S.time * .18; r.cam = [Math.sin(sp) * 2.5, 1.8 + Math.sin(sp * .7) * .8, -8.5]; r.tgt = [0, 0, 0]; r.w = 0;
      const sh = shape || SHAPES[Math.floor(S.time / 4) % 8];
      if (state !== 'play') { Mt = mul(rot(0, 3, S.time * .3), rot(1, 2, S.time * .2)); Mp = mul(rot(0, 3, -S.time * .3), rot(1, 3, S.time * .25)) }
      r.A = Mt; r.B = Mp;
      r.draw([{ p: [2.4, 0, 0, -wt], t: sh.t, s: sh.s, c: [.45, .85, 1], ws: .35, m: 1 }, { p: [-2.4, 0, 0, -wp], t: sh.t, s: sh.s, c: [1, .78, .35], ws: .35, m: 2, e: match > .8 ? 2 : 0 }]);
      txt(cx, 'TARGET', W * .29, 84, '800 13px ' + FONT, '#7fe7ff'); txt(cx, 'YOURS', W * .71, 84, '800 13px ' + FONT, '#ffd45e');
      if (state === 'play') {
        const mw = Math.min(280, W * .5), mx = W / 2 - mw / 2, my = H - 40; rr(cx, mx, my, mw, 12, 6); cx.fillStyle = 'rgba(255,255,255,.1)'; cx.fill(); rr(cx, mx, my, mw * clamp(match / .86, 0, 1), 12, 6); cx.fillStyle = match > .8 ? '#5ee38a' : match > .6 ? '#ffd45e' : '#ff8a6b'; cx.fill();
        txt(cx, 'MATCH ' + Math.round(match * 100) + '%  (86% wins)', W / 2, my - 12, '800 12px ' + FONT, '#fff');
        txt(cx, NAMES[sh.t], W / 2, 108, '700 15px ' + FONT, '#e8e4ff');
        if (hintT > 0) { hintT -= dt; cx.globalAlpha = clamp(hintT, 0, 1); txt(cx, '💡 ' + hintTxt, W / 2, H - 66, '800 15px ' + FONT, '#ffe27a'); cx.globalAlpha = 1 }
      }
      drawMsg(S, st, dt, 140);
      S.hud(state === 'idle' ? [] : [['SHAPE', (rnd8 + 1) + ' / 8'], ['SCORE', score.toLocaleString()], ['TIME', Math.max(0, Math.ceil(time))], ['YOUR SLICE W', (wp >= 0 ? '+' : '') + wp.toFixed(2)]])
    }
    function end() { state = 'over'; setTimeout(() => { state = 'idle'; shape = null; S.finish(score, 'EXHIBITION OVER', 'You matched <b>' + wins + '</b> of 8 slices.') }, 1500) }
  }

  /* ================= PRO · PIN CELL =================
     Bowling in 4D. The lane is wide in Z and in W, the ball is a hypersphere, and the ten pins are 5-cells standing in a
     tetrahedral rack: 1, 3 and 6, because in 4D the rack itself is three-dimensional. */
  function pinCell(root) {
    const BR = .42, PRd = .28, LANE = 1.9;
    let pins = [], ball = null, aimZ = 0, aimW = 0, angZ = 0, angW = 0, power = 0, charging = false, rolling = false, frameNo = 1, throwNo = 1, rolls = [], state = 'idle', viewW = 0, peek = 0, settleT = 0, total = 0, strikes = 0;
    const st = { msg: '', msgT: 0 }, keys = {};
    const S = shell(root, {
      id: 'pins', tier: 'pro', name: 'Pin Cell', title: 'PIN CELL', music: 92, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL, away: () => { for (const k in keys) keys[k] = 0 },
      intro: '<p>Bowling in four dimensions. The lane is wide in Z <b>and</b> in W. Your ball is a <b>hypersphere</b> and the ten pins are <b>5-cells</b>, the simplest 4D shape. In 4D the rack of pins is itself three-dimensional: 1, then 3, then 6.</p><p>Pins at another W look smaller, or are not there at all. The map in the corner shows the whole rack, seen from above in Z and W. Ten frames, with real bowling scores.</p>',
      keys: '<b>← →</b> move in Z · <b>↑ ↓</b> move in W · <b>A D</b> angle in Z · <b>W S</b> angle in W · hold <b>Space</b> and let go to bowl · <b>Q</b> <b>E</b> look in W',
      ach: [['strike', 'Strike', 'Knock all ten down with one ball'], ['spare', 'Spare', 'Clear the rest with your second ball'], ['turkey', 'Turkey', 'Three strikes in a row'], ['s150', 'League bowler', 'Score 150 in a game'], ['s200', 'Pin wizard', 'Score 200 in a game'], ['wsplit', 'Through the fourth', 'Knock down a pin you could not see']]
    });
    const hold = k => [() => { keys[k] = 1 }, () => { keys[k] = 0 }];
    S.group('Z', [['←', ...hold('l')], ['→', ...hold('r')]]); S.group('W', [['↑', ...hold('u')], ['↓', ...hold('d')]]); S.group('Angle', [['Z−', ...hold('az-')], ['Z+', ...hold('az+')], ['W+', ...hold('aw+')], ['W−', ...hold('aw-')]]);
    S.group('', [['● Bowl', () => charge(true), () => charge(false), 'Hold, then let go']]); S.tools();
    const r = R4(S); r.floor = 0; r.grid = .6; r.fc = [.07, .045, .025]; r.bg = [.04, .03, .06]; r.fov = 1.45;
    r.A = rot(1, 3, Math.PI / 2);   /* stands every 5-cell on a vertex, tip up */
    pins = rack(); S.menu();
    function rack() { const P = []; const rows = [[[0, 0]], [[-.5, -.29], [.5, -.29], [0, .58]], [[-1, -.58], [0, -.58], [1, -.58], [-.5, .29], [.5, .29], [0, 1.15]]]; rows.forEach((row, i) => row.forEach(([z, w]) => P.push({ x: 6 + i * .85, z, w: w - (i === 2 ? .19 : 0), vx: 0, vz: 0, vw: 0, down: 0, tip: 0, gone: 0 }))); return P }
    function begin() { frameNo = 1; throwNo = 1; rolls = []; total = 0; strikes = 0; pins = rack(); newBall(); state = 'play' }
    function newBall() { ball = { x: -7, z: aimZ, w: aimW, vx: 0, vz: 0, vw: 0, gutter: 0 }; rolling = false; power = 0; charging = false }
    function charge(down) { if (state !== 'play' || rolling || S.paused) return; if (down) { charging = true; power = 0 } else if (charging) { charging = false; const sp = 7 + power * 9; ball.vx = sp; ball.vz = angZ * sp; ball.vw = angW * sp; rolling = true; settleT = 0; S.sfx('turn') } }
    function key(k, down) {
      if (state !== 'play') return false; if (k === ' ') { if (!(down && charging)) charge(down); return true }
      const m = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'az-', d: 'az+', w: 'aw+', s: 'aw-', q: 'q', e: 'e' }[k]; if (!m) return false; keys[m] = down ? 1 : 0; return true
    }
    function knock(p, vx, vz, vw) { if (p.down) return; p.down = 1; p.vx = vx; p.vz = vz; p.vw = vw; tone(500 + Math.random() * 400, .12, 'square', .06); if (Math.abs(p.w - viewW) > PRd * 1.5) S.ach('wsplit') }
    function score() {
      let s = 0, i = 0; const fr = [];
      for (let f = 0; f < 10 && i < rolls.length; f++) {
        if (rolls[i] === 10) { if (rolls[i + 2] == null) { fr.push(null); break } s += 10 + rolls[i + 1] + rolls[i + 2]; fr.push(s); i++ }
        else if (rolls[i + 1] == null) { fr.push(null); break }
        else if (rolls[i] + rolls[i + 1] === 10) { if (rolls[i + 2] == null) { fr.push(null); break } s += 10 + rolls[i + 2]; fr.push(s); i += 2 }
        else { s += rolls[i] + rolls[i + 1]; fr.push(s); i += 2 }
      }
      return { s, fr }
    }
    function afterRoll() {
      const fallen = pins.filter(p => p.down && !p.gone).length; pins.forEach(p => { if (p.down) p.gone = 1 });
      rolls.push(fallen); const standing = pins.filter(p => !p.gone).length;
      if (throwNo === 1 && standing === 0) { strikes++; say(st, 'STRIKE!', 2); S.sfx('level'); S.ach('strike'); if (strikes >= 3) S.ach('turkey') }
      else if (throwNo >= 2 && standing === 0 && rolls[rolls.length - 2] !== 10) { say(st, 'SPARE!', 2); S.sfx('lock'); S.ach('spare'); strikes = 0 }
      else { say(st, fallen + (fallen === 1 ? ' pin' : ' pins'), 1.4); strikes = 0 }
      total = score().s;
      const tenth = frameNo === 10;
      if (!tenth) { if (throwNo === 1 && standing > 0) throwNo = 2; else { frameNo++; throwNo = 1; pins = rack() } }
      else {
        const fr = rolls.slice(rolls.length - throwNo); const bonus = fr[0] === 10 || (fr.length >= 2 && fr[0] + fr[1] === 10);
        if (throwNo === 3 || (throwNo === 2 && !bonus)) { if (total >= 150) S.ach('s150'); if (total >= 200) S.ach('s200'); state = 'over'; setTimeout(() => { state = 'idle'; S.finish(total, 'GAME OVER', 'Your score: <b>' + total + '</b> of a perfect 300.') }, 1400); newBall(); return }
        throwNo++; if (standing === 0) pins = rack()
      }
      newBall()
    }
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      if (state === 'play') {
        if (!rolling) { aimZ = clamp(aimZ + ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * 1.4 * dt, -1.5, 1.5); aimW = clamp(aimW + ((keys.u ? 1 : 0) - (keys.d ? 1 : 0)) * 1.4 * dt, -1.5, 1.5); angZ = clamp(angZ + ((keys['az+'] ? 1 : 0) - (keys['az-'] ? 1 : 0)) * .25 * dt, -.18, .18); angW = clamp(angW + ((keys['aw+'] ? 1 : 0) - (keys['aw-'] ? 1 : 0)) * .25 * dt, -.18, .18); ball.z = aimZ; ball.w = aimW; if (charging) power = Math.min(1, power + dt * .8) }
        else {
          const h = dt / 4;
          for (let i = 0; i < 4; i++) {
            ball.x += ball.vx * h; ball.z += ball.vz * h; ball.w += ball.vw * h;
            if (!ball.gutter && (Math.abs(ball.z) > LANE || Math.abs(ball.w) > LANE)) { ball.gutter = 1; say(st, 'Gutter ball', 1.4); S.sfx('bump') }
            if (!ball.gutter) for (const p of pins) { if (p.gone) continue; const dx = p.x - ball.x, dz = p.z - ball.z, dw = p.w - ball.w, d = Math.hypot(dx, dz, dw); if (d < BR + PRd) { const k = 1 / (d || 1); knock(p, ball.vx * .55 + dx * k * 3, ball.vz * .4 + dz * k * 4, ball.vw * .4 + dw * k * 4); ball.vx *= .93 } }
            for (const p of pins) { if (!p.down || p.gone) continue; p.x += p.vx * h; p.z += p.vz * h; p.w += p.vw * h; p.vx *= 1 - 2 * h; p.vz *= 1 - 2 * h; p.vw *= 1 - 2 * h; for (const o of pins) { if (o === p || o.gone || o.down) continue; const dx = o.x - p.x, dz = o.z - p.z, dw = o.w - p.w, d = Math.hypot(dx, dz, dw); if (d < PRd * 2.1 && Math.hypot(p.vx, p.vz, p.vw) > .5) { const k = 1 / (d || 1); knock(o, p.vx * .6 + dx * k * 2, p.vz * .6 + dz * k * 2, p.vw * .6 + dw * k * 2) } } }
          }
          pins.forEach(p => { if (p.down) p.tip = Math.min(1.45, p.tip + dt * 4) });
          if (ball.x > 10) { settleT += dt; if (settleT > 1) afterRoll() }
        }
      }
      peek = clamp(peek + ((keys.e ? 1 : 0) - (keys.q ? 1 : 0)) * 1.6 * dt, -2, 2);
      const bx = ball ? ball.x : -7, bz = ball ? ball.z : 0, bw = ball ? ball.w : 0;
      viewW += ((state === 'play' ? bw + peek : Math.sin(S.time * .5) * .8) - viewW) * Math.min(1, dt * 5); r.w = viewW;
      const cx0 = state === 'play' ? Math.min(bx, 4) : -3; r.cam = [cx0 - 4.5, 2.6, bz * .5]; r.tgt = [cx0 + 5, .4, bz * .3];
      const objs = pins.filter(p => !p.gone || p.down).map(p => ({ p: [p.x, .5 - p.tip * .22, p.z, p.w], t: T.cell5, s: [.62], c: p.down ? [.9, .7, .6] : [1, .97, .92], ws: .3, m: 1, a2: p.tip }));
      if (ball && state !== 'idle') objs.push({ p: [ball.x, BR - (ball.gutter ? .3 : 0), ball.z, ball.w], t: 0, s: [BR], c: [.35, .45, 1], e: 1, ws: .45 });
      objs.push({ p: [1.5, .15, LANE + .35, 0], t: 1, s: [11, .15, .12, LANE + .5], c: [.3, .2, .1], ws: 0 }, { p: [1.5, .15, -LANE - .35, 0], t: 1, s: [11, .15, .12, LANE + .5], c: [.3, .2, .1], ws: 0 });
      r.draw(objs);
      /* the rack map: Z across, W up */
      const ms = Math.min(150, W * .22), mx = W - ms - 14, my = 74; rr(cx, mx, my, ms, ms, 12); cx.fillStyle = 'rgba(8,7,18,.75)'; cx.fill();
      const M = (z, w) => [mx + ms / 2 + z / 2.2 * ms / 2, my + ms / 2 - w / 2.2 * ms / 2];
      cx.strokeStyle = 'rgba(255,255,255,.15)'; cx.strokeRect(M(-LANE, LANE)[0], M(-LANE, LANE)[1], LANE / 2.2 * ms, LANE / 2.2 * ms);
      pins.forEach(p => { if (p.gone && !p.down) return; const [x, y] = M(p.z, p.w); cx.fillStyle = p.down ? 'rgba(255,255,255,.2)' : wcss((p.w - viewW) / 1.2); cx.beginPath(); cx.arc(x, y, 4, 0, 7); cx.fill() });
      if (ball) { const [x, y] = M(ball.z, ball.w); cx.strokeStyle = '#7fa5ff'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, 6, 0, 7); cx.stroke(); if (!rolling) { cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + angZ * 200, y - angW * 200); cx.stroke() } }
      const [, ly] = M(0, viewW); cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.setLineDash([3, 3]); cx.beginPath(); cx.moveTo(mx + 6, ly); cx.lineTo(mx + ms - 6, ly); cx.stroke(); cx.setLineDash([]);
      txt(cx, 'RACK  ·  Z →   W ↑', mx + ms / 2, my + ms + 12, '700 10px ' + FONT, '#a9a4c8');
      if (state === 'play' && !rolling) { const bw2 = 160, bx2 = W / 2 - bw2 / 2, by2 = H - 30; rr(cx, bx2, by2, bw2, 10, 5); cx.fillStyle = 'rgba(255,255,255,.12)'; cx.fill(); rr(cx, bx2, by2, bw2 * power, 10, 5); cx.fillStyle = '#ffd45e'; cx.fill(); txt(cx, 'POWER', W / 2, by2 - 10, '700 11px ' + FONT, '#cfcbe6') }
      /* the score card */
      const sc = score(); let x = 14; const y = H - 44;
      if (state !== 'idle') for (let f = 0; f < 10; f++) { rr(cx, x, y, 30, 30, 5); cx.fillStyle = f + 1 === frameNo ? 'rgba(127,165,255,.3)' : 'rgba(8,7,18,.65)'; cx.fill(); txt(cx, String(f + 1), x + 15, y + 8, '600 9px ' + FONT, '#a9a4c8'); if (sc.fr[f] != null) txt(cx, String(sc.fr[f]), x + 15, y + 20, '800 11px ' + MONO, '#fff'); x += 32; if (x > W * .55) break }
      drawMsg(S, st, dt);
      S.hud(state === 'idle' ? [] : [['FRAME', Math.min(10, frameNo) + ' / 10'], ['BALL', throwNo], ['SCORE', total], ['STANDING', pins.filter(p => !p.gone).length], ['YOUR W', (viewW >= 0 ? '+' : '') + viewW.toFixed(1)]])
    }
  }

  /* ================= MAX · POLYTOPE STORM =================
     4D shapes tumble in from every direction of 4D toward the 24-cell core. You can only hit what is in your slice. */
  function polytopeStorm(root) {
    const KINDS = [
      { t: T.cell5, s: [.9], hp: 1, sp: 1.6, pts: 60, c: [1, .45, .35] }, { t: T.tess, s: [.55, .55, .55, .55], hp: 2, sp: 1.2, pts: 90, c: [.4, .8, 1] },
      { t: T.cell16, s: [1], hp: 2, sp: 1.3, pts: 90, c: [.75, .5, 1] }, { t: T.duo, s: [.55, .55], hp: 3, sp: .9, pts: 140, c: [.4, 1, .6] },
      { t: T.tiger, s: [.6, .6, .22], hp: 4, sp: .8, pts: 200, c: [1, .8, .3] }, { t: T.ditor, s: [.9, .4, .18], hp: 10, sp: .5, pts: 600, c: [1, .35, .7] }];
    let foes = [], core = 10, wave = 0, toSpawn = 0, spawnT = 0, score = 0, kills = 0, state = 'idle', yaw = 0, pitch = .35, cd = 0, beams = [], viewW = 0, shots = 0, hitsN = 0, crossT = 0;
    const st = { msg: '', msgT: 0 }, keys = {};
    const S = shell(root, {
      id: 'storm', tier: 'max', name: 'Polytope Storm', title: 'POLYTOPE STORM', music: 62, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL, away: () => { for (const k in keys) keys[k] = 0 },
      intro: '<p>A <b>24-cell</b> core floats at the centre of 4D space, and a storm of 4D shapes tumbles toward it from every direction: 5-cells, tesseracts, 16-cells, duocylinders, tigers and ditorus bosses.</p><p>You can only shoot what is in your slice. A shape at another W is invisible until you shift your W to meet it. The radar on the right shows every shape by its W and how close it is. Hold out as long as you can.</p>',
      keys: '<b>Click</b> or <b>tap</b> a shape to fire · <b>Space</b> fires at the centre · <b>← → ↑ ↓</b> turn the view · <b>Q</b> <b>E</b> shift W · <b>P</b> pause',
      ach: [['k10', 'Defender', 'Destroy 10 shapes'], ['k100', 'Storm breaker', 'Destroy 100 shapes'], ['boss', 'Ditorus down', 'Destroy a ditorus boss'], ['w5', 'Wave five', 'Survive wave 5'], ['w10', 'The eye of the storm', 'Survive wave 10'], ['aim', 'Sharp eye', 'Hit with 80% of your shots in a wave of 10 or more']]
    });
    const hold = k => [() => { keys[k] = 1 }, () => { keys[k] = 0 }];
    S.group('View', [['←', ...hold('l')], ['→', ...hold('r')], ['↑', ...hold('u')], ['↓', ...hold('d')]]); S.group('W', [['Q −', ...hold('q')], ['E +', ...hold('e')]]);
    S.group('', [['✦ Fire', () => fireAt(S.W / 2, S.H / 2)]]); S.tools();
    const r = R4(S); r.floor = -99; r.bg = [.03, .02, .08]; r.fov = 1.3;
    S.menu();
    S.cv.addEventListener('pointerdown', e => { if (state !== 'play' || S.paused) return; const b = S.cv.getBoundingClientRect(); fireAt(e.clientX - b.left, e.clientY - b.top) });
    function begin() { foes = []; core = 10; wave = 0; score = 0; kills = 0; state = 'play'; beams = []; nextWave() }
    function nextWave() { wave++; toSpawn = 5 + wave * 3; spawnT = 1; shots = 0; hitsN = 0; say(st, 'Wave ' + wave + (wave % 5 === 0 ? ': a ditorus is coming' : ''), 2.4); if (wave > 1) S.sfx('level') }
    function spawn() {
      const boss = wave % 5 === 0 && toSpawn === 1, k = boss ? KINDS[5] : KINDS[Math.min(4, rnd(Math.min(5, 1 + Math.ceil(wave / 2))))];
      let d = [R() * 2 - 1, R() * 2 - 1, R() * 2 - 1, (R() * 2 - 1) * .5]; const l = Math.hypot(...d) || 1; d = d.map(v => v / l);
      const dist = 13; foes.push({ k, x: d[0] * dist, y: d[1] * dist * .6, z: d[2] * dist, w: clamp(d[3] * dist, -3, 3), hp: k.hp + Math.floor(wave / 4) * (boss ? 4 : 0), sp: k.sp * (1 + wave * .04), a1: R() * 6, a2: R() * 6, r1: (R() - .5) * 2, r2: (R() - .5) * 2, flash: 0 })
    }
    function key(k, down) { if (state !== 'play') return false; if (k === ' ') { if (down) fireAt(S.W / 2, S.H / 2); return true } const m = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd', q: 'q', e: 'e' }[k]; if (!m) return false; keys[m] = down ? 1 : 0; return true }
    function visible(f) { const dw = Math.abs(f.w - viewW), ext = wReach({ t: f.k.t, s: f.k.s }); return dw < ext * .95 }
    function fireAt(sx, sy) {
      if (state !== 'play' || cd > 0) return; cd = .14; shots++; const rd = r.ray(sx, sy); let best = null, bt = 1e9;
      for (const f of foes) { if (!visible(f)) continue; const oc = sub3([f.x, f.y, f.z], r.cam), tc = dot3(oc, rd); if (tc < 0) continue; const d2 = dot3(oc, oc) - tc * tc, rad = wReach({ t: f.k.t, s: f.k.s }) * 1.1; if (d2 < rad * rad && tc < bt) { bt = tc; best = f } }
      const end = best ? [best.x, best.y, best.z] : [r.cam[0] + rd[0] * 30, r.cam[1] + rd[1] * 30, r.cam[2] + rd[2] * 30]; beams.push({ to: end, t: .12, hit: !!best });
      tone(best ? 1200 : 700, .07, 'sawtooth', .05, best ? 500 : 300);
      if (best) { hitsN++; best.hp--; best.flash = .15; if (best.hp <= 0) { best.dead = 1; kills++; score += best.k.pts; const p = r.proj(end); if (p) S.burst(p[0], p[1], 'rgb(' + best.k.c.map(v => v * 255 | 0) + ')', best.k.t === T.ditor ? 70 : 26, best.k.t === T.ditor ? 260 : 160); S.sfx(best.k.t === T.ditor ? 'boom' : 'eat'); if (best.k.t === T.ditor) { S.ach('boss'); S.shake(12) } if (kills >= 10) S.ach('k10'); if (kills >= 100) S.ach('k100') } }
    }
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      cd = Math.max(0, cd - dt);
      yaw += ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * 1.5 * dt; pitch = clamp(pitch + ((keys.u ? 1 : 0) - (keys.d ? 1 : 0)) * 1.1 * dt, -1.1, 1.2);
      viewW = clamp(viewW + ((keys.e ? 1 : 0) - (keys.q ? 1 : 0)) * 1.8 * dt, -3, 3); r.w = viewW;
      if (state !== 'play') yaw += dt * .1;
      r.cam = [Math.sin(yaw) * Math.cos(pitch) * 9.5, Math.sin(pitch) * 9.5, -Math.cos(yaw) * Math.cos(pitch) * 9.5]; r.tgt = [0, 0, 0];
      if (state === 'play') {
        if (toSpawn > 0 && (spawnT -= dt) <= 0) { spawn(); toSpawn--; spawnT = Math.max(.5, 2.2 - wave * .12) }
        for (const f of foes) {
          const d = Math.hypot(f.x, f.y, f.z, f.w); const k = f.sp * dt / (d || 1); f.x -= f.x * k; f.y -= f.y * k; f.z -= f.z * k; f.w -= f.w * k; f.a1 += f.r1 * dt; f.a2 += f.r2 * dt; f.flash = Math.max(0, f.flash - dt);
          if (d < 1.6) { f.dead = 1; core -= f.k.t === T.ditor ? 4 : 1; S.sfx('fail'); S.shake(10); say(st, 'The core was hit!', 1.2) }
        }
        foes = foes.filter(f => !f.dead);
        if (core <= 0) { core = 0; state = 'over'; S.sfx('boom'); S.shake(20); setTimeout(() => { state = 'idle'; S.finish(score, 'THE CORE FELL', 'You held out until wave <b>' + wave + '</b> and destroyed <b>' + kills + '</b> shapes.') }, 1500) }
        else if (toSpawn === 0 && !foes.length) { if (wave >= 5) S.ach('w5'); if (wave >= 10) S.ach('w10'); if (shots >= 10 && hitsN / shots >= .8) S.ach('aim'); score += 250 * wave; nextWave() }
      }
      r.A = mul(rot(0, 3, S.time * .4), rot(1, 2, S.time * .27));
      const objs = [{ p: [0, 0, 0, 0], t: T.cell24, s: [1.1], c: core > 3 ? [.55, .75, 1] : [1, .4, .4], e: 2, ws: .45, m: 1 }];
      foes.filter(visible).sort((a, b) => Math.hypot(a.x, a.y, a.z) - Math.hypot(b.x, b.y, b.z)).slice(0, 30).forEach(f => objs.push({ p: [f.x, f.y, f.z, f.w], t: f.k.t, s: f.k.s, c: f.flash > 0 ? [1, 1, 1] : f.k.c, e: f.flash > 0 ? 4 : 1, ws: .4, a1: f.a1, a2: f.a2 }));
      r.draw(objs);
      for (const b of beams) { b.t -= dt; const p = r.proj(b.to); if (!p) continue; cx.globalAlpha = clamp(b.t / .12, 0, 1); cx.strokeStyle = b.hit ? '#fff3a0' : 'rgba(180,200,255,.6)'; cx.lineWidth = b.hit ? 3 : 1.5; cx.beginPath(); cx.moveTo(W / 2, H + 10); cx.lineTo(p[0], p[1]); cx.stroke(); cx.globalAlpha = 1 } beams = beams.filter(b => b.t > 0);
      cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(W / 2, H / 2, 10, 0, 7); cx.moveTo(W / 2 - 18, H / 2); cx.lineTo(W / 2 - 6, H / 2); cx.moveTo(W / 2 + 6, H / 2); cx.lineTo(W / 2 + 18, H / 2); cx.stroke();
      /* off-slice shapes: a marker at the edge of where they are, coloured by which way to shift W */
      for (const f of foes) { if (visible(f)) continue; const p = r.proj([f.x, f.y, f.z]); if (!p) continue; const d = Math.hypot(f.x, f.y, f.z, f.w); cx.globalAlpha = clamp(1.4 - d / 12, .25, 1); cx.strokeStyle = wcss((f.w - viewW) / 2); cx.lineWidth = 1.5; cx.setLineDash([3, 3]); cx.beginPath(); cx.arc(p[0], p[1], 9, 0, 7); cx.stroke(); cx.setLineDash([]); cx.globalAlpha = 1 }
      wRuler(cx, W - 34, 90, Math.min(260, H - 170), -3, 3, viewW, foes.map(f => { const d = Math.hypot(f.x, f.y, f.z, f.w); return { w: f.w, c: d < 4 ? '#ff5e6a' : 'rgb(' + f.k.c.map(v => v * 255 | 0) + ')', r: f.k.t === T.ditor ? 7 : 3 + clamp(6 - d / 2.5, 0, 4), dx: (f.x > 0 ? 1 : -1) * 6 } }), 'W');
      if ((crossT += dt) && state === 'play' && foes.length && !foes.some(visible)) txt(cx, 'Nothing in your slice: shift W with Q and E', W / 2, H - 24, '800 14px ' + FONT, '#ffd45e');
      drawMsg(S, st, dt);
      S.hud(state === 'idle' ? [] : [['WAVE', wave], ['SCORE', score.toLocaleString()], ['CORE', '◆'.repeat(Math.max(0, Math.ceil(core / 2)))], ['SHAPES', foes.length + toSpawn], ['YOUR W', (viewW >= 0 ? '+' : '') + viewW.toFixed(1)]])
    }
  }


  /* ================= PRO · HYPERPUSH =================
     Push the tesseract crates onto the glowing pads, in a room with four directions. You stand in one W layer at a time:
     crates in the other layers are not in your slice. Push a crate in W and it leaves your world. Every level is checked solvable. */
  const PUSH_LV = [{"N":3,"L":3,"walls":[[0,1,0],[1,0,0],[1,0,2]],"boxes":[[1,1,1]],"goals":[[0,2,2]],"player":[1,1,2],"moves":11},{"N":4,"L":3,"walls":[[0,1,1],[0,2,1],[0,3,0],[1,0,2],[2,3,1],[3,0,1],[3,1,0]],"boxes":[[1,1,1]],"goals":[[3,2,0]],"player":[0,0,0],"moves":12},{"N":4,"L":3,"walls":[[0,0,0],[0,0,2],[0,3,1],[1,3,2],[3,0,1],[3,1,2]],"boxes":[[1,0,1],[1,1,1]],"goals":[[1,2,2],[2,0,2]],"player":[3,0,2],"moves":15},{"N":5,"L":3,"walls":[[0,4,0],[1,4,2],[2,2,0],[2,3,1],[2,4,1],[4,0,2],[4,1,0],[4,2,0],[4,4,2]],"boxes":[[1,1,1],[1,2,0]],"goals":[[0,1,0],[4,2,2]],"player":[1,2,2],"moves":18},{"N":4,"L":3,"walls":[[0,0,2],[0,1,0],[0,1,2],[1,0,2],[1,1,2],[1,3,2]],"boxes":[[0,1,1],[1,1,0]],"goals":[[0,2,2],[2,3,0]],"player":[3,3,2],"moves":18},{"N":4,"L":3,"walls":[[0,3,1],[1,2,1],[1,3,1],[3,0,1],[3,1,2]],"boxes":[[0,0,1],[2,1,1],[2,2,1]],"goals":[[0,0,2],[0,2,0],[3,2,2]],"player":[3,3,0],"moves":18},{"N":4,"L":4,"walls":[[0,0,2],[0,2,2],[0,2,3],[1,0,0],[1,1,2],[1,2,1],[2,3,3],[3,0,0],[3,0,2],[3,2,2],[3,3,3]],"boxes":[[0,2,1],[2,0,2],[3,1,2]],"goals":[[0,1,3],[2,0,1],[3,1,0]],"player":[2,2,1],"moves":20},{"N":4,"L":3,"walls":[[0,0,1],[1,1,0],[1,3,2],[2,1,0],[3,2,1]],"boxes":[[1,1,2],[2,3,1],[3,1,1]],"goals":[[1,0,2],[3,0,2],[3,3,2]],"player":[0,2,0],"moves":20},{"N":4,"L":4,"walls":[[0,0,2],[0,1,0],[0,3,2],[1,0,2],[2,0,3],[2,3,2],[3,1,3],[3,2,2],[3,3,0]],"boxes":[[0,1,2],[1,2,1],[3,1,1]],"goals":[[0,2,2],[1,0,0],[3,1,0]],"player":[0,0,3],"moves":22},{"N":5,"L":3,"walls":[[0,0,0],[0,3,1],[1,0,1],[1,2,0],[1,2,2],[1,3,2],[1,4,0],[1,4,1],[2,0,0],[2,0,2],[2,2,0],[3,0,1],[3,1,0],[3,2,0],[3,2,2],[4,1,1],[4,1,2],[4,3,0],[4,4,0]],"boxes":[[0,2,1],[1,2,1],[3,4,2]],"goals":[[0,2,2],[4,2,2],[4,4,2]],"player":[2,2,2],"moves":23}];
  function hyperpush(root) {
    let lv = 0, P = null, hist = [], moves = 0, undos = 0, state = 'idle', viewW = 0, total = 0, pv = [0, 0, 0], won = 0;
    const st = { msg: '', msgT: 0 };
    const S = shell(root, {
      id: 'push', tier: 'pro', name: 'Hyperpush', title: 'HYPERPUSH', music: 98, noDaily: true, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL,
      intro: '<p>A crate puzzle in four dimensions. Push every <b>tesseract</b> crate onto a glowing pad. You can walk in X and Z, and step into the next <b>W layer</b> with Q and E.</p><p>You only see the layer you are standing in. A crate in another layer is not in your slice at all, so the map at the bottom shows every layer side by side. Some crates can only reach their pad by being pushed through W. Ten levels, each one checked to be solvable.</p>',
      keys: '<b>← → ↑ ↓</b> walk in X and Z · <b>Q</b> <b>E</b> step in W · <b>Z</b> undo · <b>R</b> restart the level · <b>P</b> pause',
      ach: [['first', 'First push', 'Finish level 1'], ['wpush', 'Into the fourth', 'Push a crate through W'], ['half', 'Halfway', 'Finish level 5'], ['par', 'Perfect plan', 'Finish a level in the fewest moves possible'], ['clean', 'No regrets', 'Finish level 6 or later without undo'], ['all', 'Hypermover', 'Finish all ten levels']]
    });
    S.group('Walk', [['←', () => step(-1, 0, 0)], ['→', () => step(1, 0, 0)], ['↑', () => step(0, 1, 0)], ['↓', () => step(0, -1, 0)]]);
    S.group('W', [['Q −', () => step(0, 0, -1)], ['E +', () => step(0, 0, 1)]]);
    S.group('', [['↶ Undo', undo, null, 'Undo (Z)'], ['⟲ Restart', restart, null, 'Restart the level (R)']]); S.tools();
    const r = R4(S); r.floor = -.5; r.grid = 1; r.fc = [.035, .03, .07]; r.bg = [.04, .03, .09]; r.fov = 1.55;
    const k3 = c => c.join(',');
    function load(i) {
      const d = PUSH_LV[i]; P = { N: d.N, L: d.L, walls: new Set(d.walls.map(k3)), boxes: d.boxes.map(b => b.slice()), goals: d.goals.map(g => g.slice()), pl: d.player.slice(), par: d.moves };
      hist = []; moves = 0; undos = 0; pv = P.pl.slice(); viewW = P.pl[2]; say(st, 'Level ' + (i + 1) + ' of ' + PUSH_LV.length + ' · ' + P.L + ' W layers', 2.2)
    }
    function begin() { lv = 0; total = 0; won = 0; state = 'play'; load(0) }
    function restart() { if (state === 'play' && !S.paused) { load(lv); S.sfx('turn') } }
    function undo() { if (state !== 'play' || !hist.length || S.paused) return; const h = hist.pop(); P.pl = h.pl; P.boxes = h.boxes; moves = Math.max(0, moves - 1); undos++; S.sfx('step') }
    const inside = c => c[0] >= 0 && c[1] >= 0 && c[2] >= 0 && c[0] < P.N && c[1] < P.N && c[2] < P.L && !P.walls.has(k3(c));
    const boxAt = c => P.boxes.findIndex(b => b[0] === c[0] && b[1] === c[1] && b[2] === c[2]);
    const onGoal = b => P.goals.some(g => g[0] === b[0] && g[1] === b[1] && g[2] === b[2]);
    function step(dx, dz, dw) {
      if (state !== 'play' || S.paused) return;
      const n = [P.pl[0] + dx, P.pl[1] + dz, P.pl[2] + dw]; if (!inside(n)) { S.sfx('bump'); return }
      const bi = boxAt(n), save = { pl: P.pl.slice(), boxes: P.boxes.map(b => b.slice()) };
      if (bi >= 0) {
        const t = [n[0] + dx, n[1] + dz, n[2] + dw]; if (!inside(t) || boxAt(t) >= 0) { S.sfx('bump'); return }
        P.boxes[bi] = t; tone(dw ? 330 : 180, .12, dw ? 'triangle' : 'square', .07, dw ? 520 : 0);
        if (dw) { S.ach('wpush'); say(st, 'The crate slid ' + (dw > 0 ? 'up' : 'down') + ' in W, out of your slice', 1.6) }
        if (onGoal(t)) tone(660, .2, 'triangle', .1)
      } else tone(dw ? 440 : 120, .05, 'sine', .04);
      hist.push(save); P.pl = n; moves++;
      if (P.boxes.every(onGoal)) solved()
    }
    function solved() {
      state = 'won'; const pts = Math.max(150, 1000 - Math.max(0, moves - P.par) * 15); total += pts; won++;
      S.sfx('level'); S.burst(S.W / 2, S.H / 2, '#ffd45e', 60, 260); say(st, (moves <= P.par ? 'Perfect! ' : 'Solved! ') + '+' + pts, 2);
      if (lv === 0) S.ach('first'); if (lv >= 4) S.ach('half'); if (moves <= P.par) S.ach('par'); if (lv >= 5 && !undos) S.ach('clean');
      setTimeout(() => {
        if (lv + 1 >= PUSH_LV.length) { S.ach('all'); state = 'idle'; S.finish(total, 'ALL TEN SOLVED', 'You solved every level of Hyperpush.'); return }
        lv++; load(lv); state = 'play'
      }, 1600)
    }
    function key(k, down) {
      if (!down || state !== 'play') return false;
      const m = { ArrowLeft: [-1, 0, 0], a: [-1, 0, 0], ArrowRight: [1, 0, 0], d: [1, 0, 0], ArrowUp: [0, 1, 0], w: [0, 1, 0], ArrowDown: [0, -1, 0], s: [0, -1, 0], q: [0, 0, -1], e: [0, 0, 1] }[k];
      if (m) { step(...m); return true } if (k === 'z' || k === 'u' || k === 'Backspace') { undo(); return true } if (k === 'r') { restart(); return true } return false
    }
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      if (!P) load(0);
      const N = P.N, L = P.L, o = (N - 1) / 2, ow = (L - 1) / 2, X = c => c - o, Wd = w => (w - ow) * 1.0;
      for (let i = 0; i < 3; i++) pv[i] += (P.pl[i] - pv[i]) * Math.min(1, dt * 14);
      viewW += (Wd(P.pl[2]) - viewW) * Math.min(1, dt * 9); r.w = state === 'idle' ? Math.sin(S.time * .6) * ow : viewW;
      const a = state === 'idle' ? S.time * .2 : -.35;
      r.cam = [Math.sin(a) * (N + 2.6), N * .95 + 2.2, -Math.cos(a) * (N + 2.6)]; r.tgt = [0, -.3, .3];
      const objs = [], near = w => Math.abs(Wd(w) - r.w) < .62;
      const B = N / 2 + .25; objs.push({ p: [B, 0, 0, 0], t: 1, s: [.2, .5, B + .2, 9], c: [.18, .16, .3], ws: 0 }, { p: [-B, 0, 0, 0], t: 1, s: [.2, .5, B + .2, 9], c: [.18, .16, .3], ws: 0 }, { p: [0, 0, B, 0], t: 1, s: [B + .2, .5, .2, 9], c: [.18, .16, .3], ws: 0 }, { p: [0, 0, -B, 0], t: 1, s: [B + .2, .5, .2, 9], c: [.18, .16, .3], ws: 0 });
      for (const s of P.walls) { const c = s.split(',').map(Number); if (near(c[2]) && objs.length < 20) objs.push({ p: [X(c[0]), 0, X(c[1]), Wd(c[2])], t: 1, s: [.5, .5, .5, .5], c: [.28, .25, .48], ws: .2 }) }
      for (const g of P.goals) if (near(g[2])) objs.push({ p: [X(g[0]), -.49, X(g[1]), Wd(g[2])], t: 1, s: [.42, .025, .42, .45], c: [.3, 1, .6], e: 4, ws: 0 });
      for (const b of P.boxes) objs.push({ p: [X(b[0]), -.06, X(b[1]), Wd(b[2])], t: 1, s: [.4, .4, .4, .42], c: onGoal(b) ? [.35, 1, .55] : [1, .7, .3], e: onGoal(b) ? 2 : 0, ws: .45 });
      if (state !== 'idle') objs.push({ p: [X(pv[0]), -.1, X(pv[1]), Wd(pv[2])], t: 0, s: [.36], c: [.55, .75, 1], e: 2, ws: .3 });
      r.draw(objs.slice(0, 32));
      /* the map of every W layer */
      const cs = Math.max(8, Math.min(18, (W - 60) / (L * (N + 1.5)))), mw = L * (N + 1) * cs, mx = W / 2 - mw / 2, my = H - N * cs - 26;
      for (let w = 0; w < L; w++) {
        const bx = mx + w * (N + 1) * cs, here = w === P.pl[2];
        rr(cx, bx - 4, my - 4, N * cs + 8, N * cs + 8, 6); cx.fillStyle = here ? 'rgba(127,165,255,.28)' : 'rgba(8,7,18,.72)'; cx.fill();
        if (here) { cx.strokeStyle = '#9fb8ff'; cx.lineWidth = 2; cx.stroke() }
        for (let x = 0; x < N; x++)for (let z = 0; z < N; z++) {
          const px = bx + x * cs, py = my + (N - 1 - z) * cs, c = [x, z, w];
          cx.fillStyle = P.walls.has(k3(c)) ? 'rgba(140,125,220,.75)' : 'rgba(255,255,255,.06)'; cx.fillRect(px + 1, py + 1, cs - 2, cs - 2);
          if (P.goals.some(g => g[0] === x && g[1] === z && g[2] === w)) { cx.strokeStyle = '#5ee38a'; cx.lineWidth = 2; cx.strokeRect(px + 2, py + 2, cs - 4, cs - 4) }
          const bi = boxAt(c); if (bi >= 0) { cx.fillStyle = onGoal(P.boxes[bi]) ? '#5ee38a' : '#ffb14a'; cx.fillRect(px + 3, py + 3, cs - 6, cs - 6) }
          if (P.pl[0] === x && P.pl[1] === z && P.pl[2] === w) { cx.fillStyle = '#9fc0ff'; cx.beginPath(); cx.arc(px + cs / 2, py + cs / 2, cs * .32, 0, 7); cx.fill() }
        }
        txt(cx, 'W ' + (w + 1), bx + N * cs / 2, my - 12, '800 10px ' + FONT, here ? '#fff' : '#a9a4c8')
      }
      drawMsg(S, st, dt);
      S.hud(state === 'idle' ? [] : [['LEVEL', (lv + 1) + ' / ' + PUSH_LV.length], ['MOVES', moves], ['BEST POSSIBLE', P.par], ['ON PADS', P.boxes.filter(onGoal).length + ' / ' + P.boxes.length], ['SCORE', total.toLocaleString()]])
    }
    load(0); S.menu();
  }

  /* ================= PRO · HYPER BEAT =================
     A rhythm game on two decks of W. Notes are 4D shapes rolling toward you on four lanes. Gold notes live at W = +1, blue notes at W = −1:
     you only see the notes of the deck you stand on, so you flip between the two worlds in time with the music. */
  function hyperBeat(root) {
    const LX = [-2.4, -.8, .8, 2.4], LT = [T.cell5, T.tess, T.cell16, T.duo], LS = [[.62], [.36, .36, .36, .36], [.6], [.34, .34]], SPD = 9;
    const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
    const SONGS = [{ name: 'First Slice', bpm: 96, bars: 16, dens: .45, flip: .1, root: 220 }, { name: 'Fold Line', bpm: 112, bars: 20, dens: .6, flip: .2, root: 247 }, { name: 'Tesseract Heart', bpm: 128, bars: 24, dens: .75, flip: .3, root: 262 }];
    let song = 0, notes = [], t = 0, deck = 1, myW = 1.1, combo = 0, best = 0, score = 0, hp = 1, state = 'idle', judge = [0, 0, 0, 0], beatN = -1, flash = [0, 0, 0, 0], lastJ = '', lastJT = 0, rng = null;
    const st = { msg: '', msgT: 0 };
    const S = shell(root, {
      id: 'beat', tier: 'pro', name: 'Hyper Beat', title: 'HYPER BEAT', music: 0, frame, key, start: begin, check: () => r.ok ? '' : NEEDGL,
      intro: '<p>A rhythm game in two worlds of W. 4D shapes roll toward you on four lanes, and you hit them as they reach the line, in time with the beat.</p><p><b>Gold</b> notes live at W = +1 and <b>blue</b> notes at W = −1. You only see the notes of the world you are in, so press <b>Space</b> to flip between them. Notes from the other world show as dotted rings. Three songs, each faster than the last.</p>',
      keys: '<b>D F J K</b> (or <b>1 2 3 4</b>) hit the four lanes · <b>Space</b> flip W · <b>P</b> pause',
      ach: [['s1', 'On the beat', 'Finish the first song'], ['s3', 'Tesseract heart', 'Finish all three songs'], ['c50', 'Fifty', 'A combo of 50'], ['c150', 'In the flow', 'A combo of 150'], ['flip', 'World hopper', 'Hit 20 notes right after flipping W'], ['fc', 'Full combo', 'Finish a song without missing a note']]
    });
    S.group('Lanes', ['D', 'F', 'J', 'K'].map((k, i) => [k, () => hit(i)])); S.group('', [['⇅ Flip W', () => flip(), null, 'Flip W (Space)']]); S.tools();
    const r = R4(S); r.floor = -.62; r.grid = .5; r.fc = [.03, .02, .07]; r.bg = [.05, .02, .1]; r.fov = 1.35;
    let flipHits = 0, flipT = 0, songMiss = 0;
    function make(i) {
      const s = SONGS[i], spb = 60 / s.bpm, out = []; let seed = 7 + i * 101; const rr0 = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      let dk = 1;
      for (let b = 1; b < s.bars; b++) for (let q = 0; q < 8; q++) {
        const strong = q % 2 === 0, p = strong ? s.dens : s.dens * .35 * (b > s.bars / 3 ? 1 : 0); if (rr0() > p) continue;
        if (q === 0 && rr0() < s.flip) dk = -dk;
        const lane = Math.floor(rr0() * 4); out.push({ t: (b * 8 + q) * spb / 2 + 2, lane, deck: dk, done: 0, pitch: SCALE[(lane * 2 + b + q) % SCALE.length] });
        if (strong && b > s.bars / 2 && rr0() < s.dens * .25) out.push({ t: (b * 8 + q) * spb / 2 + 2, lane: (lane + 2) % 4, deck: dk, done: 0, pitch: SCALE[(lane + 4) % SCALE.length] })
      }
      return out
    }
    function startSong(i) { song = i; notes = make(i); t = -1.5; beatN = -1; songMiss = 0; deck = 1; say(st, 'Song ' + (i + 1) + ': ' + SONGS[i].name + ' · ' + SONGS[i].bpm + ' BPM', 2.5) }
    function begin() { score = 0; combo = 0; best = 0; hp = 1; judge = [0, 0, 0, 0]; flipHits = 0; state = 'play'; X.music(false); startSong(0) }
    function flip() { if (state !== 'play' || S.paused) return; deck = -deck; flipT = .7; tone(deck > 0 ? 880 : 440, .08, 'sine', .06, deck > 0 ? 1320 : 300) }
    function hit(l) {
      if (state !== 'play' || S.paused) return; flash[l] = .15;
      let bn = null, bd = 1e9; for (const n of notes) { if (n.done || n.lane !== l) continue; const d = Math.abs(n.t - t); if (d < bd) { bd = d; bn = n } }
      if (!bn || bd > .2) { tone(150, .05, 'square', .03); return }
      if (bn.deck !== deck) { lastJ = 'WRONG W'; lastJT = .6; tone(120, .1, 'sawtooth', .05); return }
      const j = bd < .06 ? 0 : bd < .11 ? 1 : 2; bn.done = 1; judge[j]++; combo++; best = Math.max(best, combo);
      score += [300, 200, 100][j] * (1 + Math.min(4, Math.floor(combo / 25)) * .25) | 0; hp = Math.min(1, hp + .02);
      lastJ = ['PERFECT', 'GREAT', 'GOOD'][j]; lastJT = .5; if (flipT > 0 && ++flipHits >= 20) S.ach('flip');
      tone(SONGS[song].root * Math.pow(2, bn.pitch / 12), .22, 'triangle', .11); tone(SONGS[song].root * 2 * Math.pow(2, bn.pitch / 12), .12, 'sine', .04);
      const p = r.proj([LX[l], 0, 0]); if (p) S.burst(p[0], p[1], deck > 0 ? '#ffd45e' : '#7fb8ff', j ? 10 : 22, 150);
      if (combo >= 50) S.ach('c50'); if (combo >= 150) S.ach('c150')
    }
    function key(k, down) {
      if (state !== 'play') return false; if (k === ' ') { if (down) flip(); return true }
      const l = { d: 0, f: 1, j: 2, k: 3, '1': 0, '2': 1, '3': 2, '4': 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 }[k]; if (l == null) return false; if (down) hit(l); return true
    }
    function frame(dt) {
      const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
      const s = SONGS[song], spb = 60 / s.bpm;
      if (state === 'play') {
        t += dt; flipT -= dt;
        const b = Math.floor(t / spb); if (b > beatN && t >= 0) { beatN = b; tone(62, .14, 'sine', .22, 40); if (b % 2) tone(5200, .03, 'square', .012); if (b % 4 === 0) tone(s.root / 2 * (b % 16 < 8 ? 1 : 1.335), spb * 3.6, 'triangle', .05) }
        for (const n of notes) if (!n.done && t - n.t > .2) { n.done = 2; judge[3]++; songMiss++; combo = 0; hp -= .07; lastJ = 'MISS'; lastJT = .5 }
        if (hp <= 0) { hp = 0; state = 'over'; S.sfx('fail'); setTimeout(() => { state = 'idle'; S.finish(score, 'THE BEAT DROPPED', 'You reached song <b>' + (song + 1) + '</b> with a best combo of <b>' + best + '</b>.') }, 1200) }
        else if (notes.length && t > notes[notes.length - 1].t + 1.5) {
          if (!songMiss) S.ach('fc'); if (song === 0) S.ach('s1'); S.sfx('level'); score += 1000 * (song + 1);
          if (song + 1 >= SONGS.length) { S.ach('s3'); state = 'over'; setTimeout(() => { state = 'idle'; S.finish(score, 'ALL THREE SONGS', 'Best combo <b>' + best + '</b> · ' + judge[0] + ' perfect, ' + judge[1] + ' great, ' + judge[2] + ' good, ' + judge[3] + ' missed.') }, 1200) }
          else startSong(song + 1)
        }
      }
      myW += ((state === 'idle' ? Math.sin(S.time) : deck) * 1.1 - myW) * Math.min(1, dt * 16); r.w = myW;
      const pulse = state === 'play' && t > 0 ? Math.exp(-((t / spb) % 1) * 5) : 0;
      r.cam = [0, 3.1 + pulse * .05, -5.6]; r.tgt = [0, -.2, 9];
      const objs = LX.map((x, i) => ({ p: [x, -.55, 0, 0], t: 1, s: [.62, .06 + flash[i] * .4, .18, 3], c: deck > 0 ? [1, .8, .35] : [.45, .7, 1], e: flash[i] > 0 ? 6 : 1 + pulse * 2, ws: 0 }));
      flash = flash.map(f => Math.max(0, f - dt));
      const showT = state === 'idle' ? S.time % 4 : t;
      for (const n of notes) { if (n.done || n.deck !== deck) continue; const z = (n.t - showT) * SPD; if (z < -1.5 || z > 38) continue; if (objs.length >= 32) break; objs.push({ p: [LX[n.lane], 0, z, n.deck * 1.1], t: LT[n.lane], s: LS[n.lane], c: n.deck > 0 ? [1, .78, .3] : [.4, .68, 1], e: 1, ws: .3, a1: t * 2 + n.lane, a2: t * 1.3 }) }
      r.draw(objs);
      /* notes in the other world: dotted rings where they are */
      for (const n of notes) { if (n.done || n.deck === deck) continue; const z = (n.t - t) * SPD; if (z < -1 || z > 30) continue; const p = r.proj([LX[n.lane], 0, z]); if (!p) continue; cx.strokeStyle = n.deck > 0 ? 'rgba(255,212,94,.85)' : 'rgba(127,184,255,.85)'; cx.lineWidth = 2; cx.setLineDash([4, 4]); cx.beginPath(); cx.arc(p[0], p[1], Math.max(4, 140 / p[2]), 0, 7); cx.stroke(); cx.setLineDash([]) }
      if (state === 'play') {
        LX.forEach((x, i) => { const p = r.proj([x, -.5, -.6]); if (p) txt(cx, 'DFJK'[i], p[0], p[1] + 18, '800 13px ' + MONO, '#cfcbe6') });
        txt(cx, deck > 0 ? 'YOU ARE AT W = +1 (gold)' : 'YOU ARE AT W = −1 (blue)', W / 2, 104, '800 13px ' + FONT, deck > 0 ? '#ffd45e' : '#7fb8ff');
        if (lastJT > 0) { lastJT -= dt; cx.globalAlpha = clamp(lastJT * 3, 0, 1); txt(cx, lastJ, W / 2, H * .42, '900 26px ' + FONT, lastJ === 'MISS' || lastJ === 'WRONG W' ? '#ff6b6b' : lastJ === 'PERFECT' ? '#ffe27a' : '#bfe8ff'); if (combo > 4) txt(cx, combo + ' combo', W / 2, H * .42 + 26, '800 14px ' + FONT, '#fff'); cx.globalAlpha = 1 }
        const bw = Math.min(260, W * .4); rr(cx, W / 2 - bw / 2, H - 24, bw, 8, 4); cx.fillStyle = 'rgba(255,255,255,.1)'; cx.fill(); rr(cx, W / 2 - bw / 2, H - 24, bw * hp, 8, 4); cx.fillStyle = hp > .5 ? '#5ee38a' : hp > .25 ? '#ffd45e' : '#ff6b6b'; cx.fill()
      }
      drawMsg(S, st, dt, 140);
      S.hud(state === 'idle' ? [] : [['SONG', (song + 1) + ' / 3'], ['SCORE', score.toLocaleString()], ['COMBO', combo], ['BEST', best], ['W', deck > 0 ? '+1' : '−1']])
    }
    notes = make(0); S.menu();
  }

  X.register('pool', hyperpool, ['pool', 'hyperpool', 'Hyperpool', 'max', '🎱', 'Billiards on a 4D table: nine hyperspheres, twelve pockets, and shots that tilt into W.', 6, 'real4d']);
  X.register('tower', tesseractTower, ['tower', 'tesseract-tower', 'Tesseract Tower', 'pro', '🗼', 'Stack tesseracts sliding in X, Z and W. What hangs over is cut off in four dimensions.', 6, 'real4d']);
  X.register('breaker', cellBreaker, ['breaker', 'cell-breaker', 'Cell Breaker', 'pro', '💠', 'Break-out in a 4D room: smash 16-cells with a hypersphere, and chase it through W.', 6, 'real4d']);
  X.register('sculpt', sliceSculptor, ['sculpt', 'slice-sculptor', 'Slice Sculptor', 'max', '🗿', 'Turn eight 4D shapes in six planes until their 3D slice matches the hidden one.', 6, 'real4d']);
  X.register('pins', pinCell, ['pins', 'pin-cell', 'Pin Cell', 'pro', '🎳', 'Bowling in 4D: a hypersphere ball and ten 5-cell pins in a three-dimensional rack.', 6, 'real4d']);
  X.register('push', hyperpush, ['push', 'hyperpush', 'Hyperpush', 'pro', '📦', 'Push tesseract crates onto their pads in a room with four directions, and through W.', 6, 'real4d']);
  X.register('beat', hyperBeat, ['beat', 'hyper-beat', 'Hyper Beat', 'pro', '🥁', 'A rhythm game in two worlds of W. Flip between them to hit the notes on the beat.', 6, 'real4d']);
  X.register('storm', polytopeStorm, ['storm', 'polytope-storm', 'Polytope Storm', 'max', '🌪️', 'Defend the 24-cell core from a storm of tumbling 4D shapes. Only what is in your slice can be hit.', 6, 'real4d']);
})();
