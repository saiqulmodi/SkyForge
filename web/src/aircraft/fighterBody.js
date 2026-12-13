import * as THREE from 'three';

// Graphics step 5 (13-Dec-2026, the jet model). No free CC0 / CC-BY jet with separate control surfaces, gear and weapon
// points could be downloaded without signing in, so (user's fallback rule) the code-made stealth fighter is rebuilt
// smoother with metal materials. Same outline, sizes and part positions as the old body in fighter.js, so the moving
// surfaces, gear, stores, flames and the flight numbers are unchanged. Built nose towards +Z (like the old body).
// Used by the player's jet (fighter.js) and, in dark grey with red fins, by the enemy jets (combat/threats.js).
// Medium / High / Ultra show it; Low keeps the old body (switched by visuals.js registerDetail).

// colours: { skin, dark, fin } hex; metal: skin metalness (enemy jets use less, so they read grey, not sky-blue);
// returns { group, glows } (glows: nozzle glow discs for the engine light)
export function buildFighterBody({ skin = 0x7d8a97, dark = 0x39424c, fin = null, glowMat = null, metal = 0.5 } = {}) {
  const group = new THREE.Group();
  group.name = 'fighter_body_smooth';

  // Metal paint: a little metallic, light clear coat, so the sky reflections run along the skin
  const skinMat = new THREE.MeshPhysicalMaterial({ color: skin, metalness: metal, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
  skinMat.userData.sfMetal = true;   // visuals.enhanceAircraft keeps this metalness (it caps painted skin at 0.3)
  const finMat = fin === null ? skinMat : new THREE.MeshPhysicalMaterial({ color: fin, metalness: 0.35, roughness: 0.45, clearcoat: 0.3, side: THREE.DoubleSide });
  if (finMat !== skinMat) finMat.userData.sfMetal = true;
  const darkMat = new THREE.MeshPhysicalMaterial({ color: dark, metalness: 0.55, roughness: 0.45, clearcoat: 0.2 });
  darkMat.userData.sfMetal = true;
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x6a6158, metalness: 0.95, roughness: 0.28, side: THREE.DoubleSide });
  const nozzleInMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, metalness: 0.8, roughness: 0.5, side: THREE.DoubleSide });
  const canopyMat = new THREE.MeshPhysicalMaterial({ color: 0x997722, metalness: 0.9, roughness: 0.06, transparent: true, opacity: 0.55, clearcoat: 1, clearcoatRoughness: 0.03 });
  const frameMat = darkMat;

  // 1. Fuselage: the old 8-point section and 8 stations, smoothed with closed / open Catmull-Rom curves
  const SECTION = [[0, 1.05], [0.55, 0.8], [1, 0], [0.6, -0.7], [0, -0.85], [-0.6, -0.7], [-1, 0], [-0.55, 0.8]];
  const STATIONS = [ // z (nose = +), half width, half height, centre height
    [6.4, 0.02, 0.02, -0.02], [5.2, 0.32, 0.2, 0.0], [3.8, 0.6, 0.34, 0.04], [2.2, 0.82, 0.48, 0.08],
    [0.6, 1.22, 0.54, 0.08], [-1.5, 1.55, 0.54, 0.06], [-3.2, 1.5, 0.5, 0.04], [-4.5, 1.2, 0.44, 0.02]
  ];
  const sec = new THREE.CatmullRomCurve3(SECTION.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.35).getSpacedPoints(32).slice(0, 32);
  const st = new THREE.CatmullRomCurve3(STATIONS.map(([z, w, h, c]) => new THREE.Vector3(z, w, h)), false, 'centripetal').getPoints(28);
  const cen = new THREE.CatmullRomCurve3(STATIONS.map(([z, , , c]) => new THREE.Vector3(z, c, 0)), false, 'centripetal').getPoints(28);
  const pos = [], idx = [], N = sec.length;
  st.forEach((s, j) => {
    const w = Math.max(0.01, s.y), h = Math.max(0.01, s.z), cy = cen[j].y;
    for (let i = 0; i < N; i++) pos.push(sec[i].x * w, sec[i].y * h + cy, s.x);
  });
  for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + (i + 1) % N, c = (j + 1) * N + i, d = (j + 1) * N + (i + 1) % N;
    idx.push(a, c, b, b, c, d);
  }
  const fusGeo = new THREE.BufferGeometry();
  fusGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fusGeo.setIndex(idx);
  fusGeo.computeVertexNormals();
  group.add(new THREE.Mesh(fusGeo, skinMat));

  // Rounded air intakes either side, ahead of the wing
  const intakeShape = roundedRect(0.42, 0.4, 0.12);
  const intakeGeo = new THREE.ExtrudeGeometry(intakeShape, { depth: 2.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 6 });
  intakeGeo.translate(0, 0, -1.1);
  [-1, 1].forEach((side) => {
    const intake = new THREE.Mesh(intakeGeo, darkMat);
    intake.position.set(side * 1.02, -0.12, 0.7);
    intake.rotation.y = side * 0.12;
    group.add(intake);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.05), nozzleInMat);   // dark intake mouth
    lip.position.set(side * 1.02 + side * 0.17, -0.12, 0.7 + 1.24);
    lip.rotation.y = side * 0.12;
    group.add(lip);
  });

  // 2. Canopy: smooth bubble with a thin frame
  const canopyGeo = new THREE.SphereGeometry(0.65, 36, 20);
  canopyGeo.scale(0.66, 0.62, 2.5);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.42, 1.7);
  group.add(canopy);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 24, Math.PI), frameMat);
  frame.position.set(0, 0.45, 1.25);
  group.add(frame);

  // 3. Diamond delta wing (same outline), rounded leading edges
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 2.5); wingShape.lineTo(4.8, -2.5); wingShape.lineTo(3.8, -4.0); wingShape.lineTo(0.9, -3.4);
  wingShape.lineTo(-0.9, -3.4); wingShape.lineTo(-3.8, -4.0); wingShape.lineTo(-4.8, -2.5); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.08, bevelEnabled: true, bevelSegments: 4, steps: 1, bevelSize: 0.06, bevelThickness: 0.05 });
  wingGeo.rotateX(Math.PI / 2);
  const wings = new THREE.Mesh(wingGeo, skinMat);
  wings.position.set(0, 0.05, 0);
  group.add(wings);

  // 4. Twin canted fins (same shape and place), rounded edges
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(0.9, 1.8); finShape.lineTo(0.3, 1.8); finShape.lineTo(-0.7, 0); finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.03, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.03, bevelThickness: 0.02 });
  finGeo.rotateY(Math.PI / 2);
  finGeo.translate(-0.015, 0, 0);
  [[-1.15, 0.38], [1.15, -0.38]].forEach(([x, cant]) => {
    const f = new THREE.Mesh(finGeo, finMat);
    f.position.set(x, 0.15, -2.8);
    f.rotation.z = cant;
    group.add(f);
  });

  // Tailplanes
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0.5); tailShape.lineTo(1.9, -0.55); tailShape.lineTo(1.9, -1.15); tailShape.lineTo(0, -0.95); tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.03, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.03, bevelThickness: 0.02 });
  tailGeo.rotateX(Math.PI / 2);
  [-1, 1].forEach((side) => {
    const tail = new THREE.Mesh(tailGeo, skinMat);
    tail.position.set(side * 1.25, 0.02, -3.6);
    tail.scale.x = side;
    group.add(tail);
  });

  // 5. Twin nozzles: polished metal outside, dark inner liner, hot glow disc deep inside (engine light)
  const nozzleGeo = new THREE.CylinderGeometry(0.46, 0.56, 1.3, 32, 1, true);
  nozzleGeo.rotateX(Math.PI / 2);
  const linerGeo = new THREE.CylinderGeometry(0.4, 0.44, 1.1, 32, 1, true);
  linerGeo.rotateX(Math.PI / 2);
  const ringGeo = new THREE.TorusGeometry(0.47, 0.035, 8, 32);
  const glowGeo = new THREE.CircleGeometry(0.4, 32);
  glowGeo.rotateY(Math.PI);
  const glows = [-0.62, 0.62].map((x) => {
    const nozzle = new THREE.Mesh(nozzleGeo, nozzleMat);
    nozzle.position.set(x, 0.02, -4.75);
    const liner = new THREE.Mesh(linerGeo, nozzleInMat);
    liner.position.set(x, 0.02, -4.8);
    const ring = new THREE.Mesh(ringGeo, nozzleMat);
    ring.position.set(x, 0.02, -5.4);
    group.add(nozzle, liner, ring);
    if (!glowMat) return null;
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.set(x, 0.02, -5.1);
    group.add(glow);
    return glow;
  }).filter(Boolean);

  group.traverse((o) => { if (o.isMesh) { o.castShadow = o.material !== canopyMat; o.receiveShadow = true; } });
  return { group, glows };
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
