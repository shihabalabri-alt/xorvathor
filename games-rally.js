/* XorVathor Pro game: HYPERDRIFT RALLY.
   A hover-racing game where the road runs through four dimensions. The road is a 4D slab: it has a width in our 3D
   world and a thickness in W. You see the 3D slice of everything at your own W, so as you move away from the road's W
   it narrows by the real formula (half-width × √(1 − (dw/R)²)) and vanishes. Two roads can share the same place in 3D
   at different W; hyperspheres on the road shrink and vanish as you shift W; W-gates are 4D rings you must meet at
   their W. Your W changes only when you press Q or E. */
import { THREE, Body4, stage, drawWRuler, wColor } from './xv4d.js';

const wait = () => new Promise(r => { const t = () => window.XG ? r(window.XG) : setTimeout(t, 50); t() });
const X = await wait();
const { shell, store, clamp, txt, tone, noise, FONT } = X;

const TRACKS = [
  { name: 'Muscat Loop', hue: .52, R: 170, h: [[2, 26, 0], [3, 14, 1]], y: 6, wA: .4, zones: [[.30, .44, 1]], gates: 3, rivals: 50 },
  { name: 'Wahiba Dunes', hue: .09, R: 190, h: [[2, 34, .7], [5, 10, 2]], y: 10, wA: .45, zones: [[.18, .30, -1], [.62, .76, 1]], gates: 4, rivals: 52 },
  { name: 'Jebel Shams Spiral', hue: .62, R: 165, h: [[3, 30, 1.4], [4, 16, .3]], y: 22, wA: .55, zones: [[.40, .55, 1]], gates: 5, rivals: 54 },
  { name: 'Salalah Monsoon', hue: .38, R: 200, h: [[2, 40, 2.1], [6, 9, 1]], y: 12, wA: .7, zones: [[.12, .24, 1], [.50, .62, -1], [.80, .90, 1]], gates: 5, rivals: 55.5 },
  { name: 'Nizwa Fort Run', hue: .04, R: 180, h: [[3, 38, .2], [5, 14, 2.4]], y: 16, wA: .8, zones: [[.25, .40, -1], [.66, .80, -1]], gates: 6, rivals: 57 },
  { name: 'Sur Harbour Night', hue: .58, R: 210, h: [[2, 46, 1.1], [4, 22, .5], [7, 6, 2]], y: 14, wA: .9, zones: [[.08, .20, 1], [.42, .56, 1], [.72, .86, -1]], gates: 6, rivals: 58 },
  { name: 'Musandam Fjords', hue: .47, R: 200, h: [[3, 44, 2.7], [5, 18, 1.3], [8, 6, .2]], y: 26, wA: 1.0, zones: [[.15, .30, -1], [.55, .70, 1]], gates: 7, rivals: 59.5 },
  { name: 'Hyperion Final', hue: .78, R: 230, h: [[2, 50, .4], [5, 24, 1.9], [9, 7, .9]], y: 30, wA: 1.15, zones: [[.06, .18, 1], [.32, .46, -1], [.60, .72, 1], [.84, .94, -1]], gates: 8, rivals: 61 }];
const CARS = [
  { id: 'falcon', name: 'Falcon', need: 0, vmax: 62, acc: 16, grip: 1, col: 0x39e6ff },
  { id: 'dhow', name: 'Dhow', need: 6, vmax: 61, acc: 17, grip: 1.25, col: 0xffc34a },
  { id: 'khanjar', name: 'Khanjar', need: 15, vmax: 67, acc: 18, grip: 1.05, col: 0xff4fd8 }];
const LAPS = 3, HALF = 7, TOL = .3, WR = .5, GW = .3, RB = 2.3, RW4 = .4, CR = .45;
/* the share of a 4D body's slice left at a W distance dw from its centre, for a body that reaches r in W: √(1 − (dw/r)²) */
const kOf = (dw, r) => { const q = dw / r; return q * q < 1 ? Math.sqrt(1 - q * q) : 0 };

function rally(root) {
  let ti = store.get('rally-track', 0), ci = store.get('rally-car', 0), stars = store.get('rally-stars', {});
  const starTotal = () => Object.values(stars).reduce((a, b) => a + b, 0);
  const unlockedTrack = i => i === 0 || (stars[i - 1] || 0) >= 1;
  let T = null, state = 'idle', me = null, rivals = [], raceT = 0, cd = 0, camS = 0, msg = '', msgT = 0, lapTimes = [], lapStart = 0, driftBoosts = 0, anaRuns = 0, shakeT = 0, flash = 0, flashCol = '#fff';
  const keys = {};
  const S = shell(root, {
    id: 'rally', tier: 'pro', name: 'Hyperdrift Rally', title: 'HYPERDRIFT RALLY', music: 128, frame, key, start: begin,
    check: () => st ? '' : 'This game needs WebGL, which is switched off in this browser.', away: () => { for (const q in keys) keys[q] = 0 },
    intro: '<p>A hover race through <b>four dimensions</b>. The road is a 4D slab with a thickness in W, and it climbs and dips in W as it goes. You see the 3D slice at <b>your W</b>: move away from the road\'s W and it <b>narrows</b> under you, then vanishes, and you fall out of the world. In some places <b>two roads share the same spot</b> in our 3D world, one ana (+W, gold) and one kata (−W, cyan).</p><p>Press <b>Q</b> and <b>E</b> to move your car through W. Glowing <b>hyperspheres</b> sit on the road: shift W and they shrink away, or steer round them. Fly through <b>W-gates</b>, 4D rings that are wide only at their own W. Take the second road for boost pads and drift for a speed burst. Beat three rivals over 3 laps on 8 tracks.</p>',
    keys: '<b>W</b> or <b>↑</b> gas · <b>A D</b> or <b>← →</b> steer · <b>Q E</b> move through W · <b>Shift</b> drift · <b>S</b> or <b>↓</b> brake · <b>P</b> pause',
    ach: [['win1', 'First victory', 'Win a race'], ['ana5', 'Lane of the fourth', 'Finish 5 ghost-road sections in one race'], ['drift10', 'Drift king', 'Get 10 drift boosts in one race'], ['gold3', 'Three stars', 'Get 3 stars on any track'], ['all8', 'Grand tour', 'Get at least 1 star on all 8 tracks'], ['khanjar', 'The Khanjar', 'Unlock the fastest car']]
  });
  const hold = q => [() => { keys[q] = 1 }, () => { keys[q] = 0 }];
  S.group('Steer', [['◀', ...hold('l')], ['▶', ...hold('r')]]);
  S.group('W', [['Q ▼', ...hold('wd')], ['E ▲', ...hold('wu')]]);
  S.group('', [['Gas', ...hold('gas')], ['Drift', ...hold('dr')], ['Brake', ...hold('br')]]);
  const trackGrp = S.group('Track', [['◀', () => pickTrack(-1)], ['', () => { }], ['▶', () => pickTrack(1)]]);
  const carGrp = S.group('Car', CARS.map((c, i) => [c.name, () => pickCar(i), null, c.name + (c.need ? ' (unlock: ' + c.need + ' stars)' : '')]));
  S.tools();
  const st = stage(S, { bg: 0x03020a, fog: .0045, bloom: .55, threshold: .45, exposure: .9, fov: 64 });
  if (!st) { S.menu(); return }
  const { scene, camera } = st;
  scene.add(new THREE.AmbientLight(0x8890cc, .55)); const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(80, 140, 60); scene.add(sun);
  const sky = st.sky(0x4a3cff);
  const ground = new THREE.GridHelper(1600, 160, 0x2a1d66, 0x140d33); ground.position.y = -60; ground.material.transparent = true; ground.material.opacity = .5; scene.add(ground);
  const trackGroup = new THREE.Group(); scene.add(trackGroup);

  /* ---------- the road shader: displaced and ghosted by W ---------- */
  const roadMat = edge => new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
    uniforms: { uW: { value: 0 }, uT: { value: 0 }, uEdge: { value: new THREE.Color(edge) }, uBg: { value: new THREE.Color(0x03020a) } },
    /* the road is a 4D slab: at your W its half-width is HALF × √(1 − (dw/WR)²), so it narrows and vanishes as you leave its W */
    vertexShader: `attribute float aw; attribute vec3 an; uniform float uW; varying vec2 vUv; varying float vDw, vG, vD, vK;
      void main(){ vUv=uv; float dw=aw-uW; float q=dw/${WR.toFixed(2)}; float k=sqrt(max(0.,1.-q*q)); vec3 p=position+an*(${HALF.toFixed(1)}*uv.x)*(k-1.); vDw=dw; vK=k; vG=1.-smoothstep(.35,.95,k);
      vec4 mv=modelViewMatrix*vec4(p,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uEdge, uBg; uniform float uT; varying vec2 vUv; varying float vDw, vG, vD, vK;
      void main(){ if(vK<.01) discard; float ax=abs(vUv.x); float edge=smoothstep(.84,.97,ax); float mid=(1.-smoothstep(.015,.035,ax))*step(.5,fract(vUv.y*.08));
      float row=step(.93,fract(vUv.y*.25))*.35; float lane=(1.-smoothstep(.01,.03,abs(ax-.5)))*.25;
      vec3 col=vec3(.025,.022,.06)+row*uEdge*.25+lane*uEdge*.5+edge*uEdge*2.4+mid*vec3(.8);
      vec3 gt=vDw>0.?vec3(1.,.68,.25):vec3(.25,.82,1.);
      col=mix(col,gt*(.18+edge*2.2+row*.6)+col*.3,vG); float a=mix(.97,.4+edge*.5+row*.2,vG)*smoothstep(.0,.15,vK);
      float f=1.-exp(-vD*.0045); col=mix(col,uBg,f*.85); gl_FragColor=vec4(col,a); }`
  });
  /* ---------- track building ---------- */
  let L = 0, P = [], TN = [], NN = [], BN = [], K = [], WM = [], zones = [], gates = [], pads = [], bars = [], rocks = [], arches = [], wObjs = [], minimap = null, par = 0, mats = [];
  function mainW(i) { const s = i / P.length * Math.PI * 2; return T.wA * (Math.sin(s * 3 + T.h[0][2]) * .7 + Math.sin(s * 5 + 1.3) * .3) }
  function zoneAt(i) { const f = i / P.length; for (const z of zones) if (f >= z.f0 && f <= z.f1) return z; return null }
  function branchW(i, z) { const f = (i / P.length - z.f0) / (z.f1 - z.f0), b = Math.sin(Math.PI * clamp(f, 0, 1)) ** 2; return WM[i] + z.side * 1.25 * Math.min(1, b * 2.2) }
  function buildTrack(idx, rnd) {
    for (const m of mats) m.dispose(); mats = [];
    trackGroup.traverse(o => { if (o.geometry) o.geometry.dispose() }); trackGroup.clear(); arches.forEach(a => a.dispose()); arches = []; wObjs = [];
    T = idx >= 0 ? TRACKS[idx] : dailyTrack(rnd);
    /* centre line: a closed loop made of a few harmonics, sampled every 1 m */
    const raw = [], N = 3000;
    for (let k = 0; k < N; k++) { const t = k / N * Math.PI * 2; let x = Math.cos(t) * T.R, z = Math.sin(t) * T.R * .78, y = Math.sin(t * 2 + .6) * T.y; for (const [m, a, ph] of T.h) { x += Math.cos(t * m + ph) * a; z += Math.sin(t * m + ph * 1.7) * a; y += Math.sin(t * m + ph) * T.y * .25 } raw.push(new THREE.Vector3(x, y, z)) }
    const cum = [0]; for (let k = 1; k <= N; k++) cum.push(cum[k - 1] + raw[k % N].distanceTo(raw[k - 1]));
    L = Math.floor(cum[N]); P = []; let k = 0;
    for (let s = 0; s < L; s++) { while (cum[k + 1] < s) k++; const f = (s - cum[k]) / (cum[k + 1] - cum[k]); P.push(raw[k].clone().lerp(raw[(k + 1) % N], f)) }
    const M = P.length; TN = []; NN = []; BN = []; K = []; WM = [];
    for (let i = 0; i < M; i++) { const t = P[(i + 2) % M].clone().sub(P[(i - 2 + M) % M]).normalize(); TN.push(t); const n = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 1, 0)).normalize(); NN.push(n); BN.push(new THREE.Vector3().crossVectors(n, t).normalize()) }
    for (let i = 0; i < M; i++) { const a = TN[(i - 6 + M) % M], b = TN[(i + 6) % M]; K.push((a.z * b.x - a.x * b.z) / 12) }
    for (let i = 0; i < M; i++) WM.push(mainW(i));
    zones = T.zones.map(([f0, f1, side]) => ({ f0, f1, side, done: false }));
    /* roads */
    const ribbon = (i0, i1, wOf, edge) => {
      const pos = [], uv = [], aw = [], an = [], idx = [];
      for (let i = i0, r = 0; i <= i1; i++, r++) { const j = (i + M) % M, p = P[j], n = NN[j]; for (const sd of [-1, 1]) { pos.push(p.x + n.x * HALF * sd, p.y + n.y * HALF * sd, p.z + n.z * HALF * sd); uv.push(sd, i); aw.push(wOf(j)); an.push(n.x, n.y, n.z) } if (r) { const a = (r - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aw', new THREE.Float32BufferAttribute(aw, 1)); g.setAttribute('an', new THREE.Float32BufferAttribute(an, 3)); g.setIndex(idx);
      const m = roadMat(edge); mats.push(m); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; trackGroup.add(mesh); return mesh
    };
    const hue = new THREE.Color().setHSL(T.hue, .85, .55);
    ribbon(0, M, i => WM[i], hue);
    for (const z of zones) { const i0 = Math.floor(z.f0 * M), i1 = Math.ceil(z.f1 * M); ribbon(i0, i1, i => branchW(i, z), z.side > 0 ? 0xffb347 : 0x4fd8ff).position.y = .04 }
    /* boost pads on ghost roads, barriers on them too; W-gates on the main road */
    pads = []; bars = []; gates = []; rocks = [];
    const R = rnd || Math.random;
    for (const z of zones) {
      const i0 = Math.floor(z.f0 * M), i1 = Math.ceil(z.f1 * M);
      for (let i = i0 + 40; i < i1 - 30; i += 55 + Math.floor(R() * 25)) {
        const d = (R() - .5) * 8, pad = chevron(z.side > 0 ? 0xffb347 : 0x4fd8ff); placeOnRoad(pad, i, d, .08); pad.userData.w = () => branchW(i, z); pad.userData.r = WR; wObjs.push(pad); trackGroup.add(pad); pads.push({ i, d, z, obj: pad });
        if (R() < .65) { const bd = d > 0 ? -3.5 - R() * 2 : 3.5 + R() * 2, bi = i + 22, bar = barrier(); placeOnRoad(bar, bi, bd, 1.1); bar.userData.w = () => branchW(bi, z); bar.userData.r = WR; wObjs.push(bar); trackGroup.add(bar); bars.push({ i: bi, d: bd, z, obj: bar }) }
      }
    }
    for (let g = 0; g < T.gates; g++) {
      let i = Math.floor((g + .5) / T.gates * M); if (zoneAt(i)) i = (i + Math.floor(M * .07)) % M;
      const gw = WM[i] + (g % 2 ? 1 : -1) * (.2 + .1 * (g % 3)), ring = new THREE.Mesh(new THREE.TorusGeometry(HALF + 1.2, .35, 12, 64), new THREE.MeshBasicMaterial({ color: wColor(gw / 1.3), transparent: true, toneMapped: false }));
      placeOnRoad(ring, i, 0, HALF * .55); ring.lookAt(ring.position.clone().add(TN[i])); trackGroup.add(ring); gates.push({ i, w: gw, obj: ring, hit: false, pop: 1 })
    }
    /* hyperspheres on the main road: each sits at its own W; at your W you see a ball of radius √(RB² − (dw·RB/RW4)²) */
    const rockGeo = new THREE.IcosahedronGeometry(1, 2), nR = 6 + T.gates;
    for (let k = 0; k < nR; k++) {
      let i = Math.floor((k + .7) / nR * M); let tries = 0; while (tries++ < 20 && (zoneAt(i) || zoneAt(i + 40) || gates.some(g => Math.abs(g.i - i) < 45) || i < 120)) i = (i + 37) % M;
      if (tries >= 20) continue;
      const d = (R() - .5) * 8, w = WM[i] + [-.26, 0, .26][Math.floor(R() * 3)], m = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x1a0612, emissive: 0xff3a8a, emissiveIntensity: .9, metalness: .4, roughness: .35, flatShading: true }));
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(rockGeo), new THREE.LineBasicMaterial({ color: 0xffa8d8, toneMapped: false, transparent: true, opacity: .7 })));
      placeOnRoad(m, i, d, 1.6); trackGroup.add(m); rocks.push({ i, d, w, obj: m })
    }
    /* tesseracts over the track: solid 4D bodies at the road's W, tilted into W. You see their 3D slice at your W,
       so their shape changes only when you move through W. */
    for (let a = 0; a < 10; a++) { const i = Math.floor((a + .25) / 10 * M), b = new Body4('tesseract', { solid: true, wire: false, size: HALF * .75, color: hue.getHex(), opacity: .32 }); b.pos = [P[i].x, P[i].y + HALF * 1.9, P[i].z, WM[i]]; b.rotate(2, .55 + a * .1); b.rotate(5, .35); b.rotate(1, a * .7); b.lastW = null; trackGroup.add(b.group); arches.push(b) }
    /* minimap */
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9; for (const p of P) { mnx = Math.min(mnx, p.x); mxx = Math.max(mxx, p.x); mnz = Math.min(mnz, p.z); mxz = Math.max(mxz, p.z) }
    minimap = { mnx, mnz, sc: 1 / Math.max(mxx - mnx, mxz - mnz) };
    par = L * LAPS / (CARS[0].vmax * .8);
    paintTrack()
  }
  function dailyTrack(R) {
    const h = [[2 + Math.floor(R() * 2), 25 + R() * 25, R() * 6], [4 + Math.floor(R() * 3), 8 + R() * 16, R() * 6], [7 + Math.floor(R() * 3), 3 + R() * 6, R() * 6]];
    const zs = []; let f = .08 + R() * .1; while (f < .85) { const len = .1 + R() * .06; zs.push([f, Math.min(.95, f + len), R() < .5 ? 1 : -1]); f += len + .12 + R() * .15 }
    return { name: 'Daily Hyperdrift', hue: R(), R: 180 + R() * 50, h, y: 8 + R() * 22, wA: .5 + R() * .6, zones: zs, gates: 6, rivals: 57 }
  }
  function placeOnRoad(o, i, d, up) { const j = (i + P.length) % P.length, p = P[j].clone().addScaledVector(NN[j], d).addScaledVector(BN[j], up); o.position.copy(p); o.userData.base = p.clone(); const m = new THREE.Matrix4().makeBasis(NN[j], BN[j], TN[j].clone().negate()); o.quaternion.setFromRotationMatrix(m) }
  function chevron(col) { const s = new THREE.Shape(); s.moveTo(-2.2, -1); s.lineTo(0, 1); s.lineTo(2.2, -1); s.lineTo(1.4, -1); s.lineTo(0, .3); s.lineTo(-1.4, -1); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.scale(1, 1, 1.4); const grp = new THREE.Group(); for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, toneMapped: false, side: THREE.DoubleSide })); m.position.z = -k * 2.6; m.scale.multiplyScalar(1.6); grp.add(m) } return grp }
  function barrier() { const g = new THREE.BoxGeometry(4, 2.2, .7), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x220812, emissive: 0xff2f6a, emissiveIntensity: .8, metalness: .6, roughness: .3, transparent: true })); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xff7aa8, toneMapped: false, transparent: true }))); return m }

  /* ---------- cars ---------- */
  function carMesh(col) {
    const g = new THREE.Group(), body = new THREE.MeshPhysicalMaterial({ color: 0x10131f, metalness: .9, roughness: .22, clearcoat: 1, clearcoatRoughness: .08 }), glow = new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true });
    const shp = new THREE.Shape(); shp.moveTo(0, 2.6); shp.quadraticCurveTo(1.1, 1.6, 1.25, -.6); shp.lineTo(1.05, -2.2); shp.lineTo(-1.05, -2.2); shp.lineTo(-1.25, -.6); shp.quadraticCurveTo(-1.1, 1.6, 0, 2.6);
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shp, { depth: .45, bevelEnabled: true, bevelSize: .18, bevelThickness: .18, bevelSegments: 3 }), body); hull.rotation.x = -Math.PI / 2; hull.position.y = .15; g.add(hull);
    const cab = new THREE.Mesh(new THREE.SphereGeometry(.62, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: col, metalness: .2, roughness: .05, transmission: .4, transparent: true, opacity: .85, emissive: col, emissiveIntensity: .25 })); cab.scale.set(1, .7, 1.6); cab.position.set(0, .7, .1); g.add(cab);
    for (const sx of [-1, 1]) { const strip = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 3.8), glow); strip.position.set(sx * 1.32, .3, .1); g.add(strip); const fin = new THREE.Mesh(new THREE.BoxGeometry(.08, .55, .9), body); fin.position.set(sx * .9, .8, 1.9); fin.rotation.x = -.35; g.add(fin) }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })); under.rotation.x = -Math.PI / 2; under.position.y = -.12; g.add(under);
    const jets = []; for (const sx of [-.55, .55]) { const j = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.6, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })); j.rotation.x = -Math.PI / 2; j.position.set(sx, .35, 2.9); g.add(j); jets.push(j) }
    g.userData = { jets, glow, under, mats: [body, glow] }; return g
  }
  function makeCar(col, isMe, skill) { const m = carMesh(col); scene.add(m); return { mesh: m, me: isMe, s: 0, lap: 0, d: 0, v: 0, w: 0, vw: 0, off: 0, fall: 0, boost: 0, drift: 0, charge: 0, skill: skill || 0, road: 0, laneD: 0, useBranch: false, yaw: 0, roll: 0, finished: false, prog: 0 } }
  function clearCars() { for (const c of [me, ...rivals]) if (c) { scene.remove(c.mesh); c.mesh.traverse(o => { if (o.geometry) o.geometry.dispose() }) } me = null; rivals = [] }

  /* ---------- trails and speed lines ---------- */
  const TRN = 400, trPos = new Float32Array(TRN * 3), trCol = new Float32Array(TRN * 3), trLife = new Float32Array(TRN); let trI = 0;
  const trGeo = new THREE.BufferGeometry(); trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3)); trGeo.setAttribute('color', new THREE.BufferAttribute(trCol, 3));
  const trail = new THREE.Points(trGeo, new THREE.PointsMaterial({ size: .5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); trail.frustumCulled = false; scene.add(trail);
  function emit(p, col, n = 1, spread = .3) { for (let k = 0; k < n; k++) { const i = trI++ % TRN; trPos[i * 3] = p.x + (Math.random() - .5) * spread; trPos[i * 3 + 1] = p.y + (Math.random() - .5) * spread; trPos[i * 3 + 2] = p.z + (Math.random() - .5) * spread; trCol[i * 3] = col.r; trCol[i * 3 + 1] = col.g; trCol[i * 3 + 2] = col.b; trLife[i] = 1 } }
  const SLN = 160, slPos = new Float32Array(SLN * 6), slGeo = new THREE.BufferGeometry(); slGeo.setAttribute('position', new THREE.BufferAttribute(slPos, 3));
  const speedLines = new THREE.LineSegments(slGeo, new THREE.LineBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); speedLines.frustumCulled = false; camera.add(speedLines); scene.add(camera);
  const slSeed = Array.from({ length: SLN }, () => [(Math.random() - .5) * 30, (Math.random() - .5) * 18, -Math.random() * 60]);

  /* ---------- engine sound (its own small synth, follows the site's sound switch) ---------- */
  let eng = null;
  function engine(v, on) {
    if (!on && !eng) return;
    if (!eng) { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; o1.connect(f); o2.connect(f); f.connect(g); g.connect(c.destination); o1.start(); o2.start(); eng = { c, o1, o2, f, g } } catch (e) { return } }
    const t = eng.c.currentTime, live = on && X.sound();
    if (live && eng.c.state === 'suspended') eng.c.resume();
    eng.o1.frequency.setTargetAtTime(55 + v * 3.2, t, .05); eng.o2.frequency.setTargetAtTime(27.5 + v * 1.6, t, .05); eng.f.frequency.setTargetAtTime(500 + v * 30, t, .08);
    eng.g.gain.setTargetAtTime(live ? .035 : 0, t, .08)
  }

  /* ---------- flow ---------- */
  function paintTrack() {
    const b = trackGrp.querySelectorAll('button')[1]; if (b) b.textContent = (ti + 1) + '. ' + TRACKS[ti].name + ' ' + '★'.repeat(stars[ti] || 0) + '☆'.repeat(3 - (stars[ti] || 0)) + (unlockedTrack(ti) ? '' : ' 🔒');
    carGrp.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === ci); b.style.opacity = starTotal() >= CARS[i].need ? 1 : .45 })
  }
  function pickTrack(d) { if (state === 'race' || state === 'count') return; ti = (ti + d + TRACKS.length) % TRACKS.length; store.set('rally-track', ti); buildTrack(ti); camS = 0; S.sfx('click') }
  function pickCar(i) { if (state === 'race' || state === 'count') return; if (starTotal() < CARS[i].need) { S.toast('<b>' + CARS[i].name + '</b><span>Unlock it with ' + CARS[i].need + ' stars. You have ' + starTotal() + '.</span>'); return } ci = i; store.set('rally-car', i); paintTrack(); S.sfx('click') }
  function begin(mode) {
    if (mode !== 'daily' && !unlockedTrack(ti)) { ti = 0; while (ti < TRACKS.length - 1 && unlockedTrack(ti + 1)) ti++ }
    buildTrack(mode === 'daily' ? -1 : ti, mode === 'daily' ? X.rand : null);
    clearCars(); const C = CARS[ci];
    me = makeCar(C.col, true); me.s = 4; me.d = 2.5; me.w = WM[4];
    const RC = [0xff6b4a, 0x9cff5a, 0xb48cff];
    rivals = RC.map((col, k) => { const r = makeCar(col, false, k); r.s = 4 + (k + 1) * 9; r.d = k % 2 ? -2.5 : 2.5; r.w = WM[r.s]; r.top = T.rivals + k * .9 - (2 - k) * .4; return r });
    state = 'count'; cd = 3.6; raceT = 0; lapTimes = []; lapStart = 0; driftBoosts = 0; anaRuns = 0; for (const z of zones) z.done = false; for (const g of gates) g.hit = false
  }
  function key(q, down) {
    const m = { a: 'l', ArrowLeft: 'l', d: 'r', ArrowRight: 'r', w: 'gas', ArrowUp: 'gas', s: 'br', ArrowDown: 'br', q: 'wd', e: 'wu', Shift: 'dr', ' ': 'dr' }[q];
    if (!m) return false; keys[m] = down ? 1 : 0; return true
  }
  const say = (m, d = 1.6) => { msg = m; msgT = d };
  /* which road slab holds the car: the road's slice at the car's W must be wide enough to hold it */
  const roadAt = (c) => {
    const i = Math.floor(c.s) % P.length, z = zoneAt(i); let best = null;
    const km = kOf(c.w - WM[i], WR); if (km > 0) best = { kind: 'main', w: WM[i], k: km };
    if (z) { const bw = branchW(i, z), kb = kOf(c.w - bw, WR); if (kb > 0 && (!best || kb > best.k)) best = { kind: 'branch', w: bw, z, k: kb } }
    if (best && Math.abs(c.d) > HALF * best.k + .4) best = null; return best
  };

  function stepCar(c, dt) {
    const C = c.me ? CARS[ci] : null, M = P.length, i = Math.floor(c.s) % M;
    if (c.fall > 0) { c.fall += dt; if (c.fall > .9) { c.fall = 0; c.s = (c.s - 35 + M * 10) % M; const j = Math.floor(c.s); c.w = WM[j]; c.vw = 0; c.d = 0; c.v *= .35; if (c.me) { say('LOST IN W · back on the road'); flash = .6; flashCol = '#ff4f8b' } } return }
    /* speed */
    const top = c.me ? C.vmax : c.top, boosting = c.boost > 0;
    if (c.me) { const acc = keys.br ? -40 : keys.gas || boosting ? C.acc * (1 - c.v / (top * (boosting ? 1.35 : 1))) : -5 - c.v * .05; c.v = Math.max(0, c.v + acc * dt) }
    else { const ka = Math.abs(K[(i + 25) % M]), vt = top * (1 - Math.min(.42, ka * 10)) * (boosting ? 1.3 : 1); c.v += clamp(vt - c.v, -30 * dt, 14 * dt) }
    c.boost = Math.max(0, c.boost - dt);
    /* lateral: curvature pushes you out; steering and drifting push back */
    const grip = c.me ? C.grip : 1.1, drifting = c.me && keys.dr && c.v > 25 && (keys.l || keys.r);
    let push = K[i] * c.v * c.v * .085 * (drifting ? .5 : 1) / grip;
    if (c.me) { const st = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); c.d += (st * (9 + c.v * .2) * (drifting ? 1.25 : 1) + push) * dt; if (drifting) { c.charge += dt; c.drift = Math.min(1, c.drift + dt * 3) } else { if (c.charge > .6) { c.boost = Math.min(1.6, .4 + c.charge * .5); driftBoosts++; tone(520, .18, 'triangle', .07, 1300); say('DRIFT BOOST', .8); if (driftBoosts >= 10) S.ach('drift10') } c.charge = 0; c.drift = Math.max(0, c.drift - dt * 3) } }
    else { /* rivals take the inside line and dodge barriers */
      let target = -Math.sign(K[(i + 20) % M]) * 3.2; for (const b of bars) { const ds = (b.i - c.s + M) % M; if (ds < 45 && c.road === 'branch' && Math.abs(b.d - target) < 3.5) target = b.d > 0 ? -4 : 4 }
      for (const o of rocks) { const ds = (o.i - c.s + M) % M; if (ds < 50 && c.road === 'main' && kOf(c.w - o.w, RW4) > 0 && Math.abs(o.d - target) < 4) target = o.d > 0 ? o.d - 4.6 : o.d + 4.6 }
      c.d += (clamp((target - c.d) * 2.2, -11, 11) + push * .25) * dt
    }
    if (Math.abs(c.d) > HALF - 1.1) { c.d = Math.sign(c.d) * (HALF - 1.1); c.v *= 1 - 1.6 * dt; if (c.me) { shakeT = .15; if (Math.random() < .5) noise(.05, .03, 1800, 600) } }
    /* W: you choose; rivals follow the road they picked */
    if (c.me) { const wi = (keys.wu ? 1 : 0) - (keys.wd ? 1 : 0); c.vw += (wi * 1.9 - c.vw) * Math.min(1, dt * 14); if (!wi && Math.abs(c.vw) < .05) c.vw = 0; c.w += c.vw * dt }
    else { const z = zoneAt(i); if (z && !c.zoneSeen) { c.zoneSeen = z; c.useBranch = Math.random() < .35 + c.skill * .15 } if (!z) c.zoneSeen = null; const tw = z && c.useBranch ? branchW(i, z) : WM[i]; c.w += clamp(tw - c.w, -2.5 * dt, 2.5 * dt) }
    const r = roadAt(c);
    if (!r) { c.off += dt; if (c.off > .35) { c.fall = .001; c.off = 0; if (c.me) { tone(200, .5, 'sawtooth', .08, 50); S.shake(10) } } } else { c.off = 0; c.road = r.kind;
      if (c.me && r.kind === 'branch' && !r.z.done && (Math.floor(c.s) % M) > r.z.f1 * M - 20) { r.z.done = true; anaRuns++; say('GHOST ROAD CLEARED', 1); if (anaRuns >= 5) S.ach('ana5') }
    }
    /* advance */
    const prev = c.s; c.s += c.v * dt; if (c.s >= M) { c.s -= M; c.lap++; if (c.me) onLap() }
    const a = Math.floor(prev), b2 = Math.floor(c.s);
    /* pads, barriers, gates, crossed this frame */
    const crossed = idx => (a <= b2 ? idx > a && idx <= b2 : idx > a || idx <= b2);
    if (r && r.kind === 'branch') { for (const p of pads) if (p.z === r.z && crossed(p.i) && Math.abs(c.d - p.d) < 2.6) { c.boost = 1.3; if (c.me) { tone(880, .12, 'square', .05, 1760); flash = .3; flashCol = '#ffd27a'; S.shake(4) } }
      for (const br of bars) if (br.z === r.z && crossed(br.i) && Math.abs(c.d - br.d) < 2.6 * kOf(c.w - branchW(br.i, br.z), WR)) { c.v *= .4; if (c.me) { S.sfx('fail'); S.shake(14); flash = .5; flashCol = '#ff4f8b'; say('BARRIER') } } }
    /* hyperspheres: you hit one only if its slice at your W is big enough to reach you */
    for (const o of rocks) if (crossed(o.i)) { const kc = kOf(c.w - o.w, RW4); if (kc > 0 && Math.abs(c.d - o.d) < RB * kc + 1.1) { c.v *= .45; c.boost = 0; if (c.me) { S.sfx('fail'); S.shake(14); flash = .5; flashCol = '#ff3a8a'; say('HYPERSPHERE · shift W or steer round it') } } }
    /* W-gates are 4D rings: at the car's W the ring's radius is (HALF + 1.2) × √(1 − (dw/GW)²) */
    if (c.me) for (const g of gates) if (crossed(g.i)) { const kg = kOf(c.w - g.w, GW); if (kg > 0 && Math.abs(c.d) < (HALF + 1.2) * kg - .9) { c.boost = 1.6; g.pop = 1.4; tone(660, .1, 'sine', .07, 1320); tone(990, .14, 'sine', .05, 1980, .08); say('W-GATE ×' + (1 + gates.filter(x => x.hit).length), .9); g.hit = true; flash = .35; flashCol = '#fff2c4' } }
    c.prog = c.lap * M + c.s
  }
  function onLap() {
    const t = raceT - lapStart; lapTimes.push(t); lapStart = raceT; for (const g of gates) g.hit = false; for (const z of zones) z.done = false;
    if (me.lap >= LAPS) { finish(); return }
    say(me.lap === LAPS - 1 ? 'FINAL LAP' : 'LAP ' + (me.lap + 1), 1.6); S.sfx('level')
  }
  function place() { return 1 + rivals.filter(r => r.prog > me.prog || r.finishedAt != null && r.finishedAt < raceT).length }
  function finish() {
    const pl = place(), time = raceT; state = 'done'; me.finished = true;
    const daily = S.mode === 'daily';
    let st = 0; if (pl <= 3) st = 1; if (pl === 1) st = 2; if (pl === 1 && time <= par) st = 3;
    if (!daily) { if (st > (stars[ti] || 0)) { stars[ti] = st; store.set('rally-stars', stars) } }
    if (pl === 1) S.ach('win1'); if (st === 3) S.ach('gold3'); if (TRACKS.every((_, i) => (stars[i] || 0) >= 1)) S.ach('all8'); if (starTotal() >= CARS[2].need) S.ach('khanjar');
    const score = Math.round(100000 * par / time) + (4 - Math.min(4, pl)) * 3000;
    const best = Math.min(...lapTimes);
    S.burst(S.W / 2, S.H / 2, pl === 1 ? '#ffd27a' : '#9fe9ff', 70, 320);
    setTimeout(() => { state = 'idle'; paintTrack(); S.finish(score, pl === 1 ? 'VICTORY' : pl <= 3 ? 'PODIUM · ' + ['', '1st', '2nd', '3rd'][pl] : 'FINISHED ' + pl + 'th',
      '<b>' + T.name + '</b> · ' + fmt(time) + ' · best lap ' + fmt(best) + (daily ? '' : ' · ' + '★'.repeat(st) + '☆'.repeat(3 - st) + (st < 3 ? '<br>3 stars: win in under ' + fmt(par) : '')) + '<br>Drift boosts: ' + driftBoosts + ' · ghost roads: ' + anaRuns) }, 1400)
  }
  const fmt = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0');

  /* ---------- frame ---------- */
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), camPos = new THREE.Vector3(0, 40, 80), camLook = new THREE.Vector3(), cA = new THREE.Color();
  function poseCar(c, viewW, dt) {
    const M = P.length, i = Math.floor(c.s) % M, f = c.s - Math.floor(c.s), j = (i + 1) % M;
    const p = tmp.copy(P[i]).lerp(P[j], f), n = NN[i], b = BN[i], t = TN[i];
    /* a rival is a 4D body too: you see only its slice at your W */
    const kc = c.me ? 1 : kOf(c.w - viewW, CR);
    const hover = .75 + Math.sin(S.time * 6 + c.s) * .06 - (c.fall > 0 ? c.fall * c.fall * 30 : 0);
    c.mesh.position.copy(p).addScaledVector(n, c.d).addScaledVector(b, hover); c.mesh.visible = kc > .03; c.mesh.scale.setScalar(Math.max(.03, kc));
    const latV = c.me ? ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) : 0;
    c.yaw += ((c.me ? -latV * .25 - c.drift * latV * .35 : 0) - c.yaw) * Math.min(1, dt * 6); c.roll += ((c.me ? latV * .22 : 0) - c.roll) * Math.min(1, dt * 6);
    const m = new THREE.Matrix4().makeBasis(n, b, t.clone().negate()); c.mesh.quaternion.setFromRotationMatrix(m); c.mesh.rotateY(c.yaw); c.mesh.rotateZ(-c.roll);
    const ud = c.mesh.userData, boost = c.boost > 0; ud.jets.forEach(jt => { jt.scale.set(1, 1, .6 + c.v / 60 + (boost ? .9 : 0) + Math.random() * .2) }); ud.under.material.opacity = .35 + .25 * Math.sin(S.time * 12);
    if (c.v > 10 && c.fall === 0 && kc > .3) { tmp2.copy(c.mesh.position).addScaledVector(t, -3); cA.set(boost ? 0xffd27a : c.me ? CARS[ci].col : 0xff8866); emit(tmp2, cA, boost ? 3 : 1, .5) }
  }
  function frame(dt) {
    const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
    if (!T) buildTrack(ti);
    const M = P.length;
    if (state === 'count') { cd -= dt; const n = Math.ceil(cd - .6); if (n !== frame.lastN && n >= 0) { frame.lastN = n; if (n > 0) tone(440, .15, 'square', .06); else tone(880, .35, 'square', .08) } if (cd <= .6) { state = 'race'; frame.lastN = null } }
    if (state === 'race' || state === 'done') { if (state === 'race') raceT += dt; for (const c of [me, ...rivals]) if (!(c.me && state === 'done')) stepCar(c, dt); else c.v *= 1 - dt * .8, c.s = (c.s + c.v * dt) % M;
      for (let a = 0; a < rivals.length + 1; a++) for (let b = a + 1; b < rivals.length + 1; b++) { const A = [me, ...rivals][a], B = [me, ...rivals][b]; const ds = Math.abs(A.s - B.s); if ((ds < 4 || ds > M - 4) && Math.abs(A.d - B.d) < 2.2 && Math.abs(A.w - B.w) < TOL) { const pushd = (A.d > B.d ? 1 : -1) * 3 * dt * 10; A.d += pushd * .5; B.d -= pushd * .5; if (A.me || B.me) { S.shake(5); noise(.08, .05, 900, 200) } } }
      for (const r of rivals) if (r.lap >= LAPS && r.finishedAt == null) r.finishedAt = raceT }
    const viewW = me ? me.w : 0;
    /* shaders and W-objects follow your W */
    trackGroup.children.forEach(o => { if (o.material && o.material.uniforms) { o.material.uniforms.uW.value = viewW; o.material.uniforms.uT.value = S.time } });
    /* everything on the road is cut at your W: its slice shrinks by √(1 − (dw/r)²) and vanishes */
    for (const o of wObjs) { const k = kOf(o.userData.w() - viewW, o.userData.r || WR); o.visible = k > .02; o.scale.setScalar(Math.max(.02, k)) }
    for (const g of gates) { g.pop += (1 - g.pop) * Math.min(1, dt * 4); const k = kOf(g.w - viewW, GW); g.obj.visible = k > .02; g.obj.scale.setScalar(Math.max(.02, k) * g.pop); g.obj.rotation.z += dt * .8; g.obj.material.color.copy(wColor((g.w - viewW) * 1.5)).multiplyScalar(g.hit ? .4 : 1.6) }
    for (const o of rocks) { const k = kOf(o.w - viewW, RW4); o.obj.visible = k > .02; o.obj.scale.setScalar(RB * Math.max(.02, k)) }
    for (const p of pads) p.obj.children.forEach((m, k) => { m.material.color.setHSL(p.z.side > 0 ? .1 : .53, 1, .45 + .25 * Math.max(0, Math.sin(S.time * 10 - k * 2))) });
    for (const a of arches) if (a.lastW == null || Math.abs(a.lastW - viewW) > .004) { a.lastW = viewW; a.update(viewW, st.res) }
    for (const c of [me, ...rivals]) if (c) poseCar(c, viewW, dt);
    for (let i = 0; i < TRN; i++) if (trLife[i] > 0) { trLife[i] -= dt * 1.6; const k = Math.max(0, trLife[i]); trCol[i * 3] *= .97; trCol[i * 3 + 1] *= .97; trCol[i * 3 + 2] *= .97; if (k <= 0) trPos[i * 3 + 1] = -9999 }
    trGeo.attributes.position.needsUpdate = true; trGeo.attributes.color.needsUpdate = true;
    /* camera */
    if (me && state !== 'idle') {
      const i = Math.floor(me.s) % M, t = TN[i], b = BN[i], boost = me.boost > 0;
      const want = tmp.copy(me.mesh.position).addScaledVector(t, -9.5 - me.v * .02).addScaledVector(b, 3.4); camPos.lerp(want, Math.min(1, dt * 7));
      camLook.lerp(tmp2.copy(me.mesh.position).addScaledVector(t, 8).addScaledVector(b, 1), Math.min(1, dt * 10));
      camera.fov += ((64 + me.v * .22 + (boost ? 10 : 0)) - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix()
    } else { camS = (camS + dt * 28) % M; const i = Math.floor(camS), t = TN[i], b = BN[i]; camPos.lerp(tmp.copy(P[i]).addScaledVector(b, 14).addScaledVector(NN[i], 10).addScaledVector(t, -6), Math.min(1, dt * 2)); camLook.lerp(tmp2.copy(P[(i + 40) % M]), Math.min(1, dt * 2)); camera.fov = 62; camera.updateProjectionMatrix() }
    camera.position.copy(camPos); if (shakeT > 0) { shakeT -= dt; camera.position.x += (Math.random() - .5) * .4; camera.position.y += (Math.random() - .5) * .4 } camera.lookAt(camLook);
    if (me) camera.rotateZ(-me.roll * .35);
    /* speed lines */
    const sp = me && state !== 'idle' ? me.v : 0; speedLines.material.opacity = clamp((sp - 30) / 40, 0, .55) + (me && me.boost > 0 ? .25 : 0);
    slSeed.forEach((q, k) => { q[2] += sp * dt * 1.5; if (q[2] > 2) { q[2] = -60; q[0] = (Math.random() - .5) * 30; q[1] = (Math.random() - .5) * 18 } const len = 1 + sp * .06; slPos.set([q[0], q[1], q[2], q[0], q[1], q[2] - len], k * 6) }); slGeo.attributes.position.needsUpdate = true;
    sky.stars.rotation.y += dt * .004;
    st.bloom.strength = .55 + (me && me.boost > 0 ? .3 : 0);
    st.render();
    engine(sp, state === 'race' && S.visible() && !S.paused);
    /* ---------- overlay ---------- */
    if (flash > 0) { flash -= dt; cx.globalAlpha = clamp(flash, 0, .35); cx.fillStyle = flashCol; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1 }
    if (me && state !== 'idle') {
      const i = Math.floor(me.s) % M, z = zoneAt(i), marks = [{ w: WM[i], color: '#ffffff', r: 4 }];
      if (z) marks.push({ w: branchW(i, z), color: z.side > 0 ? '#ffb347' : '#4fd8ff', r: 4 });
      const ng = gates.find(g => !g.hit && ((g.i - i + M) % M) < 260); if (ng) marks.push({ w: ng.w, color: '#fff2c4', r: 5, alpha: .9 });
      const nr = rocks.find(o => ((o.i - i + M) % M) < 160); if (nr) marks.push({ w: nr.w, color: '#ff3a8a', r: 4, alpha: .9 });
      drawWRuler(cx, W - 34, 110, Math.min(260, H - 240), me.w, marks, 2);
      const r = roadAt(me); if (!r && me.fall === 0) { const tw = z && Math.abs(branchW(i, z) - me.w) < Math.abs(WM[i] - me.w) ? branchW(i, z) : WM[i]; cx.globalAlpha = .6 + .4 * Math.sin(S.time * 20); txt(cx, Math.abs(tw - me.w) < WR ? '⚠ THE ROAD IS NARROW AT YOUR W · steer in, or press ' + (tw > me.w ? 'E' : 'Q') : '⚠ OFF THE ROAD IN W · press ' + (tw > me.w ? 'E' : 'Q'), W / 2, H * .3, '900 20px ' + FONT, '#ff7aa8'); cx.globalAlpha = 1 }
      if (state === 'race') txt(cx, 'W or ↑ gas · Q E move your car through W · the road narrows as you leave its W', W / 2, H - 12, '600 12px ' + FONT, 'rgba(230,226,255,.8)');
      /* speedometer */
      const sx = W - 92, sy = H - 70, R0 = 52; cx.lineWidth = 8; cx.strokeStyle = 'rgba(255,255,255,.1)'; cx.beginPath(); cx.arc(sx, sy, R0, Math.PI * .8, Math.PI * 2.2); cx.stroke();
      const fr = clamp(me.v / 85, 0, 1), gr = cx.createLinearGradient(sx - R0, 0, sx + R0, 0); gr.addColorStop(0, '#39e6ff'); gr.addColorStop(1, me.boost > 0 ? '#ffd27a' : '#ff4fd8'); cx.strokeStyle = gr; cx.beginPath(); cx.arc(sx, sy, R0, Math.PI * .8, Math.PI * (.8 + 1.4 * fr)); cx.stroke();
      txt(cx, Math.round(me.v * 3.6), sx, sy - 4, '900 24px ' + FONT, '#fff'); txt(cx, 'km/h', sx, sy + 16, '600 10px ' + FONT, '#b8b4d8');
      if (me.charge > 0) { cx.fillStyle = me.charge > .6 ? '#ffd27a' : 'rgba(255,255,255,.5)'; cx.fillRect(sx - 40, sy + 30, 80 * clamp(me.charge / 1.6, 0, 1), 4) }
      /* minimap */
      if (minimap) { const mx = 18, my = H - 148, ms = 130; cx.fillStyle = 'rgba(8,6,20,.6)'; cx.beginPath(); cx.roundRect(mx - 8, my - 8, ms + 16, ms + 16, 12); cx.fill(); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 2; cx.beginPath();
        const mp = p => [mx + (p.x - minimap.mnx) * minimap.sc * ms, my + (p.z - minimap.mnz) * minimap.sc * ms];
        for (let k = 0; k < M; k += 8) { const [x, y] = mp(P[k]); k ? cx.lineTo(x, y) : cx.moveTo(x, y) } cx.closePath(); cx.stroke();
        for (const z of zones) { cx.strokeStyle = z.side > 0 ? '#ffb347' : '#4fd8ff'; cx.lineWidth = 3; cx.beginPath(); for (let k = Math.floor(z.f0 * M); k < z.f1 * M; k += 6) { const [x, y] = mp(P[k]); k === Math.floor(z.f0 * M) ? cx.moveTo(x, y) : cx.lineTo(x, y) } cx.stroke() }
        for (const c of [...rivals, me]) { const [x, y] = mp(P[Math.floor(c.s) % M]); cx.fillStyle = c.me ? '#fff' : '#' + c.mesh.userData.glow.color.getHexString(); cx.beginPath(); cx.arc(x, y, c.me ? 5 : 3.5, 0, 7); cx.fill() } }
    }
    if (state === 'count') { const n = Math.ceil(cd - .6); txt(cx, n > 0 ? String(n) : 'GO!', W / 2, H * .4, '900 ' + (90 + 30 * (cd % 1)) + 'px ' + FONT, n > 0 ? '#fff' : '#ffd27a') }
    if (msgT > 0) { msgT -= dt; cx.globalAlpha = clamp(msgT * 2, 0, 1); txt(cx, msg, W / 2, H * .22, '900 26px ' + FONT, '#fff'); cx.globalAlpha = 1 }
    if (state === 'idle') { txt(cx, (S.mode === 'daily' ? 'Daily · ' : '') + T.name, W / 2, H - 40, '800 16px ' + FONT, 'rgba(255,255,255,.75)') }
    S.hud(state === 'idle' || !me ? [['TRACK', (ti + 1) + '/8'], ['STARS', starTotal() + '/24'], ['CAR', CARS[ci].name]] :
      [['POS', place() + '/4'], ['LAP', Math.min(LAPS, me.lap + 1) + '/' + LAPS], ['TIME', fmt(raceT)], ['LAST LAP', lapTimes.length ? fmt(lapTimes[lapTimes.length - 1]) : '—'], ['YOUR W', (me.w >= 0 ? '+' : '') + me.w.toFixed(2)]])
  }
  root.xgDebug = () => ({ state, w: me ? +me.w.toFixed(3) : null, v: me ? +me.v.toFixed(2) : null, s: me ? +me.s.toFixed(1) : null, road: me ? (roadAt(me) || {}).kind || 'none' : null, rocks: rocks.length, gates: gates.length, vis: { rocks: rocks.filter(o => o.obj.visible).length, gates: gates.filter(g => g.obj.visible).length, arches: arches.filter(a => a.mesh.visible).length } });
  buildTrack(ti); S.menu()
}

X.register('rally', rally, ['rally', 'hyperdrift-rally', 'Hyperdrift Rally', 'pro', '🏎️', 'Hover racing through four dimensions: two roads share one place, and you switch between them through W.', 6, 'action']);
