import * as THREE from 'three';
import { isTouchPlay } from '../core/touchControls.js';

// SkyForge visual pipeline (2026-10-31): physical sky + matching haze, sky reflections (PMREM),
// soft sun shadows that follow the aircraft, procedural surface detail (farmland, asphalt, concrete),
// animated sea normals, aircraft paint/panel detail, quality tiers (Low / Medium / High + bloom / Ultra + film finish).
// Add-ons come from the official three.js examples of the same pinned version (0.160.0).
// No cloud layers on purpose: the user wants clear, unobstructed views.

export const gfx = { aniso: 8, terrainRing: 3, quality: null };

// Graphics step 5 (13-Dec-2026): airframes with two bodies (old simple one for Low, smoother metal one for Medium and up).
// registerDetail(simple, smooth): the pair is switched now and on every quality change. gfx.quality null = not set yet.
const detailPairs = new Map();
function applyDetail(simple, smooth) { const hi = gfx.quality !== 'low'; simple.visible = !hi; smooth.visible = hi; }
export function registerDetail(simple, smooth) { detailPairs.set(simple, smooth); applyDetail(simple, smooth); }
export function unregisterDetail(simple) { detailPairs.delete(simple); } // filled from the renderer; read by modules that make textures (terrainRing: src/world/terrain.js)

// Graphics step 2 (12-Dec-2026, user: "a sun that slowly moves, sunset colours, stronger horizon haze"; clouds: "keep sky clear").
// A clock runs at CLOCK_SPEED x real time from the chosen time of day and stops at dusk (no night). The sun rises in the
// east (+x), stands in the south (+z) at noon (Bengaluru, 13 N) and sets in the west (-x); every colour is blended
// between the key times below. The old fixed sun stood in the east-south-east at every time of day.
const CLOCK_SPEED = 20;           // 1 real minute = 20 minutes of sun movement
const CLOCK_END = 18.3;           // stops at dusk
const TOD_HOUR = { morning: 8.5, noon: 12.5, golden: 17.0, dusk: 18.3 };
// compass bearing of the sun (0 = N, 90 = E, 180 = S, 270 = W). World axes (src/environment/phase6/geo.js): north = -x,
// east = -z. Fixed 13-Dec-2026 (step 4): step 2 had the axes swapped, so the sun rose in the south and set in the north.
const sunBearingAt = (h) => THREE.MathUtils.degToRad(180 + (h - 12.5) * 15);

const TIMES = {
  noon:    { elev: 62,  sun: 0xfff4e6, sunI: 2.6, hemi: 0.35, exposure: 0.62, fog: 0xa9c4d8, sky: 0.4,  sat: 2.2 },
  morning: { elev: 26,  sun: 0xffe2bf, sunI: 2.2, hemi: 0.32, exposure: 0.68, fog: 0xb9c9d6, sky: 0.42, sat: 2.0 },
  golden:  { elev: 7,   sun: 0xffb070, sunI: 2.0, hemi: 0.34, exposure: 0.95, fog: 0xd8b99a, sky: 0.5,  sat: 1.5 },
  dusk:    { elev: 0.8, sun: 0xff7a40, sunI: 0.6, hemi: 0.22, exposure: 1.1, fog: 0x6f6a78, sky: 0.7,  sat: 1.3 }
};
// key times of the moving sun (hour of day). glow = warm sun glow on the horizon (sunrise / sunset), lift = how much
// of the Clear Sky's pale-blue haze applies (day only)
const SUN_KEYS = [
  { h: 6.6,  elev: 1.5, sun: 0xff9a55, sunI: 0.9, hemi: 0.24, exposure: 1.0,  fog: 0xc9a28e, sky: 0.6,  sat: 1.4, glow: 0.55, lift: 0 },
  { h: 8.5,  ...TIMES.morning, glow: 0.12, lift: 1 },
  { h: 12.5, ...TIMES.noon, glow: 0, lift: 1 },
  { h: 15.2, elev: 35,  sun: 0xfff0dc, sunI: 2.4, hemi: 0.34, exposure: 0.65, fog: 0xb0c6d6, sky: 0.42, sat: 2.1, glow: 0.04, lift: 1 },
  { h: 17.0, ...TIMES.golden, glow: 0.3, lift: 0 },
  { h: 17.8, elev: 2.6, sun: 0xff8a3c, sunI: 1.25, hemi: 0.27, exposure: 1.05, fog: 0xcf8e6c, sky: 0.6, sat: 1.45, glow: 0.7, lift: 0 },
  { h: 18.3, ...TIMES.dusk, glow: 0.45, lift: 0 }
];
const _ca = new THREE.Color(), _cb = new THREE.Color();
// the blended look at hour h
function lookAt(h) {
  h = THREE.MathUtils.clamp(h, SUN_KEYS[0].h, SUN_KEYS[SUN_KEYS.length - 1].h);
  let i = 0;
  while (i < SUN_KEYS.length - 2 && h > SUN_KEYS[i + 1].h) i++;
  const a = SUN_KEYS[i], b = SUN_KEYS[i + 1], f = (h - a.h) / (b.h - a.h);
  const n = (k) => a[k] + (b[k] - a[k]) * f;
  const c = (k) => _ca.setHex(a[k]).lerp(_cb.setHex(b[k]), f).getHex();
  return { elev: n('elev'), sun: c('sun'), sunI: n('sunI'), hemi: n('hemi'), exposure: n('exposure'), fog: c('fog'), sky: n('sky'),
    sat: n('sat'), glow: n('glow'), lift: n('lift'), dusk: THREE.MathUtils.smoothstep(h, 17.7, 18.3) };
}

// Existing weather presets (the user's own); none of them adds clouds
const WEATHER = {
  // Clear Sky (27-Nov-2026): was 0.00003 (half faded by ~28 km). Now ~10 % at 20 km, ~34 % at 40 km; the terrain edge
  // (72 km+ away) stays ~3/4 faded. Desktop High streams more ground and uses fogDensityHigh (edge 96 km+).
  // hazeLift lightens the noon / morning haze toward a clean pale blue (golden hour and dusk keep their colour).
  clear:     { fogDensity: 0.000016, fogDensityHigh: 0.000013, hazeLift: 0.35, sunK: 1.0,  turbidity: 2.0,  rayleigh: 2.0, mie: 0.003, overcast: 0.0,  fogTint: null },
  crosswind: { fogDensity: 0.0001,  sunK: 0.8,  turbidity: 5.0,  rayleigh: 1.4, mie: 0.006, overcast: 0.15, fogTint: 0x9aa9b6 },
  monsoon:   { fogDensity: 0.00035, sunK: 0.35, turbidity: 10.0, rayleigh: 0.5, mie: 0.01,  overcast: 0.75, fogTint: 0x5f6b77 },
  cat3:      { fogDensity: 0.003,   sunK: 0.18, turbidity: 12.0, rayleigh: 0.3, mie: 0.01,  overcast: 0.96, fogTint: 0x98a2ad }
};

const QUALITY = {
  low:    { ratio: 1.5, shadows: false, shadowSize: 1024, bloom: false },   // sharp on a phone; the FPS guard lowers it if needed
  medium: { ratio: 1.5, shadows: true,  shadowSize: 2048, bloom: false },
  high:   { ratio: 2.0, shadows: true,  shadowSize: 4096, bloom: true },
  // Ultra (graphics step 1, 12-Dec-2026): High + film finish (colour grade, soft vignette, speed blur at the screen edges)
  ultra:  { ratio: 2.0, shadows: true,  shadowSize: 4096, bloom: true, finish: true }
};
export const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];
// Phones (27-Nov-2026, user): Low draws at 1.25 instead of 1.5; the FPS guard steps down below 30 FPS (computers: 24)
const PHONE_LOW_RATIO = 1.25;
const PHONE_MIN_FPS = 30;
const DESKTOP_MIN_FPS = 24;
// a phone or tablet by its name, or by touch (finger, no mouse): catches iPads and Android "Desktop site"
const CLEAR_HAZE = 0xcfe2f0;  // Clear Sky: lighter horizon haze (noon / morning)
const HIGH_RING = 4;          // terrain ring on desktop High (Clear Sky long view)
const isPhoneDevice = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || isTouchPlay();

// ---------- GLSL helpers ----------
const NOISE_GLSL = /* glsl */`
float sfHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float sfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(sfHash(i), sfHash(i + vec2(1.0, 0.0)), u.x), mix(sfHash(i + vec2(0.0, 1.0)), sfHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float sfFbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int k = 0; k < 4; k++) { v += a * sfNoise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return v / 0.9375;
}
`;

// Ultra film finish, drawn after tone mapping (display colours): speed blur that grows towards the screen edges
// (the centre, where the target is, stays sharp), a gentle S-curve and warm-highlight / cool-shadow grade, soft vignette.
const FINISH_SHADER = {
  uniforms: { tDiffuse: { value: null }, uBlur: { value: 0 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uBlur; varying vec2 vUv;
    void main() {
      vec2 d = vUv - 0.5; float r = length(d);
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float k = uBlur * 0.045 * smoothstep(0.18, 0.75, r);
      if (k > 0.0005) { vec3 a = c; for (int i = 1; i < 8; i++) a += texture2D(tDiffuse, vUv - d * k * float(i) / 7.0).rgb; c = a / 8.0; }
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.06);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
      c *= mix(vec3(0.97, 0.99, 1.03), vec3(1.03, 1.0, 0.965), smoothstep(0.25, 0.8, l));
      c *= 1.0 - 0.2 * smoothstep(0.42, 0.85, r);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`
};

// Graphics step 3 (13-Dec-2026, ground): Low = 0 keeps the old ground; Medium / High / Ultra = 1 add sunlit relief
const GROUND_Q = { value: 1 };

const DETAIL = {
  // Real terrain colours + broad tone change, farmland patchwork on plains/plateau, tree clumps, ground grain.
  // Each layer fades out once it would be smaller than a few pixels (no shimmer from altitude).
  terrain: /* glsl */`
  {
    vec2 wp = vSfWorld.xz;
    float px = length(fwidth(wp));
    float amsl = vSfWorld.y + 915.0;
    float land = smoothstep(1.0, 6.0, amsl);
    vec3 c = diffuseColor.rgb;
    c *= 0.86 + 0.28 * sfFbm(wp / 4200.0);
    vec2 q = mat2(0.951, 0.309, -0.309, 0.951) * wp;
    vec2 cellUv = q / vec2(240.0, 170.0) + vec2(sfNoise(wp / 1500.0), sfNoise(wp / 1500.0 + 9.0)) * 1.5;
    float h = sfHash(floor(cellUv));
    vec3 tint = h < 0.22 ? vec3(1.18, 1.06, 0.74) : h < 0.45 ? vec3(0.80, 1.08, 0.70) : h < 0.62 ? vec3(1.08, 0.90, 0.74) : h < 0.80 ? vec3(0.92, 1.0, 0.86) : vec3(1.0);
    float farm = smoothstep(0.42, 0.62, sfNoise(wp / 7000.0 + 3.0)) * land * (1.0 - smoothstep(1050.0, 1350.0, amsl));
    float cellF = 1.0 - smoothstep(40.0, 120.0, px);
    c *= mix(vec3(1.0), tint, farm * cellF * 0.8);
    vec2 fe = abs(fract(cellUv) - 0.5);
    float border = smoothstep(0.47, 0.5, max(fe.x, fe.y));
    c *= 1.0 - border * farm * 0.2 * (1.0 - smoothstep(3.0, 12.0, px));
    float midF = 1.0 - smoothstep(25.0, 90.0, px);
    float trees = smoothstep(0.62, 0.8, sfFbm(wp / 60.0 + 41.0)) * land * midF;
    c = mix(c, c * vec3(0.55, 0.72, 0.5), trees * 0.7);
    c *= 0.9 + 0.2 * mix(0.5, sfFbm(wp / 380.0 + 17.0), midF);
    float fineF = 1.0 - smoothstep(1.5, 6.0, px);
    c *= 0.92 + 0.16 * mix(0.5, sfNoise(wp / 9.0), fineF);
    // step 3: steep ground shows bare red earth and granite (Western Ghats scarps, hill sides), all levels
    float steep = smoothstep(0.008, 0.04, 1.0 - clamp(vSfUp, 0.0, 1.0)) * land;   // top ~10 % steepest ground (500 m mesh)
    vec3 rockC = mix(vec3(0.46, 0.34, 0.25), vec3(0.50, 0.48, 0.44), sfNoise(wp / 1800.0));
    c = mix(c, rockC * (0.8 + 0.4 * sfNoise(wp / 160.0)), steep * 0.7);
    // river valleys and low wet ground a little greener, dry high plateau a little browner
    c *= mix(vec3(0.94, 1.04, 0.92), vec3(1.05, 1.0, 0.9), smoothstep(150.0, 900.0, amsl) * land);
    diffuseColor.rgb = c;
  }`,
  // Runway asphalt (PlaneGeometry: x across, y along): grain, patch repairs, rubber in the touchdown zones
  runway: /* glsl */`
  {
    vec2 p = vSfLocal;
    float px = length(fwidth(p));
    float gF = 1.0 - smoothstep(0.15, 0.6, px);
    float bl = sfFbm(p / 9.0);
    float shade = 0.84 + 0.22 * bl + 0.18 * (sfNoise(p / 70.0) - 0.5) + 0.3 * (sfNoise(p * 3.0) - 0.5) * gF;
    float dEnd = vSfHalf - abs(p.y);
    float zone = 0.2 + 0.8 * smoothstep(80.0, 250.0, dEnd) * (1.0 - smoothstep(700.0, 1150.0, dEnd));
    float lane = exp(-pow((abs(p.x) - 3.2) / 2.4, 2.0)) * 0.8 + exp(-pow(p.x / 6.0, 2.0)) * 0.35;
    float streak = sfNoise(vec2(p.x * 0.8, p.y / 22.0)) * (0.4 + sfNoise(vec2(p.x * 0.3 + 5.0, p.y / 240.0)));
    float rubber = clamp(lane * zone * (0.3 + streak), 0.0, 1.0);
    shade *= 1.0 - 0.55 * rubber;
    diffuseColor.rgb *= shade;
    sfRough = 1.0 - 0.25 * rubber + 0.08 * (bl - 0.5);
  }`,
  taxi: /* glsl */`
  {
    vec2 p = vSfLocal;
    float px = length(fwidth(p));
    float gF = 1.0 - smoothstep(0.15, 0.6, px);
    float bl = sfFbm(p / 10.0);
    diffuseColor.rgb *= 0.86 + 0.2 * bl + 0.16 * (sfNoise(p / 55.0) - 0.5) + 0.28 * (sfNoise(p * 3.0) - 0.5) * gF;
    sfRough = 1.0 + 0.08 * (bl - 0.5);
  }`,
  // Apron concrete: 7.5 m slabs, joints, per-slab tone, oil stains
  apron: /* glsl */`
  {
    vec2 p = vSfLocal;
    float px = length(fwidth(p));
    float h = sfHash(floor(p / 7.5) + 3.1);
    vec2 f = abs(fract(p / 7.5) - 0.5) * 7.5;
    float joint = smoothstep(3.6, 3.72, max(f.x, f.y)) * (1.0 - smoothstep(0.05, 0.35, px));
    float stain = sfFbm(p / 14.0);
    diffuseColor.rgb *= (0.94 + 0.1 * h) * (0.86 + 0.24 * stain) * (1.0 - 0.35 * joint);
    sfRough = 0.95 + 0.1 * h;
  }`
};

// step 3: small hills and gullies lit by the sun (a bent normal from world-space noise), Medium and up.
// Fades out where a 60 m bump would be under a few pixels, so nothing shimmers from altitude.
const DETAIL_NORMAL = {
  terrain: /* glsl */`
  if (uGroundQ > 0.5) {
    vec2 wp = vSfWorld.xz;
    float f = (1.0 - smoothstep(10.0, 45.0, length(fwidth(wp)))) * smoothstep(1.0, 6.0, vSfWorld.y + 915.0);
    if (f > 0.01) {
      float n0 = sfNoise(wp / 260.0) + 0.5 * sfNoise(wp / 85.0 + 3.0);
      float nx = sfNoise((wp + vec2(25.0, 0.0)) / 260.0) + 0.5 * sfNoise((wp + vec2(25.0, 0.0)) / 85.0 + 3.0);
      float nz = sfNoise((wp + vec2(0.0, 25.0)) / 260.0) + 0.5 * sfNoise((wp + vec2(0.0, 25.0)) / 85.0 + 3.0);
      vec3 g = vec3(n0 - nx, 0.0, n0 - nz) * 2.2 * f;
      normal = normalize(normal + (viewMatrix * vec4(g, 0.0)).xyz);
    }
  }`
};

// Adds procedural detail to a MeshStandardMaterial (kind = terrain | runway | taxi | apron)
export function addSurfaceDetail(mat, kind) {
  if (!DETAIL[kind]) return mat;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGroundQ = GROUND_Q;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSfWorld;\nvarying vec2 vSfLocal;\nvarying float vSfHalf;\nvarying float vSfUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSfLocal = position.xy;\nvSfHalf = abs(position.y);\nvSfWorld = (modelMatrix * vec4(position, 1.0)).xyz;\nvSfUp = normalize(mat3(modelMatrix) * objectNormal).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSfWorld;\nvarying vec2 vSfLocal;\nvarying float vSfHalf;\nvarying float vSfUp;\nuniform float uGroundQ;\n' + NOISE_GLSL)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (DETAIL_NORMAL[kind] || ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat sfRough = 1.0;\n' + DETAIL[kind])
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * sfRough, 0.04, 1.0);');
  };
  mat.customProgramCacheKey = () => 'sf-detail-' + kind;
  mat.needsUpdate = true;
  return mat;
}

// ---------- Procedural textures (no image downloads) ----------
function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

// Tileable sea normal map: sum of waves with whole-number frequencies over the tile
function seaNormalTexture() {
  const N = 256;
  const h = new Float32Array(N * N);
  const waves = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const kx = Math.round((rnd() * 2 - 1) * (2 + i * 1.6));
    const ky = Math.round((rnd() * 2 - 1) * (2 + i * 1.6)) || 1;
    waves.push({ kx, ky, a: 1 / (1 + i * 0.55), ph: rnd() * Math.PI * 2 });
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const w of waves) v += w.a * Math.sin(2 * Math.PI * (w.kx * x + w.ky * y) / N + w.ph);
    h[y * N + x] = v;
  }
  const c = makeCanvas(N);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(N, N);
  const s = 0.9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x - 1 + N) % N)];
    const dy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
    let nx = -dx * s, ny = -dy * s, nz = 1;
    const l = Math.hypot(nx, ny, nz);
    nx /= l; ny /= l; nz /= l;
    const o = (y * N + x) * 4;
    img.data[o] = (nx * 0.5 + 0.5) * 255;
    img.data[o + 1] = (ny * 0.5 + 0.5) * 255;
    img.data[o + 2] = (nz * 0.5 + 0.5) * 255;
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = gfx.aniso;
  return t;
}

// Airframe panel lines + rivet rows (used as a faint colour map and as a bump map)
function panelTexture() {
  const N = 512;
  const c = makeCanvas(N);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, N, N);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cols = [0], rows = [0];
  while (cols[cols.length - 1] < N) cols.push(cols[cols.length - 1] + 70 + rnd() * 70);
  while (rows[rows.length - 1] < N) rows.push(rows[rows.length - 1] + 90 + rnd() * 90);
  ctx.strokeStyle = 'rgb(150,150,150)';
  ctx.lineWidth = 2;
  for (const x of cols) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, N); ctx.stroke(); }
  for (let i = 0; i < rows.length; i++) {
    // staggered panel seams, like real skin panels
    for (let j = 0; j < cols.length - 1; j++) {
      const y = rows[i] + ((j % 2) ? 25 : 0);
      ctx.beginPath(); ctx.moveTo(cols[j], y); ctx.lineTo(cols[j + 1], y); ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgb(200,200,200)';
  for (const x of cols) for (let y = 4; y < N; y += 9) ctx.fillRect(x + 5, y, 2, 2);
  // faint weathering
  for (let i = 0; i < 2500; i++) {
    const g = 235 + Math.floor(rnd() * 20);
    ctx.fillStyle = `rgba(${g},${g},${g},0.25)`;
    ctx.fillRect(rnd() * N, rnd() * N, 2 + rnd() * 6, 2 + rnd() * 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = gfx.aniso;
  return t;
}

// Patch the official Sky shader: brightness gain + horizon/overcast blend into the haze colour,
// so the sky meets the fogged ground without a seam
function patchSky(material) {
  material.uniforms.uSkyGain = { value: 1.0 };
  material.uniforms.uHaze = { value: new THREE.Color(0xa9c4d8) };
  material.uniforms.uOvercast = { value: 0.0 };
  material.uniforms.uSat = { value: 1.0 };
  material.uniforms.uGlow = { value: 0.0 };                          // step 2: sunrise / sunset glow strength
  material.uniforms.uGlowColor = { value: new THREE.Color(0xff8a3c) };
  material.fragmentShader = material.fragmentShader
    .replace('uniform vec3 up;', 'uniform vec3 up;\nuniform float uSkyGain;\nuniform vec3 uHaze;\nuniform float uOvercast;\nuniform float uSat;\nuniform float uGlow;\nuniform vec3 uGlowColor;')
    .replace('gl_FragColor = vec4( retColor, 1.0 );', [
      'retColor *= uSkyGain;',
      'float sfL = dot(retColor, vec3(0.2126, 0.7152, 0.0722));',
      'retColor = max(mix(vec3(sfL), retColor, uSat), 0.0);',
      // step 2: a wider, stronger haze band at the horizon (was up to 0.16 high at 85 %), tinted warm on the sun's side
      'float sfSide = pow(max(dot(normalize(vec3(direction.x, 0.0, direction.z)), normalize(vec3(vSunDirection.x, 0.0, vSunDirection.z))), 0.0), 3.0);',
      'vec3 sfHaze = mix(uHaze, uGlowColor, sfSide * uGlow * 0.6);',
      'float sfHz = 1.0 - smoothstep(-0.015, 0.24, direction.y);',
      'retColor = mix(retColor, sfHaze, max(sfHz * 0.92, uOvercast));',
      // the sun's glow sitting on the horizon at sunrise and sunset
      'float sfNear = pow(max(dot(direction, vSunDirection), 0.0), 8.0) * (1.0 - smoothstep(0.0, 0.35, direction.y));',
      'retColor += uGlowColor * (sfNear * 0.9 + sfSide * sfHz * 0.25) * uGlow * (1.0 - uOvercast);',
      'gl_FragColor = vec4( retColor, 1.0 );'
    ].join('\n'));
  material.needsUpdate = true;
}

function detectQuality(renderer) {
  try {
    const stored = localStorage.getItem('skyforge.quality');
    if (stored && QUALITY[stored]) return { tier: stored, manual: true };
  } catch (e) { /* storage blocked */ }
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch (e) { /* no info */ }
  const mobile = isPhoneDevice();
  const discrete = /NVIDIA|GeForce|RTX|GTX|Radeon RX|Radeon Pro|Arc A/i.test(gpu);
  // best picture first on every computer (user: best graphics); phones start light.
  // Graphics step 1 (12-Dec-2026): a computer with its own graphics card starts on Ultra, other computers on High.
  return { tier: mobile ? 'low' : discrete ? 'ultra' : 'high', manual: false, gpu, discrete, mobile };
}

export async function createVisuals({ renderer, scene, camera, sunLight, hemiLight }) {
  gfx.aniso = renderer.capabilities.getMaxAnisotropy();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const st = { time: 'noon', hour: TOD_HOUR.noon, weather: 'clear', quality: 'medium', manual: false, envDirty: true };
  let envElev = -99, lookAtMs = 0;
  let glareK = 0, glareHex = 0xfff1d8;   // sun glare strength and colour (step 4), set by applyLook   // sun height when the sky reflections were last built; last colour update
  const phone = isPhoneDevice();
  let phoneLowRatio = PHONE_LOW_RATIO;   // the FPS guard lowers it to 1; kept when the screen turns or resizes
  const sunDir = new THREE.Vector3();

  // Sun shadow box that follows the aircraft (crisp aircraft shadow on the runway)
  scene.add(sunLight.target);
  sunLight.shadow.camera.layers.enable(2); // exterior airframe layer
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.05;
  const sc = sunLight.shadow.camera;
  sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90;
  sc.near = 200; sc.far = 3200;
  sc.updateProjectionMatrix();

  // ---- Sky (official three.js Sky, Preetham/Rayleigh scattering) ----
  let sky = null, skyEnvMesh = null;
  const envScene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  try {
    const { Sky } = await import('three/addons/objects/Sky.js');
    sky = new Sky();
    sky.scale.setScalar(80000);
    sky.frustumCulled = false;
    sky.renderOrder = -1;
    patchSky(sky.material);
    scene.add(sky);
    skyEnvMesh = new THREE.Mesh(sky.geometry, sky.material);
    skyEnvMesh.scale.setScalar(500);
    envScene.add(skyEnvMesh);
    scene.background = null;
  } catch (e) {
    console.warn('[visuals] Sky add-on unavailable, keeping the flat sky colour', e);
  }

  // ---- Bloom (High quality): official EffectComposer + UnrealBloomPass + OutputPass ----
  let composer = null, bloomPass = null, finishPass = null;
  async function ensureComposer() {
    if (composer) return true;
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/OutputPass.js'),
        import('three/addons/postprocessing/ShaderPass.js')
      ]);
      const size = renderer.getSize(new THREE.Vector2());
      const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.22, 0.45, 0.92);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      finishPass = new ShaderPass(FINISH_SHADER);   // Ultra only (switched in setQuality)
      finishPass.enabled = false;
      composer.addPass(finishPass);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(size.x, size.y);
      return true;
    } catch (e) {
      console.warn('[visuals] post-processing add-ons unavailable, bloom off', e);
      return false;
    }
  }
  // height of the 3D view: the window minus the control bar under it on a computer (index.html sets skyforgeViewH)
  function viewH() { return window.skyforgeViewH ? window.skyforgeViewH() : window.innerHeight; }
  window.addEventListener('resize', () => {
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(window.innerWidth, viewH());
    }
  });

  function rebuildEnv() {
    st.envDirty = false;
    if (envRT) envRT.dispose();
    if (sky) {
      envRT = pmrem.fromScene(envScene, 0.02, 0.1, 2000);
    } else {
      const s = new THREE.Scene();
      s.background = scene.fog.color.clone();
      envRT = pmrem.fromScene(s);
    }
    scene.environment = envRT.texture;
  }

  // rebuildEnv false: colours and sun only (the moving sun calls this every second; reflections follow every 0.75 deg)
  function applyLook(rebuild = true) {
    const t = lookAt(st.hour), w = WEATHER[st.weather];
    st.time = st.hour >= 17.9 ? 'dusk' : st.hour >= 16.5 ? 'golden' : st.hour < 9.5 ? 'morning' : 'noon';   // HUD dims at dusk
    const el = THREE.MathUtils.degToRad(t.elev), b = sunBearingAt(st.hour);
    sunDir.set(-Math.cos(el) * Math.cos(b), Math.sin(el), -Math.cos(el) * Math.sin(b)).normalize();

    const haze = new THREE.Color(t.fog);
    if (w.fogTint !== null) haze.lerp(new THREE.Color(w.fogTint), Math.min(1, w.overcast + 0.3)).multiplyScalar(1 - 0.45 * t.dusk);
    if (w.hazeLift && t.lift > 0) haze.lerp(new THREE.Color(CLEAR_HAZE), w.hazeLift * t.lift);
    scene.fog.color.copy(haze);
    scene.fog.density = fogDensity();
    if (!sky) {
      if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color();
      scene.background.copy(haze);
    }

    sunLight.color.setHex(t.sun);
    sunLight.intensity = t.sunI * w.sunK;
    hemiLight.intensity = t.hemi * (0.7 + 0.3 * w.sunK);
    hemiLight.color.setHex(0xdfeeff).lerp(_cb.setHex(0x8a8fb0), t.dusk);
    hemiLight.groundColor.setHex(0x4a4f3e);
    renderer.toneMappingExposure = t.exposure * (1 + w.overcast * 0.35);

    if (sky) {
      const u = sky.material.uniforms;
      u.sunPosition.value.copy(sunDir).multiplyScalar(400000);
      u.turbidity.value = w.turbidity;
      u.rayleigh.value = w.rayleigh;
      u.mieCoefficient.value = w.mie;
      u.mieDirectionalG.value = 0.8;
      u.uSkyGain.value = t.sky * (1 - w.overcast * 0.35);
      // haze colour in the sky shader's (pre tone mapping) space
      u.uHaze.value.copy(haze);
      u.uOvercast.value = w.overcast;
      u.uSat.value = 1 + (t.sat - 1) * (1 - w.overcast);
      u.uGlow.value = t.glow;
      glareHex = t.sun;
      u.uGlowColor.value.setHex(t.sun);
    }
    // a reflection rebuild costs ~16 ms on a laptop (more on a phone): phones and Low wait for 3 deg (~36 s), others 0.75 deg (~9 s)
    const step = phone || st.quality === 'low' ? 3 : 0.75;
    glareK = (1 - w.overcast) * Math.min(1, w.sunK) * THREE.MathUtils.smoothstep(t.elev, -0.5, 3);   // step 4: sun glare strength
    if (rebuild || Math.abs(t.elev - envElev) > step) { envElev = t.elev; st.envDirty = true; }
  }

  // Desktop High (more terrain streamed) can see farther in Clear Sky; everything else uses the preset's density
  const longView = () => !phone && (st.quality === 'high' || st.quality === 'ultra');
  function fogDensity() {
    const w = WEATHER[st.weather];
    return longView() && w.fogDensityHigh ? w.fogDensityHigh : w.fogDensity;
  }

  async function setQuality(tier, manual = true) {
    if (!QUALITY[tier]) return;
    const q = QUALITY[tier];
    st.quality = tier;
    if (manual) {
      st.manual = true;
      try { localStorage.setItem('skyforge.quality', tier); } catch (e) { /* storage blocked */ }
    }
    gfx.terrainRing = longView() ? HIGH_RING : 3;   // phones and Low / Medium: never more ground than before
    GROUND_Q.value = tier === 'low' ? 0 : 1;
    gfx.quality = tier;
    detailPairs.forEach((smooth, simple) => applyDetail(simple, smooth));   // step 5: jet bodies         // step 3: sunlit ground relief and the second swell layer
    scene.fog.density = fogDensity();
    const ratio = phone && tier === 'low' ? phoneLowRatio : q.ratio;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
    renderer.setSize(window.innerWidth, viewH());
    const shadowChange = renderer.shadowMap.enabled !== q.shadows;
    renderer.shadowMap.enabled = q.shadows;
    sunLight.castShadow = q.shadows;
    if (sunLight.shadow.mapSize.x !== q.shadowSize) {
      sunLight.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
    }
    if (shadowChange) scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
    st.bloom = q.bloom && await ensureComposer();
    if (finishPass) finishPass.enabled = !!q.finish;
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(window.innerWidth, viewH());
    }
    document.querySelectorAll('[data-gfx]').forEach((b) => b.classList.toggle('active', b.dataset.gfx === tier));
    document.querySelectorAll('[data-gfx-pick]').forEach((b) => b.classList.toggle('df-on', st.manual ? b.dataset.gfxPick === tier : b.dataset.gfxPick === 'auto'));
    const now = document.getElementById('df-gfx-now');
    if (now) now.textContent = st.manual ? '' : `Auto picked: ${tier[0].toUpperCase()}${tier.slice(1)}`;
  }
  // Auto again: forget the saved choice and let the device decide (the FPS guard steps down again when needed)
  async function setAutoQuality() {
    try { localStorage.removeItem('skyforge.quality'); } catch (e) { /* storage blocked */ }
    const d = detectQuality(renderer);
    st.manual = false;
    await setQuality(d.tier, false);
  }

  // ---- Sea: glossy water with moving tileable wave normals and sky reflections ----
  let seaTex = null;
  const SEA_T = { value: 0 };
  function attachSea(seaMesh, tileM = 200) {
    seaTex = seaNormalTexture();
    const size = seaMesh.geometry.parameters.width;
    seaTex.repeat.set(size / tileM, size / tileM); // whole tiles: no jump when the sea plane recentres
    const old = seaMesh.material;
    seaMesh.material = new THREE.MeshStandardMaterial({
      color: 0x0e4560, roughness: 0.12, metalness: 0.0,
      normalMap: seaTex, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.1
    });
    // step 3 (water): a second, larger swell layer moving the other way breaks up the repeating tile; waves calm with
    // distance (no glitter noise at the horizon); broad patches of deep blue and lighter teal
    seaMesh.material.onBeforeCompile = (sh) => {
      sh.uniforms.uSeaT = SEA_T;
      sh.uniforms.uGroundQ = GROUND_Q;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSeaW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeaW = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSeaW;\nuniform float uSeaT;\nuniform float uGroundQ;\n' + NOISE_GLSL)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(0.8, 0.92, 1.05), vec3(1.15, 1.22, 1.0), sfNoise(vSeaW.xz / 9000.0) * 0.7 + 0.3 * sfNoise(vSeaW.xz / 2300.0));')
        .replace('#include <normal_fragment_maps>', [
          'vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;',
          'if (uGroundQ > 0.5) {',
          '  vec3 mapN2 = texture2D(normalMap, vSeaW.xz / 730.0 + uSeaT * vec2(-0.0016, 0.0011)).xyz * 2.0 - 1.0;',
          '  mapN = vec3(mapN.xy + mapN2.xy * 0.7, mapN.z);',
          '}',
          'mapN.xy *= normalScale * mix(1.0, 0.3, smoothstep(3.0, 40.0, length(fwidth(vSeaW.xz))));',
          'normal = normalize(tbn * mapN);'
        ].join('\n'));
    };
    seaMesh.material.customProgramCacheKey = () => 'sf-sea';
    old.dispose();
  }

  // ---- Aircraft: paint vs metal, clear-coat canopies, panel lines, shadows ----
  const panelTex = panelTexture();
  function enhanceAircraft(root, cockpitGroup = null) {
    const inCockpit = new Set();
    if (cockpitGroup) cockpitGroup.traverse((o) => inCockpit.add(o));
    root.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      let seeThrough = false;
      for (const m of mats) {
        if (!m || !m.isMeshStandardMaterial) continue;
        if (m.isMeshPhysicalMaterial && m.transmission > 0) {
          // transmission renders the scene twice per frame; a clear-coated tinted canopy looks the same
          m.transmission = 0;
          m.transparent = true;
          m.opacity = Math.min(m.opacity, 0.4);
          m.metalness = Math.min(m.metalness, 0.5);
          m.roughness = 0.05;
          m.clearcoat = 1.0;
          m.clearcoatRoughness = 0.04;
          m.envMapIntensity = 1.4;
          m.needsUpdate = true;
        }
        if (m.transparent) { seeThrough = true; continue; }
        if (inCockpit.has(o) || m.userData.sfDone) continue;
        m.userData.sfDone = true;
        const glass = m.roughness <= 0.2;
        if (!glass && m.metalness < 0.7 && !m.userData.sfMetal) m.metalness = Math.min(m.metalness, 0.3); // painted skin is not bare metal (step 5: metal paint kept)
        m.envMapIntensity = glass ? 1.3 : 0.9;
        if (!glass && !m.map && !m.flatShading) {
          m.map = panelTex;
          m.bumpMap = panelTex;
          m.bumpScale = 0.4;
        }
        m.needsUpdate = true;
      }
      if (!inCockpit.has(o)) {
        o.castShadow = !seeThrough;
        o.receiveShadow = !seeThrough;
      }
    });
  }

  // ---- FPS guard: drop one quality step if the frame rate stays low (only when not chosen by hand) ----
  const fpsWin = { t0: performance.now(), frames: 0, started: performance.now() };
  function fpsGuard(now) {
    fpsWin.frames++;
    if (now - fpsWin.t0 < 4000) return;
    const fps = fpsWin.frames * 1000 / (now - fpsWin.t0);
    fpsWin.t0 = now; fpsWin.frames = 0;
    if (st.manual || now - fpsWin.started < 8000 || document.hidden) return;
    const floor = phone ? 'low' : 'medium';   // computers keep shadows
    const minFps = phone ? PHONE_MIN_FPS : DESKTOP_MIN_FPS;
    if (fps < minFps && st.quality !== 'low' && st.quality !== floor) {
      const next = QUALITY_ORDER[QUALITY_ORDER.indexOf(st.quality) - 1];   // one step: ultra > high > medium > low
      console.info(`[visuals] ${fps.toFixed(0)} FPS - graphics ${st.quality} -> ${next}`);
      setQuality(next, false);
    } else if (fps < minFps && st.quality === 'low' && renderer.getPixelRatio() > 1) {
      phoneLowRatio = 1;
      console.info(`[visuals] ${fps.toFixed(0)} FPS - pixel ratio -> 1`);
      renderer.setPixelRatio(1);   // last step on a slow phone: softer picture, smoother flight
    }
  }

  let lastT = performance.now();
  // pos: the aircraft; kt: its airspeed (Ultra's speed blur: none below 350 kt, full by 900 kt)
  function update(pos, kt = 0) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    // the sun moves: colours once a second, reflections when it has moved 0.75 deg (phones / Low: 3 deg)
    if (st.hour < CLOCK_END) {
      st.hour = Math.min(CLOCK_END, st.hour + dt * CLOCK_SPEED / 3600);
      if (now - lookAtMs > 1000) { lookAtMs = now; applyLook(false); }
    }
    if (st.envDirty) rebuildEnv();
    if (sky) sky.position.copy(camera.position);
    sunLight.target.position.copy(pos);
    sunLight.position.copy(pos).addScaledVector(sunDir, 1600);
    if (finishPass && finishPass.enabled) finishPass.uniforms.uBlur.value = THREE.MathUtils.smoothstep(kt, 350, 900);
    updateGlare();
    if (seaTex) { seaTex.offset.x += dt * 0.004; seaTex.offset.y += dt * 0.0025; SEA_T.value += dt; }
    fpsGuard(now);
  }

  // ---- Sun glare (graphics step 4, 13-Dec-2026): a soft halo round the sun (hidden by the ground and the jet) and
  // faint lens rings on the line from the sun through the screen centre. High / Ultra, clear weather, sun on screen.
  function glowTexture(ring) {
    const c = makeCanvas(128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (ring) { gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(0.72, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.08, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const glareOpts = { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false };
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(false), color: 0xfff1d8, ...glareOpts }));
  glare.frustumCulled = false; glare.visible = false; glare.renderOrder = 5;
  scene.add(glare);
  const ringTex = glowTexture(true);
  // [place on the line: 0 = sun, 1 = screen centre, beyond 1 = past it, size (screen heights), colour, strength]
  const ghosts = [[0.4, 0.06, 0x9fd0ff, 0.22], [0.7, 0.1, 0xffd59a, 0.16], [1.15, 0.04, 0xb8ffcf, 0.25], [1.5, 0.16, 0xffb38a, 0.12]].map(([k, size, col, a]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: col, depthTest: false, ...glareOpts }));
    sp.frustumCulled = false; sp.visible = false; sp.renderOrder = 6;
    sp.userData = { k, size, a };
    scene.add(sp);
    return sp;
  });
  const _gp = new THREE.Vector3(), _gn = new THREE.Vector3(), _gf = new THREE.Vector3();
  function updateGlare() {
    let vis = 0;
    if ((st.quality === 'high' || st.quality === 'ultra') && glareK > 0.01) {
      camera.getWorldDirection(_gf);
      _gp.copy(camera.position).addScaledVector(sunDir, 5000);
      _gn.copy(_gp).project(camera);
      if (_gf.dot(sunDir) > 0) vis = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(_gn.x), Math.abs(_gn.y)), 0.85, 1.3);
    }
    vis *= glareK;
    glare.visible = vis > 0.01;
    if (glare.visible) { glare.material.color.setHex(glareHex); glare.position.copy(_gp); glare.scale.setScalar(1500); glare.material.opacity = 0.5 * vis; }
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * 10;   // screen height at 10 m
    const centred = 1 - 0.6 * Math.min(1, Math.hypot(_gn.x, _gn.y));
    for (const g of ghosts) {
      g.visible = glare.visible;
      if (!g.visible) continue;
      const k = 1 - g.userData.k;
      _gf.set(_gn.x * k, _gn.y * k, 0.5).unproject(camera).sub(camera.position).normalize();
      g.position.copy(camera.position).addScaledVector(_gf, 10);
      g.scale.setScalar(g.userData.size * h);
      g.material.opacity = g.userData.a * vis * centred;
    }
  }

  function render() {
    if (st.bloom && composer) composer.render();
    else renderer.render(scene, camera);
  }

  // Compile every material in the scene once while loading (hidden and out-of-view ones too), so nothing compiles
  // the first time it comes into view mid-flight (27-Nov-2026: up to 15 shaders did, ~3 FPS freezes on phones).
  // Sky reflections first (they are part of the shader); with bloom the scene is drawn into the bloom buffer.
  function precompile() {
    if (st.envDirty) rebuildEnv();
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(st.bloom && composer ? composer.readBuffer : null);
    try { renderer.compile(scene, camera); } catch (e) { console.warn('[visuals] precompile skipped', e); }
    renderer.setRenderTarget(prev);
  }

  // the time buttons set the clock; the sun then moves on from there
  function setTime(name) {
    if (!TOD_HOUR[name]) return;
    st.hour = TOD_HOUR[name];
    applyLook();
    document.querySelectorAll('[data-tod]').forEach((b) => b.classList.toggle('active', b.dataset.tod === name));
  }
  function setWeather(name) {
    if (!WEATHER[name]) return;
    st.weather = name;
    applyLook();
  }

  applyLook();
  const q = detectQuality(renderer);
  st.manual = q.manual;
  await setQuality(q.tier, false);
  st.manual = q.manual;
  console.info(`[visuals] graphics ${q.tier}${q.manual ? ' (saved choice)' : ''}${q.gpu ? ' - ' + q.gpu : ''}`);

  return { update, render, precompile, setTime, setWeather, setQuality, setAutoQuality, attachSea, enhanceAircraft, state: st, sky };
}
