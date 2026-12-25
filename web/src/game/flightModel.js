// Flight model choices and stall cues (25-Dec-2026, user: realistic angle of attack, stall and recovery).
//   mode     ARCADE / REALISTIC / SIMULATION (the switches behind them: FLIGHT_MODES in src/physics/aeroConfig.js)
//   cues     angle-of-attack box, buffet, camera shake, cockpit vibration, stall horn: each can be turned down or off
//   panel    developer panel with the live physics numbers: only when the address has ?physics=1 (` hides / shows it)
// The choices are kept in this browser only (localStorage skyforge.flight), nothing is sent anywhere.
// Nothing here changes the flight itself: the buffet moves the picture and the sound, never the aircraft.
import { FLIGHT_MODES, DEFAULT_MODE } from '../physics/aeroConfig.js';

const KEY = 'skyforge.flight';
const DEG = 180 / Math.PI;
const LEVELS = [1, 1.5, 0, 0.5];            // a click goes 100 % -> 150 % -> off -> 50 % -> 100 %
const CUES = { buffet: 'BUFFET', shake: 'CAM SHAKE', vibration: 'COCKPIT VIB', horn: 'STALL HORN' };
export const STATUS_TEXT = { NORMAL: 'NORMAL', APPROACHING_STALL: 'APPROACHING STALL', STALLED: 'STALLED', RECOVERING: 'RECOVERING' };
export const STATUS_COLOR = { NORMAL: '#4ade80', APPROACHING_STALL: '#fbbf24', STALLED: '#ff5a4f', RECOVERING: '#fbbf24' };

// ctx: { state, isFixedWing() -> bool, touch, onMode(modeData, byUser), wind() -> THREE.Vector3 or null }
export function initFlightModel(ctx) {
  const set = { mode: DEFAULT_MODE, aoa: true, buffet: 1, shake: 1, vibration: 1, horn: 1 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    if (Object.hasOwn(FLIGHT_MODES, saved.mode)) set.mode = saved.mode;
    if (typeof saved.aoa === 'boolean') set.aoa = saved.aoa;
    for (const k in CUES) if (LEVELS.includes(saved[k])) set[k] = saved[k];
  } catch (e) { /* storage blocked: the defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* storage blocked */ } };

  const status = () => (ctx.state.onGround || !ctx.isFixedWing() || !ctx.state.aero ? 'NORMAL' : ctx.state.aero.status);

  // buttons in the control bar and on the home screen
  function paint() {
    document.querySelectorAll('[data-fm]').forEach((b) => { const on = b.dataset.fm === set.mode; b.classList.toggle('active', on); b.classList.toggle('df-on', on); b.setAttribute('aria-pressed', on); });
    document.querySelectorAll('[data-fm-cue]').forEach((b) => {
      const k = b.dataset.fmCue, v = set[k];
      if (k === 'aoa') { b.textContent = v ? 'AOA ON' : 'AOA OFF'; b.classList.toggle('active', v); return; }
      b.textContent = `${CUES[k]} ${v ? Math.round(v * 100) + '%' : 'OFF'}`;
      b.classList.toggle('active', v > 0);
    });
  }
  document.addEventListener('click', (e) => {
    const m = e.target.closest('[data-fm]'), c = e.target.closest('[data-fm-cue]');
    if (m) api.setMode(m.dataset.fm);
    if (c) {
      const k = c.dataset.fmCue;
      set[k] = k === 'aoa' ? !set.aoa : LEVELS[(LEVELS.indexOf(set[k]) + 1) % LEVELS.length];
      save(); paint();
    }
  });

  // Angle-of-attack box (computer; phones have it in the phone HUD)
  let box = null, boxKey = '';
  if (!ctx.touch) {
    box = document.createElement('nav');
    box.id = 'aoa-box';
    box.setAttribute('aria-label', 'Angle of attack');
    document.body.appendChild(box);
  }
  function drawBox(show) {
    if (!box) return;
    const a = ctx.state.aero, on = show && set.aoa && a && ctx.isFixedWing() && !ctx.state.onGround;
    if (!on) { if (boxKey !== 'off') { box.style.display = 'none'; boxKey = 'off'; } return; }
    const st = status(), aoa = (a.alpha * DEG).toFixed(1), key = `${aoa}|${st}|${a.warn.toFixed(3)}`;
    if (key === boxKey) return;
    boxKey = key;
    box.style.display = 'block';
    box.style.color = box.style.borderColor = STATUS_COLOR[st];
    // how far to the critical angle, 0..100 %, with the warning point marked
    const crit = a.crit * DEG, share = Math.max(0, Math.min(100, a.alpha * DEG / crit * 100)), warnAt = a.warn / a.crit * 100;
    box.innerHTML = `<b>AOA ${aoa}&deg;</b><i><u style="width:${share.toFixed(0)}%"></u><s style="left:${warnAt.toFixed(0)}%"></s></i>`
      + `<span>${st === 'STALLED' ? '&#9888; ' : ''}${STATUS_TEXT[st]}</span><small>warning ${(a.warn * DEG).toFixed(0)}&deg; &middot; stall ${crit.toFixed(0)}&deg;</small>`;
  }

  // Developer panel, only with ?physics=1
  let dev = null, devAt = 0;
  if (new URLSearchParams(location.search).get('physics') === '1') {
    dev = document.createElement('nav');
    dev.id = 'physics-panel';
    document.body.appendChild(dev);
    window.addEventListener('keydown', (e) => { if (e.code === 'Backquote') dev.style.display = dev.style.display === 'none' ? 'block' : 'none'; });
  }
  function drawDev(now) {
    if (!dev || dev.style.display === 'none' || now - devAt < 100) return;
    devAt = now;
    const s = ctx.state, a = s.aero;
    if (!a || a.tas === undefined || !ctx.isFixedWing() || s.onGround) { dev.textContent = 'PHYSICS: on the ground / rotorcraft'; return; }
    const w = ctx.wind(), d = (x) => (x * DEG).toFixed(1) + ' deg', kn = (x) => (x / 1000).toFixed(1) + ' kN';
    const ground = w ? Math.hypot(s.vel.x + w.x, s.vel.z + w.z) : Math.hypot(s.vel.x, s.vel.z);
    dev.textContent = [
      ['mode', FLIGHT_MODES[set.mode].name], ['state', a.status], ['pitch', d(a.pitch)], ['path angle', d(a.gamma)], ['AoA', d(a.alpha)],
      ['critical AoA', d(a.crit)], ['sideslip', d(a.beta)], ['true airspeed', `${a.tas.toFixed(1)} m/s ${(a.tas * 1.94384).toFixed(0)} kt`],
      ['ground speed', `${ground.toFixed(1)} m/s ${(ground * 1.94384).toFixed(0)} kt`], ['dyn. pressure', a.q.toFixed(0) + ' Pa'], ['air density', a.rho.toFixed(3) + ' kg/m3'],
      ['CL', a.cl.toFixed(3)], ['CD', a.cd.toFixed(4)], ['Cm', a.cm.toFixed(4)], ['lift', kn(a.liftN)], ['drag', kn(a.dragN)], ['thrust', kn(a.thrustN)],
      ['pitch moment', (a.momentNm / 1000).toFixed(1) + ' kNm'], ['load factor', a.n.toFixed(2) + ' g'], ['elevator', d(a.elevator)],
      ['separated flow', (a.separation * 100).toFixed(0) + ' %'], ['spin', ((s.spin || 0) * DEG).toFixed(0) + ' deg/s'], ['mass', a.mass.toFixed(0) + ' kg']
    ].map(([k, v]) => k.padEnd(15) + v).join('\n');
  }

  const api = {
    set,
    get mode() { return set.mode; },
    get data() { return FLIGHT_MODES[set.mode]; },
    status,
    setMode(name) {
      if (!Object.hasOwn(FLIGHT_MODES, name)) return;
      set.mode = name;
      save(); paint();
      ctx.onMode(FLIGHT_MODES[name], true);
    },
    // Buffet of the stalled airflow: two mixed vibrations (11 and 17 Hz), not random jumps. inCockpit: the panel shakes too.
    shakeCamera(camera, inCockpit, now) {
      const b = ctx.state.onGround || !ctx.isFixedWing() ? 0 : (ctx.state.buffet || 0) * set.buffet;
      if (b < 0.01) return;
      const t = now / 1000 * 2 * Math.PI, up = (Math.sin(11 * t) + 0.6 * Math.sin(17.3 * t + 1)) / 1.6, side = (Math.sin(9.1 * t + 2) + 0.5 * Math.sin(15.7 * t)) / 1.5;
      if (inCockpit && set.vibration) { camera.translateY(up * b * set.vibration * 0.004); camera.translateX(side * b * set.vibration * 0.002); }
      if (set.shake) { camera.rotateX(up * b * set.shake * 0.004); camera.rotateZ(side * b * set.shake * 0.004); }
    },
    // stall horn volume and buffet rumble for the sound engine
    sound: () => ({ status: status(), horn: set.horn, buffet: ctx.state.onGround || !ctx.isFixedWing() ? 0 : (ctx.state.buffet || 0) * set.buffet }),
    draw(show, now) { drawBox(show); drawDev(now); }
  };
  paint();
  ctx.onMode(api.data, false);
  return api;
}
