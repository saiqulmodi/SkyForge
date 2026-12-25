// Angle of attack, stall and recovery checks (25-Dec-2026), on the game's own src/physics/*.js, no browser needed.
// The 12 scenarios of the user's request, for the fighter, the trainer and the airliner.
// Run: node tools/test_stall.mjs      (exit code 1 when a check fails)
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const THREE_URL = new URL('vendor/three/build/three.module.js', ROOT).href;
register('data:text/javascript,' + encodeURIComponent(`
  export async function resolve(spec, ctx, next) {
    if (spec === 'three') return { url: ${JSON.stringify(THREE_URL)}, shortCircuit: true };
    return next(spec, ctx);
  }`), pathToFileURL('./'));
const THREE = await import('three');
const F = await import(new URL('src/physics/flight.js', ROOT).href);
const M = await import(new URL('src/physics/aeroModel.js', ROOT).href);
const { AERO, FLIGHT_MODES, validateAero } = await import(new URL('src/physics/aeroConfig.js', ROOT).href);

const G = 9.81, KT = 1 / 1.94384, DEG = 180 / Math.PI, RHO0 = 1.225;
const TYPES = ['fighter', 'trainer', 'airliner'];
const P = {};
for (const type of TYPES) {
  const src = readFileSync(new URL(`src/aircraft/${type}.js`, ROOT), 'utf8');
  P[type] = {};
  for (const k of ['mass', 'wingArea', 'aspectRatio', 'oswaldEfficiency', 'cd0', 'cl0', 'clAlpha', 'stallAoA', 'stallKt', 'approachKt']) P[type][k] = Number(src.match(new RegExp(`\\b${k}:\\s*([\\d.]+)`))[1]);
}
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); if (!ok) failed++; };

// level flight, trimmed, wings level (or banked)
function start(type, kt, hM, power, bankDeg = 0) {
  const v = kt * KT;
  return { pos: new THREE.Vector3(0, hM, 0), vel: new THREE.Vector3(0, 0, -v), rot: new THREE.Euler(F.trimAlpha(P[type], v, hM), 0, -bankDeg / DEG, 'YXZ'), power, isAfterburner: false };
}
function fly(s, type, sec, input = {}, dt = 1 / 60) {
  const log = [], steps = Math.round(sec / dt);
  for (let i = 0; i < steps; i++) {
    const inp = Object.assign({ pitch: 0, roll: 0, yaw: 0, autoAltFt: null, hM: s.pos.y }, typeof input === 'function' ? input(i * dt, s) : input);
    if (inp.power !== undefined) s.power = inp.power;
    F.stepFixedWingAir(s, inp, P[type], type, dt);
    s.pos.addScaledVector(s.vel, dt);
    log.push(Object.assign({ t: (i + 1) * dt, v: s.vel.length(), y: s.pos.y, vy: s.vel.y, stalled: s.stalled, roll: s.rollRate, pitchRate: s.pitchRate }, s.aero));
  }
  return log;
}
const last = (a) => a[a.length - 1], max = (a, f) => Math.max(...a.map(f)), min = (a, f) => Math.min(...a.map(f));
const finite = (s) => Number.isFinite(s.vel.lengthSq() + s.pos.lengthSq() + s.rot.x + s.rot.y + s.rot.z + s.pitchRate + s.rollRate + s.yawSlip);

// 0. Aircraft data and coefficient curves
for (const type of TYPES) {
  const bad = validateAero(type, P[type]);
  check(`0 ${type}: aircraft data is consistent`, bad.length === 0, bad.join('; '));
  const w = M.wingOf(type, P[type]), step = 0.05 / DEG;
  let jumpL = 0, jumpD = 0, jumpM = 0, best = -9, bestAt = 0;
  for (let a = -Math.PI; a < Math.PI; a += step) {
    const c0 = M.liftCoefficient(a, w), c1 = M.liftCoefficient(a + step, w);
    jumpL = Math.max(jumpL, Math.abs(c1 - c0));
    jumpD = Math.max(jumpD, Math.abs(M.dragCoefficient(a + step, c1, w, 0.02) - M.dragCoefficient(a, c0, w, 0.02)));
    jumpM = Math.max(jumpM, Math.abs(M.staticMoment(a + step, w) - M.staticMoment(a, w)));
    if (c0 > best) { best = c0; bestAt = a; }
  }
  check(`0 ${type}: lift, drag and moment have no jump from -180 to 180 deg`, jumpL < 0.012 && jumpD < 0.01 && jumpM < 0.01, `largest change in 0.05 deg: CL ${jumpL.toFixed(4)}, CD ${jumpD.toFixed(4)}, Cm ${jumpM.toFixed(4)}`);
  check(`0 ${type}: the most lift is at the critical angle and equals the profile's maximum`, Math.abs(bestAt - w.crit) < 0.2 / DEG && Math.abs(best - (P[type].cl0 + P[type].clAlpha * P[type].stallAoA)) < 0.005, `CL ${best.toFixed(2)} at ${(bestAt * DEG).toFixed(1)} deg`);
  const past = M.liftCoefficient(w.crit + 8 / DEG, w), dPast = M.dragCoefficient(w.crit + 8 / DEG, past, w, 0.02), dBefore = M.dragCoefficient(w.crit - 3 / DEG, best, w, 0.02);
  check(`0 ${type}: 8 deg past it the wing keeps some lift, with much more drag`, past < best * 0.9 && past > best * 0.5 && dPast > dBefore * 1.5, `lift ${(past / best * 100).toFixed(0)} %, drag x${(dPast / dBefore).toFixed(1)}`);
  let worst = 0;
  for (let c = w.clMin * 0.98; c < w.clMax * 0.98; c += 0.05) worst = Math.max(worst, Math.abs(M.liftCoefficient(M.alphaForLift(c, w), w) - c));
  check(`0 ${type}: angle for a wanted lift is the exact inverse of the curve`, worst < 1e-6, worst.toExponential(1));
  const wf = M.wingOf(type, P[type], 1);
  check(`0 ${type}: full flaps give more lift, more drag and an earlier stall`, wf.clMax > w.clMax + 0.2 && wf.crit < w.crit && M.dragCoefficient(0.1, 0.5, wf, 0.02) > M.dragCoefficient(0.1, 0.5, w, 0.02), `CLmax ${w.clMax.toFixed(2)} -> ${wf.clMax.toFixed(2)}`);
}
check('0 a symmetric aerofoil gives no lift at zero angle, a cambered one does', M.liftCoefficient(0, M.wingOf('trainer', { ...P.trainer, cl0: 0 })) === 0 && M.liftCoefficient(0, M.wingOf('trainer', P.trainer)) > 0.2);

// 1. Straight and level: hands off, at approach speed x 1.2 and 300 m, throttle for level flight
for (const type of TYPES) for (const mode of Object.keys(FLIGHT_MODES)) {
  const kt = P[type].approachKt * 1.2, hM = 300, s = start(type, kt, hM, 0);
  s.power = F.trimThrottle(type, P[type], kt * KT, 0, hM) * 100;
  const e = last(fly(s, type, 30, { mode })), clNeed = P[type].mass * G / (e.q * P[type].wingArea);
  check(`1 ${type} ${mode}: stable level flight, lift = weight`, Math.abs(e.vy) < 1.5 && Math.abs(e.v / KT - kt) < kt * 0.06 && Math.abs(e.cl / clNeed - 1) < 0.08 && e.status === 'NORMAL', `after 30 s: ${(e.v / KT).toFixed(0)} kt, AoA ${(e.alpha * DEG).toFixed(1)}, climb ${e.vy.toFixed(1)} m/s, CL ${e.cl.toFixed(2)} (weight needs ${clNeed.toFixed(2)})`);
}

// 2. Pitch is not angle of attack
{
  const o = M.airflowAngles(new THREE.Vector3(0, -10, -50), {});
  check('2 airflow 10 m/s from below at 50 m/s forward = AoA +11.3 deg', Math.abs(o.alpha * DEG - 11.31) < 0.01);
  const o2 = M.airflowAngles(new THREE.Vector3(10, 0, -50), {});
  check('2 air coming from the right = sideslip +11.3 deg, no AoA', Math.abs(o2.beta * DEG - 11.31) < 0.01 && Math.abs(o2.alpha) < 1e-9);
  const o3 = M.airflowAngles(new THREE.Vector3(0, -0.5, 0.1), {});
  check('2 hardly any airspeed: no meaningless angle', o3.alpha === 0 && o3.beta === 0);
  // the same angle of attack in a 40 deg climb and in level flight; banked 90 deg, pitch - path angle is not the AoA
  const at = (pitch, gamma, bank) => { const s = { pos: new THREE.Vector3(), vel: new THREE.Vector3(0, Math.sin(gamma / DEG) * 150, -Math.cos(gamma / DEG) * 150), rot: new THREE.Euler(pitch / DEG, 0, bank / DEG, 'YXZ'), power: 50 }; fly(s, 'fighter', 1 / 120, {}, 1 / 120); return s.aero; };
  const climb = at(45, 40, 0), level = at(5, 0, 0), knife = at(5, 0, 90);
  check('2 pitch 45 in a 40 deg climb = AoA 5, like pitch 5 in level flight', Math.abs(climb.alpha * DEG - 5) < 0.05 && Math.abs(level.alpha * DEG - 5) < 0.05, `${(climb.alpha * DEG).toFixed(2)} and ${(level.alpha * DEG).toFixed(2)}`);
  check('2 banked 90 deg, pitch 5 above the path is sideslip, not AoA', Math.abs(knife.alpha * DEG) < 0.1 && Math.abs(Math.abs(knife.beta * DEG) - 5) < 0.1, `AoA ${(knife.alpha * DEG).toFixed(2)}, sideslip ${(knife.beta * DEG).toFixed(2)}`);
}

// 3 + 4. Gradual stall with the power off, then recovery by lowering the nose. 5b: throttle alone does not end a stall
for (const type of TYPES) {
  const opt = { limiterOff: true }, crit = M.wingOf(type, P[type]).crit;
  const s = start(type, P[type].stallKt * 1.3, 4000, 0);
  const inLog = fly(s, type, 9, (t) => ({ ...opt, pitch: Math.min(1, t / 4) }));
  const first = inLog.find((x) => x.stalled), seen = inLog.map((x) => x.status);
  check(`3 ${type}: warning first, then the stall at the critical angle`, first && Math.abs(first.alpha - crit) < 1 / DEG && seen.indexOf('APPROACHING_STALL') >= 0 && seen.indexOf('APPROACHING_STALL') < seen.indexOf('STALLED'), first ? `stalled at ${(first.alpha * DEG).toFixed(1)} deg (critical ${(crit * DEG).toFixed(1)}), ${(first.v / KT).toFixed(0)} kt` : 'never stalled');
  const wLift = max(inLog, (x) => x.cl), dvMax = max(inLog.slice(1).map((x, i) => Math.abs(x.liftN - inLog[i].liftN) / (P[type].mass * G)), (x) => x);
  check(`3 ${type}: lift passes its maximum and never jumps`, last(inLog).cl < wLift && dvMax < 0.12, `largest change in 1/60 s: ${dvMax.toFixed(3)} g`);
  check(`3 ${type}: height is lost in the stall`, last(inLog).y < max(inLog, (x) => x.y) - 5, `${(max(inLog, (x) => x.y) - last(inLog).y).toFixed(0)} m`);
  // power only, stick still back
  const c = start(type, P[type].stallKt * 1.3, 4000, 0);
  fly(c, type, 9, (t) => ({ ...opt, pitch: Math.min(1, t / 4) }));
  const pow = fly(c, type, 4, { ...opt, pitch: 1, power: 70 });
  check(`4 ${type}: full power with the stick still back does not cancel the stall`, pow.slice(-60).some((x) => x.stalled));
  // stick a little forward + power
  const yStall = s.pos.y, rec = fly(s, type, 8, (t) => ({ ...opt, pitch: t < 1.5 ? -0.5 : 0, power: 70 }));
  const iOut = rec.findIndex((x) => !x.stalled);
  check(`4 ${type}: lowering the nose recovers, over time, not at once`, iOut > 3 && !rec.slice(-120).some((x) => x.stalled) && last(rec).status === 'NORMAL' && rec.some((x) => x.status === 'RECOVERING'), `attached after ${((iOut + 1) / 60).toFixed(2)} s, ${(yStall - min(rec, (x) => x.y)).toFixed(0)} m more height lost by 8 s`);
  check(`4 ${type}: AoA is never reset in one step`, max(rec.slice(1).map((x, i) => Math.abs(x.alpha - rec[i].alpha) * DEG), (x) => x) < 4);
}

// 5. Accelerated stall: much faster than the 1 g stall speed, at the same critical angle; Vs * sqrt(n) as the reference
for (const type of ['fighter', 'trainer']) {
  const crit = M.wingOf(type, P[type]).crit, vs = P[type].stallKt, s = start(type, vs * 1.7, 1000, 60, 60);
  const log = fly(s, type, 5, (t) => ({ limiterOff: true, pitch: Math.min(1, t / 2) })), hit = log.find((x) => x.stalled);
  const ktSea = hit ? hit.v / KT * Math.sqrt(F.atmosphere(1000).sigma) : 0, n = hit ? hit.liftN / (P[type].mass * G) : 0;
  check(`5 ${type}: accelerated stall well above the 1 g stall speed`, hit && ktSea > vs * 1.25 && n > 1.6 && Math.abs(hit.alpha - crit) < 1 / DEG, hit ? `${ktSea.toFixed(0)} kt (1 g: ${vs}) at ${n.toFixed(2)} g, AoA ${(hit.alpha * DEG).toFixed(1)}` : 'never stalled');
  check(`5 ${type}: agrees with Vs x sqrt(n) within 4 %`, hit && Math.abs(ktSea / (vs * Math.sqrt(n)) - 1) < 0.04, hit ? `${ktSea.toFixed(0)} vs ${(vs * Math.sqrt(n)).toFixed(0)} kt` : '');
}
{
  // energy: a hard level turn costs speed, straight flight at the same power does not
  const a = start('fighter', 400, 3000, 60), b = start('fighter', 400, 3000, 60, 75);
  const e = (s) => 0.5 * s.vel.lengthSq() + G * s.pos.y, a0 = e(a), b0 = e(b);
  fly(a, 'fighter', 8, {}); const t = fly(b, 'fighter', 8, { pitch: 0.9 });
  check('5 a hard turn costs energy', e(b) - b0 < e(a) - a0 - 5000, `straight ${((e(a) - a0) / G).toFixed(0)} m, ${max(t, (x) => x.n).toFixed(1)} g turn ${((e(b) - b0) / G).toFixed(0)} m of energy height`);
}

// 6. High angle of attack with the nose near the horizon
{
  const s = { pos: new THREE.Vector3(0, 3000, 0), vel: new THREE.Vector3(0, -30, -60), rot: new THREE.Euler(0, 0, 0, 'YXZ'), power: 0 };
  const e = fly(s, 'trainer', 1 / 60, {})[0];
  check('6 nose on the horizon, sinking 30 m/s at 60 m/s forward: AoA 26.6 deg, stalled', Math.abs(e.alpha * DEG - 26.6) < 0.5 && e.stalled && Math.abs(e.pitch * DEG) < 0.5, `pitch ${(e.pitch * DEG).toFixed(1)}, AoA ${(e.alpha * DEG).toFixed(1)}`);
}

// 7. Height: thinner air needs a higher true airspeed for the same lift
for (const type of TYPES) {
  const stallTas = (hM) => { const s = start(type, P[type].stallKt * 1.25 / Math.sqrt(F.atmosphere(hM).sigma), hM, 0); const hit = fly(s, type, 25, (t) => ({ limiterOff: true, autoAltFt: null, hM, pitch: t < 1 ? 0 : 0.15 })).find((x) => x.alpha > P[type].stallAoA * 0.97); return hit; };
  const lo = stallTas(0), hi = stallTas(8000), want = 1 / Math.sqrt(F.atmosphere(8000).sigma);
  const eas = (x, h) => x.v * Math.sqrt(F.atmosphere(h).sigma / Math.max(0.2, x.n));
  check(`7 ${type}: at 8,000 m the same angle needs ${want.toFixed(2)}x the true airspeed`, lo && hi && Math.abs(eas(hi, 8000) / eas(lo, 0) - 1) < 0.03 && Math.abs(hi.rho / RHO0 - F.atmosphere(8000).sigma) < 1e-9, lo && hi ? `sea level ${(lo.v / KT).toFixed(0)} kt, 8,000 m ${(hi.v / KT).toFixed(0)} kt` : 'not reached');
}
check('7 standard atmosphere: 0.909 kg/m3 at 3,000 m, 0.414 at 10,000 m', Math.abs(F.atmosphere(3000).sigma * RHO0 - 0.909) < 0.003 && Math.abs(F.atmosphere(10000).sigma * RHO0 - 0.4135) < 0.003);

// 8. Wind: only the speed through the air counts
{
  const run = (wind) => { const s = start('trainer', 110, 1500, 50), w = new THREE.Vector3(0, 0, wind), p0 = s.pos.z; let g = 0; for (let i = 0; i < 600; i++) { fly(s, 'trainer', 1 / 60, {}); s.pos.addScaledVector(w, 1 / 60); } g = (p0 - s.pos.z) / 10; return { e: s.aero, g }; };
  const calm = run(0), head = run(15);
  check('8 a steady 15 m/s headwind changes the ground speed, not lift, AoA or airspeed', Math.abs(calm.e.liftN - head.e.liftN) < 1 && Math.abs(calm.e.alpha - head.e.alpha) < 1e-6 && Math.abs(calm.g - head.g - 15) < 0.1, `ground ${calm.g.toFixed(1)} -> ${head.g.toFixed(1)} m/s, airspeed ${calm.e.tas.toFixed(1)} and ${head.e.tas.toFixed(1)}`);
  const s = start('trainer', 110, 1500, 50), v0 = s.vel.length();
  F.feelGust(s, new THREE.Vector3(0, 0, 0)); F.feelGust(s, new THREE.Vector3(0, 0, 5));
  check('8 a sudden 5 m/s headwind gust adds 5 m/s of airspeed at first', Math.abs(s.vel.length() - v0 - 5) < 1e-6);
  const u = start('trainer', 110, 1500, 50); F.feelGust(u, new THREE.Vector3()); F.feelGust(u, new THREE.Vector3(0, 6, 0));
  const a0 = fly(start('trainer', 110, 1500, 50), 'trainer', 1 / 60)[0].alpha, a1 = fly(u, 'trainer', 1 / 60)[0].alpha;
  check('8 an updraught of 6 m/s raises the angle of attack', (a1 - a0) * DEG > 4, `+${((a1 - a0) * DEG).toFixed(1)} deg`);
}

// 9. Extreme inputs: random full sticks for 3 minutes, every aircraft and mode, and bad starts
{
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const type of TYPES) for (const mode of Object.keys(FLIGHT_MODES)) {
    const s = start(type, 200, 6000, 100); let inp = {}, ok = true, rate = 0, g = 0;
    for (let i = 0; i < 180 * 20; i++) {
      if (i % 9 === 0) inp = { pitch: Math.round(rnd() * 2 - 1), roll: Math.round(rnd() * 2 - 1), yaw: Math.round(rnd() * 2 - 1), power: rnd() * 100, limiterOff: rnd() < 0.7, mode };
      const e = fly(s, type, 1 / 20, inp, 1 / 20)[0];
      if (s.pos.y < 500) s.pos.y = 6000;
      ok = ok && finite(s); rate = Math.max(rate, Math.abs(s.pitchRate), Math.abs(s.rollRate)); g = Math.max(g, Math.abs(e.n));
    }
    check(`9 ${type} ${mode}: 3 min of random full controls at 20 fps stays finite`, ok && rate <= 7 && g < 20, `fastest turn ${(rate * DEG).toFixed(0)} deg/s, most ${g.toFixed(1)} g`);
  }
  for (const [name, vel] of [['standing still', [0, 0, 0]], ['falling flat', [0, -80, 0]], ['flying backwards', [0, 0, 60]], ['sideways', [90, 0, 0]], ['Mach 3', [0, 0, -1000]]]) {
    const s = { pos: new THREE.Vector3(0, 5000, 0), vel: new THREE.Vector3(...vel), rot: new THREE.Euler(0, 0, 0, 'YXZ'), power: 50 };
    fly(s, 'trainer', 20, { pitch: 1 });
    check(`9 starting ${name}: finite after 20 s`, finite(s));
  }
  const s = start('fighter', 300, 3000, 70); s.vel.x = NaN; fly(s, 'fighter', 1, {});
  check('9 a broken number does not stay in the game', finite(s));
}

// 10. Frame rate: the same flight at 20, 30, 60, 120 and 240 frames a second. The stick moves at times that are a whole
// number of frames at every rate, so only the physics is compared
{
  const plan = (type) => (t) => ({ limiterOff: true, pitch: t < 1 - 1e-6 ? 0 : t < 5 - 1e-6 ? 0.7 : 0, roll: t > 0.5 - 1e-6 && t < 1 - 1e-6 ? 0.5 : 0 });
  for (const type of TYPES) {
    const out = [20, 30, 60, 120, 240].map((fps) => { const s = start(type, P[type].stallKt * 1.8, 3000, 60); fly(s, type, 8, plan(type), 1 / fps); return s; });
    const ref = out[4], dv = max(out, (s) => Math.abs(s.vel.length() - ref.vel.length())), da = max(out, (s) => Math.abs(s.aero.alpha - ref.aero.alpha) * DEG), dp = max(out, (s) => s.pos.distanceTo(ref.pos)), far = ref.pos.distanceTo(new THREE.Vector3(0, 3000, 0));
    check(`10 ${type}: 20 to 240 fps give the same flight`, dv < 0.5 && da < 0.2 && dp < far * 0.01, `speed within ${dv.toFixed(2)} m/s, AoA within ${da.toFixed(2)} deg, place within ${dp.toFixed(0)} m after ${far.toFixed(0)} m`);
  }
}

// 11. Negative angle of attack
for (const type of TYPES) {
  const w = M.wingOf(type, P[type]), cl = M.liftCoefficient(-w.critNeg, w);
  check(`11 ${type}: negative stall at its own angle (${AERO[type].critNegDeg} deg), lift falls off past it`, cl < 0 && M.liftCoefficient(-w.critNeg - 6 / DEG, w) > cl && M.liftCoefficient(-w.critNeg + 4 / DEG, w) > cl, `CL ${cl.toFixed(2)}`);
}
{
  const s = start('trainer', 120, 3000, 40), log = fly(s, 'trainer', 4, { mode: 'simulation', pitch: -1 });
  check('11 trainer, direct stick full forward: negative g and a negative stall', min(log, (x) => x.n) < -0.3 && log.some((x) => x.stalled && x.alpha < 0), `down to ${min(log, (x) => x.n).toFixed(1)} g, AoA ${(min(log, (x) => x.alpha) * DEG).toFixed(0)}`);
}

// 12. Controls past the stall: weaker, never gone. Unequal stall: deterministic, no random numbers
for (const type of TYPES) {
  const c = AERO[type];
  check(`12 ${type}: every control keeps part of its effect in separated flow`, [c.elevSep, c.ailSep, c.rudSep].every((k) => k > 0 && k < 1 && Math.abs(M.controlShare(k, 1) - k) < 1e-9 && M.controlShare(k, 0) === 1));
}
{
  const spun = (yaw) => { const s = start('trainer', 85, 4000, 0); fly(s, 'trainer', 1.2, { pitch: 1 }); s.rollRate = 0; s.rot.z = 0; return last(fly(s, 'trainer', 4, { pitch: 1, yaw })).roll; };
  check('12 the rudder still works in the stall and chooses the side of the wing drop', spun(1) > 0.8 && spun(-1) < -0.8, `left rudder ${(spun(1) * DEG).toFixed(0)}, right rudder ${(spun(-1) * DEG).toFixed(0)} deg/s`);
  const twice = [0, 1].map(() => { const s = start('trainer', 85, 4000, 0); fly(s, 'trainer', 10, { pitch: 1 }); return s.pos.toArray().join(); });
  check('12 the same stall flown twice ends at the same place (no random numbers)', twice[0] === twice[1]);
}

// 13. Flight modes: one physics, different help
{
  for (const type of TYPES) {
    const s = start(type, P[type].stallKt * 1.3, 4000, 0), log = fly(s, type, 12, { pitch: 1, mode: 'arcade' });
    check(`13 ${type} arcade: full back stick never stalls`, !log.some((x) => x.stalled), `max AoA ${(max(log, (x) => x.alpha) * DEG).toFixed(1)}`);
  }
  const s = start('fighter', 180, 4000, 30), log = fly(s, 'fighter', 8, { pitch: 1, mode: 'arcade', limiterOff: true });
  check('13 fighter arcade with the limiter switched off: stalls, but no spin', log.some((x) => x.stalled) && max(log, (x) => Math.abs(x.roll)) < 0.3);
  const z = start('fighter', 250, 3000, 0); z.rot.x = 1.35; z.vel.set(0, Math.sin(1.35) * 128, -Math.cos(1.35) * 128);
  const zl = fly(z, 'fighter', 26, {});
  check('13 fighter, limiter on, zoomed straight up to no airspeed: runs out of air, falls through and flies again', min(zl, (x) => x.v) < 25 && zl.some((x) => x.stalled) && last(zl).status === 'NORMAL', `slowest ${(min(zl, (x) => x.v) / KT).toFixed(0)} kt`);
}

// 14. Speed of the calculation
{
  const s = start('fighter', 300, 3000, 70), n = 60000, t0 = performance.now();
  for (let i = 0; i < n; i++) F.stepFixedWingAir(s, { pitch: 0.1, roll: 0, yaw: 0, autoAltFt: null, hM: 3000 }, P.fighter, 'fighter', 1 / 60);
  const us = (performance.now() - t0) / n * 1000;
  check('14 one frame of flight physics takes well under 0.1 ms', us < 100, `${us.toFixed(1)} microseconds`);
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
