// Pilot career for the WEB EDITION (13-Dec-2026, user: "yes, start building the pilot career plan", with the changes:
// ranks 4 and 5 merged into "Flight Lead (solo)", score goal = a score the computer pilot reaches in tests (765; it
// scored 766-776), "5 kills from 6 missiles", no bomb goal until a range run mode exists, landing goals use LANDING
// PRACTICE; no Stratos Coins, no range run mode).
// The player climbs a ladder of real fighter-pilot ranks by meeting goals the game can measure. Goals can be met in
// any order; ranks are earned in order. Progress is kept in this browser only (localStorage, every read and write in
// try/catch): goal ticks, a few counters and personal bests. No accounts, no names, no personal data.
//
// ctx (from index.html): { muted() -> bool, fuelPct() -> dogfight fuel left, % }
// The game calls: begin(kind) with 'dogfight' | 'practice'; during the flight onShot, onKill(how), onEnemyMissile,
// onBeaten, onHit, onTerrain, onCrash(reason), sample({ g, black, gloc }) every frame; end(result, boxId) when the
// result screen is drawn: it ticks the goals, saves, and fills the box with the promotion, goals met and debrief.

const KEY = 'skyforge.career';
const MIN_SCORE = 765;   // the computer pilot scored 766-776 in every recorded test win (RECORD.md)

export const RANKS = [
  { id: 'student', name: 'Student', goals: [
    { id: 's_kill', text: 'Shoot down your first enemy jet' },
    { id: 's_noground', text: 'Finish a dogfight round without flying into the ground' },
    { id: 's_noblack', text: 'Fly a whole dogfight round without a blackout' },
    { id: 's_land2', text: 'Land with 2 or more stars (under 600 fpm) in Landing practice' }] },
  { id: 'wingman', name: 'Wingman', goals: [
    { id: 'w_win', text: 'Win a dogfight (shoot down all 5 jets)' },
    { id: 'w_beat3', text: 'Beat 3 enemy missiles in one round' },
    { id: 'w_smooth', text: 'Make a smooth landing (3 stars, under 240 fpm) in Landing practice' },
    { id: 'w_fuel20', text: 'Win a round without the fuel ever dropping below 20 %' }] },
  { id: 'cmr', name: 'Combat Mission Ready', goals: [
    { id: 'c_fuel70', text: 'Win with 70 % or more fuel left' },
    { id: 'c_nodmg', text: 'Win with no damage (health 100 %)' },
    { id: 'c_nogloc', text: 'Win without passing out from g' },
    { id: 'c_land3', text: 'Land 3 times in a row with 2+ stars in Landing practice, no crash in between' }] },
  { id: 'lead', name: 'Flight Lead (solo)',
    note: 'Real flight leads lead wingmen. The game has no wingmen yet, so this rank uses hard solo goals instead.', goals: [
    { id: 'f_fast', text: 'Win in under 2 min 30 s' },
    { id: 'f_7msl', text: 'Shoot down 5 jets with 7 or fewer missiles in one round' },
    { id: 'f_noterrain', text: 'Win with no TERRAIN – PULL UP warning' },
    { id: 'f_7g', text: 'Pull 7 g or more in a round without a blackout' },
    { id: 'f_streak3', text: 'Win 3 rounds in a row' },
    { id: 'f_score', text: `Score ${MIN_SCORE} or more` },
    { id: 'f_beat4', text: 'Beat 4 enemy missiles in one round and take no hits' }] },   // 5 was never reached in tests (best 4 of 4)
  { id: 'wsg', name: 'Weapons School Graduate', goals: [
    { id: 'g_6msl', text: 'Shoot down 5 jets with 6 or fewer missiles in one round' },
    { id: 'g_gun', text: 'Shoot down a jet with the gun' },
    { id: 'g_fast', text: 'Win in under 2 min with 80 % or more fuel left' }] },
  { id: 'ip', name: 'Instructor Pilot', goals: [
    { id: 'i_smooth10', text: '10 smooth landings in total, and no crash in your last 10 flights' },
    { id: 'i_streak5', text: 'Win 5 rounds in a row' },
    { id: 'i_all', text: 'Every earlier goal done' }] }
];
const GOAL = {};
RANKS.forEach((r, ri) => r.goals.forEach((g) => { GOAL[g.id] = { ...g, rank: ri }; }));

// Rank badge: a shield with one chevron per rank, a star on top for Instructor Pilot; -1 = new pilot (empty shield)
export function badgeSvg(rank, size = 40) {
  let marks = '';
  const n = Math.max(0, Math.min(5, rank + 1));
  for (let i = 0; i < Math.min(n, 5); i++) marks += `<path d="M12 ${38 - i * 6}l12-6 12 6" fill="none" stroke="#fde047" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (rank >= 5) marks += '<path d="M24 5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z" fill="#fde047"/>';
  return `<svg class="cr-badge" viewBox="0 0 48 52" width="${size}" height="${Math.round(size * 52 / 48)}" aria-hidden="true">`
    + `<path d="M24 2l20 7v16c0 12-8 21-20 25C12 46 4 37 4 25V9z" fill="#0c4a6e" stroke="${rank >= 0 ? '#fde047' : '#38bdf8'}" stroke-width="2.5"/>${marks}</svg>`;
}

const fresh = () => ({ v: 1, goals: {}, winStreak: 0, landStreak: 0, smoothTotal: 0, recent: [], best: {} });

export function initCareer(ctx) {
  const $ = (id) => document.getElementById(id);
  let save = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) save = Object.assign(fresh(), s); } catch (e) { /* storage blocked */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage blocked */ } };
  let f = null;   // the flight being flown

  const done = (id) => !!save.goals[id];
  const rankOf = () => { let r = -1; for (let i = 0; i < RANKS.length; i++) { if (RANKS[i].goals.every((g) => done(g.id))) r = i; else break; } return r; };
  const rankName = (r) => (r < 0 ? 'New pilot' : RANKS[r].name);
  const allBefore = () => RANKS.slice(0, RANKS.length - 1).every((r) => r.goals.every((g) => done(g.id)));
  const crashFree = () => { let n = 0; for (let i = save.recent.length - 1; i >= 0 && !save.recent[i]; i--) n++; return Math.min(10, n); };

  // ---- goal-met banner and chime (also used live, mid-flight) ----
  const toast = $('cr-toast');
  function chime() {
    if (ctx.muted && ctx.muted()) return;
    try {
      const ac = chime.ac || (chime.ac = new (window.AudioContext || window.webkitAudioContext)());
      [880, 1320].forEach((hz, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.12;
        o.type = 'sine'; o.frequency.value = hz;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.4);
      });
    } catch (e) { /* audio blocked */ }
  }
  function banner(text) {
    if (!toast) return;
    toast.textContent = `GOAL MET: ${text}`;
    toast.classList.add('df-show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('df-show'), 3000);
    chime();
  }
  // ticks a goal; returns true when it is new
  function tick(id, live) {
    if (done(id)) return false;
    save.goals[id] = Date.now();
    if (f) f.met.push(id);
    if (live) banner(GOAL[id].text);
    return true;
  }

  // ---- what happens in a flight ----
  function begin(kind) {
    f = { kind, t0: performance.now(), shots: 0, kills: 0, mslKills: 0, gunKills: 0, enemyMsl: 0, beaten: 0, hits: 0,
      maxG: 1, black: false, gloc: false, terrain: false, minFuel: 100, crash: null, met: [], rank0: rankOf() };
  }
  const live = () => f && f.kind === 'dogfight';
  const api = {
    begin,
    get rank() { return rankOf(); },
    onShot() { if (live()) f.shots++; },
    onKill(how) {
      if (!live()) return;
      f.kills++;
      if (how === 'GUN') { f.gunKills++; tick('g_gun', true); } else f.mslKills++;
      tick('s_kill', true);
    },
    onEnemyMissile() { if (live()) f.enemyMsl++; },
    onBeaten() { if (!live()) return; f.beaten++; if (f.beaten >= 3) tick('w_beat3', true); },
    onHit() { if (live()) f.hits++; },
    onTerrain() { if (f) f.terrain = true; },
    onCrash(reason) {
      if (!f) return;
      f.crash = /SHOT DOWN/.test(reason) ? 'shot' : /STRUCTURE|OVERSPEED/.test(reason) ? 'structure' : 'ground';
    },
    sample(s) {
      if (!f) return;
      if (s.g > f.maxG) f.maxG = s.g;
      if (s.black) f.black = true;
      if (s.gloc) { f.gloc = true; f.black = true; }
      if (f.kind === 'dogfight' && ctx.fuelPct) { const p = ctx.fuelPct(); if (p < f.minFuel) f.minFuel = Math.max(0, p); }
    },
    // r: dogfight { won, kills, fuel, hp, score }   practice { landed, stars, fpm, crashed, away }
    end(r, boxId) {
      if (!f) return;
      const fl = f;
      fl.secs = (performance.now() - fl.t0) / 1000;
      const before = fl.rank0;   // rank at take-off: a goal met mid-flight can complete a rank, promoted on this screen
      const crashed = fl.crash === 'ground' || fl.crash === 'structure';
      if (fl.kind === 'dogfight') {
        const won = !!r.won;
        save.winStreak = won ? save.winStreak + 1 : 0;
        if (fl.crash !== 'ground') tick('s_noground');
        if (!fl.black) tick('s_noblack');
        if (fl.maxG >= 7 && !fl.black) tick('f_7g');
        if (fl.beaten >= 4 && fl.hits === 0) tick('f_beat4');
        if (won) {
          tick('w_win');
          if (fl.minFuel >= 20) tick('w_fuel20');
          if (r.fuel >= 70) tick('c_fuel70');
          if (r.hp >= 100) tick('c_nodmg');
          if (!fl.gloc) tick('c_nogloc');
          if (fl.secs < 150) tick('f_fast');
          if (fl.shots <= 7) tick('f_7msl');
          if (fl.shots <= 6) tick('g_6msl');
          if (!fl.terrain) tick('f_noterrain');
          if (r.score >= MIN_SCORE) tick('f_score');
          if (fl.secs < 120 && r.fuel >= 80) tick('g_fast');
          if (save.winStreak >= 3) tick('f_streak3');
          if (save.winStreak >= 5) tick('i_streak5');
          save.best.score = Math.max(save.best.score || 0, r.score);
          save.best.winSecs = Math.min(save.best.winSecs || 1e9, Math.round(fl.secs));
        }
      } else if (r.landed) {
        if (r.stars >= 2) { tick('s_land2'); save.landStreak++; } else save.landStreak = 0;
        if (r.stars === 3) { tick('w_smooth'); save.smoothTotal++; }
        if (save.landStreak >= 3) tick('c_land3');
        save.best.fpm = Math.min(save.best.fpm || 1e9, r.fpm);
      } else if (r.crashed) save.landStreak = 0;
      if (fl.kind === 'dogfight' || r.landed || r.crashed) { save.recent.push(crashed); save.recent = save.recent.slice(-10); }
      if (save.smoothTotal >= 10 && save.recent.length >= 10 && crashFree() >= 10) tick('i_smooth10');
      if (allBefore()) tick('i_all');
      store();
      const after = rankOf();
      const promoted = [];
      for (let i = before + 1; i <= after; i++) promoted.push(i);
      f = null;
      renderEnd($(boxId), fl, r, promoted, after);
      paintHome();
      return { met: fl.met, promoted, rank: after };
    }
  };

  // ---- after-flight debrief: plain words from the real numbers ----
  function debrief(fl, r) {
    const good = [], work = [];
    const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
    if (fl.kind === 'dogfight') {
      if (r.won) good.push(`All 5 jets shot down in ${mmss(fl.secs)}`);
      if (fl.shots > 0 && fl.mslKills / fl.shots >= 0.7) good.push(`${fl.mslKills} of ${fl.shots} missiles hit`);
      if (fl.gunKills) good.push(`${fl.gunKills} gun kill${fl.gunKills > 1 ? 's' : ''}`);
      if (fl.beaten > 0 && fl.hits === 0) good.push(`Beat ${fl.beaten} enemy missile${fl.beaten > 1 ? 's' : ''} without a hit`);
      if (fl.maxG >= 6 && !fl.black) good.push(`Highest g ${fl.maxG.toFixed(1)} with no blackout`);
      if (r.won && r.fuel >= 60) good.push(`${r.fuel} % fuel left`);
      if (!fl.terrain && fl.secs > 30 && fl.crash !== 'ground') good.push('No ground warnings');
      if (fl.hits > 0) work.push(`${fl.hits} enemy missile${fl.hits > 1 ? 's' : ''} hit you: turn hard when you hear fast beeping`);
      if (fl.gloc) work.push('You passed out from g: ease the pull a little in long, hard turns');
      else if (fl.black) work.push('You blacked out: ease the pull a little in long, hard turns');
      if (fl.shots - fl.mslKills >= 3) work.push(`${fl.shots - fl.mslKills} missiles missed: fire when the jet is close and ahead`);
      if (fl.crash === 'ground') work.push('You flew into the ground: pull up earlier when you dive');
      else if (fl.terrain) work.push('Ground warning: pull up earlier when you dive');
      if (fl.crash === 'structure') work.push('The jet broke apart: ease off the power in a steep dive');
      if (fl.minFuel < 20) work.push(`Fuel went down to ${Math.round(fl.minFuel)} %: use less afterburner`);
    } else if (r.landed) {
      if (r.stars === 3) good.push(`Smooth touchdown at ${r.fpm} fpm`);
      else if (r.stars === 2) good.push(`Good touchdown at ${r.fpm} fpm`);
      else work.push(`Firm touchdown (${r.fpm} fpm): pull back gently just before the wheels touch`);
      if (r.stars >= 2 && save.landStreak > 1) good.push(`${save.landStreak} good landings in a row`);
    } else if (r.away) work.push('You flew away from the runway: keep it ahead of you on the map');
    else if (r.crashed) work.push('Crashed on landing: come down slowly and keep the wings level');
    return { good: good.slice(0, 3), work: work.slice(0, 2) };
  }

  function renderEnd(box, fl, r, promoted, rank) {
    if (!box) return;
    const d = debrief(fl, r);
    const li = (a) => a.map((t) => `<li>${t}</li>`).join('');
    let html = `<div class="cr-end-rank">${badgeSvg(rank, 26)}<span>${rankName(rank)}</span></div>`;
    if (promoted.length) html += `<div class="cr-promo">${badgeSvg(promoted[promoted.length - 1], 34)}<b>PROMOTED: ${RANKS[promoted[promoted.length - 1]].name.toUpperCase()}</b></div>`;
    if (fl.met.length) {   // a first win can meet a dozen goals: show 3 here so the buttons stay on screen; the rest are on the CAREER screen
      const shown = fl.met.slice(0, 3).map((id) => GOAL[id].text);
      if (fl.met.length > 3) shown.push(`+ ${fl.met.length - 3} more (see CAREER)`);
      html += `<div class="cr-met"><b>Goals met (${fl.met.length})</b><ul>${li(shown)}</ul></div>`;
    }
    if (d.good.length || d.work.length) {
      html += '<div class="cr-debrief">';
      if (d.good.length) html += `<div><b class="cr-good">Went well</b><ul>${li(d.good)}</ul></div>`;
      if (d.work.length) html += `<div><b class="cr-work">To work on</b><ul>${li(d.work)}</ul></div>`;
      html += '</div>';
    }
    box.innerHTML = html;
  }

  // ---- career screen and home badge ----
  const scr = $('cr-scr');
  function progress(id) {
    if (done(id)) return '';
    if (id === 'c_land3') return `${Math.min(3, save.landStreak)}/3`;
    if (id === 'f_streak3') return `${Math.min(3, save.winStreak)}/3`;
    if (id === 'i_streak5') return `${Math.min(5, save.winStreak)}/5`;
    if (id === 'i_smooth10') return `${Math.min(10, save.smoothTotal)}/10 smooth · ${crashFree()}/10 without a crash`;
    return '';
  }
  function paintCareer() {
    const rank = rankOf(), next = rank + 1;
    $('cr-now').innerHTML = `${badgeSvg(rank, 44)}<div><b>${rankName(rank)}</b><small>${next < RANKS.length ? `Next rank: ${RANKS[next].name}` : 'Top rank reached'}</small></div>`;
    const b = save.best;
    $('cr-best').textContent = [b.score ? `Best score ${b.score}` : '', b.winSecs && b.winSecs < 1e9 ? `fastest win ${Math.floor(b.winSecs / 60)}:${String(b.winSecs % 60).padStart(2, '0')}` : '',
      b.fpm && b.fpm < 1e9 ? `softest landing ${b.fpm} fpm` : ''].filter(Boolean).join(' · ');
    $('cr-list').innerHTML = RANKS.map((r, ri) => {
      const state = ri <= rank ? 'cr-done' : ri === next ? 'cr-next' : 'cr-later';
      const tag = ri <= rank ? '✓ EARNED' : ri === next ? 'NEXT' : '';
      const goals = r.goals.map((g) => {
        const p = progress(g.id);
        return `<li class="${done(g.id) ? 'cr-tick' : ''}"><span>${done(g.id) ? '✓' : '○'}</span>${g.text}${p ? ` <em>${p}</em>` : ''}</li>`;
      }).join('');
      return `<section class="cr-rank ${state}"><h3>${badgeSvg(ri, 22)}${r.name}<i>${tag}</i></h3>${r.note ? `<p>${r.note}</p>` : ''}<ul>${goals}</ul></section>`;
    }).join('');
  }
  function paintHome() {
    const el = $('cr-home-rank');
    if (el) el.innerHTML = `${badgeSvg(rankOf(), 16)}${rankName(rankOf())}`;
  }
  const show = (el, on) => el && el.classList.toggle('df-show', on);
  document.querySelectorAll('[data-cr="open"]').forEach((b) => { b.onclick = () => { paintCareer(); show($('df-home'), false); show(scr, true); const l = $('cr-list'); const n = l.querySelector('.cr-next'); l.scrollTop = n ? n.offsetTop - l.offsetTop : 0; }; });
  document.querySelectorAll('[data-cr="back"]').forEach((b) => { b.onclick = () => { show(scr, false); show($('df-home'), true); }; });
  paintHome();
  window.skyforgeCareer = { api, get save() { return save; }, get flight() { return f; }, reset() { save = fresh(); store(); paintHome(); } };   // console check / tests
  return api;
}
