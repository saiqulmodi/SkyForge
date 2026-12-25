// Aerodynamic data for each aircraft (25-Dec-2026, user: realistic angle of attack, stall and recovery).
//
// The wing itself (mass, wingArea, aspectRatio, oswaldEfficiency, cd0, cl0, clAlpha, stallAoA) stays in the aircraft's own
// profile (src/aircraft/*.js), so there is one source for it. This file adds what the stall and the pitching moment need.
//
// *** TEST COEFFICIENTS ***  These are plausible numbers for each class of aircraft, tuned for this game. They are not
// measured data of any real aircraft. Put documented data here to model a real type.
//
//   critNegDeg     negative critical angle of attack (deg). The positive one comes from the profile: see wingOf()
//   warnMarginDeg  the stall warning starts this many degrees before the critical angle
//   postStall      lift past the critical angle: [degrees past it, share of the maximum lift]; it goes on to 0 at 90 deg
//   sepDeg         the airflow is fully separated this many degrees past the critical angle
//   cd90           drag coefficient of the wing square to the airflow (separated flow)
//   cg, np         centre of gravity and neutral point, share of the mean chord. np - cg = static margin (stable when > 0)
//   cm0            pitching moment coefficient at zero angle of attack
//   cmSep          nose-down moment as the centre of pressure moves back in separated flow
//   cmQ            pitch damping (per rad of q c / 2V)
//   cmDe           elevator power (per rad, + = nose up); deMaxDeg: elevator travel
//   thrustArmM     thrust line below (+) or above (-) the centre of gravity
//   inertia        kg m2 about the roll, pitch and yaw axes
//   elevSep, ailSep, rudSep, finSep   share of the elevator, aileron, rudder and fin effect left in fully separated flow
//   rigDeg         how much more the left wing is set than the right one: no real wing pair is perfectly equal, so with no
//                  sideslip and no roll this decides which wing stalls first (never a random number)
//   spinDamp       how much the fuselage and tail slow a spin (share of the attached wing's own roll damping)
//   flaps          full flaps: added lift and drag coefficients, and how much earlier the wing stalls
//   gearCd         drag coefficient of the landing gear
export const AERO = {
  fighter: {
    critNegDeg: -20, warnMarginDeg: 2, sepDeg: 8, cd90: 1.7,
    postStall: [[0, 1], [5, 0.88], [10, 0.75], [16, 0.67], [25, 0.6], [38, 0.45]],
    cg: 0.33, np: 0.35, cm0: 0.01, cmSep: 0.24, cmQ: -5, cmDe: 0.9, deMaxDeg: 25, thrustArmM: 0,
    inertia: { roll: 31000, pitch: 160000, yaw: 180000 },
    elevSep: 0.7, ailSep: 0.35, rudSep: 0.6, finSep: 0.3, rigDeg: 0.3, spinDamp: 0.5,
    flaps: { dCl: 0.25, dCd: 0.03, dAlphaDeg: -2 }, gearCd: 0.02
  },
  trainer: {
    critNegDeg: -14, warnMarginDeg: 3, sepDeg: 8, cd90: 1.6,
    postStall: [[0, 1], [4, 0.88], [9, 0.72], [15, 0.64], [27, 0.6], [42, 0.45]],
    cg: 0.27, np: 0.39, cm0: 0.05, cmSep: 0.6, cmQ: -14, cmDe: 1.1, deMaxDeg: 24, thrustArmM: -0.05,
    inertia: { roll: 4200, pitch: 6200, yaw: 7800 },
    elevSep: 0.55, ailSep: 0.3, rudSep: 0.6, finSep: 0.5, rigDeg: 0.4, spinDamp: 0.6,
    flaps: { dCl: 0.6, dCd: 0.06, dAlphaDeg: -2 }, gearCd: 0.015
  },
  airliner: {
    critNegDeg: -12, warnMarginDeg: 3, sepDeg: 9, cd90: 1.6,
    postStall: [[0, 1], [4, 0.9], [9, 0.76], [15, 0.67], [28, 0.6], [43, 0.45]],
    cg: 0.28, np: 0.42, cm0: 0.06, cmSep: 0.65, cmQ: -20, cmDe: 1.4, deMaxDeg: 25, thrustArmM: 0.3,
    inertia: { roll: 1.6e7, pitch: 2.9e7, yaw: 3.9e7 },
    elevSep: 0.5, ailSep: 0.35, rudSep: 0.6, finSep: 0.6, rigDeg: 0.2, spinDamp: 0.5,
    flaps: { dCl: 0.9, dCd: 0.08, dAlphaDeg: -2 }, gearCd: 0.02
  }
};

// How much help the pilot gets. The forces and moments are the same in every mode; only these switches differ.
//   protectAll   every aircraft is held below the stall by the flight computer, not only the fighter
//   alphaShare   how close to the profile's stall angle the protection lets the wing go
//   holdPath     hands off, an aircraft without a flight computer still holds its flight path (automatic trim)
//   departure    each wing stalls on its own (wing drop, spin)
//   gustInertia  a change of wind is felt as a change of airspeed and angle of attack
//   limiterOff   the fighter starts with its angle-of-attack limiter switched off ([O] switches it back on)
export const FLIGHT_MODES = {
  arcade: { name: 'ARCADE', protectAll: true, alphaShare: 0.92, holdPath: true, departure: false, gustInertia: false, limiterOff: false },
  realistic: { name: 'REALISTIC', protectAll: false, alphaShare: 0.98, holdPath: true, departure: true, gustInertia: false, limiterOff: false },
  simulation: { name: 'SIMULATION', protectAll: false, alphaShare: 0.98, holdPath: false, departure: true, gustInertia: true, limiterOff: true }
};
export const DEFAULT_MODE = 'realistic';

// Problems in one aircraft's data (empty list = consistent). Run by tools/test_stall.mjs for every aircraft.
export function validateAero(type, p) {
  const c = AERO[type], bad = [];
  if (!c) return [`no aerodynamic data for ${type}`];
  const need = (ok, text) => { if (!ok) bad.push(`${type}: ${text}`); };
  for (const k of ['mass', 'wingArea', 'aspectRatio', 'oswaldEfficiency', 'cd0', 'clAlpha', 'stallAoA']) need(p[k] > 0, `${k} must be > 0`);
  need(p.clAlpha <= 2 * Math.PI, 'lift slope above the thin-aerofoil limit of 2 pi per rad');
  need(c.critNegDeg < 0, 'critNegDeg must be negative');
  need(c.postStall[0][0] === 0 && c.postStall[0][1] === 1, 'postStall must start at [0, 1]');
  need(c.postStall.every((r, i) => !i || (r[0] > c.postStall[i - 1][0] && r[1] <= c.postStall[i - 1][1])), 'postStall must go up in degrees and never up in lift');
  need(c.np > c.cg - 0.05, 'centre of gravity too far behind the neutral point');
  need(c.cmDe > 0 && c.cmQ < 0 && c.cmSep > 0, 'moment signs (cmDe > 0, cmQ < 0, cmSep > 0)');
  need(c.inertia.roll > 0 && c.inertia.pitch > 0 && c.inertia.yaw > 0, 'inertia must be > 0');
  // no body can have one moment of inertia above the sum of the other two
  need(c.inertia.yaw <= c.inertia.roll + c.inertia.pitch, 'inertia: yaw above roll + pitch');
  return bad;
}
