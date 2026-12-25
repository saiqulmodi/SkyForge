// Fixed-wing flight on standard aerodynamics (user, 03-Nov-2026: rolling, pitching, turning and speed must follow
// real flight rules, and each aircraft must fly like itself). Per unit mass, from each aircraft's own data:
//   Lift   L = 1/2 rho V^2 S CL       CL from the angle of attack: one smooth curve through the stall (src/physics/aeroModel.js)
//   Drag   D = 1/2 rho V^2 S (cd0 + CL^2 / (pi e AR) + separated flow)   so a hard turn costs speed; wave drag near Mach 1
//   Pitch  M = 1/2 rho V^2 S c Cm     the nose turns by its inertia: stability, damping, elevator, stalled flow (25-Dec-2026)
//   Thrust jets fall with air density; a propeller gives constant power, so its thrust falls with speed
//   Weight acts straight down on the true 3D velocity     so a nose-down aircraft dives and gains speed
//   Air    International Standard Atmosphere for density and the speed of sound
//   Turns  lift tilts with the bank: turn rate = g tan(bank) / V and load factor n = 1 / cos(bank) come out of this
// Stick -> elevator: a flight computer / automatic trim (the pilot's help, see FLIGHT_MODES in aeroConfig.js) works out the
// elevator that gives the g asked for, and the elevator then has to do it with the air it has. Rolling and yawing go at each
// type's rates. Rudder yaws a little and the sideslip rolls the aircraft the same way. Hands off, the bank stays and the flight path is held (user, 01-Nov-2026).
// The helicopter has its own model in aero.js.
import * as THREE from 'three';
import { FLIGHT_MODES, DEFAULT_MODE } from './aeroConfig.js';
import { clamp, smooth, wingOf, airflowAngles, liftCoefficient, alphaForLift, dragCoefficient, separation, separatedDrag,
  staticMoment, controlShare, buffetLevel, stallState } from './aeroModel.js';

const G = 9.81;
const KT_TO_MS = 1 / 1.94384;
const RHO0 = 1.225;
const AB_GATE = 0.7;

// thrust, afterburner: full-power jet acceleration at sea level (m/s2); powerPerKg: propeller power (W/kg);
// wave: drag factor from Mach 0.85 to 1.25; nMax, nMin: g limits; roll, pitch, yaw: rad/s at full control;
// rollLag: seconds for a roll to build up; spool: how fast the engine follows the throttle (1/s);
// fbw: flight computer keeps the wing below the stall; bankMax: bank limit (rad); vne, mmo: never-exceed speed (kt) and Mach;
// gTolerance: g the pilot holds without greying out (a g-suit in the fighter; the fighter's pilot model is src/physics/pilotG.js)
// Fighter (09-Nov-2026): roll 4.2 rad/s = 240 deg/s at full control, like a real fly-by-wire fighter.
export const AIR = {
  fighter: { thrust: 7.5, afterburner: 14, wave: 1.85, nMax: 9, nMin: -3, roll: 4.2, pitch: 0.7, yaw: 0.2, rollLag: 0.15, spool: 1.2, fbw: true, vne: 800, mmo: 2.0, gTolerance: 6.5 },
  trainer: { thrust: 3.2, powerPerKg: 48, wave: 1, nMax: 6, nMin: -3, roll: 1.2, pitch: 0.6, yaw: 0.25, rollLag: 0.25, spool: 2.0, vne: 230, mmo: 0.6, gTolerance: 4.5 },
  airliner: { thrust: 3.0, wave: 1.3, nMax: 2.5, nMin: -1, roll: 0.4, pitch: 0.2, yaw: 0.06, rollLag: 0.6, spool: 0.25, bankMax: 45 * Math.PI / 180, vne: 340, mmo: 0.82, gTolerance: 4.5 }
};

const DEG = Math.PI / 180;
const MAX_STEP = 1 / 120;   // s: a frame is flown in equal steps no longer than this, so the flight does not depend on the frame rate
const clMaxOf = (p) => p.cl0 + p.clAlpha * p.stallAoA;

// International Standard Atmosphere: density ratio and speed of sound at a height in metres above sea level
export function atmosphere(hM) {
  const h = clamp(hM, 0, 20000);
  const t = 1 - 2.2558e-5 * Math.min(h, 11000);
  const sigma = t ** 4.2559 * (h > 11000 ? Math.exp(-(h - 11000) / 6342) : 1);
  return { sigma, soundMs: 340.3 * Math.sqrt(t) };
}

const dragShare = (cl, p) => Math.abs(cl) / (Math.PI * p.oswaldEfficiency * p.aspectRatio);

// Drag factor of the shock waves: rises smoothly towards Mach 1 and eases off well past it
function waveFactor(v, air, atm) {
  const mach = v / atm.soundMs;
  return 1 + (air.wave - 1) * smooth(0.8, 0.98, mach) * (1 - smooth(1.2, 1.45, mach));
}

// Parasite + wave drag per unit mass
const parasiteDrag = (v, p, air, atm) => 0.5 * RHO0 * atm.sigma * v * v * p.wingArea * p.cd0 * waveFactor(v, air, atm) / p.mass;

// Engine thrust per unit mass at this power, speed and air density
function thrustAccel(power01, afterburner, v, air, atm) {
  if (air.powerPerKg) return power01 * Math.min(air.thrust * atm.sigma, air.powerPerKg * atm.sigma / Math.max(1, v));
  // Afterburning jet: 70 % throttle is full dry thrust, and thrust climbs on without a jump as the burner lights
  if (air.afterburner) {
    const thrust = power01 <= AB_GATE
      ? air.thrust * power01 / AB_GATE
      : air.thrust + (air.afterburner - air.thrust) * (power01 - AB_GATE) / (1 - AB_GATE);
    return thrust * atm.sigma ** 0.7;
  }
  return power01 * air.thrust * atm.sigma ** 0.7;
}

// Take-off / landing roll: engine against air drag and tyre rolling resistance (0.02 g)
export function groundRollAccel(state, type, p, v, hM) {
  const air = AIR[type], atm = atmosphere(hM);
  return thrustAccel(state.power / 100, state.isAfterburner, v, air, atm) - parasiteDrag(v, p, air, atm) - (v > 0.5 ? 0.02 * G : 0);
}

// Throttle (0..1) that holds speed v on a steady path of angle gammaRad (used to trim a final approach)
export function trimThrottle(type, p, v, gammaRad, hM) {
  const air = AIR[type], atm = atmosphere(hM);
  const cl = clMaxOf(p) * (p.stallKt * KT_TO_MS / v) ** 2 / atm.sigma;
  const drag = parasiteDrag(v, p, air, atm) + G * dragShare(cl, p);
  const fullDry = air.afterburner ? AB_GATE : 1;
  return clamp((drag + G * Math.sin(gammaRad)) / thrustAccel(fullDry, false, v, air, atm) * fullDry, 0, fullDry);
}

// Angle of attack for steady flight at speed v
export function trimAlpha(p, v, hM) {
  const cl = clMaxOf(p) * (p.stallKt * KT_TO_MS / v) ** 2 / atmosphere(hM).sigma;
  return (cl - p.cl0) / p.clAlpha;
}

// Lift per unit mass (m/s2) at this angle of attack and airspeed: the ground run in index.html uses the same lift curve
export function liftAccel(alpha, v, p, type, hM) {
  return 0.5 * RHO0 * atmosphere(hM).sigma * v * v * p.wingArea * liftCoefficient(alpha, wingOf(type, p)) / p.mass;
}

// Forget the turning motion and the stall (new start, wheels on the ground): the next step in the air starts trimmed
export function resetAero(state) {
  state.pitchRate = null;
  state.rollRate = 0;
  state.yawSlip = 0;
  state.spin = 0;
  state.elevator = null;
  state.trimA = null;
  state.stallSt = null;
  state.stalled = false;
  state.buffet = 0;
  state.lastWind = null;
  if (state.aero) state.aero.status = 'NORMAL';
}

// A gust changes the speed through the air at once, because the aircraft's own mass keeps its speed over the ground
// (mode switch gustInertia). wind: velocity of the air over the ground, m/s. state.vel is the speed through the air.
export function feelGust(state, wind) {
  if (!state.lastWind) { state.lastWind = wind.clone(); return; }
  state.vel.add(state.lastWind).sub(wind);
  state.lastWind.copy(wind);
}

const q = new THREE.Quaternion();
const qInv = new THREE.Quaternion();
const dq = new THREE.Quaternion();
const nose = new THREE.Vector3();
const up = new THREE.Vector3();
const right = new THREE.Vector3();
const vHat = new THREE.Vector3();
const vBody = new THREE.Vector3();
const liftDir = new THREE.Vector3();
const accel = new THREE.Vector3();
const pathRate = new THREE.Vector3();
const axis = new THREE.Vector3();
const velSafe = new THREE.Vector3();
const flow = { alpha: 0, beta: 0 };

// input: { pitch: +1 pull .. -1 push, roll: +1 right, yaw: +1 left, autoAltFt: null or error to the target altitude,
//          wingsLevel: autopilot levels the wings, gentleRoll: NAV limits the roll rate, hM: height above sea level,
//          massKg: weight now (fighter: take-off weight minus the fuel burnt; the profile's mass = full tanks),
//          limiterOff: fighter only, the flight computer's angle-of-attack limiter switched off (stall, wing drop, spin),
//          dragAdd: extra share of parasite drag from the stores under the wings (0.2 = 20 % more), rollScale: roll rate
//          factor with heavy stores (1 = clean), mode: 'arcade' | 'realistic' | 'simulation' (FLIGHT_MODES),
//          flaps, gear: 0..1 (the game has no flap lever yet and does not send them) }
// state.vel is the velocity through the air; the wind is added to the position by the game loop.
export function stepFixedWingAir(state, input, p, type, dt) {
  if (!(dt > 0)) return;
  const n = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
  for (let i = 0; i < n; i++) stepOnce(state, input, p, type, dt / n);
}

function stepOnce(state, input, p, type, dt) {
  const air = AIR[type], mode = FLIGHT_MODES[input.mode] || FLIGHT_MODES[DEFAULT_MODE];
  const atm = atmosphere(input.hM);
  const w = wingOf(type, p, input.flaps), c = w.c;
  const mass = input.massKg || p.mass;
  const limiterOff = !!(air.fbw && input.limiterOff);
  const guarded = (air.fbw || mode.protectAll) && !limiterOff;   // a flight computer keeps the wing below the stall

  q.setFromEuler(state.rot);
  nose.set(0, 0, -1).applyQuaternion(q);
  up.set(0, 1, 0).applyQuaternion(q);
  right.set(1, 0, 0).applyQuaternion(q);

  velSafe.copy(state.vel);
  const v = Math.max(1, state.vel.length());
  vHat.copy(state.vel).divideScalar(v);
  vBody.copy(state.vel).applyQuaternion(qInv.copy(q).invert());
  const { alpha, beta } = airflowAngles(vBody, flow);
  const gamma = Math.asin(clamp(vHat.y, -1, 1));
  state.aoa = alpha;

  // Dynamic pressure, and the g the wing gives at its maximum lift with it. The controls bite with it too.
  const rho = RHO0 * atm.sigma, Q = 0.5 * rho * v * v, QS = Q * p.wingArea;
  const nAvail = QS * w.clMax / (mass * G);
  const qRatio = QS * w.clMax / (p.mass * G);
  const ctrl = clamp(qRatio, 0.2, 1);
  const s = separation(alpha, w);

  // ---------- What the pilot asks for: a load factor (g) ----------
  // Hands off holds the flight path: n = cos(gamma) / cos(bank), as far as the bank allows
  const cosBank = Math.cos(state.rot.z);
  const hold = cosBank >= 0.34
    ? Math.cos(gamma) / cosBank
    : 1 + (Math.cos(gamma) / 0.34 - 1) * clamp((cosBank + 0.1) / 0.44, 0, 1);
  const autopilot = input.autoAltFt !== null && input.autoAltFt !== undefined;
  let nCmd;
  if (autopilot) {
    const vsLimit = Math.min(25, v * 0.2);
    const vsWanted = clamp(input.autoAltFt * 0.3048 * 0.08, -vsLimit, vsLimit);
    nCmd = hold + clamp((vsWanted - state.vel.y) * 0.06, -0.5, 0.5);
  } else {
    // Keyboard and touch stick are all-or-nothing, so the stick moves over a moment: a tap asks for a little g
    // (a gentle flare), holding it asks for the limit. Same smoothing on a pad, so all inputs fly alike.
    const stickGoal = input.pitch, rate = (Math.abs(stickGoal) > Math.abs(state.stick || 0) ? 1.5 : 3) * dt;
    state.stick = (state.stick || 0) + clamp(stickGoal - (state.stick || 0), -rate, rate);
    const demand = state.stick ** 3;
    // Stick moved, or the wing at its limit: the path you are on now becomes the one held when you let go
    const atLimit = Math.abs(alpha) > p.stallAoA * 0.95 || nAvail < 1;
    if (Math.abs(state.stick) > 0.02 || atLimit || state.holdGamma === null || state.holdGamma === undefined) state.holdGamma = gamma;
    const pathError = clamp((state.holdGamma - gamma) * v * 0.5 / G, -0.5, 0.5);
    nCmd = demand >= 0 ? hold + pathError + demand * (air.nMax - hold) : hold + pathError + demand * (hold - air.nMin);
  }
  nCmd = clamp(nCmd, air.nMin, air.nMax);
  const stick = autopilot ? 0 : state.stick || 0;

  // ---------- Forces per unit mass ----------
  // Lift across the airflow in the airframe's plane of symmetry, drag against the airflow, thrust along the nose, weight down
  const cl = liftCoefficient(alpha, w);
  const cd = dragCoefficient(alpha, cl, w, p.cd0 * waveFactor(v, air, atm) * (1 + (input.dragAdd || 0)), input.gear);
  const lift = QS * cl / mass, drag = QS * cd / mass;
  liftDir.crossVectors(right, vHat);
  if (liftDir.lengthSq() > 1e-6) liftDir.normalize(); else liftDir.copy(up);
  const side = clamp(-beta * v * v * 0.002, -2 * G, 2 * G);
  // The fighter's flight computer eases the engines back as it nears its speed limit, so power alone cannot overspeed it.
  // A steep dive still can.
  const ias = v * Math.sqrt(atm.sigma) * 1.94384, mach = v / atm.soundMs;
  const speedGuard = air.fbw ? clamp((air.vne - ias) / 50, 0, 1) * clamp((air.mmo - mach) / 0.1, 0, 1) : 1;
  const thrust = thrustAccel(state.power / 100, state.isAfterburner, v, air, atm) * speedGuard * p.mass / mass;
  accel.copy(nose).multiplyScalar(thrust)
    .addScaledVector(liftDir, lift)
    .addScaledVector(vHat, -drag)
    .addScaledVector(right, side);
  // Load factor: the force along the airframe's vertical axis (+ = pushes the pilot into the seat) over the weight.
  // Thrust runs along the nose, so this is the aerodynamic normal force.
  state.loadG = accel.dot(up) / G;
  if (type === 'fighter') state.maxG = Math.max(state.maxG || 1, state.loadG);
  accel.y -= G;

  // How fast the flight path itself is turning
  pathRate.crossVectors(vHat, accel).divideScalar(v);
  const pathPitch = pathRate.dot(right), pathYaw = pathRate.dot(up), pathRoll = -pathRate.dot(nose);

  // ---------- Pitch: moment -> angular acceleration -> pitch rate ----------
  const pitchM = QS * w.chord / c.inertia.pitch;                      // rad/s2 per unit of moment coefficient
  const damp = c.cmQ * w.chord / (2 * v);                             // per rad/s of pitch rate
  const elevPower = c.cmDe * controlShare(c.elevSep, s);              // per rad of elevator
  const thrustM = thrust * mass * c.thrustArmM / c.inertia.pitch;     // rad/s2
  const elevatorFor = (a) => clamp(-(staticMoment(a, w) + (pitchM > 1e-4 ? clamp(thrustM / pitchM, -0.2, 0.2) : 0)) / c.cmDe, -w.deMax, w.deMax);
  if (state.pitchRate === null || state.pitchRate === undefined) state.pitchRate = clamp(pathPitch, -air.pitch, air.pitch);

  // Help from the flight computer (fighter) or the automatic trim (the others): the elevator that brings the wing to the
  // angle of attack for the g asked for. The fighter's stops short of the stall. In the others, holding full back stick
  // takes the wing past it, and once the flow separates the pilot's stick works the elevator directly (help fades out).
  const deep = stick > 0.9;
  const alphaTop = guarded ? p.stallAoA * mode.alphaShare : limiterOff && deep ? p.stallAoA * 1.6 : !air.fbw && deep ? w.crit * 1.1 : p.stallAoA * 0.98;
  const alphaBottom = -w.linNeg * 0.98;   // the fighter keeps its negative limit with the limiter off: held forward stick must recover a spin
  const alphaFor = (g) => clamp(alphaForLift(clamp(w.clMax * g / Math.max(nAvail, 1e-3), w.clMin, w.clMax), w), alphaBottom, alphaTop);
  const deepPull = !guarded && deep && w.clMax * nCmd / Math.max(nAvail, 1e-3) > w.clMax;
  const alphaCmd = deepPull ? alphaTop : alphaFor(nCmd);
  const rateCmd = clamp(pathPitch + 4 * ctrl * (alphaCmd - alpha), -air.pitch, air.pitch);
  const helped = pitchM > 1e-4
    ? ((8 * (rateCmd - state.pitchRate) - thrustM) / pitchM - staticMoment(alpha, w) - damp * state.pitchRate) / elevPower : 0;

  // Direct stick: hands off the elevator stays where the pilot trimmed it (the trim follows slowly), full stick = full travel.
  // The stick gets heavy with speed: the pilot cannot pull past the aircraft's g limit.
  const alphaHold = alphaFor(hold);
  if (state.trimA === null || state.trimA === undefined) state.trimA = alphaHold;
  if (Math.abs(stick) < 0.05 && s < 0.05) state.trimA += (alphaHold - state.trimA) * Math.min(1, dt / 6);
  const deTrim = elevatorFor(state.trimA), push = Math.abs(stick) * (0.4 + 0.6 * stick * stick);
  let direct = deTrim + push * ((stick >= 0 ? w.deMax : -w.deMax) - deTrim);
  if (nAvail > air.nMax) direct = Math.min(direct, elevatorFor(alphaFor(air.nMax)) - damp * pathPitch / c.cmDe);
  if (nAvail * -w.clMin / w.clMax > -air.nMin) direct = Math.max(direct, elevatorFor(alphaFor(air.nMin)) - damp * pathPitch / c.cmDe);

  const help = air.fbw || mode.protectAll ? 1 : mode.holdPath || autopilot ? 1 - s : 0;
  const deWanted = clamp(direct + (clamp(helped, -w.deMax, w.deMax) - direct) * help, -w.deMax, w.deMax);
  if (state.elevator === null || state.elevator === undefined) state.elevator = deWanted;
  state.elevator += (deWanted - state.elevator) * Math.min(1, dt / 0.04);   // the elevator's own small delay
  const cm = staticMoment(alpha, w) + damp * state.pitchRate + elevPower * state.elevator;
  state.pitchRate = clamp(state.pitchRate + (pitchM * cm + thrustM) * dt, -2.5, 2.5);

  // ---------- Stall state (warnings only) ----------
  state.stallSt = stallState(state.stallSt, alpha, w, dt);
  state.stalled = state.stallSt.name === 'STALLED';
  state.buffet = buffetLevel(alpha, w, qRatio);

  // ---------- Roll and yaw ----------
  // Roll builds up over a moment; the autopilot is gentle; sideslip rolls the aircraft (rudder banks it)
  let rollWanted = -input.roll * air.roll * (input.rollScale || 1) * ctrl * controlShare(c.ailSep, s) + 1.5 * beta * (1 - s);
  if (input.wingsLevel) rollWanted += clamp(-state.rot.z * 0.5, -0.35, 0.35);
  if (input.gentleRoll) rollWanted = clamp(rollWanted, -0.35, 0.35);
  if (air.bankMax) {   // a heavy aircraft is held inside its bank limit
    if (state.rot.z > air.bankMax) rollWanted = Math.min(rollWanted, -(state.rot.z - air.bankMax));
    else if (state.rot.z < -air.bankMax) rollWanted = Math.max(rollWanted, -air.bankMax - state.rot.z);
  }
  // Each wing has its own angle of attack: a roll adds to it on the wing going down, sideslip on the wing it comes from.
  // Attached, the difference in lift is what damps the roll. Past the stall the wing going down LOSES lift and gains drag,
  // so it keeps falling and pulls the nose round: wing drop, and a spin if the stick is held back. It is all one turning
  // motion about the airflow, so drag and rudder add their share about that axis; fuselage and tail slow it down.
  const rollRate = state.rollRate || 0, YAW_LAG = 0.15;
  const rudder = input.yaw * air.yaw * ctrl * controlShare(c.rudSep, s) / YAW_LAG;   // rad/s2
  let rollDamp = rollRate, spinUp = 0;
  if (mode.departure && !guarded) {
    const arm = 0.35 * w.span, fromRoll = clamp(rollRate * arm / v, -0.6, 0.6);
    const built = c.rigDeg * DEG / 2 - 0.08 * beta;                     // unequal wings and sideslip; trimmed out while attached
    const aL = alpha + fromRoll + built, aR = alpha - fromRoll - built;
    const lost = (liftCoefficient(aL, w) - liftCoefficient(aR, w)) / w.a - 2 * built;
    rollDamp = lost * v / (2 * arm) + s * c.spinDamp * rollRate;        // = rollRate exactly while both wings are attached
    const dragYaw = QS * 0.35 * w.span * (separatedDrag(aL, w) - separatedDrag(aR, w)) / c.inertia.yaw;
    spinUp = s * Math.sin(alpha) * (dragYaw + 2 * rudder);
  }
  state.rollRate = clamp(rollRate + (rollWanted - rollDamp) * Math.min(1, dt / air.rollLag) + spinUp * dt, -7, 7);

  // Yaw: the rudder and the fin turn the nose into the airflow. The fin loses much of its grip in the stalled wing's wake.
  const slip = state.yawSlip || 0;
  state.yawSlip = clamp(slip + (rudder * (1 - s) - slip / YAW_LAG
    - 2 * beta * controlShare(c.finSep, s) * clamp(qRatio / 0.2, 0, 1) / YAW_LAG) * dt, -3.5, 3.5);
  state.spin = s * state.rollRate;                                      // autorotation, rad/s (+ = to the left)
  const follow = smooth(0.02, 0.2, qRatio);                             // with hardly any air the nose no longer follows the path

  // Limits the game reacts to: never-exceed speed (past 20 % over it the structure fails)
  state.overspeed = ias > air.vne || mach > air.mmo;
  if (ias > air.vne * 1.2 || mach > air.mmo * 1.2) state.structuralFail = true;

  // ---------- Integration ----------
  state.vel.addScaledVector(accel, dt);
  // Near and past the stall the lift that rolls the aircraft acts square to the airflow, so it rolls about the airflow
  // and not about the nose (otherwise the roll would turn angle of attack into sideslip)
  const aboutAir = mode.departure && !guarded ? smooth(0.4 * w.crit, w.crit, Math.abs(alpha)) : 0;
  const aRoll = clamp(alpha, -Math.PI / 2, Math.PI / 2) * aboutAir;
  axis.set(state.pitchRate, pathYaw * follow + state.yawSlip + state.rollRate * Math.sin(aRoll), state.rollRate * Math.cos(aRoll) + pathRoll * follow);
  const angle = axis.length() * dt;
  if (angle > 1e-7) {
    axis.normalize();
    q.multiply(dq.setFromAxisAngle(axis, angle)).normalize();
  }
  // Never let a broken number into the game: keep the last good motion and start the turning afresh
  if (!Number.isFinite(state.vel.lengthSq() + q.x + q.y + q.z + q.w + state.pitchRate + state.rollRate + state.yawSlip)) {
    state.vel.copy(Number.isFinite(velSafe.lengthSq()) ? velSafe : velSafe.set(0, 0, 0));
    resetAero(state);
    return;
  }
  if (angle > 1e-7) state.rot.setFromQuaternion(q, 'YXZ');

  // Readings for the cockpit, the debug panel and the tests
  const o = state.aero || (state.aero = {});
  o.status = state.stallSt.name;
  o.alpha = alpha; o.beta = beta; o.gamma = gamma; o.pitch = Math.asin(clamp(nose.y, -1, 1));
  o.crit = alpha < 0 ? -w.critNeg : w.crit; o.warn = alpha < 0 ? -w.warnNeg : w.warn;
  o.tas = v; o.q = Q; o.rho = rho; o.cl = cl; o.cd = cd; o.cm = cm;
  o.liftN = lift * mass; o.dragN = drag * mass; o.thrustN = thrust * mass; o.momentNm = QS * w.chord * cm;
  o.n = state.loadG; o.elevator = state.elevator; o.separation = s; o.buffet = state.buffet; o.mass = mass;
}
