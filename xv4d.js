/* XorVathor 4D engine (ES module, Three.js r170).
   Real 4D math for the games: the six regular-style polytopes we use, rotation in all six planes of 4D,
   solid 3D slices (the true cross-section at the viewer's W, rebuilt every frame as a convex hull),
   glowing projected wireframes coloured by W, hypersphere slices, and a premium renderer (bloom, PBR reflections, adaptive quality). */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export { THREE };

/* ---------- shapes ---------- */
const PHI = (1 + Math.sqrt(5)) / 2;
function evenPerms(a) {
  const P = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0], [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1], [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0]];
  return P.map(p => p.map(i => a[i]));
}
function signs(v) { let out = [[]]; for (const x of v) { out = out.flatMap(o => x === 0 ? [[...o, 0]] : [[...o, x], [...o, -x]]) } return out }
function verts(kind) {
  if (kind === 'tesseract') { const V = []; for (let i = 0; i < 16; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]); return V }
  if (kind === '16-cell') { const V = []; for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = s; V.push(v) } return V }
  if (kind === '5-cell') { const a = 1 / Math.sqrt(5); return [[1, 1, 1, -a], [1, -1, -1, -a], [-1, 1, -1, -a], [-1, -1, 1, -a], [0, 0, 0, 4 * a]] }
  if (kind === '24-cell') { const V = []; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) for (const si of [1, -1]) for (const sj of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = si; v[j] = sj; V.push(v) } return V }
  if (kind === '600-cell') {
    const V = []; for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = s; V.push(v) }
    for (let i = 0; i < 16; i++) V.push([i & 1 ? .5 : -.5, i & 2 ? .5 : -.5, i & 4 ? .5 : -.5, i & 8 ? .5 : -.5]);
    for (const s of signs([PHI / 2, .5, 1 / (2 * PHI), 0])) for (const p of evenPerms(s)) V.push(p);
    return V
  }
  if (kind === 'duoprism') { const V = [], n = 6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i / n * Math.PI * 2, b = j / n * Math.PI * 2; V.push([Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]) } return V }
  throw new Error('unknown shape ' + kind);
}
const CACHE = {};
export function shape(kind) {
  if (CACHE[kind]) return CACHE[kind];
  let V = verts(kind); const r = Math.hypot(...V[0]); V = V.map(v => v.map(x => x / r)); // all on the unit 3-sphere
  let md = 1e9; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) md = Math.min(md, d4(V[i], V[j]));
  const E = []; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (d4(V[i], V[j]) < md * 1.0001 + 1e-6) E.push([i, j]);
  if (kind === 'duoprism') { E.length = 0; const n = 6; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { E.push([i * n + j, ((i + 1) % n) * n + j]); E.push([i * n + j, i * n + (j + 1) % n]) } }
  return CACHE[kind] = { kind, V, E }
}
export const SHAPES = ['5-cell', 'tesseract', '16-cell', '24-cell', '600-cell', 'duoprism'];
export const d4 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);

/* ---------- 4D rotation: 6 planes ---------- */
export const PLANES = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]], PLANE_NAMES = ['XY', 'XZ', 'XW', 'YZ', 'YW', 'ZW'];
export const I4 = () => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
export function mul4(A, B) { const C = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += A[i][k] * B[k][j]; C[i][j] = s } return C }
export function rot4(plane, a) { const M = I4(), [i, j] = PLANES[plane], c = Math.cos(a), s = Math.sin(a); M[i][i] = c; M[j][j] = c; M[i][j] = -s; M[j][i] = s; return M }
export function rotAll(angles) { let M = I4(); angles.forEach((a, p) => { if (a) M = mul4(rot4(p, a), M) }); return M }
export const apply4 = (M, v) => [0, 1, 2, 3].map(i => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2] + M[i][3] * v[3]);
/* keep a long-lived rotation matrix orthonormal (Gram-Schmidt on rows) */
export function orthonorm(M) {
  const R = M.map(r => r.slice());
  for (let i = 0; i < 4; i++) { for (let j = 0; j < i; j++) { const d = R[i][0] * R[j][0] + R[i][1] * R[j][1] + R[i][2] * R[j][2] + R[i][3] * R[j][3]; for (let k = 0; k < 4; k++) R[i][k] -= d * R[j][k] } const n = Math.hypot(...R[i]) || 1; for (let k = 0; k < 4; k++) R[i][k] /= n }
  return R
}

/* ---------- colour by W: warm gold (+W) through white to cool cyan/violet (−W) ---------- */
const WA = new THREE.Color(0xffb347), WM = new THREE.Color(0xf4f0ff), WB = new THREE.Color(0x4fd8ff);
export function wColor(w, out = new THREE.Color()) { const t = Math.max(-1, Math.min(1, w)); return t >= 0 ? out.copy(WM).lerp(WA, t) : out.copy(WM).lerp(WB, -t) }

/* ---------- a 4D body: position in 4D, rotation, size; shows its true slice and/or its projection ---------- */
export class Body4 {
  constructor(kind, opt = {}) {
    this.s = shape(kind); this.kind = kind; this.size = opt.size ?? 1; this.pos = opt.pos ?? [0, 0, 0, 0]; this.M = opt.M ?? I4();
    this.group = new THREE.Group(); this.world = new THREE.Vector3();
    this.colorA = new THREE.Color(opt.color ?? 0x7ff3ff); this.colorB = new THREE.Color(opt.color2 ?? 0xff7ae0);
    this.wire = opt.wire ?? true; this.solid = opt.solid ?? true; this.proj = opt.proj ?? 2.6;
    this._P = this.s.V.map(() => [0, 0, 0, 0]);
    if (this.solid) {
      this.mat = new THREE.MeshPhysicalMaterial({ color: this.colorA, emissive: this.colorA, emissiveIntensity: .35, metalness: .1, roughness: .12, transmission: opt.glass ? .6 : 0, thickness: .8, transparent: true, opacity: opt.opacity ?? .82, clearcoat: 1, clearcoatRoughness: .1, side: THREE.DoubleSide, flatShading: true });
      this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.visible = false; this.group.add(this.mesh);
      this.edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, toneMapped: false });
      this.edges = new THREE.LineSegments(new THREE.BufferGeometry(), this.edgeMat); this.mesh.add(this.edges);
    }
    if (this.wire) {
      const n = this.s.E.length; this._wp = new Float32Array(n * 6); this._wc = new Float32Array(n * 6);
      this.lineGeo = new LineSegmentsGeometry(); this.lineGeo.setPositions(this._wp); this.lineGeo.setColors(this._wc);
      this.lineMat = new LineMaterial({ vertexColors: true, linewidth: opt.linewidth ?? 2.2, transparent: true, opacity: opt.wireOpacity ?? .9, worldUnits: false, toneMapped: false, depthWrite: false });
      this.lines = new LineSegments2(this.lineGeo, this.lineMat); this.lines.frustumCulled = false; this.group.add(this.lines);
    }
    this.sliceVol = 0;
  }
  rotate(plane, a) { this.M = orthonorm(mul4(rot4(plane, a), this.M)) }
  /* viewW: the W of our 3D world. Returns how much of the body is in our slice (0..1). */
  update(viewW = 0, resolution) {
    const V = this.s.V, P = this._P, sz = this.size;
    for (let i = 0; i < V.length; i++) { const r = apply4(this.M, V[i]); for (let k = 0; k < 4; k++) P[i][k] = r[k] * sz + this.pos[k] }
    const c = new THREE.Color();
    if (this.wire) {
      const wp = this._wp, wc = this._wc, d = this.proj;
      this.s.E.forEach(([a, b], n) => {
        for (const [o, v] of [[0, P[a]], [3, P[b]]]) {
          const rel = (v[3] - viewW) / sz, k = d / (d - Math.max(-d + .4, Math.min(d - .4, rel * .9)));
          wp[n * 6 + o] = this.pos[0] + (v[0] - this.pos[0]) * k; wp[n * 6 + o + 1] = this.pos[1] + (v[1] - this.pos[1]) * k; wp[n * 6 + o + 2] = this.pos[2] + (v[2] - this.pos[2]) * k;
          c.copy(this.colorB).lerp(this.colorA, .5 + .5 * Math.max(-1, Math.min(1, rel))); wc[n * 6 + o] = c.r * 1.6; wc[n * 6 + o + 1] = c.g * 1.6; wc[n * 6 + o + 2] = c.b * 1.6
        }
      });
      this.lineGeo.setPositions(wp); this.lineGeo.setColors(wc);
      if (resolution) this.lineMat.resolution.copy(resolution);
    }
    if (this.solid) {
      const pts = [];
      for (const [a, b] of this.s.E) { const wa = P[a][3] - viewW, wb = P[b][3] - viewW; if ((wa <= 0 && wb >= 0) || (wa >= 0 && wb <= 0)) { if (wa === wb) continue; const t = wa / (wa - wb); pts.push(new THREE.Vector3(P[a][0] + (P[b][0] - P[a][0]) * t, P[a][1] + (P[b][1] - P[a][1]) * t, P[a][2] + (P[b][2] - P[a][2]) * t)) } }
      let ok = false;
      if (pts.length >= 4) {
        try {
          const g = new ConvexGeometry(pts);
          if (g.attributes.position && g.attributes.position.count >= 12) {
            this.mesh.geometry.dispose(); this.mesh.geometry = g; this.edges.geometry.dispose(); this.edges.geometry = new THREE.EdgesGeometry(g, 20); ok = true
          } else g.dispose()
        } catch (e) { }
      }
      this.mesh.visible = ok;
      const depth = Math.abs(this.pos[3] - viewW) / sz; this.sliceVol = ok ? Math.max(0, 1 - depth) : 0;
      wColor((this.pos[3] - viewW) / sz, c); this.mat.emissive.copy(this.colorA).lerp(c, .5); this.mat.color.copy(this.colorA);
      this.edgeMat.color.copy(c).multiplyScalar(1.4);
    }
    return this.sliceVol
  }
  dispose() { this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose() }) }
}

/* a 4D ball: its slice is a 3D ball whose radius follows sqrt(r² − d²) */
export class Ball4 {
  constructor(r = 1, color = 0x7ff3ff) { this.r = r; this.pos = [0, 0, 0, 0]; this.mat = new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: .5, roughness: .05, metalness: .2, clearcoat: 1, transparent: true }); this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.mat); this.group = this.mesh }
  update(viewW = 0) { const d = this.pos[3] - viewW, rr = this.r * this.r - d * d; this.mesh.visible = rr > 1e-4; const rad = Math.sqrt(Math.max(rr, 1e-4)); this.mesh.scale.setScalar(rad); this.mesh.position.set(this.pos[0], this.pos[1], this.pos[2]); this.mat.opacity = .35 + .65 * rad / this.r; return rad }
}

/* ---------- premium renderer ---------- */
export function stage(S, opts = {}) {
  const cv = document.createElement('canvas'); cv.className = 'xgGL'; S.box.insertBefore(cv, S.cv);
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }) } catch (e) { return null }
  const DPR = Math.min(opts.maxDpr ?? 1.75, devicePixelRatio || 1);
  renderer.setPixelRatio(DPR); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opts.exposure ?? 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(opts.bg ?? 0x05030c);
  if (opts.fog) scene.fog = new THREE.FogExp2(opts.bg ?? 0x05030c, opts.fog);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = opts.env ?? .55;
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 55, 16 / 9, .05, 600);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), opts.bloom ?? .9, .5, opts.threshold ?? .2); composer.addPass(bloom); composer.addPass(new OutputPass());
  const res = new THREE.Vector2(1, 1);
  let w = 0, h = 0, q = 1, acc = 0, n = 0;
  const st = {
    THREE, scene, camera, renderer, bloom, res,
    render() {
      const W = S.W, H = S.H;
      if (W !== w || H !== h) { w = W; h = H; renderer.setSize(W, H, false); composer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); res.set(W * DPR * q, H * DPR * q) }
      if (S.raw > 0) { acc += S.raw; if (++n >= 40) { const ms = acc / n; if (ms > 1 / 42 && q > .55) { q -= .1; renderer.setPixelRatio(DPR * q); composer.setSize(W, H); res.set(W * DPR * q, H * DPR * q) } else if (ms < 1 / 58 && q < 1) { q = Math.min(1, q + .05); renderer.setPixelRatio(DPR * q); composer.setSize(W, H); res.set(W * DPR * q, H * DPR * q) } acc = 0; n = 0 } }
      composer.render()
    },
    /* a deep space backdrop: a few thousand stars and a faint nebula dome */
    sky(color = 0x6a5cff) {
      const N = 3000, p = new Float32Array(N * 3), c = new Float32Array(N * 3), col = new THREE.Color();
      for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, r = 180 + Math.random() * 120, s = Math.sqrt(1 - u * u); p[i * 3] = r * s * Math.cos(t); p[i * 3 + 1] = r * u; p[i * 3 + 2] = r * s * Math.sin(t); col.setHSL(.55 + Math.random() * .25, .6, .6 + Math.random() * .4); c.set([col.r, col.g, col.b], i * 3) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      const stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: .85, depthWrite: false }));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { c: { value: new THREE.Color(color) } },
        vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform vec3 c;varying vec3 v;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float a=n(v*3.)*.6+n(v*7.)*.3+n(v*15.)*.1;a=pow(a,2.2);gl_FragColor=vec4(c*a*.55,1.);}' }));
      scene.add(dome); scene.add(stars); return { stars, dome }
    }
  };
  return st
}

/* a W-ruler HUD drawn on the 2D overlay canvas: where you are in W and where things are */
export function drawWRuler(cx, x, y, h, viewW, marks = [], range = 2, font = '600 11px Inter,system-ui,sans-serif') {
  cx.save(); cx.fillStyle = 'rgba(8,6,20,.72)'; cx.strokeStyle = 'rgba(255,255,255,.12)'; cx.beginPath(); cx.roundRect(x - 18, y - 26, 36, h + 46, 12); cx.fill(); cx.stroke();
  const g = cx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#ffb347'); g.addColorStop(.5, '#f4f0ff'); g.addColorStop(1, '#4fd8ff'); cx.fillStyle = g; cx.fillRect(x - 2, y, 4, h);
  const Y = w => y + (range - w) / (2 * range) * h;
  for (const m of marks) { cx.fillStyle = m.color || '#fff'; cx.globalAlpha = m.alpha ?? 1; cx.beginPath(); cx.arc(x + 9, Y(m.w), m.r || 3, 0, 7); cx.fill() }
  cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.shadowColor = '#fff'; cx.shadowBlur = 8; cx.fillRect(x - 11, Y(viewW) - 1.5, 22, 3); cx.shadowBlur = 0;
  cx.font = font; cx.textAlign = 'center'; cx.fillText('W', x, y - 13); cx.fillText((viewW >= 0 ? '+' : '') + viewW.toFixed(2), x, y + h + 13); cx.restore()
}
