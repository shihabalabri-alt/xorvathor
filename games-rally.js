/* XorVathor Pro game: HYPERDRIFT RALLY.
   Hover racing across Oman, through four dimensions.
   The land of Oman (sand, sea, mountains, houses, palms) is a prism along W: it looks the same at every W.
   The race layer is thin in W. Every road is a 4D slab: it has a width in our 3D world and a thickness in W, so as you
   move away from a road's W it narrows by the real formula (half-width × √(1 − (dw/R)²)) and vanishes. Two roads can
   share one place in 3D at different W (ghost roads), and W-shortcuts leave the main road at another W and cut across.
   Hyperspheres, W-gates (4D rings), phase walls (4D half-cylinders), 4D coins and nitro cells are all real 4D bodies:
   you see their 3D slice at your W. Your W changes only when you press Q or E (or the W buttons). Nothing drifts in W
   by itself; rivals have their own W and obey the same rules, and you see them as slices too. */
import { THREE, Body4, stage, drawWRuler, wColor } from './xv4d.js';

const wait = () => new Promise(r => { const t = () => window.XG ? r(window.XG) : setTimeout(t, 50); t() });
const X = await wait();
const { shell, store, clamp, txt, tone, noise, FONT, esc } = X;
const V3 = THREE.Vector3;

/* ---------- the places ---------- */
const TH = {
  muscat: { sky: [0x2f5f9e, 0xffc796, 0x9a7a66], sun: [-.62, .16, -.75], sunC: 0xffb070, sunS: 1.4, fog: 0xf0bd96, fogD: .0030, hemi: [0xbcd4ff, 0x8a6a50, .85], dirI: 1.7, exp: .95, bloom: [.32, .85], ground: 'coast', g: [0xd8c4a0, 0x7e5c44, 0x6f8f8a], water: 0x2b6f8f, road: 0x36373d, line: 0xf4f1e8, kerb: [0xd8342c, 0xf4f1e8], night: 0, stars: 0, cloud: .35, lamps: 1, props: [['house', 110], ['minaret', 9], ['palm', 90], ['rock', 25]], ar: 'مسقط', blurb: 'Golden hour on the Corniche: white houses, minarets and the Gulf of Oman.' },
  dunes: { sky: [0x3f8fd6, 0xf6dcb2, 0xd9a46a], sun: [.3, .8, -.4], sunC: 0xfff1d6, sunS: 1, fog: 0xf2d2a6, fogD: .0026, hemi: [0xcfe6ff, 0xc8844a, .9], dirI: 2.0, exp: .85, bloom: [.22, .92], ground: 'dunes', g: [0xf2ae62, 0xb85c26, 0xd88a45], water: null, road: 0x4b3a2f, line: 0xffe0a0, kerb: [0xc8401e, 0xffe7c0], cloud: .1, props: [['tent', 14], ['shrub', 110], ['rock', 18], ['camel', 18]], weather: 'sand', ar: 'وهيبة', blurb: 'Red-gold dunes of the Sharqiya Sands. Sand in the air, tents on the ridges.' },
  mountain: { sky: [0x4a76b8, 0xf2b48c, 0x8a6f60], sun: [.7, .25, .5], sunC: 0xffc08a, sunS: 1.3, fog: 0xd9b49a, fogD: .0028, hemi: [0xc8d8ff, 0x6a5040, .85], dirI: 1.7, exp: .95, bloom: [.3, .85], ground: 'mountain', g: [0xa0806a, 0x5d4a3f, 0x7c7a52], water: null, road: 0x2f2e2e, line: 0xffffff, kerb: [0xe0402a, 0xffffff], cloud: .25, props: [['rock', 120], ['juniper', 80], ['house', 6]], ar: 'جبل شمس', blurb: 'The roof of Oman: a spiral on the edge of the Grand Canyon of Arabia.' },
  monsoon: { sky: [0x8fa59c, 0xd9e4dc, 0x5c7a62], sun: [.2, .6, .3], sunC: 0xe8f0e8, sunS: 3, fog: 0xc8d6cc, fogD: .0060, hemi: [0xe0ece4, 0x3f6a45, 1.15], dirI: .75, exp: 1.0, bloom: [.18, .92], ground: 'hills', g: [0x4c9a4a, 0x2c6a33, 0x6e7f55], water: null, road: 0x2b2e2c, line: 0xf0f0e0, kerb: [0x2f8a3a, 0xf0f0e0], cloud: .95, props: [['palm', 150], ['shrub', 150], ['banana', 60], ['house', 12]], weather: 'rain', ar: 'صلالة', blurb: 'Khareef season in Dhofar: green hills, coconut palms, mist and rain.' },
  fort: { sky: [0x463a7a, 0xff9a62, 0x7a4a40], sun: [-.8, .08, .3], sunC: 0xff8a4a, sunS: 1.6, fog: 0xd98e70, fogD: .0034, hemi: [0xb8a0ff, 0x8a5a3a, .8], dirI: 1.4, exp: 1.0, bloom: [.38, .8], ground: 'plain', g: [0xc49466, 0x8e6444, 0x6a5a4a], water: null, road: 0x3a3230, line: 0xffe6c0, kerb: [0xb8402a, 0xffe6c0], lamps: 1, cloud: .2, props: [['datepalm', 140], ['mudhouse', 70], ['rock', 25], ['fort', 1]], ar: 'نزوى', blurb: 'Dusk at the old capital: the great round fort, date gardens and mud-brick lanes.' },
  harbour: { sky: [0x02040f, 0x152248, 0x0a0f1f], sun: [.4, .35, -.6], sunC: 0xbcd0ff, sunS: 1.2, fog: 0x0d1530, fogD: .0042, hemi: [0x4a5a9a, 0x10121a, .55], dirI: .5, exp: 1.1, bloom: [.85, .5], night: 1, stars: 1, ground: 'coast', g: [0x5a5040, 0x3a3328, 0x1a3040], water: 0x08203a, road: 0x2a2a30, line: 0xe8e4d0, kerb: [0xd8342c, 0xe8e4d0], lamps: 1, cloud: .15, props: [['house', 90], ['boat', 22], ['palm', 45], ['lighthouse', 1]], ar: 'صور', blurb: 'Night in the old shipbuilding town: harbour lights, wooden boats, the lighthouse.' },
  fjord: { sky: [0x2f7ccc, 0xcfeaf6, 0x6f8f9a], sun: [-.3, .6, -.6], sunC: 0xfff4e0, sunS: 1, fog: 0xbfe0ee, fogD: .0028, hemi: [0xd8f0ff, 0x5a4a40, .9], dirI: 1.6, exp: .9, bloom: [.25, .9], ground: 'fjord', g: [0x9a8068, 0x5f4e40, 0x2a6f7a], water: 0x15829a, road: 0x333236, line: 0xffffff, kerb: [0x2a7fd8, 0xffffff], cloud: .3, props: [['rock', 60], ['boat', 16], ['house', 10]], ar: 'مسندم', blurb: 'The fjords of the north: cliffs straight out of turquoise water.' },
  hyper: { neon: 1, fog: 0x03020a, fogD: .0045, hemi: [0x8890cc, 0x201040, .7], dirI: 1.2, exp: .9, bloom: [.55, .45], ground: 'grid', road: 0x07060f, line: 0xcfe0ff, kerb: [0xff4fd8, 0x39e6ff], props: [], ar: '', blurb: 'Beyond Oman: the final race on roads made of pure W.' }
};
const TRACKS = [
  { name: 'Muscat Loop', theme: 'muscat', R: 170, h: [[2, 26, 0], [3, 14, 1]], y: 6, wA: .4, zones: [[.30, .44, 1]], gates: 3, rivals: 50, sc: 1 },
  { name: 'Wahiba Dunes', theme: 'dunes', R: 190, h: [[2, 34, .7], [5, 10, 2]], y: 10, wA: .45, zones: [[.18, .30, -1], [.62, .76, 1]], gates: 4, rivals: 52, sc: 1 },
  { name: 'Jebel Shams Spiral', theme: 'mountain', R: 165, h: [[3, 30, 1.4], [4, 16, .3]], y: 22, wA: .55, zones: [[.40, .55, 1]], gates: 5, rivals: 54, sc: 1 },
  { name: 'Salalah Monsoon', theme: 'monsoon', R: 200, h: [[2, 40, 2.1], [6, 9, 1]], y: 12, wA: .7, zones: [[.12, .24, 1], [.50, .62, -1], [.80, .90, 1]], gates: 5, rivals: 55.5, sc: 1 },
  { name: 'Nizwa Fort Run', theme: 'fort', R: 180, h: [[3, 38, .2], [5, 14, 2.4]], y: 16, wA: .8, zones: [[.25, .40, -1], [.66, .80, -1]], gates: 6, rivals: 57, sc: 2 },
  { name: 'Sur Harbour Night', theme: 'harbour', R: 210, h: [[2, 46, 1.1], [4, 22, .5], [7, 6, 2]], y: 14, wA: .9, zones: [[.08, .20, 1], [.42, .56, 1], [.72, .86, -1]], gates: 6, rivals: 58, sc: 2 },
  { name: 'Musandam Fjords', theme: 'fjord', R: 200, h: [[3, 44, 2.7], [5, 18, 1.3], [8, 6, .2]], y: 26, wA: 1.0, zones: [[.15, .30, -1], [.55, .70, 1]], gates: 7, rivals: 59.5, sc: 2 },
  { name: 'Hyperion Final', theme: 'hyper', R: 230, h: [[2, 50, .4], [5, 24, 1.9], [9, 7, .9]], y: 30, wA: 1.15, zones: [[.06, .18, 1], [.32, .46, -1], [.60, .72, 1], [.84, .94, -1]], gates: 8, rivals: 61, sc: 2 }];
const CARS = [
  { id: 'falcon', name: 'Falcon', cost: 0, vmax: 62, acc: 16, grip: 1, wd: 1.9, tank: 1, col: 0x2fa8ff, acc2: 0xffffff, blurb: 'Balanced and forgiving. The car everyone learns on.' },
  { id: 'majan', name: 'Majan', cost: 1500, vmax: 61, acc: 17.5, grip: 1.25, wd: 2.0, tank: 1.1, col: 0xffb020, acc2: 0x1a1a1a, blurb: 'Sticks to the road in the tightest bends.' },
  { id: 'khanjar', name: 'Khanjar', cost: 4000, vmax: 67, acc: 18, grip: 1.05, wd: 1.9, tank: 1, col: 0xff3d6e, acc2: 0xffffff, blurb: 'Sharp as the dagger. Huge top speed, nervous grip.' },
  { id: 'oryx', name: 'Oryx', cost: 8000, vmax: 66, acc: 20, grip: 1.15, wd: 2.7, tank: 1.2, col: 0xeeeeee, acc2: 0xc8102e, blurb: 'The fastest W-drive: jumps between roads in a blink.' },
  { id: 'najm', name: 'Najm', cost: 14000, vmax: 70, acc: 21, grip: 1.25, wd: 2.4, tank: 1.4, col: 0x8f5cff, acc2: 0xffd27a, blurb: 'The star. Best at everything, and the biggest nitro.' }];
const UPG = [['eng', 'Engine', 'top speed'], ['turbo', 'Turbo', 'acceleration'], ['grip', 'Grip', 'cornering'], ['wdrive', 'W-drive', 'speed through W'], ['tank', 'Nitro tank', 'nitro power']];
const upCost = l => Math.round(250 * Math.pow(l + 1, 1.7) / 10) * 10;
const RIV = [
  { n: 'Salim', full: 'Salim Al-Harthy', col: 0xe8392f, pace: 1.0, agg: .9, dive: .35 },
  { n: 'Aisha', full: 'Aisha Al-Balushi', col: 0xb06bff, pace: .99, agg: .3, dive: .9 },
  { n: 'Hamad', full: 'Hamad Al-Rawahi', col: 0x2fbf71, pace: .985, agg: .4, dive: .45 },
  { n: 'Maryam', full: 'Maryam Al-Kindi', col: 0xff8a1f, pace: 1.005, agg: .5, dive: .55 },
  { n: 'Khalid', full: 'Khalid Al-Habsi', col: 0x2fd0e0, pace: .975, agg: .7, dive: .2 }];
const CUPS = [{ name: 'Hajar Cup', tracks: [0, 1, 2, 3] }, { name: 'Coastal Cup', tracks: [4, 5, 6, 7] }, { name: 'Grand Tour of Oman', tracks: [0, 1, 2, 3, 4, 5, 6, 7] }];
const PTS = [10, 8, 6, 5, 4, 3];
const DIFF = [['Easy', .93], ['Normal', 1], ['Hard', 1.05]];
const LAPS = 3, HALF = 7, TOL = .3, WR = .5, GW = .3, RB = 2.3, RW4 = .4, CR = .45, SCOFF = .7, SCF = 55;
/* the share of a 4D body's slice left at a W distance dw from its centre, for a body that reaches r in W: √(1 − (dw/r)²) */
const kOf = (dw, r) => { const q = dw / r; return q * q < 1 ? Math.sqrt(1 - q * q) : 0 };
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
const mulb = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
/* value noise for the land */
const hsh = (x, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
function vn(x, z) { const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); const a = hsh(ix, iz), b = hsh(ix + 1, iz), c = hsh(ix, iz + 1), d = hsh(ix + 1, iz + 1); return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz }
const fbm = (x, z) => vn(x, z) * .5 + vn(x * 2.1 + 5, z * 2.1 + 3) * .27 + vn(x * 4.3 + 9, z * 4.3 + 1) * .15 + vn(x * 8.7, z * 8.7 + 7) * .08;
const ridge = (x, z) => { const v = 1 - Math.abs(fbm(x, z) * 2 - 1); return v * v };
const fmt = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0');
const ord = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const COIN = '<span style="display:inline-block;width:.95em;height:.95em;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff6c0,#ffc83a 45%,#a8700c);box-shadow:0 0 0 1px #7a5208 inset;vertical-align:-.12em;margin-right:3px"></span>';
const hexs = c => '#' + new THREE.Color(c).getHexString();

/* ---------- low-poly scenery, built from coloured primitives ---------- */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
function prim(g, col, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  if (g.index) g = g.toNonIndexed(); if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1');
  _m4.compose(_p.set(tx, ty, tz), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m4);
  const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g
}
function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose() }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g
}
const PROPS = {
  palm: () => { const L = [prim(new THREE.CylinderGeometry(.22, .38, 8, 6), 0x7a5a3a, 0, 4, 0, 0, 0, .06)]; for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; L.push(prim(new THREE.ConeGeometry(.55, 4.2, 4), k % 2 ? 0x3f8a3a : 0x2f7a30, Math.cos(a) * 1.7, 7.6, Math.sin(a) * 1.7, 0, -a, Math.PI / 2 + .55, 1, 1, .25)) } L.push(prim(new THREE.IcosahedronGeometry(.45, 0), 0x6a4a20, .2, 7.8, .2)); return { g: merge(L), r: 2.5 } },
  datepalm: () => { const L = [prim(new THREE.CylinderGeometry(.3, .42, 6.5, 6), 0x8a6a48, 0, 3.25, 0)]; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; L.push(prim(new THREE.ConeGeometry(.5, 3.6, 4), k % 2 ? 0x5f8a3a : 0x4a7a30, Math.cos(a) * 1.4, 6.3, Math.sin(a) * 1.4, 0, -a, Math.PI / 2 + .35, 1, 1, .25)) } L.push(prim(new THREE.IcosahedronGeometry(.6, 0), 0xc2741e, 0, 5.9, 0)); return { g: merge(L), r: 2.2 } },
  banana: () => { const L = [prim(new THREE.CylinderGeometry(.18, .25, 2.6, 5), 0x5a7a2a, 0, 1.3, 0)]; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; L.push(prim(new THREE.BoxGeometry(2.6, .06, .9), 0x58b040, Math.cos(a) * 1.2, 2.7, Math.sin(a) * 1.2, 0, -a, .45)) } return { g: merge(L), r: 1.8 } },
  house: () => { const L = [prim(new THREE.BoxGeometry(8, 6, 8), 0xf2ede2, 0, 3, 0), prim(new THREE.BoxGeometry(8.4, .5, 8.4), 0xe2dccd, 0, 6.2, 0), prim(new THREE.SphereGeometry(1.8, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xf6f2ea, 1.5, 6.2, 1.5), prim(new THREE.BoxGeometry(1.4, 2.2, .2), 0x5a3a26, 0, 1.1, 4.05)]; for (const x of [-2.5, 2.5]) L.push(prim(new THREE.BoxGeometry(1.2, 1.2, .2), 0x2a4a6a, x, 3.8, 4.05)); return { g: merge(L), r: 6, win: true } },
  mudhouse: () => { const L = [prim(new THREE.BoxGeometry(7, 5, 6), 0xb58a5e, 0, 2.5, 0), prim(new THREE.BoxGeometry(4, 2.4, 4), 0xa67c52, 1, 6.2, -.5)]; for (let k = 0; k < 6; k++) L.push(prim(new THREE.BoxGeometry(.7, .8, .7), 0xa67c52, -3.1 + k * 1.24, 5.4, 2.65)); L.push(prim(new THREE.BoxGeometry(1.2, 2, .2), 0x4a2e1a, -1.5, 1, 3.05)); return { g: merge(L), r: 5, win: true } },
  minaret: () => ({ g: merge([prim(new THREE.CylinderGeometry(1, 1.3, 18, 8), 0xf4efe4, 0, 9, 0), prim(new THREE.CylinderGeometry(1.8, 1.8, .6, 8), 0xe8e0cf, 0, 15, 0), prim(new THREE.CylinderGeometry(.8, .8, 3, 8), 0xf4efe4, 0, 19.5, 0), prim(new THREE.ConeGeometry(1, 3, 8), 0xd8b050, 0, 22.5, 0)]), r: 2 }),
  rock: () => { const g = new THREE.DodecahedronGeometry(2.2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + Math.sin(i * 7.1) * .2), p.getY(i) * .7, p.getZ(i) * (1 + Math.cos(i * 3.3) * .2)); return { g: merge([prim(g, 0x8a7562, 0, .8, 0)]), r: 2.6 } },
  shrub: () => ({ g: merge([prim(new THREE.IcosahedronGeometry(1, 0), 0x8a8a40, 0, .6, 0, 0, 0, 0, 1.2, .7, 1.2), prim(new THREE.IcosahedronGeometry(.7, 0), 0x7a7a36, .8, .5, .3)]), r: 1.6 }),
  juniper: () => ({ g: merge([prim(new THREE.CylinderGeometry(.2, .3, 1.6, 5), 0x5a4030, 0, .8, 0), prim(new THREE.ConeGeometry(1.6, 4.5, 6), 0x2f5a36, 0, 3.6, 0), prim(new THREE.ConeGeometry(1.2, 3, 6), 0x386a3e, 0, 5.4, 0)]), r: 1.8 }),
  tent: () => ({ g: merge([prim(new THREE.BoxGeometry(9, 2.2, 5), 0x2a2420, 0, 1.1, 0), prim(new THREE.CylinderGeometry(.01, 3.6, 1.8, 4, 1), 0x3a302a, 0, 3.1, 0, 0, Math.PI / 4, 0, 1.8, 1, 1), prim(new THREE.BoxGeometry(2.4, 1.6, .1), 0xa8402a, 0, .9, 2.56)]), r: 5.5 }),
  camel: () => ({ g: merge([prim(new THREE.BoxGeometry(2.6, 1.1, .9), 0xc89a62, 0, 2.2, 0), prim(new THREE.SphereGeometry(.6, 6, 4), 0xc08f58, 0, 2.9, 0), prim(new THREE.BoxGeometry(.35, 1.3, .35), 0xc89a62, 1.45, 2.8, 0, 0, 0, -.5), prim(new THREE.BoxGeometry(.8, .35, .35), 0xc89a62, 1.95, 3.4, 0), ...[[-1, -.3], [-1, .3], [1, -.3], [1, .3]].map(([x, z]) => prim(new THREE.BoxGeometry(.22, 1.7, .22), 0xb08050, x, .85, z))]), r: 2 }),
  boat: () => { const s = new THREE.Shape(); s.moveTo(-6, 1.6); s.lineTo(6.5, 2.2); s.lineTo(4, 0); s.lineTo(-4.5, 0); s.lineTo(-6, 1.6); const hull = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); hull.translate(0, 0, -1.5); const sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.Float32BufferAttribute([-4, 3, 0, 5, 11, 0, 2, 2.6, 0, 2, 2.6, 0, 5, 11, 0, -4, 3, 0], 3)); sail.computeVertexNormals(); return { g: merge([prim(hull, 0x8a5a32, 0, 0, 0), prim(new THREE.BoxGeometry(11, .3, 2.6), 0x6a4426, 0, 1.9, 0), prim(new THREE.CylinderGeometry(.12, .16, 9, 5), 0x5a3a20, 0, 6, 0), prim(sail, 0xf0e6d0, 0, 0, 0)]), r: 7, lamp: true } },
  lighthouse: () => ({ g: merge([prim(new THREE.CylinderGeometry(1.6, 2.4, 6, 10), 0xf2f2f2, 0, 3, 0), prim(new THREE.CylinderGeometry(1.4, 1.6, 6, 10), 0xd02a2a, 0, 9, 0), prim(new THREE.CylinderGeometry(1.2, 1.4, 6, 10), 0xf2f2f2, 0, 15, 0), prim(new THREE.CylinderGeometry(1.5, 1.5, .5, 10), 0x2a2a2a, 0, 18.2, 0), prim(new THREE.ConeGeometry(1.4, 2, 10), 0xd02a2a, 0, 21, 0)]), r: 3, beacon: 19.4 }),
  fort: () => { const L = [prim(new THREE.CylinderGeometry(14, 15.5, 22, 20), 0xb88a5a, 0, 11, 0)]; for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; L.push(prim(new THREE.BoxGeometry(2.2, 2.2, 1.4), 0xa87a4c, Math.cos(a) * 14.2, 23, Math.sin(a) * 14.2, 0, -a, 0)) } L.push(prim(new THREE.BoxGeometry(46, 9, 4), 0xb08254, 30, 4.5, 0), prim(new THREE.BoxGeometry(4, 9, 40), 0xb08254, 52, 4.5, 18), prim(new THREE.CylinderGeometry(4, 4.5, 14, 12), 0xb88a5a, 52, 7, 0), prim(new THREE.SphereGeometry(5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8d8a8, 26, 9, -14), prim(new THREE.BoxGeometry(12, 9, 12), 0xc49a6a, 26, 4.5, -14)); return { g: merge(L), r: 30 } }
};

function rally(root) {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  let touchDev = matchMedia('(pointer: coarse)').matches;
  /* ---------- the career, saved on this device ---------- */
  let ti = store.get('rally-track', 0), ci = store.get('rally-car', 0), stars = store.get('rally-stars', {});
  const starTotal = () => Object.values(stars).reduce((a, b) => a + b, 0);
  const unlockedTrack = i => i === 0 || (stars[i - 1] || 0) >= 1;
  let coins = store.get('rally-coins', 0), own = store.get('rally-own', null), upg = store.get('rally-upg', {}), champ = store.get('rally-champ', null), cupsWon = store.get('rally-cups', {});
  let diff = store.get('rally-diff', 1), autoGas = store.get('rally-autogas', touchDev), tutDone = store.get('rally-tut', false), camMode = store.get('rally-cam', 0), bestLaps = store.get('rally-bestlap', {});
  let mode = store.get('rally-mode', 'race'), cupSel = store.get('rally-cupsel', 0);
  if (!own) { own = ['falcon']; const s = starTotal(); if (s >= 6) own.push('majan'); if (s >= 15) own.push('khanjar'); store.set('rally-own', own) }
  if (!CARS[ci] || !own.includes(CARS[ci].id)) ci = 0;
  const cupOpen = c => c === 0 || (c === 1 ? cupsWon[0] != null : cupsWon[0] != null && cupsWon[1] != null);
  const stats = i => { const C = CARS[i], u = upg[C.id] || {}; return { vmax: C.vmax + (u.eng || 0) * 2.2, acc: C.acc + (u.turbo || 0) * 1.6, grip: C.grip + (u.grip || 0) * .07, wd: C.wd + (u.wdrive || 0) * .22, tank: C.tank + (u.tank || 0) * .12 } };
  let ME = stats(ci);
  const save = () => { store.set('rally-coins', coins); store.set('rally-own', own); store.set('rally-upg', upg); if (own.includes(CARS[ci].id)) store.set('rally-car', ci); store.set('rally-track', ti); store.set('rally-mode', mode); store.set('rally-cupsel', cupSel); store.set('rally-diff', diff); store.set('rally-autogas', autoGas) };

  let T = null, TT = TH.muscat, curIdx = 0, state = 'idle', me = null, rivals = [], ghost = null, raceT = 0, cd = 0, msg = '', msgT = 0, msgCol = '#fff', lapTimes = [], lapStart = 0;
  let run = null, shakeT = 0, flash = 0, flashCol = '#fff', camT = 0, camSwitch = 0, camShot = 0, tut = null, ghostRec = [], ghostBest = null, recT = 0, raceMode = 'race', lastResult = null, slipT = 0;
  const keys = {};
  const S = shell(root, {
    id: 'rally', tier: 'pro', name: 'Hyperdrift Rally', title: 'HYPERDRIFT RALLY', music: 128, frame, key, start: begin,
    check: () => st ? '' : 'This game needs WebGL, which is switched off in this browser.', away: () => { for (const q in keys) keys[q] = 0 },
    intro: '<p>Hover racing across <b>Oman</b>, through <b>four dimensions</b>. Every road is a 4D slab that climbs and dips in W. You see the 3D slice at <b>your W</b>: leave the road\'s W and it <b>narrows</b> under you, then vanishes. Gold and cyan <b>ghost roads</b> share the same place at another W; violet <b>W-shortcuts</b> leave at another W and cut corners. Only you move your W, with <b>Q</b> and <b>E</b>.</p>',
    keys: '<b>W</b>/<b>↑</b> gas · <b>A D</b>/<b>← →</b> steer · <b>Q E</b> move through W · <b>Shift</b> drift · <b>Space</b> nitro · <b>S</b>/<b>↓</b> brake · <b>C</b> camera · <b>R</b> back on road · <b>P</b> pause',
    ach: [['win1', 'First victory', 'Win a race'], ['ana5', 'Lane of the fourth', 'Finish 5 ghost-road sections in one race'], ['drift10', 'Drift king', 'Get 10 drift boosts in one race'], ['gold3', 'Three stars', 'Get 3 stars on any track'], ['all8', 'Grand tour', 'Get at least 1 star on all 8 tracks'], ['khanjar', 'The Khanjar', 'Own the Khanjar'],
      ['short3', 'Through the fourth', 'Take 3 W-shortcuts in one race'], ['phase5', 'Phase pass', 'Drive through 5 rivals at another W in one race'], ['cup', 'Champion of Oman', 'Win a championship'], ['ghost', 'Ghost rider', 'Set a time-trial ghost lap'], ['tuned', 'Fully tuned', 'Max out one upgrade']]
  });
  const hold = q => [() => { keys[q] = 1 }, () => { keys[q] = 0 }];
  S.group('Steer', [['◀', ...hold('l')], ['▶', ...hold('r')]]);
  S.group('W', [['Q ▼', ...hold('wd')], ['E ▲', ...hold('wu')]]);
  S.group('', [['Gas', ...hold('gas')], ['Brake', ...hold('br')], ['Drift', ...hold('dr')], ['Nitro', ...hold('ni')]]);
  S.group('', [['🎥', () => { camMode = (camMode + 1) % 3; store.set('rally-cam', camMode) }, null, 'Change camera (C)']]);
  S.tools();
  const st = stage(S, { bg: 0x03020a, fog: .0045, bloom: .55, threshold: .45, exposure: .9, fov: 64, maxDpr: mobile ? 1.25 : 1.5 });
  if (!st) { S.menu(); return }
  const { scene, camera, renderer } = st;
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x8a6a50, .8); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); scene.add(sun); scene.add(sun.target);
  const neb = st.sky(0x4a3cff);
  const grid = new THREE.GridHelper(1800, 180, 0x2a1d66, 0x140d33); grid.material.transparent = true; grid.material.opacity = .5; scene.add(grid);
  /* the sky: a gradient dome with the sun (or the moon), clouds and stars; it follows the camera */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uSun: { value: new V3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uSunS: { value: 1 }, uStars: { value: 0 }, uCloud: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 uTop,uHor,uBot,uSun,uSunC;uniform float uSunS,uStars,uCloud;varying vec3 vD;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h(vec3(i,0.)),b=h(vec3(i+vec2(1,0),0.)),c=h(vec3(i+vec2(0,1),0.)),d=h(vec3(i+vec2(1,1),0.));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
      void main(){vec3 d=normalize(vD);float y=d.y;vec3 col=y>0.?mix(uHor,uTop,pow(min(1.,y*1.5),.55)):mix(uHor,uBot,min(1.,-y*5.));
        float s=max(0.,dot(d,normalize(uSun)));col+=uSunC*(smoothstep(1.-.0009*uSunS,1.-.0006*uSunS,s)*3.+pow(s,14.)*.35+pow(s,3.)*.1);
        if(uStars>0.&&y>0.){vec3 q=floor(d*260.);float st=step(.9972,h(q));col+=vec3(st)*uStars*(.4+.6*h(q+1.))*smoothstep(0.,.15,y);}
        if(uCloud>0.&&y>0.){vec2 cp=d.xz/(y+.12)*1.6;float c=n2(cp)*.55+n2(cp*2.3+3.)*.3+n2(cp*5.1+7.)*.15;c=smoothstep(.5,.85,c)*uCloud*smoothstep(0.,.2,y);col=mix(col,mix(uHor,vec3(1.),.55)+uSunC*.12,c*.75);}
        gl_FragColor=vec4(col,1.);}`
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), skyMat); skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
  const envG = new THREE.Group(), trackGroup = new THREE.Group(); scene.add(envG); scene.add(trackGroup);

  /* ---------- the road shader: a 4D slab cut at your W ---------- */
  const roadMat = (o) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
    uniforms: { uW: { value: 0 }, uRoad: { value: new THREE.Color(o.road) }, uLine: { value: new THREE.Color(o.line) }, uKa: { value: new THREE.Color(o.ka) }, uKb: { value: new THREE.Color(o.kb) }, uTint: { value: new THREE.Color(o.tint || 0) }, uGhost: { value: o.ghost || 0 }, uStart: { value: o.start || 0 }, uNeon: { value: o.neon || 0 },
      uFog: { value: new THREE.Color(0) }, uFogD: { value: .004 }, uLight: { value: 1 }, uNight: { value: 0 }, uCarP: { value: new V3() }, uCarF: { value: new V3(0, 0, 1) } },
    /* at your W the slab's half-width is HALF × √(1 − (dw/WR)²): it narrows and vanishes as you leave its W */
    vertexShader: `attribute float aw; attribute vec3 an; attribute float ar; attribute float ak; uniform float uW; varying vec2 vUv; varying float vDw, vG, vK, vR, vKk; varying vec3 vWp;
      void main(){ vUv=uv; float dw=aw-uW; float q=dw/${WR.toFixed(2)}; float k=sqrt(max(0.,1.-q*q)); vec3 p=position+an*(${HALF.toFixed(1)}*uv.x)*(k-1.);
      vDw=dw; vK=k; vG=1.-smoothstep(.35,.95,k); vR=ar; vKk=ak; vec4 wp=modelMatrix*vec4(p,1.); vWp=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 uRoad,uLine,uKa,uKb,uTint,uFog,uCarP,uCarF; uniform float uGhost,uStart,uNeon,uFogD,uLight,uNight; varying vec2 vUv; varying float vDw, vG, vK, vR, vKk; varying vec3 vWp;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){ if(vK<.01) discard; float ax=abs(vUv.x); vec3 col; float glow=0.;
        if(vR>1.5){ col=uRoad*.45; }
        else if(vR>.5){ float stp=step(.5,fract(vUv.y*.25)); col=mix(uKa,uKb,stp)*.85; glow=uNeon+uGhost*.5; }
        else { float n=h(floor(vUv*vec2(30.,3.)))*.05+h(floor(vec2(vUv.y*.6,vUv.x*40.)))*.04; col=uRoad*(.9+n*2.);
          float edge=smoothstep(.85,.87,ax)*(1.-smoothstep(.9,.92,ax)); float mid=(1.-smoothstep(.012,.024,ax))*step(.55,fract(vUv.y*.08));
          col=mix(col,uLine,max(edge,mid)*.92); glow=max(edge,mid)*uNeon*2.;
          float kerb=smoothstep(.93,.945,ax)*step(.011,vKk); col=mix(col,mix(uKa,uKb,step(.5,fract(vUv.y*.2))),kerb); glow+=kerb*uNeon;
          if(uStart>.5&&vUv.y<5.){ float c=mod(floor(vUv.x*7.)+floor(vUv.y*1.3),2.); col=mix(col,vec3(c*.95+.02),.95); } }
        col*=uLight; col+=col*glow*1.6;
        vec3 rel=vWp-uCarP; float fd=dot(rel,uCarF); float sd=length(rel-uCarF*fd);
        col+=vec3(1.,.9,.72)*uNight*step(0.,fd)*smoothstep(60.,6.,fd)*(1.-smoothstep(2.+fd*.32,4.+fd*.42,sd))*.55;
        col=mix(col,col*.45+uTint*(.35+glow),uGhost*.6);
        vec3 gt=vDw>0.?vec3(1.,.68,.25):vec3(.25,.82,1.); col=mix(col,gt*.55+col*.25,vG);
        float a=mix(1.,.42,vG)*smoothstep(0.,.15,vK)*mix(1.,.9,uGhost);
        float f=1.-exp(-pow(length(vWp-cameraPosition)*uFogD,2.)); col=mix(col,uFog,f); gl_FragColor=vec4(col,a); }`
  });

  /* ---------- track building ---------- */
  let L = 0, P = [], TN = [], NN = [], BN = [], K = [], WM = [], zones = [], shorts = [], items = [], coinL = [], cellL = [], coinMesh = null, cellMesh = null, arches = [], roadMats = [], minimap = null, par = 0;
  let field = null, waterY = 0, beacon = null, lampHeads = null, weather = null, winMesh = [];
  function mainW(i) { const s = i / P.length * Math.PI * 2; return T.wA * (Math.sin(s * 3 + T.h[0][2]) * .7 + Math.sin(s * 5 + 1.3) * .3) }
  function zoneAt(i) { const f = i / P.length; for (const z of zones) if (f >= z.f0 && f <= z.f1) return z; return null }
  function branchW(i, z) { const f = (i / P.length - z.f0) / (z.f1 - z.f0), b = Math.sin(Math.PI * clamp(f, 0, 1)) ** 2; return WM[i] + z.side * 1.25 * Math.min(1, b * 2.2) }
  /* a W-shortcut's lane: on the shared stretches it lies over the main road in 3D, SCOFF away in W */
  function laneAt(i) { for (const s of shorts) if ((i >= s.i0 && i <= s.a) || (i >= s.b && i <= s.i1)) return s; return null }
  function disposeGroup(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose() }) } }); g.clear() }
  function buildTrack(idx, rnd) {
    disposeGroup(trackGroup); disposeGroup(envG); arches.forEach(a => a.dispose()); arches = []; roadMats = []; winMesh = [];
    T = idx >= 0 ? TRACKS[idx] : dailyTrack(rnd); TT = TH[T.theme]; curIdx = idx;
    const R = rnd || mulb(idx * 7919 + 13);
    /* centre line: a closed loop made of a few harmonics, sampled every 1 m */
    const raw = [], N = 3000;
    for (let k = 0; k < N; k++) { const t = k / N * Math.PI * 2; let x = Math.cos(t) * T.R, z = Math.sin(t) * T.R * .78, y = Math.sin(t * 2 + .6) * T.y; for (const [m, a, ph] of T.h) { x += Math.cos(t * m + ph) * a; z += Math.sin(t * m + ph * 1.7) * a; y += Math.sin(t * m + ph) * T.y * .25 } raw.push(new V3(x, y, z)) }
    const cum = [0]; for (let k = 1; k <= N; k++) cum.push(cum[k - 1] + raw[k % N].distanceTo(raw[k - 1]));
    L = Math.floor(cum[N]); P = []; let k = 0;
    for (let s = 0; s < L; s++) { while (cum[k + 1] < s) k++; const f = (s - cum[k]) / (cum[k + 1] - cum[k]); P.push(raw[k].clone().lerp(raw[(k + 1) % N], f)) }
    const M = P.length; TN = []; NN = []; BN = []; K = []; WM = [];
    for (let i = 0; i < M; i++) { const t = P[(i + 2) % M].clone().sub(P[(i - 2 + M) % M]).normalize(); TN.push(t); const n = new V3().crossVectors(t, new V3(0, 1, 0)).normalize(); NN.push(n); BN.push(new V3().crossVectors(n, t).normalize()) }
    for (let i = 0; i < M; i++) { const a = TN[(i - 6 + M) % M], b = TN[(i + 6) % M]; K.push((a.z * b.x - a.x * b.z) / 12) }
    for (let i = 0; i < M; i++) WM.push(mainW(i));
    zones = T.zones.map(([f0, f1, side]) => ({ f0, f1, side, done: false }));
    /* W-shortcuts: find curvy stretches where a straight chord is much shorter than the road */
    shorts = [];
    /* only the shared stretches at both ends must stay clear of ghost roads; the chord itself may fly over anything */
    const busy = (i0, i1) => zones.some(z => (i0 + SCF > z.f0 * M - 30 && i0 < z.f1 * M + 30) || (i1 > z.f0 * M - 30 && i1 - SCF < z.f1 * M + 30)) || shorts.some(s => i1 > s.i0 - 60 && i0 < s.i1 + 60);
    for (let n = 0; n < (T.sc || 1); n++) {
      let best = null;
      for (let i0 = 160; i0 < M - 330; i0 += 10) for (let len = 240; len <= 480; len += 20) {
        const i1 = i0 + len; if (i1 > M - 70 || busy(i0, i1)) continue;
        const a = i0 + SCF, b = i1 - SCF, saved = (b - a) - P[a].distanceTo(P[b]) * 1.08;
        if (saved > 25 && (!best || saved > best.saved)) best = { i0, i1, a, b, saved };
      }
      if (!best) break;
      const s = best, off = (n % 2 ? -1 : 1) * SCOFF, P0 = P[s.a], P3 = P[s.b], D = P0.distanceTo(P3) * .38, P1 = P0.clone().addScaledVector(TN[s.a], D), P2 = P3.clone().addScaledVector(TN[s.b], -D);
      const curve = new THREE.CubicBezierCurve3(P0.clone(), P1, P2, P3.clone()), clen = curve.getLength(), n2 = Math.max(10, Math.floor(clen));
      const pts = curve.getSpacedPoints(n2), tn = [], nn = [], bn = [], ws = [], kk = [];
      for (let j = 0; j <= n2; j++) { const t = pts[Math.min(n2, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize(); tn.push(t); const nv = new V3().crossVectors(t, new V3(0, 1, 0)).normalize(); nn.push(nv); bn.push(new V3().crossVectors(nv, t).normalize()); ws.push(WM[s.a] + off + (WM[s.b] - WM[s.a]) * j / n2) }
      for (let j = 0; j <= n2; j++) { const a = tn[Math.max(0, j - 6)], b = tn[Math.min(n2, j + 6)]; kk.push((a.z * b.x - a.x * b.z) / 12) }
      shorts.push({ i0: s.i0, i1: s.i1, a: s.a, b: s.b, off, pts, tn, nn, bn, ws, k: kk, len: n2, saved: (s.b - s.a) - n2 });
    }
    /* roads */
    const ribbon = (pts, nn, bn, ws, ks, uvy, o) => {
      const pos = [], uv = [], aw = [], an = [], ar = [], ak = [], idx = [];
      const strip = (fn) => { const base = pos.length / 3; for (let r = 0; r < pts.length; r++) { fn(r); if (r) { const a = base + (r - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } } };
      const vtx = (r, sd, up, kind) => { const p = pts[r], n = nn[r], b = bn[r]; pos.push(p.x + n.x * HALF * sd + (kind === 2 ? 0 : b.x * up), p.y + n.y * HALF * sd + (kind === 2 ? up : b.y * up), p.z + n.z * HALF * sd + (kind === 2 ? 0 : b.z * up)); uv.push(sd, uvy[r]); aw.push(ws[r]); an.push(n.x, n.y, n.z); ar.push(kind); ak.push(Math.abs(ks[r])) };
      strip(r => { vtx(r, -1, 0, 0); vtx(r, 1, 0, 0) });
      for (const sd of [-1, 1]) { strip(r => { vtx(r, sd, 0, 1); vtx(r, sd, .85, 1) }); strip(r => { vtx(r, sd, 0, 2); vtx(r, sd, -3.5, 2) }) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aw', new THREE.Float32BufferAttribute(aw, 1)); g.setAttribute('an', new THREE.Float32BufferAttribute(an, 3)); g.setAttribute('ar', new THREE.Float32BufferAttribute(ar, 1)); g.setAttribute('ak', new THREE.Float32BufferAttribute(ak, 1)); g.setIndex(idx);
      const m = roadMat(o); roadMats.push(m); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = o.ghost ? 2 : 1; mesh.frustumCulled = false; trackGroup.add(mesh); return mesh
    };
    const ix = (i0, i1) => { const a = []; for (let i = i0; i <= i1; i++) a.push((i + M) % M); return a };
    const all = ix(0, M), neon = TT.neon ? 1 : 0;
    ribbon(all.map(i => P[i]), all.map(i => NN[i]), all.map(i => BN[i]), all.map(i => WM[i]), all.map(i => K[i]), all.map((i, r) => r), { road: TT.road, line: TT.line, ka: TT.kerb[0], kb: TT.kerb[1], start: 1, neon });
    for (const z of zones) { const I = ix(Math.floor(z.f0 * M), Math.ceil(z.f1 * M)); const col = z.side > 0 ? 0xffb347 : 0x4fd8ff; ribbon(I.map(i => P[i].clone().addScaledVector(BN[i], .05)), I.map(i => NN[i]), I.map(i => BN[i]), I.map(i => branchW(i, z)), I.map(i => K[i]), I, { road: 0x141018, line: col, ka: col, kb: 0x222222, tint: col, ghost: 1, neon }) }
    for (const s of shorts) {
      const A = ix(s.i0, s.a), B = ix(s.b, s.i1), col = 0xc77dff;
      const pts = [...A.map(i => P[i].clone().addScaledVector(BN[i], .08)), ...s.pts.slice(1, -1).map((p, j) => p.clone().addScaledVector(s.bn[j + 1], .08)), ...B.map(i => P[i].clone().addScaledVector(BN[i], .08))];
      const nn = [...A.map(i => NN[i]), ...s.nn.slice(1, -1), ...B.map(i => NN[i])], bn = [...A.map(i => BN[i]), ...s.bn.slice(1, -1), ...B.map(i => BN[i])];
      const ws = [...A.map(i => WM[i] + s.off), ...s.ws.slice(1, -1), ...B.map(i => WM[i] + s.off)], ks = [...A.map(i => K[i]), ...s.k.slice(1, -1), ...B.map(i => K[i])];
      ribbon(pts, nn, bn, ws, ks, pts.map((p, r) => r), { road: 0x120c1c, line: col, ka: col, kb: 0x1a1024, tint: col, ghost: 1, neon });
    }
    /* things on the road: all of them are 4D bodies with a W centre and a W reach */
    items = []; coinL = []; cellL = [];
    const used = []; const free = (i, gap) => !used.some(u => Math.min(Math.abs(u - i), M - Math.abs(u - i)) < gap) && !zoneAt(i) && !laneAt(i) && !zoneAt(i + 30) && !laneAt(i + 30) && i > 110 && i < M - 30;
    const add = (it) => { items.push(it); if (it.obj) trackGroup.add(it.obj); return it };
    const placeAt = (o, path, i, d, up) => { const f = path ? { p: path.pts, n: path.nn, b: path.bn, t: path.tn } : { p: P, n: NN, b: BN, t: TN }, j = path ? clamp(i, 0, path.len) : (i + M) % M; const p = f.p[j].clone().addScaledVector(f.n[j], d).addScaledVector(f.b[j], up); o.position.copy(p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.n[j], f.b[j], f.t[j].clone().negate())); return p };
    for (const z of zones) {
      const i0 = Math.floor(z.f0 * M), i1 = Math.ceil(z.f1 * M);
      for (let i = i0 + 40; i < i1 - 30; i += 55 + Math.floor(R() * 25)) {
        const d = (R() - .5) * 8, w = branchW(i, z), pad = chevron(z.side > 0 ? 0xffb347 : 0x4fd8ff); placeAt(pad, null, i, d, .08); add({ kind: 'pad', path: null, i, d, w, r: WR, obj: pad, side: z.side });
        if (R() < .65) { const bd = d > 0 ? -3.5 - R() * 2 : 3.5 + R() * 2, bi = i + 22, bar = barrier(); placeAt(bar, null, bi, bd, 1.1); add({ kind: 'bar', path: null, i: bi, d: bd, w: branchW(bi, z), r: WR, obj: bar }) }
      }
      coinRow(null, i0 + 25, (R() - .5) * 6, branchW(i0 + 25, z), 0);
    }
    for (const s of shorts) { for (let j = 50; j < s.len - 40; j += 70) { const d = (R() - .5) * 7, pad = chevron(0xc77dff); placeAt(pad, s, j, d, .1); add({ kind: 'pad', path: s, i: j, d, w: s.ws[j], r: WR, obj: pad, side: 2 }) } coinRow(s, 20, 0, null, 0); const cj = Math.floor(s.len / 2); cellL.push({ path: s, i: cj, d: (R() - .5) * 5, w: s.ws[cj], taken: false }) }
    const gateG = new THREE.TorusGeometry(HALF + 1.2, .35, 10, 56);
    for (let g = 0; g < T.gates; g++) {
      let i = Math.floor((g + .5) / T.gates * M), tries = 0; while (tries++ < 40 && !free(i, 50)) i = (i + 23) % M; if (tries >= 40) continue; used.push(i);
      const gw = WM[i] + (g % 2 ? 1 : -1) * (.2 + .1 * (g % 3)), ring = new THREE.Mesh(gateG, new THREE.MeshBasicMaterial({ color: wColor(gw / 1.3), transparent: true, toneMapped: false }));
      placeAt(ring, null, i, 0, HALF * .55); add({ kind: 'gate', path: null, i, d: 0, w: gw, r: GW, obj: ring, hit: false, pop: 1 });
    }
    /* hyperspheres on the main road: each sits at its own W; at your W you see a ball of radius RB·√(1 − (dw/RW4)²) */
    const rockGeo = new THREE.IcosahedronGeometry(1, 2), rockEdge = new THREE.EdgesGeometry(rockGeo), nR = 6 + T.gates;
    for (let n = 0; n < nR; n++) {
      let i = Math.floor((n + .7) / nR * M), tries = 0; while (tries++ < 40 && !free(i, 40)) i = (i + 37) % M; if (tries >= 40) continue; used.push(i);
      const d = (R() - .5) * 8, w = WM[i] + [-.26, 0, .26][Math.floor(R() * 3)], m = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x1a0612, emissive: 0xff3a8a, emissiveIntensity: .9, metalness: .4, roughness: .35, flatShading: true }));
      m.add(new THREE.LineSegments(rockEdge, new THREE.LineBasicMaterial({ color: 0xffa8d8, toneMapped: false, transparent: true, opacity: .7 })));
      placeAt(m, null, i, d, 1.6); add({ kind: 'rock', path: null, i, d, w, r: RW4, obj: m });
    }
    /* phase walls: a 4D half-cylinder {(y/H)² + (w/.22)² < 1} across the road. Its slice at your W is a wall of height H·√(1 − (dw/.22)²) */
    const nW = 2 + Math.floor(Math.max(0, idx) / 2) + (idx < 0 ? 2 : 0), wallG = new THREE.BoxGeometry(HALF * 2 + 1, 2.6, .5); wallG.translate(0, 1.3, 0); const wallE = new THREE.EdgesGeometry(wallG);
    for (let n = 0; n < nW; n++) {
      let i = Math.floor((n + .35) / nW * M), tries = 0; while (tries++ < 40 && !free(i, 45)) i = (i + 41) % M; if (tries >= 40) continue; used.push(i);
      const w = WM[i] + [-.16, 0, .16][Math.floor(R() * 3)], m = new THREE.Mesh(wallG, new THREE.MeshBasicMaterial({ color: 0xff4f8b, transparent: true, opacity: .45, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }));
      m.add(new THREE.LineSegments(wallE, new THREE.LineBasicMaterial({ color: 0xffd0e0, toneMapped: false, transparent: true })));
      placeAt(m, null, i, 0, 0); add({ kind: 'wall', path: null, i, d: 0, w, r: .22, obj: m });
    }
    /* 4D coins and nitro cells: tiny hyperspheres, some of them a little off the road's W */
    for (let n = 0; n < 8; n++) { let i = Math.floor((n + .15) / 8 * M), tries = 0; while (tries++ < 30 && !free(i, 25)) i = (i + 19) % M; if (tries >= 30) continue; used.push(i); coinRow(null, i, (R() - .5) * 8, null, [0, .3, -.3][n % 3]) }
    for (let n = 0; n < 5; n++) { let i = Math.floor((n + .55) / 5 * M), tries = 0; while (tries++ < 30 && !free(i, 25)) i = (i + 29) % M; if (tries >= 30) continue; used.push(i); cellL.push({ path: null, i, d: (R() - .5) * 6, w: WM[i] + (n % 2 ? .32 : -.32), taken: false }) }
    const cg = new THREE.CylinderGeometry(.75, .75, .18, 14); cg.rotateX(Math.PI / 2);
    coinMesh = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0xffa400, emissiveIntensity: .7, metalness: .9, roughness: .25 }), Math.max(1, coinL.length)); coinMesh.frustumCulled = false; trackGroup.add(coinMesh);
    cellMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.85, 1), new THREE.MeshBasicMaterial({ color: 0x7ff3ff, toneMapped: false }), Math.max(1, cellL.length)); cellMesh.frustumCulled = false; trackGroup.add(cellMesh);
    for (const c of [...coinL, ...cellL]) { const o = new THREE.Object3D(); c.base = placeAt(o, c.path, c.i, c.d, 1.3); c.q = o.quaternion.clone() }
    /* tesseracts over the track: solid 4D bodies at the road's W, tilted into W. Their slice changes only when you move through W. */
    const nA = TT.neon ? 10 : 5;
    for (let a = 0; a < nA; a++) { const i = Math.floor((a + .25) / nA * M), b = new Body4('tesseract', { solid: true, wire: false, size: HALF * .75, color: TT.neon ? new THREE.Color().setHSL(T.hue || .78, .85, .55).getHex() : 0xffd27a, opacity: .3 }); b.pos = [P[i].x, P[i].y + HALF * 1.9, P[i].z, WM[i]]; b.rotate(2, .55 + a * .1); b.rotate(5, .35); b.rotate(1, a * .7); b.lastW = null; trackGroup.add(b.group); arches.push(b) }
    buildEnv(R);
    applyTheme();
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9; for (const p of P) { mnx = Math.min(mnx, p.x); mxx = Math.max(mxx, p.x); mnz = Math.min(mnz, p.z); mxz = Math.max(mxz, p.z) }
    minimap = { mnx, mnz, sc: 1 / Math.max(mxx - mnx, mxz - mnz) };
    par = L * LAPS / (CARS[0].vmax * .8);
    function coinRow(path, i, d, wFix, wOff) { for (let k = 0; k < 6; k++) { const j = i + k * 6; if (path && j > path.len - 2) break; const w = path ? path.ws[j] : wFix != null ? wFix : WM[(j + M) % M] + wOff; coinL.push({ path, i: path ? j : (j + M) % M, d, w, taken: false }) } }
  }
  function dailyTrack(R) {
    const h = [[2 + Math.floor(R() * 2), 25 + R() * 25, R() * 6], [4 + Math.floor(R() * 3), 8 + R() * 16, R() * 6], [7 + Math.floor(R() * 3), 3 + R() * 6, R() * 6]];
    const zs = []; let f = .08 + R() * .1; while (f < .85) { const len = .1 + R() * .06; zs.push([f, Math.min(.95, f + len), R() < .5 ? 1 : -1]); f += len + .12 + R() * .15 }
    const th = ['muscat', 'dunes', 'mountain', 'monsoon', 'fort', 'harbour', 'fjord', 'hyper'][Math.floor(R() * 8)];
    return { name: 'Daily Hyperdrift', theme: th, hue: R(), R: 180 + R() * 50, h, y: 8 + R() * 22, wA: .5 + R() * .6, zones: zs, gates: 6, rivals: 57, sc: 2 }
  }
  function chevron(col) { const s = new THREE.Shape(); s.moveTo(-2.2, -1); s.lineTo(0, 1); s.lineTo(2.2, -1); s.lineTo(1.4, -1); s.lineTo(0, .3); s.lineTo(-1.4, -1); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.scale(1, 1, 1.4); const grp = new THREE.Group(); for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, toneMapped: false, side: THREE.DoubleSide })); m.position.z = -k * 2.6; m.scale.multiplyScalar(1.6); grp.add(m) } return grp }
  function barrier() { const g = new THREE.BoxGeometry(4, 2.2, .7), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x220812, emissive: 0xff2f6a, emissiveIntensity: .8, metalness: .6, roughness: .3, transparent: true })); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xff7aa8, toneMapped: false, transparent: true }))); return m }

  /* ---------- the land: a height field shaped around the roads ---------- */
  function buildEnv(R) {
    const M = P.length, pts = []; for (let i = 0; i < M; i += 2) pts.push(P[i]); const nMain = pts.length; for (const s of shorts) for (let j = 0; j <= s.len; j += 2) pts.push(s.pts[j]);
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9, minY = 1e9; for (const p of pts) { mnx = Math.min(mnx, p.x); mxx = Math.max(mxx, p.x); mnz = Math.min(mnz, p.z); mxz = Math.max(mxz, p.z); minY = Math.min(minY, p.y) }
    const MG = mobile ? 300 : 360, G = mobile ? 96 : 128, span = Math.max(mxx - mnx, mxz - mnz) + MG * 2, cs = span / G, x0 = (mnx + mxx) / 2 - span / 2, z0 = (mnz + mxz) / 2 - span / 2, G1 = G + 1, NN1 = G1 * G1;
    const distField = (nPts) => {
    const D = new Float32Array(NN1).fill(1e9), NI = new Int32Array(NN1).fill(-1);
    for (let k = 0; k < nPts; k++) { const p = pts[k], ix = Math.round((p.x - x0) / cs), iz = Math.round((p.z - z0) / cs); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = ix + dx, Z = iz + dz; if (X < 0 || Z < 0 || X > G || Z > G) continue; const n = Z * G1 + X, d = Math.hypot(x0 + X * cs - p.x, z0 + Z * cs - p.z); if (d < D[n]) { D[n] = d; NI[n] = k } } }
    const relax = (n, m, X, Z) => { const k = NI[m]; if (k < 0) return; const p = pts[k], d = Math.hypot(x0 + X * cs - p.x, z0 + Z * cs - p.z); if (d < D[n]) { D[n] = d; NI[n] = k } };
    for (let Z = 0; Z <= G; Z++) for (let X = 0; X <= G; X++) { const n = Z * G1 + X; if (X > 0) relax(n, n - 1, X, Z); if (Z > 0) { relax(n, n - G1, X, Z); if (X > 0) relax(n, n - G1 - 1, X, Z); if (X < G) relax(n, n - G1 + 1, X, Z) } }
    for (let Z = G; Z >= 0; Z--) for (let X = G; X >= 0; X--) { const n = Z * G1 + X; if (X < G) relax(n, n + 1, X, Z); if (Z < G) { relax(n, n + G1, X, Z); if (X < G) relax(n, n + G1 + 1, X, Z); if (X > 0) relax(n, n + G1 - 1, X, Z) } }
    return { D, NI } };
    const { D, NI } = distField(nMain), DA = pts.length > nMain ? distField(pts.length).D : D;
    const type = TT.ground, floorY = minY - 4.5; waterY = minY - 6.5;
    const cxm = (mnx + mxx) / 2, czm = (mnz + mxz) / 2, sa = (curIdx >= 0 ? curIdx : 3) * 1.7 + .5, sdx = Math.cos(sa), sdz = Math.sin(sa);
    const terrain = (x, z, d, ry) => {
      const near = ry - 1.15; let far = floorY, t = sm(HALF + 3, HALF + 34, d);
      if (type === 'coast') { const side = (x - cxm) * sdx + (z - czm) * sdz + 60 * (fbm(x * .006, z * .006) - .5), land = 1 - sm(-30, 30, side), sea = (1 - land) * sm(22, 70, d); far = (floorY + 1 + fbm(x * .03, z * .03) * 3 + land * sm(70, 300, d) * (30 + 120 * ridge(x * .005, z * .005))) * (1 - sea) + (waterY - 12) * sea }
      else if (type === 'dunes') { const du = Math.pow(1 - Math.abs(Math.sin(x * .016 + z * .007 + 3.5 * fbm(x * .004, z * .004))), 1.6) * (.55 + .45 * fbm(x * .01, z * .01)); far = floorY + du * 28 * sm(12, 70, d) + fbm(x * .05, z * .05) * 1.5 }
      else if (type === 'mountain') { far = floorY + sm(20, 240, d) * (50 + 170 * ridge(x * .005, z * .005)) + fbm(x * .04, z * .04) * 5; t = sm(HALF + 3, HALF + 26, d) }
      else if (type === 'hills') far = floorY + sm(15, 200, d) * (8 + 50 * fbm(x * .008, z * .008));
      else if (type === 'plain') far = floorY + fbm(x * .02, z * .02) * 3 + sm(150, 330, d) * (60 + 130 * ridge(x * .006, z * .006));
      else if (type === 'fjord') { const a = floorY + (waterY - 18 - floorY) * sm(26, 62, d); far = a + (floorY + 45 + 160 * ridge(x * .005, z * .005) - a) * sm(95, 185, d); t = sm(HALF + 3, HALF + 22, d) }
      return near + (far - near) * t
    };
    const H = new Float32Array(NN1);
    for (let Z = 0; Z <= G; Z++) for (let X = 0; X <= G; X++) { const n = Z * G1 + X, x = x0 + X * cs, z = z0 + Z * cs; H[n] = type === 'grid' ? floorY - 50 : terrain(x, z, D[n], NI[n] >= 0 ? pts[NI[n]].y : minY) }
    /* the ground never rises through any road: near every road point (main or shortcut) it stays below the surface */
    if (type !== 'grid') for (const p of pts) { const ix = Math.round((p.x - x0) / cs), iz = Math.round((p.z - z0) / cs), rr = Math.ceil((HALF + 8) / cs); for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { const X = ix + dx, Z = iz + dz; if (X < 0 || Z < 0 || X > G || Z > G) continue; const n = Z * G1 + X, dd = Math.hypot(x0 + X * cs - p.x, z0 + Z * cs - p.z), lim = p.y - 1.2 + Math.max(0, dd - HALF - 2) * .9; if (H[n] > lim) H[n] = lim } }
    field = { x0, z0, cs, G, D: DA, H, minY };
    if (type !== 'grid') {
      const geo = new THREE.PlaneGeometry(span, span, G, G); geo.rotateX(-Math.PI / 2); const pa = geo.attributes.position, col = new Float32Array(pa.count * 3), cA = new THREE.Color(TT.g[0]), cB = new THREE.Color(TT.g[1]), cC = new THREE.Color(TT.g[2]), c = new THREE.Color();
      for (let n = 0; n < pa.count; n++) {
        const X = n % G1, Z = Math.floor(n / G1), h = H[n], x = x0 + X * cs, z = z0 + Z * cs; pa.setY(n, h);
        const rel = clamp((h - floorY) / (type === 'dunes' ? 28 : 80) + (fbm(x * .02, z * .02) - .5) * .5, 0, 1);
        if (TT.water != null && h < waterY + .4) c.copy(cC); else if (type === 'dunes') c.copy(cB).lerp(cA, clamp(rel * 1.3 + .1, 0, 1)); else if (type === 'hills') c.copy(cA).lerp(cB, clamp(rel * 1.5, 0, 1)).lerp(cC, clamp((rel - .6) * 2, 0, 1)); else c.copy(cA).lerp(cB, clamp(rel * 1.4, 0, 1));
        if (type === 'mountain' && D[n] < 60 && D[n] > 12) c.lerp(cC, .35);
        col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
      const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95, metalness: 0 })); land.position.set(x0 + span / 2, 0, z0 + span / 2); envG.add(land);
      if (TT.water != null) { const w = new THREE.Mesh(new THREE.PlaneGeometry(span * 2, span * 2), new THREE.MeshStandardMaterial({ color: TT.water, metalness: .35, roughness: .12, transparent: true, opacity: .9, emissive: TT.night ? 0x061530 : 0x000000 })); w.rotation.x = -Math.PI / 2; w.position.set(x0 + span / 2, waterY, z0 + span / 2); envG.add(w) }
    }
    /* props, placed beside the road, never on it */
    const placeOK = (x, z, r, water) => { const f = fieldAt(x, z); if (f.d < HALF + 3.5 + r) return null; if (TT.water != null) { if (water ? f.h > waterY - 1.2 : f.h < waterY + .6) return null } return f };
    const scatter = (name, n) => {
      const pr = PROPS[name](), mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85 }), mats = [];
      const im = new THREE.InstancedMesh(pr.g, mat, n); let c = 0; const o = new THREE.Object3D(), col = new THREE.Color();
      const big = name === 'fort' || name === 'lighthouse';
      for (let t = 0; t < n * 14 && c < n; t++) {
        const i = big ? Math.floor(R() * M * .3) : Math.floor(R() * M), side = R() < .5 ? -1 : 1, far = name === 'boat' ? 45 + R() * 110 : name === 'house' || name === 'mudhouse' ? 18 + R() * 60 : big ? (name === 'fort' ? 70 : 30) + R() * 50 : name === 'minaret' ? 25 + R() * 50 : 10 + R() * 70;
        const x = P[i].x + NN[i].x * side * (HALF + far), z = P[i].z + NN[i].z * side * (HALF + far), f = placeOK(x, z, pr.r, name === 'boat'); if (!f) continue;
        const y = name === 'boat' ? waterY - .4 : f.h - .3; o.position.set(x, y, z); o.rotation.set(0, R() * 6.283, 0); const s = big ? 1 : .8 + R() * .5; o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(c, o.matrix);
        col.setHSL(0, 0, .85 + R() * .3); im.setColorAt(c, col); mats.push(o.matrix.clone()); c++;
        if (pr.beacon) { beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2b0, toneMapped: false })); beacon.position.set(x, y + pr.beacon * s, z); envG.add(beacon) }
      }
      im.count = c; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; envG.add(im);
      /* windows that light up at night, lanterns on boats */
      if ((pr.win || pr.lamp) && c) { const wg = pr.win ? (name === 'house' ? new THREE.BoxGeometry(8.1, .9, 8.1) : new THREE.BoxGeometry(7.1, .8, 6.1)) : new THREE.SphereGeometry(.45, 8, 6); if (pr.win) wg.translate(0, name === 'house' ? 3.8 : 3, 0); else wg.translate(5.6, 3, 0); const wm = new THREE.InstancedMesh(wg, new THREE.MeshBasicMaterial({ color: TT.night ? 0xffc46a : 0x3a4a5a, toneMapped: !TT.night }), c); for (let k = 0; k < c; k++) wm.setMatrixAt(k, mats[k]); wm.instanceMatrix.needsUpdate = true; envG.add(wm); if (!TT.night) wm.visible = false; winMesh.push(wm) }
      return im
    };
    beacon = null;
    for (const [name, n] of TT.props || []) scatter(name, mobile ? Math.ceil(n * .6) : n);
    /* street lamps along the road */
    lampHeads = null;
    if (TT.lamps) {
      const n = Math.floor(M / 42), pg = merge([prim(new THREE.CylinderGeometry(.12, .16, 8, 6), 0x5a5e66, 0, 4, 0), prim(new THREE.BoxGeometry(2.4, .12, .12), 0x5a5e66, -1.2, 8, 0)]);
      const poles = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .5 }), n), hg = new THREE.BoxGeometry(.9, .25, .45); hg.translate(-2.2, 7.85, 0);
      lampHeads = new THREE.InstancedMesh(hg, new THREE.MeshBasicMaterial({ color: TT.night ? 0xffd890 : 0xfff2d0, toneMapped: false }), n); const o = new THREE.Object3D();
      for (let k = 0; k < n; k++) { const i = Math.floor(k * M / n), sd = k % 2 ? 1 : -1, p = P[i]; o.position.set(p.x + NN[i].x * sd * (HALF + 1.4), p.y - .2, p.z + NN[i].z * sd * (HALF + 1.4)); o.rotation.set(0, Math.atan2(NN[i].x * sd, NN[i].z * sd) - Math.PI / 2, 0); o.updateMatrix(); poles.setMatrixAt(k, o.matrix); lampHeads.setMatrixAt(k, o.matrix) }
      envG.add(poles); envG.add(lampHeads);
    }
    /* the start gantry with the place's name, and a grandstand */
    {
      const i = 3, p = P[i], n = NN[i], b = BN[i], gm = new THREE.MeshStandardMaterial({ color: 0x2a2c34, metalness: .7, roughness: .35 });
      for (const sd of [-1, 1]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(.8, 9, .8), gm); pl.position.copy(p).addScaledVector(n, sd * (HALF + 1.6)).addScaledVector(b, 4.5); envG.add(pl) }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 4, 1.2, 1), gm); beam.position.copy(p).addScaledVector(b, 9); beam.lookAt(beam.position.clone().add(n)); beam.rotateY(Math.PI / 2); envG.add(beam);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const c2 = cv.getContext('2d'); const gr = c2.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#120a20'); gr.addColorStop(.5, '#2a1240'); gr.addColorStop(1, '#120a20'); c2.fillStyle = gr; c2.fillRect(0, 0, 1024, 160);
      c2.fillStyle = '#ffd27a'; c2.font = '900 64px ' + FONT; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(T.name.toUpperCase() + (TT.ar ? '   ' + TT.ar : ''), 512, 84); for (let q = 0; q < 32; q++) { c2.fillStyle = q % 2 ? '#fff' : '#111'; c2.fillRect(q * 32, 0, 32, 12); c2.fillStyle = q % 2 ? '#111' : '#fff'; c2.fillRect(q * 32, 148, 32, 12) }
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const ban = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 2, 2.6), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); ban.position.copy(p).addScaledVector(b, 10.9); ban.lookAt(ban.position.clone().sub(TN[i])); envG.add(ban); const ban2 = ban.clone(); ban2.rotateY(Math.PI); ban2.position.addScaledVector(TN[i], .02); envG.add(ban2);
      const L2 = []; for (let r = 0; r < 5; r++) { L2.push(prim(new THREE.BoxGeometry(34, 1, 2), 0x8a8c94, 0, r * 1.1 + .5, -r * 2)); for (let q = 0; q < 26; q++) if (R() < .8) L2.push(prim(new THREE.BoxGeometry(.6, .9, .5), new THREE.Color().setHSL(R(), .7, .55).getHex(), -16 + q * 1.27, r * 1.1 + 1.45, -r * 2 + .2)) }
      L2.push(prim(new THREE.BoxGeometry(36, .4, 13), 0xd8d8d8, 0, 8.2, -4, .12));
      const gs = new THREE.Mesh(merge(L2), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .8 })), gi = 14, gp = P[gi].clone().addScaledVector(NN[gi], -(HALF + 13)); const f = fieldAt(gp.x, gp.z); gs.position.set(gp.x, Math.min(P[gi].y - .5, f.h + 1), gp.z); gs.lookAt(P[gi].x, gs.position.y, P[gi].z); envG.add(gs);
    }
    /* weather */
    weather = null;
    if (TT.weather === 'rain') { const n = mobile ? 500 : 900, a = new Float32Array(n * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xdfeee8, transparent: true, opacity: .45 })); l.frustumCulled = false; envG.add(l); weather = { kind: 'rain', n, a, g, seed: Array.from({ length: n }, () => [Math.random() * 80 - 40, Math.random() * 40, Math.random() * 80 - 40]) } }
    if (TT.weather === 'sand') { const n = mobile ? 300 : 600, a = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const l = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf0c890, map: dotTex, size: .5, transparent: true, opacity: .55, depthWrite: false })); l.frustumCulled = false; envG.add(l); weather = { kind: 'sand', n, a, g, seed: Array.from({ length: n }, () => [Math.random() * 90 - 45, Math.random() * 14, Math.random() * 90 - 45]) } }
  }
  function fieldAt(x, z) {
    const f = field; if (!f) return { d: 1e9, h: 0 }; const gx = clamp((x - f.x0) / f.cs, 0, f.G - .001), gz = clamp((z - f.z0) / f.cs, 0, f.G - .001), X = Math.floor(gx), Z = Math.floor(gz), fx = gx - X, fz = gz - Z, G1 = f.G + 1, n = Z * G1 + X;
    const bl = A => A[n] * (1 - fx) * (1 - fz) + A[n + 1] * fx * (1 - fz) + A[n + G1] * (1 - fx) * fz + A[n + G1 + 1] * fx * fz; return { d: bl(f.D), h: bl(f.H) }
  }
  function applyTheme() {
    const t = TT, neon = !!t.neon;
    neb.dome.visible = neb.stars.visible = neon; grid.visible = neon; skyDome.visible = !neon;
    if (neon) { grid.position.y = (field ? field.minY : 0) - 40 }
    if (!neon) { skyMat.uniforms.uTop.value.set(t.sky[0]); skyMat.uniforms.uHor.value.set(t.sky[1]); skyMat.uniforms.uBot.value.set(t.sky[2]); skyMat.uniforms.uSun.value.set(...t.sun).normalize(); skyMat.uniforms.uSunC.value.set(t.sunC); skyMat.uniforms.uSunS.value = t.sunS || 1; skyMat.uniforms.uStars.value = t.stars || 0; skyMat.uniforms.uCloud.value = t.cloud || 0 }
    scene.background = new THREE.Color(t.fog); scene.fog = new THREE.FogExp2(t.fog, t.fogD);
    hemi.color.set(t.hemi[0]); hemi.groundColor.set(t.hemi[1]); hemi.intensity = t.hemi[2]; sun.color.set(neon ? 0xffffff : t.sunC); sun.intensity = t.dirI;
    const sd = neon ? new V3(.5, 1, .4) : new V3(...t.sun).normalize(); sun.position.copy(sd).multiplyScalar(200); sun.target.position.set(0, 0, 0);
    renderer.toneMappingExposure = t.exp; st.bloom.strength = t.bloom[0]; st.bloom.threshold = t.bloom[1]; scene.environmentIntensity = neon ? .55 : t.night ? .2 : .6;
    for (const m of roadMats) { m.uniforms.uFog.value.set(t.fog); m.uniforms.uFogD.value = t.fogD; m.uniforms.uLight.value = neon ? 1 : t.night ? .5 : .55 + t.dirI * .25; m.uniforms.uNight.value = t.night ? 1 : 0 }
  }

  /* ---------- cars ---------- */
  function carMesh(col, acc) {
    const paint = [], dark = [], glowW = [], glowR = [];
    const side = new THREE.Shape(); side.moveTo(-2.35, .12); side.lineTo(2.45, .12); side.lineTo(2.75, .3); side.quadraticCurveTo(2.3, .5, 1.5, .58); side.lineTo(.75, .66); side.lineTo(-1.5, .74); side.lineTo(-2.25, .8); side.lineTo(-2.4, .45); side.closePath();
    const body = new THREE.ExtrudeGeometry(side, { depth: 2.2, bevelEnabled: true, bevelSize: .14, bevelThickness: .14, bevelSegments: 2, curveSegments: 6 }); body.translate(0, 0, -1.1); body.rotateY(Math.PI / 2);
    paint.push(prim(body, 0xffffff));
    paint.push(prim(new THREE.BoxGeometry(2.7, .09, .55), 0xffffff, 0, 1.28, 2.05), prim(new THREE.BoxGeometry(.5, .14, 3.1), 0xffffff, 0, .62, -.1, 0, 0, 0, 1, 1, 1));
    dark.push(prim(new THREE.BoxGeometry(.1, .55, .35), 0x222222, -.95, 1, 2.1), prim(new THREE.BoxGeometry(.1, .55, .35), 0x222222, .95, 1, 2.1));
    for (const sx of [-1, 1]) { dark.push(prim(new THREE.BoxGeometry(.42, .42, 2.4), 0x222222, sx * 1.32, .32, .25)); for (const sz of [-1.65, 1.65]) dark.push(prim(new THREE.CylinderGeometry(.34, .4, .3, 10), 0x222222, sx * 1.05, .02, sz)); glowW.push(prim(new THREE.BoxGeometry(.44, .14, .22), 0xffffff, sx * .72, .36, -2.62)) }
    dark.push(prim(new THREE.BoxGeometry(2.6, .1, .5), 0x111111, 0, .1, -2.65));
    glowR.push(prim(new THREE.BoxGeometry(2.0, .12, .08), 0xffffff, 0, .62, 2.48));
    const pm = new THREE.MeshPhysicalMaterial({ color: col, metalness: .55, roughness: .28, clearcoat: 1, clearcoatRoughness: .06, vertexColors: false });
    const dm = new THREE.MeshStandardMaterial({ color: acc === 0x1a1a1a ? 0x1a1a1a : 0x15171e, metalness: .6, roughness: .45 });
    const g = new THREE.Group();
    const pMesh = new THREE.Mesh(merge(paint), pm); g.add(pMesh);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.38, .03, 1.5), new THREE.MeshStandardMaterial({ color: acc, metalness: .3, roughness: .4 })); stripe.position.set(0, .66, -1.9); stripe.rotation.x = .22; g.add(stripe);
    g.add(new THREE.Mesh(merge(dark), dm));
    const cab = new THREE.Mesh(new THREE.SphereGeometry(.7, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x0b1622, metalness: .2, roughness: .04, clearcoat: 1, emissive: col, emissiveIntensity: .08 })); cab.scale.set(1, .62, 1.75); cab.position.set(0, .72, .1); g.add(cab);
    const hl = new THREE.Mesh(merge(glowW), new THREE.MeshBasicMaterial({ color: 0xf4f8ff, toneMapped: false })); g.add(hl);
    const tl = new THREE.Mesh(merge(glowR), new THREE.MeshBasicMaterial({ color: 0xff2a3a, toneMapped: false })); g.add(tl);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })); under.rotation.x = -Math.PI / 2; under.position.y = -.15; g.add(under);
    const flames = []; for (const sx of [-.55, .55]) { const nz = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, .4, 10), dm); nz.rotation.x = Math.PI / 2; nz.position.set(sx, .42, 2.55); g.add(nz); const f = new THREE.Mesh(new THREE.ConeGeometry(.15, 2.2, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })); f.geometry.translate(0, 1, 0); f.rotation.x = Math.PI / 2; f.position.set(sx, .42, 2.7); g.add(f); flames.push(f) }
    const beam = new THREE.Mesh(new THREE.ConeGeometry(4, 26, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: .06, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.geometry.translate(0, -13, 0); beam.rotation.x = Math.PI / 2 + .06; beam.position.set(0, .5, -2.7); beam.visible = false; g.add(beam);
    g.userData = { flames, under, tl, beam, pm, col: new THREE.Color(col) }; return g
  }
  function makeCar(col, acc, isMe, r) { const m = carMesh(col, acc); scene.add(m); return { mesh: m, me: isMe, r: r || null, name: isMe ? 'You' : r ? r.n : '', s: 0, sc: null, scs: 0, lap: 0, d: 0, vd: 0, v: 0, w: 0, vw: 0, off: 0, fall: 0, boost: 0, nitroOn: false, nitro: .35, drift: 0, charge: 0, road: 'main', useBranch: false, useShort: false, yaw: 0, roll: 0, prog: 0, finishedAt: null, top: 60, wd: 1.9, phaseCD: 0, hitCD: 0, dodge: 0 } }
  function clearCars() { for (const c of [me, ghost, ...rivals]) if (c) { scene.remove(c.mesh); disposeGroup(c.mesh) } me = null; ghost = null; rivals = [] }
  function spawnDemo() {
    clearCars(); const M = P.length;
    rivals = [...RIV, { n: 'Falcon', col: CARS[ci].col, pace: 1, agg: .5, dive: .6 }].map((r, k) => { const c = makeCar(r.col, 0xffffff, false, r); c.s = (k * 37 + 20) % M; c.d = k % 2 ? -2.5 : 2.5; c.w = WM[Math.floor(c.s)]; c.top = (T.rivals + 2) * r.pace; c.wd = 1.9; return c });
    camT = 0; camSwitch = 0
  }

  /* ---------- particles: sparks and boost (glowing), dust and smoke (soft) ---------- */
  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c) })();
  const mkPts = (n, size, add) => { const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), life = new Float32Array(n), vel = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dotTex, vertexColors: true, transparent: true, opacity: add ? 1 : .55, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, toneMapped: !add })); p.frustumCulled = false; scene.add(p); for (let i = 0; i < n; i++) pos[i * 3 + 1] = -9999; return { n, pos, col, life, vel, g, i: 0 } };
  const spark = mkPts(500, .45, true), dust = mkPts(260, 1.8, false);
  function emit(sys, p, c, n, spread, vx = 0, vy = 0, vz = 0) { for (let k = 0; k < n; k++) { const i = sys.i++ % sys.n; sys.pos[i * 3] = p.x + (Math.random() - .5) * spread; sys.pos[i * 3 + 1] = p.y + (Math.random() - .5) * spread; sys.pos[i * 3 + 2] = p.z + (Math.random() - .5) * spread; sys.col[i * 3] = c.r; sys.col[i * 3 + 1] = c.g; sys.col[i * 3 + 2] = c.b; sys.life[i] = 1; sys.vel[i * 3] = vx + (Math.random() - .5) * 3; sys.vel[i * 3 + 1] = vy + Math.random() * 2; sys.vel[i * 3 + 2] = vz + (Math.random() - .5) * 3 } }
  function stepPts(sys, dt, fade, damp) { for (let i = 0; i < sys.n; i++) if (sys.life[i] > 0) { sys.life[i] -= dt * fade; if (sys.life[i] <= 0) { sys.pos[i * 3 + 1] = -9999; continue } sys.pos[i * 3] += sys.vel[i * 3] * dt; sys.pos[i * 3 + 1] += sys.vel[i * 3 + 1] * dt; sys.pos[i * 3 + 2] += sys.vel[i * 3 + 2] * dt; sys.col[i * 3] *= damp; sys.col[i * 3 + 1] *= damp; sys.col[i * 3 + 2] *= damp } sys.g.attributes.position.needsUpdate = true; sys.g.attributes.color.needsUpdate = true }
  const SLN = 140, slPos = new Float32Array(SLN * 6), slGeo = new THREE.BufferGeometry(); slGeo.setAttribute('position', new THREE.BufferAttribute(slPos, 3));
  const speedLines = new THREE.LineSegments(slGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); speedLines.frustumCulled = false; camera.add(speedLines); scene.add(camera);
  const slSeed = Array.from({ length: SLN }, () => { const a = Math.random() * 6.283, r = 4 + Math.random() * 14; return [Math.cos(a) * r * 1.5, Math.sin(a) * r, -Math.random() * 60] });

  /* ---------- sound: engine with gears, wind, tyre-less drift hiss, turbo whine (follows the site's sound switch) ---------- */
  let au = null;
  function audio(v, on, drift, boost, top) {
    if (!on && !au) return;
    if (!au) {
      try {
        const c = new (window.AudioContext || window.webkitAudioContext)(), out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
        const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), eg = c.createGain(); o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 900; eg.gain.value = .032; o1.connect(f); o2.connect(f); f.connect(eg); eg.connect(out);
        const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 650; wf.Q.value = .5; const wg = c.createGain(); wg.gain.value = 0; ns.connect(wf); wf.connect(wg); wg.connect(out);
        const df = c.createBiquadFilter(); df.type = 'bandpass'; df.frequency.value = 2400; df.Q.value = 3; const dg = c.createGain(); dg.gain.value = 0; ns.connect(df); df.connect(dg); dg.connect(out);
        const tw = c.createOscillator(), tg = c.createGain(); tw.type = 'sine'; tg.gain.value = 0; tw.connect(tg); tg.connect(out);
        o1.start(); o2.start(); ns.start(); tw.start(); au = { c, out, o1, o2, f, wg, dg, tw, tg, gear: 0 }
      } catch (e) { return }
    }
    const t = au.c.currentTime, live = on && X.sound();
    if (live && au.c.state === 'suspended') au.c.resume();
    au.out.gain.setTargetAtTime(live ? 1 : 0, t, .08); if (!live) return;
    const span = top / 6, g = Math.min(5, Math.floor(v / span)), fr = clamp((v - g * span) / span, 0, 1);
    if (g !== au.gear) { if (g > au.gear) tone(140 + g * 20, .08, 'square', .025, 90); au.gear = g }
    const rpm = 58 + fr * 115 + g * 9;
    au.o1.frequency.setTargetAtTime(rpm, t, .035); au.o2.frequency.setTargetAtTime(rpm * .5, t, .035); au.f.frequency.setTargetAtTime(450 + fr * 900 + v * 8, t, .06);
    au.wg.gain.setTargetAtTime(Math.min(.06, (v / 80) ** 2 * .06), t, .1); au.dg.gain.setTargetAtTime(drift ? .035 : 0, t, .05);
    au.tw.frequency.setTargetAtTime(1300 + v * 14, t, .1); au.tg.gain.setTargetAtTime(boost ? .012 : 0, t, .08)
  }

  /* ---------- menu panel: mode, track or cup, car; and the garage ---------- */
  const over = root.querySelector('.xgOver');
  const chipCss = (on, dis) => 'padding:7px 12px;border-radius:999px;border:1px solid ' + (on ? '#ffd27a' : 'rgba(255,255,255,.18)') + ';background:' + (on ? 'rgba(255,190,80,.2)' : 'rgba(255,255,255,.05)') + ';color:' + (dis ? '#77728f' : on ? '#ffe2a8' : '#dcd8f0') + ';font:700 13px ' + FONT + ';cursor:' + (dis ? 'not-allowed' : 'pointer');
  const bar = (v, mx, col) => '<span style="display:inline-block;width:64px;height:6px;border-radius:3px;background:rgba(255,255,255,.1);vertical-align:middle;overflow:hidden"><i style="display:block;height:100%;width:' + Math.round(clamp(v / mx, 0, 1) * 100) + '%;background:' + col + '"></i></span>';
  function panelHtml() {
    const r1 = '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center">' + [['race', '🏁 Race'], ['cup', '🏆 Championship'], ['tt', '⏱ Time trial']].map(([m, l]) => '<button type="button" data-a="mode" data-v="' + m + '" style="' + chipCss(mode === m) + '">' + l + '</button>').join('') + '<span style="font:800 14px ' + FONT + ';color:#ffd27a;margin-left:6px">' + COIN + coins.toLocaleString() + '</span></div>';
    let r2 = '';
    if (mode === 'cup') {
      r2 = '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">' + CUPS.map((c, k) => { const open = cupOpen(k), prog = champ && champ.c === k ? ' · race ' + (champ.r + 1) + '/' + c.tracks.length : cupsWon[k] != null ? ' · best ' + ord(cupsWon[k] + 1) : ''; return '<button type="button" data-a="cup" data-v="' + k + '" style="' + chipCss(cupSel === k, !open) + '">' + (open ? '' : '🔒 ') + esc(c.name) + prog + '</button>' }).join('') + '</div>';
      if (champ && champ.c === cupSel) { const rows = Object.entries(champ.pts).sort((a, b) => b[1] - a[1]); r2 += '<div style="font:600 12.5px ' + FONT + ';color:#cfcbe6;text-align:center">Standings: ' + rows.map(([n, p], i) => (n === 'You' ? '<b style="color:#ffd27a">' : '<b>') + (i + 1) + '. ' + esc(n) + '</b> ' + p).join(' · ') + '</div>' }
      else r2 += '<div style="font:600 12.5px ' + FONT + ';color:#cfcbe6;text-align:center">' + CUPS[cupSel].tracks.map(i => esc(TRACKS[i].name)).join(' → ') + '. Points 10-8-6-5-4-3. ' + (cupSel ? '' : 'Win it to open the Coastal Cup.') + '</div>';
    } else {
      const t = TRACKS[ti], th = TH[t.theme], lock = !unlockedTrack(ti), s = stars[ti] || 0, bl = bestLaps[ti];
      const bg = th.neon ? 'linear-gradient(135deg,#1a0a3a,#3a1a6a)' : 'linear-gradient(135deg,' + hexs(th.sky[0]) + ',' + hexs(th.sky[1]) + ' 70%,' + hexs(th.g[0]) + ')';
      r2 = '<div style="display:flex;align-items:stretch;gap:6px;justify-content:center"><button type="button" data-a="trk" data-v="-1" style="' + chipCss(false) + ';border-radius:12px">◀</button>' +
        '<div style="flex:1;max-width:420px;border-radius:14px;padding:10px 14px;background:' + bg + ';color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.7);position:relative;text-align:left;min-height:64px">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b style="font:900 17px ' + FONT + '">' + (ti + 1) + '. ' + esc(t.name) + '</b><span style="font:700 16px ' + FONT + '">' + th.ar + '</span></div>' +
        '<div style="font:600 12px ' + FONT + ';opacity:.95;margin:2px 0">' + esc(th.blurb) + '</div><div style="font:700 13px ' + FONT + '">' + '★'.repeat(s) + '☆'.repeat(3 - s) + (bl ? ' · best lap ' + fmt(bl) : '') + '</div>' +
        (lock ? '<div style="position:absolute;inset:0;border-radius:14px;background:rgba(6,5,12,.72);display:flex;align-items:center;justify-content:center;font:800 14px ' + FONT + '">🔒 Get 1 star on ' + esc(TRACKS[ti - 1].name) + '</div>' : '') +
        '</div><button type="button" data-a="trk" data-v="1" style="' + chipCss(false) + ';border-radius:12px">▶</button></div>';
    }
    const C = CARS[ci], s = stats(ci);
    const r3 = '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center;font:600 12px ' + FONT + ';color:#cfcbe6"><span style="display:inline-block;width:14px;height:14px;border-radius:4px;background:' + hexs(C.col) + '"></span><b style="color:#fff;font-size:14px">' + C.name + '</b> speed ' + bar(s.vmax - 50, 32, '#39e6ff') + ' grip ' + bar(s.grip - .7, .9, '#9cff5a') + ' W ' + bar(s.wd - 1.4, 2, '#ffd27a') +
      '<button type="button" data-a="garage" style="' + chipCss(true) + '">🔧 Garage</button></div>';
    const r4 = '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center;font:600 12px ' + FONT + ';color:#aaa6c4">Rivals ' + DIFF.map((d, k) => '<button type="button" data-a="diff" data-v="' + k + '" style="' + chipCss(diff === k) + ';padding:4px 10px">' + d[0] + '</button>').join('') + ' <button type="button" data-a="auto" style="' + chipCss(autoGas) + ';padding:4px 10px">Auto-gas ' + (autoGas ? 'on' : 'off') + '</button></div>';
    return r1 + r2 + r3 + r4
  }
  function goLabel() {
    if (mode === 'cup') { if (!cupOpen(cupSel)) return ['🔒 Locked', true]; const r = champ && champ.c === cupSel ? champ.r : 0; return ['Play · ' + CUPS[cupSel].name + ' race ' + (r + 1) + '/' + CUPS[cupSel].tracks.length, false] }
    if (!unlockedTrack(ti)) return ['🔒 Locked', true];
    return [(mode === 'tt' ? 'Time trial · ' : 'Race · ') + TRACKS[ti].name, false]
  }
  function paintPanel() {
    const main = over.querySelector('.xgMain'); if (!main || over.hidden) return;
    let p = main.querySelector('.rlPanel'); if (!p) { p = document.createElement('div'); p.className = 'rlPanel'; p.style.cssText = 'width:100%;max-width:580px;margin:6px 0 2px;display:flex;flex-direction:column;gap:8px'; const btns = main.querySelector('.xgBtns'); main.insertBefore(p, btns); p.addEventListener('click', onPanel) }
    p.innerHTML = panelHtml();
    const go = main.querySelector('.xgGo'); if (go) { const [l, dis] = goLabel(); go.textContent = l; go.disabled = dis; go.style.opacity = dis ? .5 : 1 }
  }
  function onPanel(e) {
    const b = e.target.closest('button[data-a]'); if (!b) return; const a = b.dataset.a, v = +b.dataset.v; S.sfx('click');
    if (a === 'mode') mode = b.dataset.v;
    if (a === 'trk') { ti = (ti + v + TRACKS.length) % TRACKS.length; if (state === 'idle') { buildTrack(ti); spawnDemo() } }
    if (a === 'cup') { if (!cupOpen(v)) { S.toast('<b>Locked</b><span>' + (v === 1 ? 'Finish the Hajar Cup first.' : 'Finish both cups first.') + '</span>'); return } cupSel = v }
    if (a === 'diff') diff = v;
    if (a === 'auto') autoGas = !autoGas;
    if (a === 'garage') { openGarage(); return }
    save(); paintPanel()
  }
  new MutationObserver(() => { if (!over.hidden && over.querySelector('.xgMain') && !over.querySelector('.rlPanel')) paintPanel() }).observe(over, { childList: true });
  /* the garage: buy cars, buy upgrades; the 3D car turns on the left */
  const gar = document.createElement('div'); gar.style.cssText = 'position:absolute;top:0;right:0;bottom:0;width:min(470px,100%);overflow:auto;background:linear-gradient(90deg,rgba(6,5,12,.55),rgba(6,5,12,.94) 18%);color:#e6e3f5;padding:16px 16px 20px 34px;display:none;z-index:6;font:600 13px ' + FONT + ';-webkit-overflow-scrolling:touch';
  S.box.appendChild(gar); gar.addEventListener('click', onGarage);
  let garOpen = false, showCar = null;
  function openGarage() { garOpen = true; over.hidden = true; gar.style.display = 'block'; paintGarage(); showcase() }
  function closeGarage() { garOpen = false; if (!own.includes(CARS[ci].id)) ci = store.get('rally-car', 0); ME = stats(ci); gar.style.display = 'none'; over.hidden = false; if (showCar) { scene.remove(showCar); disposeGroup(showCar); showCar = null } paintPanel() }
  function showcase() { if (showCar) { scene.remove(showCar); disposeGroup(showCar) } showCar = carMesh(CARS[ci].col, CARS[ci].acc2); scene.add(showCar); const i = 30; showCar.position.copy(P[i]).addScaledVector(BN[i], .8); showCar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(NN[i], BN[i], TN[i].clone().negate())) }
  function paintGarage() {
    const s = stats(ci), C = CARS[ci], u = upg[C.id] || {};
    let h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font:900 22px ' + FONT + ';letter-spacing:.04em">GARAGE</b><span style="font:800 16px ' + FONT + ';color:#ffd27a">' + COIN + coins.toLocaleString() + '</span></div>';
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px">' + CARS.map((c, i) => { const o = own.includes(c.id), sel = i === ci; return '<button type="button" data-a="car" data-v="' + i + '" style="text-align:left;padding:9px;border-radius:12px;border:1px solid ' + (sel ? '#ffd27a' : 'rgba(255,255,255,.14)') + ';background:' + (sel ? 'rgba(255,190,80,.14)' : 'rgba(255,255,255,.04)') + ';color:#fff;cursor:pointer;font:600 12px ' + FONT + '"><div style="height:8px;border-radius:4px;background:linear-gradient(90deg,' + hexs(c.col) + ',' + hexs(c.acc2) + ');margin-bottom:6px"></div><b style="font-size:14px">' + c.name + '</b><br><span style="color:#b8b4d8">' + (o ? (sel ? 'Driving' : 'Owned · pick') : COIN + c.cost.toLocaleString()) + '</span></button>' }).join('') + '</div>';
    h += '<p style="margin:10px 0 4px;color:#cfcbe6;font-size:13px">' + esc(C.blurb) + '</p>';
    h += '<div style="display:grid;grid-template-columns:auto 1fr;gap:4px 10px;align-items:center;margin:6px 0 12px;font-size:12px;color:#b8b4d8">' + [['Top speed', Math.round(s.vmax * 3.6) + ' km/h', s.vmax - 50, 32, '#39e6ff'], ['Acceleration', s.acc.toFixed(1), s.acc - 12, 18, '#ff4fd8'], ['Grip', s.grip.toFixed(2), s.grip - .7, .9, '#9cff5a'], ['W-drive', s.wd.toFixed(2) + ' W/s', s.wd - 1.4, 2.4, '#ffd27a'], ['Nitro', '×' + s.tank.toFixed(2), s.tank - .8, 1.4, '#7ff3ff']].map(([n, val, v, mx, col]) => '<span>' + n + '</span><span>' + bar(v, mx, col).replace('width:64px', 'width:150px') + ' <b style="color:#fff">' + val + '</b></span>').join('') + '</div>';
    if (own.includes(C.id)) {
      h += '<b style="font:800 14px ' + FONT + '">Upgrades for the ' + C.name + '</b><div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">' + UPG.map(([id, name, what]) => { const l = u[id] || 0, cost = upCost(l), mx = l >= 5; return '<div style="display:flex;align-items:center;gap:8px;justify-content:space-between;background:rgba(255,255,255,.04);border-radius:10px;padding:6px 8px"><span><b style="color:#fff">' + name + '</b> <span style="color:#9894b8">' + what + '</span><br><span style="letter-spacing:2px;color:#ffd27a">' + '■'.repeat(l) + '<span style="color:#4a4660">' + '■'.repeat(5 - l) + '</span></span></span><button type="button" data-a="up" data-v="' + UPG.findIndex(x => x[0] === id) + '" style="' + chipCss(!mx && coins >= cost, mx || coins < cost) + '">' + (mx ? 'MAX' : COIN + cost.toLocaleString()) + '</button></div>' }).join('') + '</div>';
    } else h += '<button type="button" data-a="buy" style="' + chipCss(coins >= C.cost, coins < C.cost) + ';width:100%;padding:11px">Buy the ' + C.name + ' · ' + COIN + C.cost.toLocaleString() + '</button>';
    h += '<p style="color:#9894b8;font-size:12px;margin:10px 0">Earn coins in every race: finishing place, W-gates, drifts, ghost roads, W-shortcuts, phase passes and 4D coins. Championships pay big.</p><button type="button" data-a="close" class="btn pri" style="width:100%">Back</button>';
    gar.innerHTML = h
  }
  function onGarage(e) {
    const b = e.target.closest('button[data-a]'); if (!b) return; const a = b.dataset.a, v = +b.dataset.v, C = CARS[ci];
    if (a === 'close') { S.sfx('click'); closeGarage(); return }
    if (a === 'car') { S.sfx('click'); ci = v }
    if (a === 'buy') { if (coins < C.cost) { S.sfx('fail'); return } coins -= C.cost; own.push(C.id); S.sfx('lock'); if (C.id === 'khanjar') S.ach('khanjar') }
    if (a === 'up') { const id = UPG[v][0], u = upg[C.id] = upg[C.id] || {}, l = u[id] || 0, cost = upCost(l); if (l >= 5 || coins < cost) { S.sfx('fail'); return } coins -= cost; u[id] = l + 1; S.sfx('pick'); if (l + 1 >= 5) S.ach('tuned') }
    if (own.includes(CARS[ci].id)) { store.set('rally-car', ci) }
    save(); paintGarage(); showcase()
  }

  /* ---------- touch controls on the game itself ---------- */
  const tl = document.createElement('div'); tl.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2;display:none;user-select:none;-webkit-user-select:none';
  const tbtn = (label, k, css, sub) => { const b = document.createElement('div'); b.style.cssText = 'position:absolute;pointer-events:auto;touch-action:none;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:18px;background:rgba(12,10,26,.42);border:2px solid rgba(255,255,255,.28);color:#fff;font:900 20px ' + FONT + ';backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);' + css; b.innerHTML = label + (sub ? '<span style="font:700 10px ' + FONT + ';opacity:.75">' + sub + '</span>' : ''); const on = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch (_) { } keys[k] = 1; b.style.background = 'rgba(255,200,90,.45)' }, off = () => { keys[k] = 0; b.style.background = 'rgba(12,10,26,.42)' }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); b.addEventListener('contextmenu', e => e.preventDefault()); tl.appendChild(b); return b };
  tbtn('◀', 'l', 'left:10px;bottom:12px;width:70px;height:70px'); tbtn('▶', 'r', 'left:88px;bottom:12px;width:70px;height:70px');
  tbtn('▲', 'wu', 'right:10px;bottom:90px;width:66px;height:66px;border-color:#ffb347;color:#ffd27a', 'W+'); tbtn('▼', 'wd', 'right:10px;bottom:12px;width:66px;height:66px;border-color:#4fd8ff;color:#9fe9ff', 'W−');
  tbtn('⟳', 'dr', 'right:84px;bottom:90px;width:62px;height:62px;font-size:18px', 'DRIFT'); tbtn('🔥', 'ni', 'right:84px;bottom:12px;width:62px;height:62px;font-size:18px', 'NITRO');
  const gasB = tbtn('▮', 'gas', 'left:10px;bottom:90px;width:70px;height:46px;font-size:14px', 'GAS'), brB = tbtn('■', 'br', 'left:88px;bottom:90px;width:70px;height:46px;font-size:14px', 'BRAKE');
  S.box.insertBefore(tl, over);
  S.box.addEventListener('touchstart', () => { if (!touchDev) { touchDev = true; if (store.get('rally-autogas', null) == null) autoGas = true } }, { passive: true });
  const touchOn = () => touchDev && (state === 'race' || state === 'count');

  /* ---------- flow ---------- */
  function newChamp(c) { const pts = { You: 0 }; for (const r of RIV) pts[r.n] = 0; return { c, r: 0, pts } }
  function begin(m) {
    const daily = m === 'daily'; raceMode = daily ? 'race' : mode;
    let idx = ti;
    if (daily) idx = -1;
    else if (mode === 'cup') { if (!champ || champ.c !== cupSel) champ = newChamp(cupSel); store.set('rally-champ', champ); idx = CUPS[champ.c].tracks[champ.r] }
    else if (!unlockedTrack(ti)) { ti = 0; while (ti < TRACKS.length - 1 && unlockedTrack(ti + 1)) ti++; idx = ti }
    if (garOpen) closeGarage(), over.hidden = true;
    buildTrack(idx, daily ? X.rand : null);
    clearCars(); ME = stats(ci); const C = CARS[ci];
    me = makeCar(C.col, C.acc2, true); me.s = 4; me.d = 2.6; me.w = WM[4]; me.wd = ME.wd; me.nitro = .35;
    const M = P.length, dk = DIFF[diff][1] * (raceMode === 'cup' ? 1 + .006 * champ.r : 1), tutOn = !tutDone && raceMode === 'race' && idx === 0;
    if (raceMode !== 'tt') rivals = RIV.map((r, k) => { const c = makeCar(r.col, 0xffffff, false, r); c.s = 4 + (k + 1) * 8.5; c.d = (k % 2 ? 2.6 : -2.6); c.w = WM[Math.floor(c.s)]; c.top = (T.rivals + (ME.vmax - 62) * .4) * r.pace * dk * (tutOn ? .9 : 1); c.wd = 1.9 + r.dive * .4; c.useShort = false; return c });
    if (raceMode === 'tt') { ghostBest = idx >= 0 ? store.get('rally-ghost-' + idx, null) : null; ghost = { mesh: carMesh(0xbfe8ff, 0xffffff) }; ghost.mesh.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = Math.min(o.material.opacity ?? 1, .35); o.material.depthWrite = false } }); scene.add(ghost.mesh); ghost.mesh.visible = false }
    ghostRec = []; recT = 0;
    tut = tutOn ? { step: 0, t: 0, ok: 0 } : null;
    state = 'count'; cd = 3.6; raceT = 0; lapTimes = []; lapStart = 0; slipT = 0;
    run = { drifts: 0, ana: 0, shorts: 0, phases: 0, gates: 0, coins: 0, cells: 0, hits: 0 };
    for (const z of zones) z.done = false; for (const it of items) if (it.kind === 'gate') it.hit = false;
    camera.fov = 64; tl.style.display = touchDev ? 'block' : 'none'; gasB.style.display = brB.style.display = autoGas ? 'none' : 'flex';
    if (autoGas) brB.style.display = 'flex';
  }
  function key(q, down) {
    if (down && q === 'c') { camMode = (camMode + 1) % 3; store.set('rally-cam', camMode); return true }
    if (down && q === 'r' && me && state === 'race' && me.fall === 0) { me.fall = .001; return true }
    const m = { a: 'l', ArrowLeft: 'l', d: 'r', ArrowRight: 'r', w: 'gas', ArrowUp: 'gas', s: 'br', ArrowDown: 'br', q: 'wd', e: 'wu', Shift: 'dr', ' ': 'ni', n: 'ni' }[q];
    if (!m) return false; keys[m] = down ? 1 : 0; return true
  }
  const say = (m, d = 1.6, col = '#fff') => { msg = m; msgT = d; msgCol = col };
  /* which slab holds the car: the slice of the road at the car's W must be wide enough to hold it */
  const roadAt = (c) => {
    if (c.sc) { const s = c.sc, j = clamp(Math.floor(c.scs), 0, s.len), k = kOf(c.w - s.ws[j], WR); return k > 0 && Math.abs(c.d) <= HALF * k + .4 ? { kind: 'short', w: s.ws[j], k, sc: s } : null }
    const i = Math.floor(c.s) % P.length, z = zoneAt(i), sl = laneAt(i); let best = null;
    const km = kOf(c.w - WM[i], WR); if (km > 0) best = { kind: 'main', w: WM[i], k: km };
    if (z) { const bw = branchW(i, z), kb = kOf(c.w - bw, WR); if (kb > 0 && (!best || kb > best.k)) best = { kind: 'branch', w: bw, z, k: kb } }
    if (sl) { const lw = WM[i] + sl.off, kl = kOf(c.w - lw, WR); if (kl > 0 && (!best || kl > best.k)) best = { kind: 'lane', w: lw, sc: sl, k: kl } }
    if (best && Math.abs(c.d) > HALF * best.k + .4) best = null; return best
  };
  const tgtW = (c) => { const r = roadAt(c); if (r) return r.w; if (c.sc) return c.sc.ws[clamp(Math.floor(c.scs), 0, c.sc.len)]; const i = Math.floor(c.s) % P.length, z = zoneAt(i), sl = laneAt(i); let w = WM[i]; if (z && Math.abs(branchW(i, z) - c.w) < Math.abs(w - c.w)) w = branchW(i, z); if (sl && Math.abs(WM[i] + sl.off - c.w) < Math.abs(w - c.w)) w = WM[i] + sl.off; return w };
  /* the frame (position, tangent, normal, up) of a path at a distance s */
  const FR = { p: new V3(), t: new V3(), n: new V3(), b: new V3() };
  function frameAt(sc, s, out = FR) {
    if (sc) { const j = clamp(Math.floor(s), 0, sc.len - 1), f = clamp(s - j, 0, 1); out.p.copy(sc.pts[j]).lerp(sc.pts[j + 1], f); out.t.copy(sc.tn[j]); out.n.copy(sc.nn[j]); out.b.copy(sc.bn[j]); return out }
    const M = P.length, i = Math.floor(s) % M, j = (i + 1) % M, f = s - Math.floor(s); out.p.copy(P[i]).lerp(P[j], f); out.t.copy(TN[i]); out.n.copy(NN[i]); out.b.copy(BN[i]); return out
  }
  function respawn(c) {
    const M = P.length; if (c.sc) { c.s = (c.sc.a - 30 + M) % M; c.sc = null } else c.s = (c.s - 35 + M * 10) % M;
    const j = Math.floor(c.s); c.w = WM[j]; c.vw = 0; c.d = 0; c.vd = 0; c.v *= .35; c.fall = 0; c.boost = 0;
    if (c.me) { say('LOST IN W · back on the road', 1.6, '#ff9ac0'); flash = .6; flashCol = '#ff4f8b'; run.hits++ }
  }

  function stepCar(c, dt) {
    const M = P.length;
    if (c.fall > 0) { c.fall += dt; if (c.fall > .9) respawn(c); return }
    c.hitCD = Math.max(0, c.hitCD - dt); c.phaseCD = Math.max(0, c.phaseCD - dt);
    const onSc = !!c.sc, i = Math.floor(c.s) % M, jj = onSc ? clamp(Math.floor(c.scs), 0, c.sc.len) : i, Kc = onSc ? c.sc.k[jj] : K[i];
    /* speed */
    const grip = c.me ? ME.grip : 1.1;
    let steer = 0, drifting = false;
    if (c.me) {
      const nitroKey = keys.ni && c.nitro > .01; c.nitroOn = nitroKey; if (nitroKey) { c.nitro = Math.max(0, c.nitro - dt * .3 / ME.tank) }
      const boosting = c.boost > 0 || c.nitroOn, top = ME.vmax * (boosting ? 1.3 + (c.nitroOn ? .04 * ME.tank : 0) : 1) * (c.slip ? 1.06 : 1) * (tut && tut.step < 2 ? .8 : 1);
      const gas = keys.gas || autoGas || boosting;
      if (keys.br) c.v = Math.max(0, c.v - 42 * dt); else if (gas) c.v += (ME.acc * (1 - c.v / top) + (boosting ? 14 : 0)) * dt; else c.v = Math.max(0, c.v - (5 + c.v * .05) * dt);
      if (c.v > top) c.v -= (c.v - top) * dt * 1.2;
      steer = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); drifting = keys.dr && c.v > 22 && steer !== 0;
    } else {
      const ka = Math.abs((onSc ? c.sc.k[clamp(jj + 25, 0, c.sc.len)] : K[(i + 25) % M])), boosting = c.boost > 0 || c.nitroOn;
      let rb = 1; if (me && state === 'race') { const gap = me.prog - c.prog; rb = gap > 120 ? 1.05 : gap > 40 ? 1.02 : gap < -150 ? .95 : 1 }
      const vt = c.top * rb * (1 - Math.min(.4, ka * 10)) * (boosting ? 1.3 : 1); c.v += clamp(vt - c.v, -30 * dt, 14 * dt);
      if (c.nitroOn) { c.nitro -= dt * .3; if (c.nitro <= 0 || ka > .02) c.nitroOn = false } else if (c.nitro > .5 && ka < .006 && Math.random() < dt * .3) c.nitroOn = true;
      c.nitro = Math.min(1, c.nitro + dt * .02);
    }
    c.boost = Math.max(0, c.boost - dt);
    /* lateral: curvature pushes you out; steering and drifting push back; there is some slide */
    const push = Kc * c.v * c.v * .085 * (drifting ? .42 : 1) / grip;
    if (c.me) {
      const tv = steer * (8.5 + c.v * .19) * (drifting ? 1.3 : 1); c.vd += (tv - c.vd) * Math.min(1, dt * (drifting ? 3.2 : 7.5) * grip); c.d += (c.vd + push) * dt;
      if (drifting) { c.charge += dt; c.drift = Math.min(1, c.drift + dt * 3) }
      else { const lv = c.charge > 2 ? 3 : c.charge > 1.1 ? 2 : c.charge > .45 ? 1 : 0; if (lv) { c.boost = Math.max(c.boost, [0, .6, 1.0, 1.5][lv]); c.nitro = Math.min(1, c.nitro + lv * .07); run.drifts++; tone([0, 520, 660, 880][lv], .2, 'triangle', .07, [0, 1040, 1320, 1760][lv]); say(['', 'DRIFT BOOST', 'SUPER DRIFT', 'ULTRA DRIFT'][lv], .9, ['', '#7fd8ff', '#ffb347', '#d58cff'][lv]); if (run.drifts >= 10) S.ach('drift10'); if (tut && tut.step === 5) tut.ok = 1 } c.charge = 0; c.drift = Math.max(0, c.drift - dt * 3) }
    } else { /* rivals take the inside line and steer round things they see at their own W */
      let target = -Math.sign(onSc ? c.sc.k[clamp(jj + 20, 0, c.sc.len)] : K[(i + 20) % M]) * 3.2 * (.6 + c.r.agg * .5);
      if (!onSc) for (const it of items) { if (it.path || (it.kind !== 'rock' && it.kind !== 'bar')) continue; const ds = (it.i - c.s + M) % M; if (ds < 50 && kOf(c.w - it.w, it.r) > 0 && Math.abs(it.d - target) < 4.2) target = it.d > 0 ? it.d - 4.8 : it.d + 4.8 }
      if (me && c.r.agg > .6 && !onSc && !me.sc) { const ds = (me.s - c.s + M) % M; if (ds < 25 && Math.abs(me.w - c.w) < TOL) target = target * .5 + me.d * .5 }
      c.d += (clamp((clamp(target, -5.5, 5.5) - c.d) * 2.2, -11, 11) + push * .25) * dt
    }
    if (Math.abs(c.d) > HALF - 1.1) { c.d = Math.sign(c.d) * (HALF - 1.1); c.vd *= -.3; c.v *= 1 - 1.4 * dt; if (c.me) { shakeT = .12; if (Math.random() < .5) noise(.05, .03, 1800, 600); if (Math.random() < .6) emit(spark, c.mesh.position, cOr, 3, 1.2) } }
    /* W: you choose; rivals steer their W at the same limited speed toward the road they picked */
    if (c.me) { const wi = (keys.wu ? 1 : 0) - (keys.wd ? 1 : 0); c.wHold = wi ? (c.wHold || 0) + dt : 0; const wv = wi * c.wd * (.32 + .68 * Math.min(1, c.wHold / .45)); c.vw += (wv - c.vw) * Math.min(1, dt * (wi ? 10 : 16)); if (!wi && Math.abs(c.vw) < .05) c.vw = 0; c.w += c.vw * dt }
    else {
      let tw;
      if (onSc) tw = c.sc.ws[jj];
      else {
        const z = zoneAt(i); if (z && c.zoneSeen !== z) { c.zoneSeen = z; c.useBranch = Math.random() < .3 + c.r.dive * .5 } if (!z) c.zoneSeen = null;
        const ahead = laneAt((i + 30) % M) || laneAt(i); if (ahead && c.scSeen !== ahead) { c.scSeen = ahead; c.useShort = Math.random() < .15 + c.r.dive * .7 } if (!ahead) c.scSeen = null;
        tw = WM[i];
        if (z && c.useBranch) tw = branchW(i, z);
        const sl = laneAt(i); if (sl && c.useShort && i < sl.a + 1 && i >= sl.i0) tw = WM[i] + sl.off; if (sl && i >= sl.b) tw = WM[i];
        let dodge = 0; for (const it of items) { if (it.path || (it.kind !== 'wall' && it.kind !== 'rock')) continue; const ds = (it.i - c.s + M) % M; if (ds < 55 && Math.abs(it.w - tw) < (it.kind === 'wall' ? .21 : .3) && (it.kind === 'wall' || Math.abs(it.d - c.d) < 4)) dodge = it.w >= tw ? -.3 : .3 }
        tw += dodge;
      }
      c.vw = clamp((tw - c.w) * 8, -c.wd, c.wd); c.w += c.vw * dt
    }
    const r = roadAt(c);
    if (!r) { c.off += dt; if (c.off > .35) { c.fall = .001; c.off = 0; if (c.me) { tone(200, .5, 'sawtooth', .08, 50); S.shake(10) } } }
    else { c.off = 0; c.road = r.kind;
      if (c.me && r.kind === 'branch' && !r.z.done && i > r.z.f1 * M - 20) { r.z.done = true; run.ana++; say('GHOST ROAD CLEARED', 1, '#ffd27a'); c.nitro = Math.min(1, c.nitro + .1); if (run.ana >= 5) S.ach('ana5') }
    }
    /* advance along the main road or the shortcut */
    const prevS = c.s, prevSc = c.sc, prevScs = c.scs;
    if (c.sc) { c.scs += c.v * dt; if (c.scs >= c.sc.len) { const s = c.sc; c.s = s.b + (c.scs - s.len); c.sc = null; if (c.me) { run.shorts++; say('W-SHORTCUT · ' + s.saved + ' m saved', 1.2, '#d9a8ff'); c.nitro = Math.min(1, c.nitro + .12); if (run.shorts >= 3) S.ach('short3') } } }
    else {
      c.s += c.v * dt;
      for (const s of shorts) if (prevS < s.a && c.s >= s.a) { const ov = c.s - s.a; c.s = s.a; const rr = roadAt(c); if (rr && rr.kind === 'lane' && rr.sc === s) { c.sc = s; c.scs = ov; if (c.me) { tone(330, .3, 'sine', .07, 990); say('INTO THE SHORTCUT', .9, '#d9a8ff') } } else c.s = s.a + ov }
      if (c.s >= M) { c.s -= M; c.lap++; if (c.me) onLap() }
    }
    /* things crossed this frame on this path */
    const onPath = it => (it.path || null) === (prevSc || null);
    const a0 = prevSc ? prevScs : prevS, b0 = prevSc ? (c.sc === prevSc ? c.scs : prevSc.len + 1) : (c.sc ? c.sc.a : c.s);
    const crossed = idx => prevSc ? idx > a0 && idx <= b0 : (a0 <= b0 ? idx > a0 && idx <= b0 : idx > a0 || idx <= b0);
    for (const it of items) {
      if (!onPath(it) || !crossed(it.i)) continue; const k = kOf(c.w - it.w, it.r); if (k <= 0) continue;
      if (it.kind === 'pad' && Math.abs(c.d - it.d) < 2.6) { c.boost = Math.max(c.boost, 1.3); if (c.me) { tone(880, .12, 'square', .05, 1760); flash = .25; flashCol = '#ffd27a'; S.shake(4) } }
      else if (it.kind === 'bar' && Math.abs(c.d - it.d) < 2.6 * k && c.hitCD <= 0) { c.v *= .4; c.hitCD = .5; if (c.me) { S.sfx('fail'); S.shake(14); flash = .5; flashCol = '#ff4f8b'; say('BARRIER', 1.2, '#ff7aa8'); run.hits++ } }
      else if (it.kind === 'rock' && Math.abs(c.d - it.d) < RB * k + 1.1 && c.hitCD <= 0) { c.v *= .45; c.boost = 0; c.hitCD = .5; if (c.me) { S.sfx('fail'); S.shake(14); flash = .5; flashCol = '#ff3a8a'; say('HYPERSPHERE · shift W or steer round it', 1.6, '#ff7aa8'); run.hits++ } }
      else if (it.kind === 'wall' && k > .3 && c.hitCD <= 0) { c.v *= .35; c.boost = 0; c.hitCD = .5; if (c.me) { S.sfx('fail'); S.shake(16); flash = .55; flashCol = '#ff4f8b'; say('PHASE WALL · slip past it in W', 1.6, '#ff7aa8'); run.hits++ } }
      else if (it.kind === 'gate' && c.me && Math.abs(c.d) < (HALF + 1.2) * k - .9 && !it.hit) { c.boost = Math.max(c.boost, 1.6); it.pop = 1.4; it.hit = true; run.gates++; c.nitro = Math.min(1, c.nitro + .15); tone(660, .1, 'sine', .07, 1320); tone(990, .14, 'sine', .05, 1980, .08); say('W-GATE', .9, '#fff2c4'); flash = .3; flashCol = '#fff2c4'; if (tut && tut.step === 4) tut.ok = 1 }
    }
    if (c.me) {
      for (const L2 of [coinL, cellL]) for (const it of L2) { if (it.taken || !onPath(it) || !crossed(it.i)) continue; const k = kOf(c.w - it.w, L2 === coinL ? .15 : .18); if (k > 0 && Math.abs(c.d - it.d) < 1.8) { it.taken = true; if (L2 === coinL) { run.coins++; tone(1320 + (run.coins % 6) * 80, .07, 'square', .035) } else { run.cells++; c.nitro = Math.min(1, c.nitro + .35); S.sfx('orb'); say('NITRO CELL', .8, '#7ff3ff') } } }
    }
    c.prog = c.lap * M + (c.sc ? c.sc.a + c.scs * (c.sc.b - c.sc.a) / c.sc.len : c.s)
  }
  function onLap() {
    const t = raceT - lapStart; lapTimes.push(t); lapStart = raceT; for (const it of items) if (it.kind === 'gate') it.hit = false; for (const z of zones) z.done = false; for (const cn of [...coinL, ...cellL]) cn.taken = false;
    const prevBest = curIdx >= 0 ? bestLaps[curIdx] : null; if (curIdx >= 0 && (!prevBest || t < prevBest)) { bestLaps[curIdx] = t; store.set('rally-bestlap', bestLaps) }
    if (prevBest) say((t < prevBest ? '−' : '+') + Math.abs(t - prevBest).toFixed(2) + ' s', 1.4, t < prevBest ? '#7dff9a' : '#ff9a9a');
    if (raceMode === 'tt' && curIdx >= 0) { if (!ghostBest || t < ghostBest.t) { ghostBest = { t, d: ghostRec.slice() }; store.set('rally-ghost-' + curIdx, ghostBest); S.toast('<b>👻 New ghost lap</b><span>' + fmt(t) + '. Race it on the next lap.</span>'); S.ach('ghost') } ghostRec = []; recT = 0 }
    if (me.lap >= LAPS) { finish(); return }
    setTimeout(() => say(me.lap === LAPS - 1 ? 'FINAL LAP' : 'LAP ' + (me.lap + 1), 1.6), prevBest ? 1300 : 0); S.sfx('level')
  }
  function order() {
    const M = P.length, est = c => c === me ? raceT : c.finishedAt != null ? c.finishedAt : raceT + Math.max(0, LAPS * M - c.prog) / Math.max(30, c.v || 30);
    return [me, ...rivals].map(c => ({ c, t: est(c) })).sort((a, b) => a.t - b.t)
  }
  function place() { return 1 + rivals.filter(r => r.prog > me.prog || r.finishedAt != null && r.finishedAt < raceT).length }
  function finish() {
    const time = raceT; state = 'done'; me.finished = true; tl.style.display = 'none';
    const daily = S.mode === 'daily', tt = raceMode === 'tt', ord0 = tt ? [{ c: me, t: time }] : order(), pl = 1 + ord0.findIndex(o => o.c === me);
    let stv = 0; if (!tt) { if (pl <= 3) stv = 1; if (pl === 1) stv = 2; if (pl === 1 && time <= par) stv = 3 }
    if (!daily && !tt && curIdx >= 0 && stv > (stars[curIdx] || 0)) { stars[curIdx] = stv; store.set('rally-stars', stars) }
    if (pl === 1 && !tt) S.ach('win1'); if (stv === 3) S.ach('gold3'); if (TRACKS.every((_, i) => (stars[i] || 0) >= 1)) S.ach('all8'); if (run.phases >= 5) S.ach('phase5');
    const mult = 1 + Math.max(0, curIdx) * .12, earn = { place: tt ? 250 : Math.round([700, 500, 380, 280, 200, 140][pl - 1] * mult), gates: run.gates * 25, drifts: run.drifts * 15, ghost: run.ana * 40, shortcuts: run.shorts * 80, phase: run.phases * 30, coins: run.coins * 10 };
    let extra = '';
    if (tut) { tutDone = true; store.set('rally-tut', true) }
    if (raceMode === 'cup' && champ) {
      ord0.forEach((o, k) => { champ.pts[o.c.name] = (champ.pts[o.c.name] || 0) + PTS[k] }); champ.r++;
      const cup = CUPS[champ.c], rows = Object.entries(champ.pts).sort((a, b) => b[1] - a[1]);
      if (champ.r >= cup.tracks.length) { const cp = rows.findIndex(r => r[0] === 'You'); earn.cup = [3000, 1800, 1000, 400, 200, 100][cp] * (champ.c + 1); if (cupsWon[champ.c] == null || cp < cupsWon[champ.c]) { cupsWon[champ.c] = cp; store.set('rally-cups', cupsWon) } if (cp === 0) S.ach('cup'); extra = '<br><b style="color:#ffd27a">' + (cp === 0 ? '🏆 ' + esc(cup.name) + ' CHAMPION!' : esc(cup.name) + ' finished ' + ord(cp + 1)) + '</b>'; champ = null; store.set('rally-champ', null) }
      else { store.set('rally-champ', champ); extra = '<br>Next: <b>' + esc(TRACKS[cup.tracks[champ.r]].name) + '</b> (race ' + (champ.r + 1) + '/' + cup.tracks.length + ')' }
      extra = '<br>Standings: ' + rows.map(([n, p], i) => (n === 'You' ? '<b style="color:#ffd27a">' : '<b>') + (i + 1) + '. ' + esc(n) + ' ' + p + '</b>').join(' · ') + extra;
    }
    const total = Object.values(earn).reduce((a, b) => a + b, 0); coins += total; save();
    const score = Math.round(100000 * par / time) + (tt ? 0 : (7 - Math.min(7, pl)) * 3000) + run.gates * 500;
    const best = Math.min(...lapTimes), res = tt ? '' : '<br>' + ord0.map((o, k) => (o.c === me ? '<b style="color:#ffd27a">' : '<span>') + (k + 1) + '. ' + esc(o.c.name) + ' ' + (k ? '+' + (o.t - ord0[0].t).toFixed(1) + 's' : fmt(o.t)) + (o.c === me ? '</b>' : '</span>')).join(' · ');
    const eh = Object.entries(earn).filter(e => e[1]).map(([k, v]) => k + ' ' + v).join(' · ');
    S.burst(S.W / 2, S.H / 2, pl === 1 ? '#ffd27a' : '#9fe9ff', 70, 320); if (pl === 1) { tone(523, .3, 'triangle', .1); tone(784, .5, 'triangle', .1, 0, .15) }
    lastResult = { pl, time };
    setTimeout(() => { state = 'idle'; spawnDemo();
      S.finish(score, tt ? 'TIME TRIAL · ' + fmt(best) : pl === 1 ? 'VICTORY' : pl <= 3 ? 'PODIUM · ' + ord(pl) : 'FINISHED ' + ord(pl),
        '<b>' + esc(T.name) + '</b> · ' + fmt(time) + ' · best lap ' + fmt(best) + (daily || tt ? '' : ' · ' + '★'.repeat(stv) + '☆'.repeat(3 - stv) + (stv < 3 ? ' (3★: win under ' + fmt(par) + ')' : '')) + res + extra +
        '<br><span style="color:#ffd27a">' + COIN + '+' + total.toLocaleString() + '</span> <span style="color:#9894b8;font-size:12px">(' + eh + ')</span>') }, 1500)
  }

  /* ---------- frame ---------- */
  const tmp = new V3(), tmp2 = new V3(), tmpA = new V3(), camPos = new V3(0, 40, 80), camLook = new V3(), cOr = new THREE.Color(0xffb050), cPink = new THREE.Color(0xff4f8b), cW = new THREE.Color(), mB = new THREE.Matrix4(), dummy = new THREE.Object3D(), FR2 = { p: new V3(), t: new V3(), n: new V3(), b: new V3() };
  const LVC = [null, new THREE.Color(0x7fd8ff), new THREE.Color(0xffb347), new THREE.Color(0xd58cff)];
  function poseCar(c, viewW, dt) {
    const f = frameAt(c.sc, c.sc ? c.scs : c.s, FR2);
    /* a rival is a 4D body too: you see only its slice at your W */
    const kc = c.me ? 1 : kOf(c.w - viewW, CR);
    const hover = .78 + Math.sin(S.time * 6 + c.s) * .05 - (c.fall > 0 ? c.fall * c.fall * 30 : 0);
    c.mesh.position.copy(f.p).addScaledVector(f.n, c.d).addScaledVector(f.b, hover); c.mesh.visible = kc > .03; c.mesh.scale.setScalar(Math.max(.03, kc));
    const latV = c.me ? ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) : clamp(-(c.vd || 0) * .1, -1, 1);
    c.yaw += ((c.me ? -latV * .14 - c.drift * latV * .5 : -clamp((c.dPrev != null ? (c.d - c.dPrev) / Math.max(dt, 1e-3) : 0) * .03, -.2, .2)) - c.yaw) * Math.min(1, dt * 6); c.dPrev = c.d;
    c.roll += ((c.me ? latV * .16 + c.drift * latV * .06 : 0) - c.roll) * Math.min(1, dt * 6);
    mB.makeBasis(f.n, f.b, tmpA.copy(f.t).negate()); c.mesh.quaternion.setFromRotationMatrix(mB); c.mesh.rotateY(c.yaw); c.mesh.rotateZ(-c.roll);
    const ud = c.mesh.userData, boost = c.boost > 0 || c.nitroOn;
    ud.flames.forEach(fl => { const fw = boost ? 1.3 + (c.nitroOn ? .4 : 0) : .7; fl.scale.set(fw, .25 + c.v / 110 + (boost ? 1.2 : 0) + Math.random() * .25, fw); fl.material.opacity = boost ? .95 : .55; fl.material.color.set(c.nitroOn ? 0x8fd8ff : boost ? 0xffb040 : 0xff7a40) });
    ud.under.material.opacity = .32 + .2 * Math.sin(S.time * 12); if (!c.me) ud.under.material.color.copy(wColor((c.w - viewW) * 2.5, cW)).multiplyScalar(1.2);
    ud.tl.material.color.set(c.me && keys.br ? 0xff5060 : 0xb01828); ud.beam.visible = !!TT.night && kc > .3;
    if (c.v > 10 && c.fall === 0 && kc > .3) {
      tmp2.copy(c.mesh.position).addScaledVector(f.t, -2.8);
      if (boost) emit(spark, tmp2, c.nitroOn ? LVC[1] : cOr, 2, .5, -f.t.x * 8, 0, -f.t.z * 8);
      if (c.me && c.drift > .3) { const lv = c.charge > 2 ? 3 : c.charge > 1.1 ? 2 : c.charge > .45 ? 1 : 0; if (lv) emit(spark, tmp2, LVC[lv], 3, 1.4, 0, 1, 0); if (!TT.neon && Math.random() < .7) emit(dust, tmp2, cW.set(TT.g ? TT.g[0] : 0xffffff).lerp(new THREE.Color(0xffffff), .3), 1, 1.5, 0, 1.5, 0) }
      if (!TT.neon && (T.theme === 'dunes' || T.theme === 'fort') && c.v > 40 && Math.random() < .3) emit(dust, tmp2, cW.set(TT.g[0]), 1, 2, 0, 1, 0);
    }
  }
  function frame(dt) {
    const { cx, W, H } = S; cx.clearRect(0, 0, W, H);
    if (!T) { buildTrack(ti); spawnDemo() }
    const M = P.length;
    if (state === 'count') { cd -= dt; const n = Math.ceil(cd - .6); if (n !== frame.lastN && n >= 0) { frame.lastN = n; if (n > 0) tone(440, .15, 'square', .06); else tone(880, .35, 'square', .08) } if (cd <= .6) { state = 'race'; frame.lastN = null; if (tut) say('', 0) } }
    const racing = state === 'race' || state === 'done';
    if (racing) {
      if (state === 'race') raceT += dt;
      for (const c of [me, ...rivals]) { if (c.me && state === 'done') { c.v *= 1 - dt * .8; if (c.sc) { c.scs = Math.min(c.sc.len - .01, c.scs + c.v * dt) } else c.s = (c.s + c.v * dt) % M } else stepCar(c, dt) }
      const all = [me, ...rivals];
      for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
        const A = all[a], B = all[b]; if ((A.sc || null) !== (B.sc || null)) continue; const sa = A.sc ? A.scs : A.s, sb = B.sc ? B.scs : B.s, ds = Math.abs(sa - sb);
        if ((ds < 4 || (!A.sc && ds > M - 4)) && Math.abs(A.d - B.d) < 2.4) {
          if (Math.abs(A.w - B.w) < TOL) { const pd = (A.d > B.d ? 1 : -1) * 3 * dt * 10; A.d += pd * .5; B.d -= pd * .5; if (A.me || B.me) { S.shake(5); noise(.08, .05, 900, 200); emit(spark, A.mesh.position, cOr, 6, 1) } }
          else if ((A.me || B.me) && state === 'race') { const o = A.me ? B : A; if (me.phaseCD <= 0 && kOf(o.w - me.w, CR * 3) > 0) { me.phaseCD = 1.5; run.phases++; me.nitro = Math.min(1, me.nitro + .12); say('PHASE PASS · ' + o.name + ' is at another W', 1.1, '#d9a8ff'); tone(500, .25, 'sine', .06, 1500); if (run.phases >= 5) S.ach('phase5') } }
        }
      }
      /* slipstream: right behind a rival at the same W */
      if (state === 'race') { let sl = false; for (const r of rivals) { if ((r.sc || null) !== (me.sc || null)) continue; const ds = (r.sc ? r.scs - me.scs : (r.s - me.s + M) % M); if (ds > 4 && ds < 24 && Math.abs(r.d - me.d) < 2.3 && Math.abs(r.w - me.w) < TOL) sl = true } slipT = sl ? slipT + dt : 0; me.slip = slipT > .6; if (slipT > .6 && slipT - dt <= .6) say('SLIPSTREAM', .7, '#cfe6ff') }
      for (const r of rivals) if (r.lap >= LAPS && r.finishedAt == null) r.finishedAt = raceT;
      if (raceMode === 'tt' && state === 'race') { recT += dt; while (recT >= .1) { recT -= .1; const p = me.mesh.position; ghostRec.push(+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +me.w.toFixed(3)) } }
      if (tut && state === 'race') tutorial(dt);
    } else if (state === 'idle') { for (const c of rivals) stepCar(c, dt); for (let a = 0; a < rivals.length; a++) for (let b = a + 1; b < rivals.length; b++) { const A = rivals[a], B = rivals[b]; if (!A.sc && !B.sc && Math.abs(A.s - B.s) < 4 && Math.abs(A.d - B.d) < 2.4 && Math.abs(A.w - B.w) < TOL) { A.d += A.d > B.d ? .1 : -.1; B.d += A.d > B.d ? -.1 : .1 } } }
    const focus = me || rivals[camT] || null, viewW = focus ? focus.w : 0;
    /* shaders and 4D things follow your W */
    for (const m of roadMats) { m.uniforms.uW.value = viewW; if (focus) { m.uniforms.uCarP.value.copy(focus.mesh.position); frameAt(focus.sc, focus.sc ? focus.scs : focus.s, FR); m.uniforms.uCarF.value.copy(FR.t) } }
    for (const it of items) {
      const k = kOf(it.w - viewW, it.r);
      if (it.kind === 'gate') { it.pop += (1 - it.pop) * Math.min(1, dt * 4); it.obj.visible = k > .02; it.obj.scale.setScalar(Math.max(.02, k) * it.pop); it.obj.rotateZ(dt * .8); it.obj.material.color.copy(wColor((it.w - viewW) * 1.5, cW)).multiplyScalar(it.hit ? .4 : 1.6) }
      else if (it.kind === 'rock') { it.obj.visible = k > .02; it.obj.scale.setScalar(RB * Math.max(.02, k)) }
      else if (it.kind === 'wall') { it.obj.visible = k > .02; it.obj.scale.set(1, Math.max(.02, k), 1); it.obj.material.color.copy(wColor((it.w - viewW) * 4, cW)).lerp(cPink, .5); it.obj.material.opacity = .25 + .35 * k }
      else { it.obj.visible = k > .02; it.obj.scale.setScalar(Math.max(.02, k)); if (it.kind === 'pad') it.obj.children.forEach((m, q) => m.material.color.setHSL(it.side === 2 ? .78 : it.side > 0 ? .1 : .53, 1, .45 + .25 * Math.max(0, Math.sin(S.time * 10 - q * 2)))) }
    }
    const inst = (mesh, list, r, sc0) => { list.forEach((c, n) => { const k = c.taken ? 0 : kOf(c.w - viewW, r); dummy.position.copy(c.base); dummy.quaternion.copy(c.q); dummy.rotateY(S.time * 3 + n); dummy.scale.setScalar(Math.max(1e-3, k) * sc0); dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix) }); mesh.instanceMatrix.needsUpdate = true };
    if (coinMesh) inst(coinMesh, coinL, .15, 1); if (cellMesh) inst(cellMesh, cellL, .18, 1);
    for (const a of arches) if (a.lastW == null || Math.abs(a.lastW - viewW) > .006) { a.lastW = viewW; a.update(viewW, st.res) }
    for (const c of [me, ...rivals]) if (c) poseCar(c, viewW, dt);
    /* the ghost of your best lap: recorded with its own W, so you see it as a slice too */
    if (ghost) { const gb = ghostBest, lt = raceT - lapStart, n = gb ? gb.d.length / 4 : 0, q = lt / .1, j = Math.floor(q); if (gb && state === 'race' && j < n - 2) { const f = q - j, d = gb.d, o = j * 4, o2 = o + 4; const gw = d[o + 3] + (d[o2 + 3] - d[o + 3]) * f, kc = kOf(gw - viewW, CR); ghost.mesh.position.set(d[o] + (d[o2] - d[o]) * f, d[o + 1] + (d[o2 + 1] - d[o + 1]) * f, d[o + 2] + (d[o2 + 2] - d[o + 2]) * f); tmp.set(d[o2 + 4] ?? d[o2], d[o2 + 5] ?? d[o2 + 1], d[o2 + 6] ?? d[o2 + 2]); tmp.sub(ghost.mesh.position).negate().add(ghost.mesh.position); ghost.mesh.lookAt(tmp); ghost.mesh.visible = kc > .03; ghost.mesh.scale.setScalar(Math.max(.03, kc)) } else ghost.mesh.visible = false }
    stepPts(spark, dt, 1.8, .965); stepPts(dust, dt, .9, 1);
    if (beacon) beacon.material.color.setHSL(.13, 1, .6 + .4 * Math.max(0, Math.sin(S.time * 2.5)));
    if (lampHeads) lampHeads.material.color.set(TT.night ? 0xffd890 : 0x8a8a80);
    /* camera */
    if (garOpen && showCar) { const a = S.time * .3, i = 30, sp = showCar.position; /* orbit along the road (an ellipse that stays over the tarmac), and aim right of the car so it sits left of the garage panel */ camPos.copy(sp).addScaledVector(TN[i], Math.cos(a) * 17).addScaledVector(NN[i], Math.sin(a) * 6.5).addScaledVector(BN[i], 4.2); camLook.copy(sp).addScaledVector(BN[i], .4); tmp2.copy(camLook).sub(camPos).normalize(); tmp.crossVectors(tmp2, BN[i]).normalize(); if (S.W > 700) camLook.addScaledVector(tmp, camPos.distanceTo(sp) * .3); camera.fov = 45; camera.updateProjectionMatrix() }
    else if (me && state !== 'idle') {
      const f = frameAt(me.sc, me.sc ? me.scs : me.s, FR), boost = me.boost > 0 || me.nitroOn;
      const cm = [[-9.5 - me.v * .025, 3.3, 8, 1], [-15 - me.v * .03, 5.5, 10, 1.5], [-2.2, 1.35, 20, 1.1]][camMode];
      const want = tmp.copy(me.mesh.position).addScaledVector(f.t, cm[0]).addScaledVector(f.b, cm[1]).addScaledVector(f.n, -me.vd * .04 * (camMode < 2 ? 1 : 0));
      camPos.lerp(want, Math.min(1, dt * (camMode === 2 ? 30 : 7)));
      camLook.lerp(tmp2.copy(me.mesh.position).addScaledVector(f.t, cm[2]).addScaledVector(f.b, cm[3]), Math.min(1, dt * (camMode === 2 ? 30 : 10)));
      camera.fov += ((64 + me.v * .2 + (boost ? 12 : 0) + (me.slip ? 3 : 0)) - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
      if (boost && state === 'race') shakeT = Math.max(shakeT, .03);
    } else if (focus) {
      camSwitch += dt; if (camSwitch > 7) { camSwitch = 0; camT = (camT + 1) % rivals.length; camShot = (camShot + 1) % 4 }
      const c = rivals[camT], f = frameAt(c.sc, c.sc ? c.scs : c.s, FR), sh = [[-11, 4, 0], [2, 2.2, 9], [-24, 14, 6], [14, 2, -5]][camShot];
      camPos.lerp(tmp.copy(c.mesh.position).addScaledVector(f.t, sh[0]).addScaledVector(f.b, sh[1]).addScaledVector(f.n, sh[2]), Math.min(1, dt * 2.5)); camLook.lerp(tmp2.copy(c.mesh.position).addScaledVector(f.t, 4), Math.min(1, dt * 5)); camera.fov += (60 - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix()
    }
    camera.position.copy(camPos); if (shakeT > 0) { shakeT -= dt; camera.position.x += (Math.random() - .5) * .3; camera.position.y += (Math.random() - .5) * .3 } camera.lookAt(camLook);
    if (me && state !== 'idle' && !garOpen) camera.rotateZ(-me.roll * .3);
    skyDome.position.copy(camera.position);
    /* weather follows the camera */
    if (weather) { const a = weather.a, cp = camera.position; weather.seed.forEach((q, k) => { if (weather.kind === 'rain') { q[1] -= dt * 38; if (q[1] < -5) { q[1] = 35; q[0] = Math.random() * 80 - 40; q[2] = Math.random() * 80 - 40 } a.set([cp.x + q[0], cp.y + q[1], cp.z + q[2], cp.x + q[0] + .3, cp.y + q[1] + 1.4, cp.z + q[2]], k * 6) } else { q[0] += dt * 9; q[1] += Math.sin(S.time + k) * dt; if (q[0] > 45) q[0] = -45; a.set([cp.x + q[0], cp.y - 3 + q[1], cp.z + q[2]], k * 3) } }); weather.g.attributes.position.needsUpdate = true }
    /* speed lines */
    const sp = me && state !== 'idle' ? me.v : 0, boostOn = me && (me.boost > 0 || me.nitroOn); speedLines.material.opacity = clamp((sp - 35) / 40, 0, .5) + (boostOn ? .3 : 0); speedLines.material.color.set(me && me.nitroOn ? 0x9fe9ff : boostOn ? 0xffd27a : 0xffffff);
    slSeed.forEach((q, k) => { q[2] += sp * dt * 1.6; if (q[2] > 2) { q[2] = -60 - Math.random() * 10 } const len = 1 + sp * .07; slPos[k * 6] = q[0]; slPos[k * 6 + 1] = q[1]; slPos[k * 6 + 2] = q[2]; slPos[k * 6 + 3] = q[0]; slPos[k * 6 + 4] = q[1]; slPos[k * 6 + 5] = q[2] - len }); slGeo.attributes.position.needsUpdate = true;
    if (TT.neon) neb.stars.rotation.y += dt * .004;
    st.bloom.strength = TT.bloom[0] + (boostOn ? .25 : 0);
    st.render();
    audio(sp, state === 'race' && S.visible() && !S.paused, me && me.drift > .3, boostOn, ME.vmax);
    hud(dt, viewW);
  }

  /* ---------- the first race teaches the game ---------- */
  const TUT = [
    [t => t ? (autoGas ? 'Auto-gas drives for you. BRAKE slows you down' : 'Hold GAS to drive') : 'Hold W or ↑ to drive' + (autoGas ? ' (auto-gas is on)' : ''), 'gas'],
    [t => t ? 'Steer with the ◀ ▶ buttons' : 'Steer with A and D, or ← and →', 'steer'],
    [t => 'Your car lives in 4D. The white dot on the W ruler (right) is the road\'s W. Keep your bar on it with ' + (t ? 'W+ and W−' : 'Q and E'), 'track'],
    [t => 'A gold ghost road is ahead, at +W. Hold ' + (t ? 'W+' : 'E') + ' to rise into it: it has boost pads', 'branch'],
    [t => 'W-GATE ahead: a 4D ring, wide only at its own W. Move to its pale-gold mark on the ruler', 'gate'],
    [t => (t ? 'Hold DRIFT' : 'Hold Shift') + ' while you turn to drift. Let go for a boost (blue, orange, purple)', 'drift'],
    [t => (t ? 'NITRO' : 'Space') + ' fires nitro. Fill it with drifts, gates, cells and phase passes', 'nitro']];
  function tutorial(dt) {
    const s = tut, M = P.length, i = Math.floor(me.s) % M; s.t += dt;
    const step = TUT[s.step]; if (!step) return;
    const k = step[1];
    if (k === 'gas' && me.v > 25) s.ok = 1;
    if (k === 'steer' && (keys.l || keys.r || s.t > 9)) s.ok += dt * 1.5;
    if (k === 'track') { const r = roadAt(me); if (r && Math.abs(me.w - r.w) < .12 && s.t > 3) s.ok += dt * .5 }
    if (k === 'branch') { const z = zones.find(z => z.side > 0); if (z && me.road === 'branch') s.ok = 1; if (z && i > z.f1 * M) s.ok = 1 }
    if (k === 'gate' && s.t > 14) s.ok = 1;
    if (k === 'drift' && s.t > 25) s.ok = 1;
    if (k === 'nitro' && (me.nitroOn || s.t > 14)) s.ok = 1;
    if (s.ok >= 1) { s.step++; s.t = 0; s.ok = 0; S.sfx('pick'); if (s.step >= TUT.length) { tut.doneAt = raceT } }
  }

  /* ---------- the overlay: W ruler, speed, nitro, minimap, names, messages ---------- */
  const PJ = new V3();
  function hud(dt, viewW) {
    const { cx, W, H } = S, M = P.length, small = W < 640, tch = touchOn(), card = !!(me && tut && state === 'race' && TUT[tut.step]), cardY = small ? 8 : H * .12 - 4, cardW = small ? W - 76 : Math.min(W - 40, 560), cardX = small ? 10 : W / 2 - cardW / 2, cardH = small ? 58 : 50, tOff = card && small ? cardH + 6 : 0;
    if (flash > 0) { flash -= dt; cx.globalAlpha = clamp(flash, 0, .35); cx.fillStyle = flashCol; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1 }
    if (me && (me.boost > 0 || me.nitroOn) && state === 'race') { const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, me.nitroOn ? 'rgba(80,200,255,.28)' : 'rgba(255,170,60,.22)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H) }
    if (me && state !== 'idle' && !garOpen) {
      const i = Math.floor(me.s) % M, z = me.sc ? null : zoneAt(i), sl = me.sc ? null : laneAt(i), marks = [{ w: me.sc ? me.sc.ws[clamp(Math.floor(me.scs), 0, me.sc.len)] : WM[i], color: me.sc ? '#c77dff' : '#ffffff', r: 4 }];
      if (z) marks.push({ w: branchW(i, z), color: z.side > 0 ? '#ffb347' : '#4fd8ff', r: 4 });
      if (sl) marks.push({ w: WM[i] + sl.off, color: '#c77dff', r: 4 });
      const nsc = !me.sc && shorts.find(s => ((s.i0 - i + M) % M) < 220); if (nsc && !sl) marks.push({ w: WM[(nsc.i0 + 20) % M] + nsc.off, color: '#c77dff', r: 3, alpha: .6 });
      for (const it of items) { if ((it.path || null) !== (me.sc || null)) continue; const ah = me.sc ? it.i - me.scs : (it.i - i + M) % M; if (ah < 0 || ah > (it.kind === 'gate' ? 260 : 160)) continue; if (it.kind === 'gate' && !it.hit) marks.push({ w: it.w, color: '#fff2c4', r: 5, alpha: .9 }); if (it.kind === 'rock') marks.push({ w: it.w, color: '#ff3a8a', r: 4, alpha: .9 }); if (it.kind === 'wall') marks.push({ w: it.w, color: '#ff4f8b', r: 6, alpha: .7 }) }
      for (const c of cellL) if (!c.taken && (c.path || null) === (me.sc || null)) { const ah = me.sc ? c.i - me.scs : (c.i - i + M) % M; if (ah > 0 && ah < 140) marks.push({ w: c.w, color: '#7ff3ff', r: 3, alpha: .9 }) }
      const rh = Math.min(260, H - (tch ? 330 : 250)); drawWRuler(cx, W - 34, tch ? 70 : 110, Math.max(120, rh), me.w, marks, 2);
      const r = roadAt(me); if (!r && me.fall === 0) { const tw = tgtW(me); cx.globalAlpha = .6 + .4 * Math.sin(S.time * 20); txt(cx, Math.abs(tw - me.w) < WR ? '⚠ THE ROAD IS NARROW AT YOUR W · steer in, or press ' + (tw > me.w ? 'E' : 'Q') : '⚠ OFF THE ROAD IN W · press ' + (tw > me.w ? 'E ▲' : 'Q ▼'), W / 2, H * .3, '900 ' + (small ? 15 : 20) + 'px ' + FONT, '#ff7aa8'); cx.globalAlpha = 1 }
      else if (r && sl && r.kind === 'lane' && i >= sl.b) { cx.globalAlpha = .6 + .4 * Math.sin(S.time * 12); txt(cx, 'The shortcut ends · back to the road with ' + (sl.off > 0 ? 'Q ▼' : 'E ▲'), W / 2, H * .3, '800 ' + (small ? 14 : 18) + 'px ' + FONT, '#d9a8ff'); cx.globalAlpha = 1 }
      else if (nsc && !sl && state === 'race' && !tut) { const ah = (nsc.i0 - i + M) % M; if (ah < 160) { cx.globalAlpha = .85; txt(cx, '◆ W-SHORTCUT ahead at ' + (nsc.off > 0 ? '+W · hold E' : '−W · hold Q'), W / 2, H * .3, '800 ' + (small ? 13 : 16) + 'px ' + FONT, '#d9a8ff'); cx.globalAlpha = 1 } }
      /* names over the rivals, and where they are in W */
      const plates = []; for (const c of rivals) { PJ.copy(c.mesh.position); PJ.y += 2.4; const dist = PJ.distanceTo(camera.position); if (dist > 150) continue; PJ.project(camera); if (PJ.z > 1 || Math.abs(PJ.x) > 1.1 || Math.abs(PJ.y) > 1.1) continue; plates.push({ c, dist, x: (PJ.x + 1) / 2 * W, y: (1 - PJ.y) / 2 * H }) }
      plates.sort((a, b) => a.dist - b.dist); const taken = [];
      for (const { c, dist, x, y } of plates) {
        if (taken.some(t => Math.abs(t[0] - x) < 70 && Math.abs(t[1] - y) < 18)) continue; taken.push([x, y]);
        const dw = c.w - me.w, vis = kOf(dw, CR) > .03, a = clamp(1.4 - dist / 110, .25, 1);
        cx.globalAlpha = a; const label = c.name + (Math.abs(dw) > .04 ? '  ' + (dw > 0 ? '+' : '') + dw.toFixed(2) + 'W' : ''), wcol = dw > .04 ? '#ffc56a' : dw < -.04 ? '#7fe0ff' : '#ffffff';
        cx.font = '800 11px ' + FONT; const tw = cx.measureText(label).width + 14; cx.fillStyle = vis ? 'rgba(10,8,22,.7)' : 'rgba(10,8,22,.35)'; cx.beginPath(); cx.roundRect(x - tw / 2, y - 9, tw, 18, 9); cx.fill(); if (!vis) { cx.setLineDash([3, 3]); cx.strokeStyle = wcol; cx.stroke(); cx.setLineDash([]) }
        txt(cx, label, x, y, '800 11px ' + FONT, vis ? wcol : 'rgba(255,255,255,.6)'); cx.globalAlpha = 1
      }
      /* speed, nitro, drift */
      const sx = tch ? (small ? cardX + cardW / 2 : W / 2) : W - 92, sy = tch ? (small ? 26 + tOff : H - 50) : H - 74, R0 = tch ? 34 : 52;
      if (!tch) { cx.lineWidth = 8; cx.strokeStyle = 'rgba(255,255,255,.12)'; cx.beginPath(); cx.arc(sx, sy, R0, Math.PI * .8, Math.PI * 2.2); cx.stroke(); const fr = clamp(me.v / 90, 0, 1), gr = cx.createLinearGradient(sx - R0, 0, sx + R0, 0); gr.addColorStop(0, '#39e6ff'); gr.addColorStop(1, me.boost > 0 || me.nitroOn ? '#ffd27a' : '#ff4fd8'); cx.strokeStyle = gr; cx.beginPath(); cx.arc(sx, sy, R0, Math.PI * .8, Math.PI * (.8 + 1.4 * fr)); cx.stroke() }
      txt(cx, Math.round(me.v * 3.6), sx, sy - 4, '900 ' + (tch ? 22 : 26) + 'px ' + FONT, '#fff'); txt(cx, 'km/h', sx, sy + 15, '600 10px ' + FONT, '#d8d4f0');
      const nb = tch ? 96 : 110, nx = sx - nb / 2, ny = sy + (tch ? 26 : 34); cx.fillStyle = 'rgba(8,6,20,.6)'; cx.fillRect(nx - 2, ny - 2, nb + 4, 10); const ng = cx.createLinearGradient(nx, 0, nx + nb, 0); ng.addColorStop(0, '#39e6ff'); ng.addColorStop(1, '#b6f6ff'); cx.fillStyle = me.nitroOn ? '#ffffff' : ng; cx.fillRect(nx, ny, nb * me.nitro, 6); txt(cx, 'NITRO', nx - 24, ny + 3, '800 9px ' + FONT, '#9fe9ff');
      if (me.charge > .1) { const lv = me.charge > 2 ? 3 : me.charge > 1.1 ? 2 : me.charge > .45 ? 1 : 0; cx.fillStyle = lv ? '#' + LVC[lv].getHexString() : 'rgba(255,255,255,.5)'; cx.fillRect(sx - 40, sy - R0 - 14, 80 * clamp(me.charge / 2, 0, 1), 5) }
      /* the big position number */
      if (raceMode !== 'tt' && state === 'race') { const pl = place(); txt(cx, ord(pl), 16, (small ? 72 : 82) - (tch ? 34 : 0) + tOff, '900 ' + (small ? 26 : 34) + 'px ' + FONT, pl === 1 ? '#ffd27a' : '#ffffff', 'left'); txt(cx, '/ 6', 16 + (small ? 50 : 64), (small ? 76 : 86) - (tch ? 34 : 0) + tOff, '700 13px ' + FONT, 'rgba(255,255,255,.6)', 'left') }
      if (raceMode === 'tt' && ghostBest) txt(cx, '👻 ghost ' + fmt(ghostBest.t), 16, small ? 74 : 84, '800 14px ' + FONT, '#bfe8ff', 'left');
      if (me.slip && state === 'race') txt(cx, 'SLIPSTREAM', W / 2, H * .36, '800 13px ' + FONT, 'rgba(207,230,255,.8)');
      /* minimap */
      if (minimap) {
        const ms = tch ? 92 : small ? 100 : 130, mx = tch ? 14 : 18, my = tch ? (small ? 66 : 80) + tOff : H - ms - 18;
        cx.fillStyle = 'rgba(8,6,20,.6)'; cx.beginPath(); cx.roundRect(mx - 8, my - 8, ms + 16, ms + 16, 12); cx.fill();
        const mp = (x, z) => [mx + (x - minimap.mnx) * minimap.sc * ms, my + (z - minimap.mnz) * minimap.sc * ms];
        cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 2; cx.beginPath(); for (let k = 0; k < M; k += 8) { const [x, y] = mp(P[k].x, P[k].z); k ? cx.lineTo(x, y) : cx.moveTo(x, y) } cx.closePath(); cx.stroke();
        for (const z of zones) { cx.strokeStyle = z.side > 0 ? '#ffb347' : '#4fd8ff'; cx.lineWidth = 3; cx.beginPath(); for (let k = Math.floor(z.f0 * M); k < z.f1 * M; k += 6) { const [x, y] = mp(P[k].x, P[k].z); k === Math.floor(z.f0 * M) ? cx.moveTo(x, y) : cx.lineTo(x, y) } cx.stroke() }
        for (const s of shorts) { cx.strokeStyle = '#c77dff'; cx.lineWidth = 2; cx.setLineDash([4, 3]); cx.beginPath(); for (let j = 0; j <= s.len; j += 6) { const [x, y] = mp(s.pts[j].x, s.pts[j].z); j ? cx.lineTo(x, y) : cx.moveTo(x, y) } cx.stroke(); cx.setLineDash([]) }
        { const [x, y] = mp(P[0].x, P[0].z); cx.fillStyle = '#fff'; cx.fillRect(x - 3, y - 3, 6, 6) }
        for (const c of [...rivals, me]) { const [x, y] = mp(c.mesh.position.x, c.mesh.position.z); cx.fillStyle = c.me ? '#fff' : hexs(c.mesh.userData.col); cx.beginPath(); cx.arc(x, y, c.me ? 5 : 3.5, 0, 7); cx.fill(); if (c.me) { cx.strokeStyle = '#000'; cx.lineWidth = 1.5; cx.stroke() } }
      }
      /* tutorial card */
      if (card) { const t = TUT[tut.step][0](touchDev), mx2 = cardX + cardW / 2; cx.fillStyle = 'rgba(10,8,24,.84)'; cx.beginPath(); cx.roundRect(cardX, cardY, cardW, cardH, 12); cx.fill(); cx.strokeStyle = '#ffd27a'; cx.lineWidth = 1.5; cx.stroke(); txt(cx, 'LESSON ' + (tut.step + 1) + '/' + TUT.length, mx2, cardY + 12, '800 10px ' + FONT, '#ffd27a'); wrapTxt(cx, t, mx2, cardY + (small ? 28 : 31), cardW - 20, '700 ' + (small ? 12 : 14) + 'px ' + FONT, '#fff') }
    }
    if (state === 'count') { const n = Math.ceil(cd - .6); txt(cx, n > 0 ? String(n) : 'GO!', W / 2, H * .4, '900 ' + (90 + 30 * (cd % 1)) + 'px ' + FONT, n > 0 ? '#fff' : '#ffd27a'); if (raceMode === 'cup' && champ) txt(cx, CUPS[champ.c].name + ' · race ' + (champ.r + 1) + '/' + CUPS[champ.c].tracks.length, W / 2, H * .55, '800 16px ' + FONT, '#ffd27a'); txt(cx, T.name + (TT.ar ? ' · ' + TT.ar : ''), W / 2, H * .6, '800 18px ' + FONT, '#fff') }
    if (msgT > 0 && msg) { msgT -= dt; cx.globalAlpha = clamp(msgT * 2, 0, 1); txt(cx, msg, W / 2, card ? cardY + cardH + (tch ? 70 : 24) : H * .22, '900 ' + (small ? 18 : 26) + 'px ' + FONT, msgCol); cx.globalAlpha = 1 }
    if (state === 'idle' && !garOpen) { const c = rivals[camT]; if (c) txt(cx, T.name + (TT.ar ? ' · ' + TT.ar : '') + ' — ' + (c.r ? c.r.full || c.r.n : ''), W / 2, H - 22, '800 14px ' + FONT, 'rgba(255,255,255,.8)') }
    tl.style.display = touchOn() ? 'block' : 'none';
    S.hud(state === 'idle' || !me ? [['TRACK', curIdx >= 0 ? (curIdx + 1) + '/8' : 'daily'], ['STARS', starTotal() + '/24'], ['COINS', coins.toLocaleString()], ['CAR', CARS[ci].name]] :
      [['LAP', Math.min(LAPS, me.lap + 1) + '/' + LAPS], ['TIME', fmt(raceT)], ['LAST', lapTimes.length ? fmt(lapTimes[lapTimes.length - 1]) : '—'], ['BEST', curIdx >= 0 && bestLaps[curIdx] ? fmt(bestLaps[curIdx]) : '—'], ['YOUR W', (me.w >= 0 ? '+' : '') + me.w.toFixed(2)]])
  }
  function wrapTxt(cx, s, x, y, mw, font, col) { cx.font = font; const words = s.split(' '), lines = []; let l = ''; for (const w of words) { const t = l ? l + ' ' + w : w; if (cx.measureText(t).width > mw && l) { lines.push(l); l = w } else l = t } lines.push(l); const lh = 15; lines.slice(0, 3).forEach((ln, k) => txt(cx, ln, x, y + (k - (Math.min(3, lines.length) - 1) / 2) * lh, font, col)) }

  root.xgDebug = () => ({ state, camD: showCar ? +camera.position.distanceTo(showCar.position).toFixed(2) : null, fov: camera.fov, mode: raceMode, track: T && T.name, w: me ? +me.w.toFixed(3) : null, v: me ? +me.v.toFixed(2) : null, s: me ? +me.s.toFixed(1) : null, sc: me ? !!me.sc : null, road: me ? (roadAt(me) || {}).kind || 'none' : null, lap: me ? me.lap : null, place: me && rivals.length ? place() : null, nitro: me ? +me.nitro.toFixed(2) : null, coins, items: items.length, shorts: shorts.length, coinsOnRoad: coinL.length, cells: cellL.length, rivals: rivals.map(r => ({ n: r.name, w: +r.w.toFixed(2), s: Math.round(r.s), sc: !!r.sc, vis: r.mesh.visible })), tut: tut ? tut.step : null, calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
    _set: (o) => { if (!me) return; Object.assign(me, o) }, _go: (t) => { ti = t; buildTrack(ti); spawnDemo() } });
  buildTrack(ti); spawnDemo(); S.menu()
}

X.register('rally', rally, ['rally', 'hyperdrift-rally', 'Hyperdrift Rally', 'pro', '🏎️', 'Hover racing across Oman through four dimensions: ghost roads, W-shortcuts, rivals, cups and a garage.', 6, 'action']);
