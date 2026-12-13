// Landing practice for the WEB EDITION (13-Dec-2026, user: "only option 1 as a LANDING PRACTICE button: start 8 km out,
// lined up with a runway, so phone players can land"). Home screen button -> 8 km final on a 3 deg glide path to the
// active runway (gear comes down by itself below 300 ft), no enemy jets -> result screen after the landing, a crash, or flying away.
// The screens are plain HTML in index.html (#lp-end, #lp-bar), like the dogfight's (src/game/dogfight.js).
//
// ctx (from index.html): {
//   start()                  fresh fighter on the 8 km final (threats off)
//   stop()                   fighter back on the runway
//   status() -> { distKm, heightFt, sinkFpm, ias, icao, ident }   distance to the runway's start, height above it
//   onEnd(result)            optional: the result screen is being drawn; result { landed, stars, fpm } | { crashed } | { away }
// }

const AWAY_KM = 12;   // further than this from the runway ends the practice

export function initLandingPractice(ctx) {
  const $ = (id) => document.getElementById(id);
  const home = $('df-home'), howto = $('df-howto'), dfEnd = $('df-end'), end = $('lp-end'), bar = $('lp-bar');
  const lp = { active: false, over: false, timer: 0 };
  const show = (el, on) => el && el.classList.toggle('df-show', on);

  function start() {
    if (typeof window.initAudio === 'function') { try { window.initAudio(); } catch (e) { /* audio blocked */ } }
    show(home, false); show(howto, false); show(dfEnd, false); show(end, false);
    clearTimeout(lp.timer);
    ctx.start();
    lp.active = true; lp.over = false;
    show(bar, true);
    paint();
  }

  function finish(title, cls, why, rows, wait, result) {
    if (lp.over) return;
    lp.over = true;
    lp.timer = setTimeout(() => {
      lp.active = false;
      show(bar, false);
      ctx.stop();
      $('lp-end-title').textContent = title;
      $('lp-end-title').className = cls;
      $('lp-end-why').textContent = why;
      $('lp-end-rows').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
      if (ctx.onEnd) ctx.onEnd(result);   // pilot career: goals, promotion, debrief (13-Dec-2026)
      show(end, true);
    }, wait);
  }

  function paint() {
    if (!lp.active || lp.over) return;
    const s = ctx.status();
    $('lp-bar-rwy').textContent = `${s.icao} RWY ${s.ident}`;
    $('lp-bar-dist').textContent = `${s.distKm.toFixed(1)} km`;
    $('lp-bar-alt').textContent = `${Math.max(0, Math.round(s.heightFt / 10) * 10)} ft`;
    const sink = Math.max(0, Math.round(s.sinkFpm / 10) * 10);
    const sinkEl = $('lp-bar-sink');
    sinkEl.textContent = `${sink} fpm`;
    sinkEl.className = sink > 900 ? 'df-low' : sink < 600 ? 'df-ok' : '';
    if (s.distKm > AWAY_KM) finish('PRACTICE OVER', 'df-lose', 'You flew away from the runway. Follow the runway on the map and try again.', [], 0, { away: true });
  }
  setInterval(paint, 250);

  document.querySelectorAll('[data-lp="start"]').forEach((b) => { b.onclick = start; b.disabled = false; });
  document.querySelectorAll('[data-lp="home"]').forEach((b) => { b.onclick = () => { show(end, false); show(home, true); }; });
  // the dogfight's own buttons on this screen (PLAY, HOW TO FLY) close it too
  end.querySelectorAll('[data-df]').forEach((b) => b.addEventListener('click', () => show(end, false)));

  return {
    get active() { return lp.active && !lp.over; },
    onLanded(r) {   // r: { grade, stars, fpm, icao, ident, distPast }
      if (!lp.active || lp.over) return;
      const stars = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
      finish(`${r.grade} LANDING ${stars}`, 'df-win', `You landed on ${r.icao} runway ${r.ident}.`,
        [['Sink rate at touchdown', `${r.fpm} fpm`], ['Touchdown point', `${r.distPast} m past the runway start`],
          ['Stars', r.stars === 3 ? '3 (under 240 fpm)' : r.stars === 2 ? '2 (under 600 fpm)' : '1 (under 900 fpm)']], 4000,
        { landed: true, stars: r.stars, fpm: r.fpm });
    },
    onCrash(reason) {
      if (!lp.active || lp.over) return;
      const fpm = /(\d+) FPM/.exec(reason);
      const why = /HARD LANDING/.test(reason) ? `You hit the runway too hard${fpm ? ` (${fpm[1]} fpm)` : ''}. Pull the stick back gently just before the wheels touch.`
        : /WINGTIP/.test(reason) ? 'A wing touched the ground. Keep the wings level near the runway.'
        : /NOSE-FIRST/.test(reason) ? 'The nose hit first. Raise the nose a little just before touchdown.'
        : /TOO FAST/.test(reason) ? 'You were far too fast. Use POWER − on the way down.'
        : /OFF-RUNWAY|TERRAIN/.test(reason) ? 'You touched down off the runway. Line up with the runway and land on it.'
        : 'You crashed. Try again: line up early and come down slowly.';
      finish('CRASHED', 'df-lose', why, [], 2500, { crashed: true });
    }
  };
}
