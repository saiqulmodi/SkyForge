// Dogfight mission for the WEB EDITION (stratos.games), issue #109 (12-Dec-2026, user: "go with the dogfight goal").
// Goal: shoot down 5 enemy jets before the fuel runs out. Home screen -> How to Fly -> play -> win / lose screen.
// The screens themselves are plain HTML in index.html (#df-home, #df-howto, #df-end), so the home screen shows
// before the 3D scene has loaded; this module wires them up once the game is ready and keeps the score.
//
// ctx (from index.html): {
//   touch: bool                    phone / tablet play
//   start()                        fresh fighter in the air north of the range, jets placed, threats on, armed, mission fuel
//   stop(won, score)               threats off, jets back home, fighter back on the runway (analytics on a win)
//   status() -> { fuelPct, health, rotY, pos }
//   bandits() -> enemy jets (threats.js records: position, isDestroyed)
//   placeNext(t)                   puts a shot-down jet's next patrol ahead of the player
//   reload()                       both missile pairs back on the rails
//   onEnd({ won, kills, fuel, hp, score })   optional: the result screen is being drawn (pilot career, src/game/career.js)
// }

export const DF_GOAL = 5;

export function initDogfight(ctx) {
  const $ = (id) => document.getElementById(id);
  const home = $('df-home'), howto = $('df-howto'), end = $('df-end'), bar = $('df-bar');
  const df = { active: false, kills: 0, over: false, endTimer: 0 };

  // Phones: short words on the flight buttons, so nothing is a symbol only (lesson from Snake Ladder #115)
  if (ctx.touch) {
    const WORDS = { 'tc-power-up': 'POWER +', 'tc-power-down': 'POWER −', 'tc-rudder-left': 'RUDDER', 'tc-rudder-right': 'RUDDER',
      'tc-brake': 'BRAKE', 'tc-missile': 'MISSILE', 'tc-gun': 'GUN', 'tc-bomb': 'BOMB', 'tc-flare': 'FLARES', 'tc-lock': 'LOCK',
      'tc-rtb': 'RUNWAY' };
    for (const [id, w] of Object.entries(WORDS)) {
      const b = $(id);
      if (b && !b.querySelector('.tc-word')) b.insertAdjacentHTML('beforeend', `<span class="tc-word">${w}</span>`);
    }
    const pad = $('tc-pad');
    if (pad && !pad.querySelector('.tc-word')) pad.insertAdjacentHTML('beforeend', '<span class="tc-word tc-pad-word">STEER</span>');
  }

  const show = (el, on) => el && el.classList.toggle('df-show', on);
  const tab = (which) => {
    document.querySelectorAll('#df-howto [data-df-tab]').forEach((b) => b.classList.toggle('df-on', b.dataset.dfTab === which));
    document.querySelectorAll('#df-howto [data-df-page]').forEach((p) => p.classList.toggle('df-show', p.dataset.dfPage === which));
  };

  function play() {
    if (typeof window.initAudio === 'function') { try { window.initAudio(); } catch (e) { /* audio blocked */ } }
    show(home, false); show(howto, false); show(end, false);
    clearTimeout(df.endTimer);   // a round that was just ending never closes the new one
    df.kills = 0; df.over = false;
    ctx.start();
    df.active = true;
    show(bar, true);
    paintBar();
  }

  function finish(won, why) {
    if (df.over) return;
    df.over = true;
    const s = ctx.status();
    const fuel = Math.max(0, Math.round(s.fuelPct)), hp = Math.max(0, Math.round(s.health));
    const jets = df.kills * 100, fuelB = won ? fuel * 2 : 0, hpB = won ? hp : 0;
    const score = jets + fuelB + hpB;
    // a moment to see the last explosion (or the crash) before the screen comes up
    df.endTimer = setTimeout(() => {
      df.active = false;
      show(bar, false);
      ctx.stop(won, score);
      $('df-end-title').textContent = won ? 'MISSION COMPLETE' : 'MISSION FAILED';
      $('df-end-title').className = won ? 'df-win' : 'df-lose';
      $('df-end-why').textContent = won ? `All ${DF_GOAL} enemy jets shot down!` : why;
      $('df-end-score').textContent = score;
      $('df-end-rows').innerHTML =
        `<tr><td>Jets shot down</td><td>${df.kills} of ${DF_GOAL} × 100</td><td>${jets}</td></tr>` +
        (won ? `<tr><td>Fuel left bonus</td><td>${fuel}% × 2</td><td>${fuelB}</td></tr><tr><td>Aircraft health bonus</td><td>${hp}%</td><td>${hpB}</td></tr>` : '');
      if (ctx.onEnd) ctx.onEnd({ won, kills: df.kills, fuel, hp, score });   // pilot career: goals, promotion, debrief (13-Dec-2026)
      show(end, true);
    }, won ? 1500 : 2500);
  }

  // which way to turn for the nearest jet still flying
  function nearestJet() {
    const s = ctx.status();
    let best = null, bd = Infinity;
    for (const t of ctx.bandits()) {
      if (t.isDestroyed) continue;
      const d = Math.hypot(t.position.x - s.pos.x, t.position.z - s.pos.z);
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) return null;
    const want = Math.atan2(-(best.position.x - s.pos.x), -(best.position.z - s.pos.z));
    let rel = ((want - s.rotY) * 180 / Math.PI) % 360;
    if (rel > 180) rel -= 360;
    if (rel < -180) rel += 360;   // + = to the left
    return { km: bd / 1000, rel, above: best.position.y - s.pos.y };
  }

  function paintBar() {
    if (!df.active || df.over) return;
    const s = ctx.status();
    const fuel = Math.max(0, s.fuelPct);
    const j = nearestJet();
    let dir = '';
    if (j) {
      const a = Math.abs(j.rel);
      dir = a < 15 ? '<b class="df-ok">AHEAD</b>' : j.rel > 0 ? `<b>◀ TURN LEFT</b>` : `<b>TURN RIGHT ▶</b>`;
      dir = `Nearest jet ${j.km.toFixed(1)} km · ${dir}`;
    }
    $('df-bar-kills').textContent = `${df.kills}/${DF_GOAL}`;
    $('df-bar-fuel').textContent = `${Math.round(fuel)}%`;
    $('df-bar-fuel').className = fuel < 20 ? 'df-low' : '';
    $('df-bar-dir').innerHTML = dir;
    if (fuel <= 0) finish(false, 'Your fuel ran out.');
  }
  setInterval(paintBar, 250);

  // wiring
  document.querySelectorAll('[data-df="play"]').forEach((b) => { b.onclick = play; });
  document.querySelectorAll('[data-df="howto"]').forEach((b) => { b.onclick = () => { tab(ctx.touch ? 'phone' : 'computer'); show(home, false); show(end, false); show(howto, true); }; });
  document.querySelectorAll('[data-df="home"]').forEach((b) => { b.onclick = () => { show(howto, false); show(end, false); show(home, true); }; });
  document.querySelectorAll('#df-howto [data-df-tab]').forEach((b) => { b.onclick = () => tab(b.dataset.dfTab); });
  const playBtn = $('df-play');
  if (playBtn) { playBtn.disabled = false; playBtn.textContent = 'PLAY'; }
  document.body.classList.add('df-ready');

  return {
    get active() { return df.active && !df.over; },
    onKill(t) {
      if (!df.active || df.over) return;
      df.kills++;
      ctx.reload();
      if (df.kills >= DF_GOAL) { finish(true); return; }
      ctx.placeNext(t);
      const n = $('df-bar-news');
      if (n) { n.textContent = `JET DOWN! ${DF_GOAL - df.kills} to go · missiles reloaded`; n.classList.add('df-show'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('df-show'), 3500); }
      paintBar();
    },
    onCrash(reason) {
      if (!df.active || df.over) return;
      // plain words for a tester (12-Dec-2026, user: "yes to the clearer crash message"); the game's own crash reasons
      // (HARD LANDING 79365 FPM, TERRAIN IMPACT ...) are pilot words that mean nothing on this screen
      finish(false, /SHOT DOWN/.test(reason) ? 'You were shot down by an enemy missile.'
        : /STRUCTURE|OVERSPEED/.test(reason) ? 'Your jet broke apart: it flew far too fast. Ease off the power in a steep dive.'
        : 'You flew into the ground. Pull the nose up early when you dive after a jet.');
    },
    finish
  };
}
