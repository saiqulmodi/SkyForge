// Aerodynamic coefficients: angle of attack, lift, drag, pitching moment, stall warning state (25-Dec-2026).
// Pure functions, no game state: the forces are added up and integrated in src/physics/flight.js.
//
// Axes of the airframe (three.js): x = right, y = up, z = tail, so the nose points along -z.
//   angle of attack  alpha = atan2(-vy, -vz)              + = the air comes from below the nose
//   sideslip         beta  = atan2(vx, sqrt(vy2 + vz2))   + = the air comes from the right
// (vx, vy, vz) is the velocity through the AIR in airframe axes, never the speed over the ground. Units: m, s, kg, rad.
//
// Lift curve: straight (cl0 + clAlpha * alpha) up to 90 % of the profile's stallAoA, then it rounds off to its peak.
// The peak keeps the profile's maximum lift (cl0 + clAlpha * stallAoA), so stall speeds stay as they were, and it lies at
// 110 % of stallAoA: that is the critical angle. Past it the lift falls along the aircraft's post-stall table.
import { AERO } from './aeroConfig.js';

const DEG = Math.PI / 180;
const ROUND = 0.1;          // the curve bends from (1 - ROUND) to (1 + ROUND) of the straight-line stall angle
const MIN_AIRSPEED = 3;     // m/s: below this the airflow has no meaningful direction

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// vBody: air-relative velocity in airframe axes. Angles are 0 when the air hardly moves.
export function airflowAngles(vBody, out) {
  if (Math.hypot(vBody.x, vBody.y, vBody.z) < MIN_AIRSPEED) { out.alpha = out.beta = 0; return out; }
  out.alpha = Math.atan2(-vBody.y, -vBody.z);
  out.beta = Math.atan2(vBody.x, Math.hypot(vBody.y, vBody.z));
  return out;
}

// Smooth curve through a table that never overshoots it (Fritsch-Carlson), flat at the first point (the lift peak)
function smoothTable(rows) {
  const n = rows.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][1] - rows[i][1]) / (rows[i + 1][0] - rows[i][0]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] > 0 ? 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) : 0;
  m[n - 1] = d[n - 2];
  return (x) => {
    if (x <= rows[0][0]) return rows[0][1];
    if (x >= rows[n - 1][0]) return rows[n - 1][1];
    let i = 0;
    while (x > rows[i + 1][0]) i++;
    const h = rows[i + 1][0] - rows[i][0], t = (x - rows[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return rows[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + rows[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}

// Everything that depends only on the aircraft and its flaps, worked out once
const wings = new Map();
export function wingOf(type, p, flaps = 0) {
  const f = Math.round(clamp(flaps, 0, 1) * 20) / 20, key = `${type}|${f}|${p.clAlpha}|${p.stallAoA}|${p.cl0}|${p.wingArea}|${p.aspectRatio}`;
  let w = wings.get(key);
  if (w) return w;
  const c = AERO[type];
  const linPos = p.stallAoA + f * c.flaps.dAlphaDeg * DEG;      // where the straight line would reach the maximum lift
  const critNeg = -c.critNegDeg * DEG, linNeg = critNeg / (1 + ROUND);
  const cl0 = p.cl0 + f * (c.flaps.dCl - p.clAlpha * c.flaps.dAlphaDeg * DEG);   // so the maximum lift grows by dCl
  const span = Math.sqrt(p.aspectRatio * p.wingArea);
  w = {
    c, cl0, a: p.clAlpha, linPos, linNeg, critNeg, flaps: f,
    crit: linPos * (1 + ROUND),
    clMax: cl0 + p.clAlpha * linPos,
    clMin: cl0 - p.clAlpha * linNeg,
    k: 1 / (Math.PI * p.oswaldEfficiency * p.aspectRatio),
    warn: linPos * (1 + ROUND) - c.warnMarginDeg * DEG,
    warnNeg: critNeg - c.warnMarginDeg * DEG,
    span, chord: p.wingArea / span,
    cmAlpha: -(c.np - c.cg) * p.clAlpha,
    deMax: c.deMaxDeg * DEG
  };
  w.post = smoothTable([...c.postStall, [90 - w.crit / DEG, 0]]);
  wings.set(key, w);
  return w;
}

// Lift coefficient at any angle of attack (-180..180 deg); no jump anywhere
export function liftCoefficient(alpha, w) {
  const neg = alpha < 0 && w.cl0 + w.a * alpha < 0;
  const A = Math.abs(alpha);
  if (A > Math.PI / 2) return 0.8 * Math.sin(2 * alpha);            // flying backwards: a flat plate
  const lin = neg ? w.linNeg : w.linPos, crit = neg ? w.critNeg : w.crit, peak = neg ? w.clMin : w.clMax;
  if (A >= crit) {
    const past = (A - crit) / DEG;                                   // the table is given for the positive side
    return peak * w.post(neg ? past * (90 - w.crit / DEG) / (90 - crit / DEG) : past);
  }
  const bend = lin * (1 - ROUND), sg = neg ? -1 : 1;
  let cl = w.cl0 + w.a * alpha;
  if (A > bend) cl -= sg * w.a * (A - bend) ** 2 / (2 * (crit - bend));
  return cl;
}

// Angle of attack that gives this lift coefficient, before the stall (the inverse of the curve above)
export function alphaForLift(cl, w) {
  const neg = cl < 0, lin = neg ? w.linNeg : w.linPos, crit = neg ? w.critNeg : w.crit, sg = neg ? -1 : 1;
  const bend = lin * (1 - ROUND), clBend = w.cl0 + w.a * sg * bend, over = sg * (cl - clBend);
  if (over <= 0) return (cl - w.cl0) / w.a;
  const width = crit - bend;
  return sg * (bend + width * (1 - Math.sqrt(Math.max(0, 1 - 2 * over / (w.a * width)))));
}

// Share of the wing where the airflow has separated: 0 = attached, 1 = fully stalled
export function separation(alpha, w) {
  const A = Math.abs(alpha), crit = alpha < 0 ? w.critNeg : w.crit;
  return smooth(crit - 1.5 * DEG, crit + w.c.sepDeg * DEG, A);
}

// Extra drag of the separated flow, zero until the flow separates. The force on a stalled wing is square to its chord and
// follows the Kirchhoff-Rayleigh formula for a plate, sin a (4 + pi) / (4 + pi sin a) of its value at 90 deg; drag is the
// part along the airflow.
export function separatedDrag(alpha, w) {
  const sn = Math.abs(Math.sin(alpha));
  return separation(alpha, w) * w.c.cd90 * sn * sn * (4 + Math.PI) / (4 + Math.PI * sn);
}

// Drag coefficient: parasite (with the wave drag factor), lift-induced (attached flow) and separated flow, flaps, gear
export function dragCoefficient(alpha, cl, w, cd0, gear = 0) {
  return cd0 + w.k * cl * cl + separatedDrag(alpha, w) + w.flaps * w.c.flaps.dCd + gear * w.c.gearCd;
}

// Pitching moment coefficient of the airframe with the elevator centred (+ = nose up): static stability from the centre of
// gravity and neutral point, and the centre of pressure moving back when the flow separates
export function staticMoment(alpha, w) {
  const s = separation(alpha, w);
  return w.c.cm0 + w.cmAlpha * Math.sin(alpha) * lerp(1, 0.5, s) - s * w.c.cmSep * Math.sin(alpha);
}

// How much of each control is left in separated flow (never zero)
export const controlShare = (full, s) => lerp(1, full, s);

// Stall buffet 0..1: starts with the warning, full once the flow has separated. For the picture and sound only, no force.
export function buffetLevel(alpha, w, qRatio) {
  const crit = alpha < 0 ? w.critNeg : w.crit, warn = alpha < 0 ? w.warnNeg : w.warn;
  return smooth(warn, crit + 5 * DEG, Math.abs(alpha)) * clamp(qRatio / 0.4, 0, 1);
}

// Warning state: NORMAL, APPROACHING_STALL, STALLED, RECOVERING. One degree of slack both ways, so it never flickers.
// It only drives warnings; no force depends on it.
export function stallState(prev, alpha, w, dt) {
  const A = Math.abs(alpha), crit = alpha < 0 ? w.critNeg : w.crit, warn = alpha < 0 ? w.warnNeg : w.warn, slack = DEG;
  const st = prev || { name: 'NORMAL', time: 0 };
  let next = st.name;
  if (A > crit) next = 'STALLED';
  else if (st.name === 'STALLED') { if (A < crit - slack) next = 'RECOVERING'; }
  else if (st.name === 'RECOVERING') { if (A < warn - slack && st.time > 0.7) next = 'NORMAL'; }
  else if (A > warn) next = 'APPROACHING_STALL';
  else if (A < warn - slack) next = 'NORMAL';
  st.time = next === st.name ? st.time + dt : 0;
  st.name = next;
  return st;
}
