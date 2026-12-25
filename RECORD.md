# SkyForge record: what is done, what can still be better

Kept up to date with each round of work. Newest round first in "Done".

## The two versions

| Version | Where | Aircraft | Stratos |
|---|---|---|---|
| Web (phone and browser) | `web/`, built by `python tools/build_web.py` from the root files; never edit `web/` by hand | Fighter only | The only version for stratos.games |
| Full | repo root, `index.html` | Fighter, airliner (trainer and helicopter hidden since 25-Dec-2026, files kept) | Never on Stratos |

## Done

### RUNWAY button without page errors (25-Dec-2026, both editions)
- User: "Yes to item 10 only: fix the page errors after tapping RUNWAY". Commit 9081c63, pushed; on Stratos staging (below), not in production.
- Before: "TypeError: Cannot read properties of undefined (reading 'toFixed')" in drawNav (cockpit_instruments.js:607), about 13 a second for as long as the return-to-runway autopilot flew, each one cutting that frame short. Missing: the distance (distNm) and the name; index.html fighterHudData() gave the NAV screen only a turn angle.
- Fix: index.html now also gives the chosen runway's name and the live distance to its threshold ("VOBL 27R 26.6 NM"); src/aircraft/cockpit_instruments.js shows "---" for a value that is not ready. Autopilot and flight unchanged.
- Tested in Chrome, both editions, desktop and 360x598 (emulated touch): RUNWAY in normal flight, twice quickly, while steering (the pilot takes over), just before a crash, lose, restart, RUNWAY again: no page errors. For the crash the test placed the jet low in a steep dive. All five test suites pass.
- On Stratos staging (25-Dec-2026, same yes): stratos-games-site staging commit 02cf1e84, games/saiqulmodi-skyforge/ index.html and src/aircraft/cockpit_instruments.js only (game.json and preview.mp4 kept). Served files match; the same tests pass there on desktop and 360x598, and RUNWAY inside the /play/skyforge/ page gives no errors.
- For later tests: Python's plain http.server drops connections when the game loads (listen queue of 5), and the page then stays on LOADING. Set request_queue_size = 128. Not a game fault: 0 stuck in 14 loads each on staging and on the changed test server.

### Phone touch controls cover less of the view (25-Dec-2026)
- User: "Yes to one task only: make the phone touch controls cover less of the view" (real phone: the controls filled the bottom third and hid the jet's engines). Target 10 % or less when not touched; "Do NOT push or copy to Stratos ... Wait for my yes". Commit c37f487, pushed the same day after the user's yes; on Stratos staging (below), not in production.
- src/core/touchControls.js (and three phone style lines in index.html): every control is an invisible touch cell of at least 48x48 px, side by side, with a 32 px see-through round picture in it (the stick's picture 77 px in a 116 px touch circle). Touched: that one grows (32 -> 48 px, stick 77 -> 116 px) and brightens in place, then shrinks. Words always shown (STEER hides while the stick is held).
- Moved, so the engines are clear in the outside view: all rows now sit at the bottom edge; upright, the two menu buttons (aircraft / 2 players, and camera / reset head / approach / sound) moved from under the rows to above the stick. Nothing removed; top panels, stick strength and desktop unchanged.
- Covered by visible controls and words, before -> after: 360x598 23.3 % -> 8.8 %, 390x844 16.4 % -> 5.7 %, 844x390 15.5 % -> 5.7 %, 296x598 9.7 % after. Very short sideways frames stay above 10 % (480x296).
- Tested in Chrome, emulated touch (not a real phone), 26 checks at each of 360x598, 390x844, 844x390: every button, steer + gun together, release one finger, slide off, cancel, app switch, both menus, lost round, restart; no overlap at 9 other frame sizes; desktop layout same as before in both editions; all five test suites pass (the four tools/*.mjs, and tools/validate_flight.py, which was left out at first and run before the staging push).
- Found, not caused by this: tapping RUNWAY gave page errors, about 13 a second while the jet flew back (first noted here as "a short burst", which was wrong). Fixed the same day, see above.
- On Stratos staging (25-Dec-2026, user: "push commit c37f487 to GitHub, then put this web/ build on Stratos staging"): stratos-games-site staging commit afe71a86, games/saiqulmodi-skyforge/ index.html and src/core/touchControls.js only (game.json and preview.mp4 kept). On https://stratos-family-staging.vercel.app the served files match the build (only the vendor/three/LICENSE text differs, as before). The game at 360x598 (emulated touch, all 26 checks) and the /play/skyforge/ page on desktop: start, steer and fire together, lose, restart, no new page errors. In a 390x844 phone frame the page gives the game 390x790: controls cover 6.1 %.

### Player 2's D-pad fixed in the web edition (25-Dec-2026)
- User: "Yes to one task only: option 7, player 2's D-pad in the web edition". Commit aad5f1f, pushed the same day; on Stratos staging (below), not in production.
- Before: in web/, 2 players, player 2's D-pad left or right gave "TypeError: FACTORIES[type] is not a function" (wingman.js setType) and player 2's jet vanished: the airliner was in the list, but the web build has only the fighter.
- src/multiplayer/wingman.js: the list keeps only aircraft the edition has; with one aircraft the D-pad does nothing (no respawn, no free missiles). Full edition unchanged: airliner and fighter. web/ rebuilt with tools/build_web.py; only its wingman.js changed.
- Tested in Chrome (hidden window, simulated gamepads), both editions: player 2 D-pad, gun, missile, rejoin. One player, desktop and emulated phone: web round won (5 jets hit by the game's own missile, launched 900 m behind each by a test helper), lost and restarted; full edition crash and restart. No page errors; tools tests and the 22 menu / gamepad / take-off checks pass.
- On Stratos staging (25-Dec-2026, user: "push commit aad5f1f to GitHub, then put this web/ build on Stratos staging"): stratos-games-site staging commit 5747252b, games/saiqulmodi-skyforge/src/multiplayer/wingman.js only. game.json (full page text) and preview.mp4 there always differ from web/ and are kept. On https://stratos-family-staging.vercel.app the same file is served; a round started, lost and restarted on desktop and an emulated phone, and player 2's D-pad left and right kept the fighter, with no console errors.
- Live release: started by hand on GitHub by Sahil, Sahariar, Sarfaraj or Mohua (Saturday call). On 25-Dec-2026 SkyForge was also in hidden_on_live (#109): it stays hidden on stratos.games until Mohua passes it.

### Web edition rebuilt with the faster cockpit (25-Dec-2026)
- User: "yes, build web/ with the faster cockpit". Built with python tools/build_web.py (2.4 MB). On Stratos staging the same day (below); not in production.
- Changed in web/: index.html, src/aircraft/cockpitInterior.js, src/aircraft/cockpit_instruments.js, src/multiplayer/wingman.js. Besides the cockpit, the build carries the same-day root changes (helicopter / trainer hidden, airliner readings), which change nothing a player sees in the fighter-only edition.
- Tested in Chrome, desktop 1366x768 and an emulated 390x844 touch screen: home screen, dogfight start, landing practice start, fighter only; no page errors.
- FPS in a dogfight, cockpit view, hidden Chrome on the AMD Radeon chip, laptop on battery at about 16 %, where Chrome seemed to stop at 30: Low 18.5 -> 30, Medium 18.1 -> 30, High 13.9 -> 25.3. Emulated phone with a 4x slower CPU: 11.8 -> 12.0, no change.
- On Stratos staging (25-Dec-2026, user: "yes, put this build on Stratos staging"): stratos-games-site staging commit d09cfa1f, games/saiqulmodi-skyforge/ index.html, src/aircraft/cockpitInterior.js, src/aircraft/cockpit_instruments.js and src/multiplayer/wingman.js only (game.json and preview.mp4 kept). Before the push a round was started, lost and restarted on desktop and at 296x779. On https://stratos-family-staging.vercel.app the same 4 files are served, and PLAY starts the dogfight on desktop and an emulated phone with no console errors. Not in production (Saturday release).

### Airliner cockpit shows its own readings (25-Dec-2026, full edition)
- User: "yes, fix the airliner readings, retest, commit both locally". No push.
- The airliner's speed, altitude, heading, climb rate and Mach were frozen at the fighter's last values (0 from a fresh start) since 09-Nov-2026: fighterHudData() in index.html gave other aircraft the fighter's old data, which replaced their own. They now get only { fighterHud: false }.
- Tested in Chrome, desktop and an emulated phone size, fresh start and after flying the fighter: every redraw of the main screen and the HUD within 1 kt and 1 ft of the true value; the same check fails on the old build. 22 menu / gamepad / take-off checks and the tools tests pass.

### Cockpit view about twice as fast on computers (25-Dec-2026, full edition)
- User: "make the cockpit screen fix in the full edition of SkyForge". web/ rebuilt with it the same day (see "Web edition rebuilt with the faster cockpit").
- Cause: the HUD glass and the cockpit screens were drawn by the graphics chip and copied into the 3D view many times a second, and each copy made the chip wait. src/aircraft/cockpitInterior.js (CombinerHud) and src/aircraft/cockpit_instruments.js (CockpitMfdSet) now use willReadFrequently, so the CPU draws them. Same drawing, same rate.
- Computers only (isTouchPlay): phones never show the cockpit, and the first version, on for phones too, took the 4x slower CPU test from about 14 to 10 FPS. With the limit it is back to about 14.
- FPS in a visible Chrome window, AMD Radeon (D3D11), on battery, fighter cockpit 1366x768, average of 3: Low 19.6 -> 38.6, Medium 18.7 -> 34.2, High 14.6 -> 23.8. Airliner Medium 24.0 -> 58.2 (1 run). Outside view unchanged. Before / after pictures of both cockpits: no visible difference.

### Helicopter and trainer hidden (25-Dec-2026, full edition)
- User: "hide the helicopters and the trainer in the full edition of SkyForge", "Keep all their files and code", "Do NOT push". There is one helicopter that can be flown; the second one (buildAttackHelicopter in src/aircraft/trainer.js) is old code that never appears.
- index.html: the two buttons are hidden, HIDDEN_AIRCRAFT leaves them out of player 1's gamepad list, and selectAircraft() opens the fighter when a hidden one is asked for. The game saves no aircraft choice. src/multiplayer/wingman.js: ORDER (player 2's gamepad list) is airliner + fighter.
- To show them again: empty HIDDEN_AIRCRAFT, delete the #btn-trainer, #btn-heli style line, and put both back in ORDER.
- web/ not rebuilt with this commit (already fighter only); the later rebuild of 25-Dec-2026 carries the code, with no visible change there.
- Tested in Chrome, 1366x768 and an emulated 390x844 touch screen (not a real phone): menu, all letter and digit keys, both gamepad lists (simulated pads), made-up old settings naming the helicopter, take-off of both aircraft: 22 checks pass, no page errors. tools tests pass.
- Before / after, alternating, laptop on battery: desktop Medium load 1.58 / 1.52 s, 18.7 / 18.8 FPS; emulated phone Low load 1.39 / 1.37 s, 60 / 60 FPS. No real speed change.

### Flight-path picture and map side by side on very narrow phones (25-Dec-2026)
- User: "yes, put the flight-path picture and map side by side" (at 296 px, the width the Stratos page can give a phone, the picture covered 61 px of the map).
- src/hud/pathMini.js narrowShare() and src/core/touchControls.js: on phone frames under 364 px wide the picture and the small map shrink by the same share, with a 7 px gap (296 px: picture 121 px, map 146 px wide). The smaller map also sits a little lower, so the top bar covers less of it. From 364 px and on computers nothing changes.
- Measured in Chrome (web edition, touch mode): no overlap at 280, 296, 320, 340 and 360 px; 390, 480, 844 and 1366 px as before. Tapping the picture (full screen, back after 5 s) and the map (large, small) works at 296 px. At 296x779 a test pilot won, restarted and lost a round; no console errors; the four tools/*.mjs suites pass.
- On Stratos staging (25-Dec-2026, user: "yes, put the side by side layout on Stratos staging"): stratos-games-site staging commit 75017738, games/saiqulmodi-skyforge/ src/hud/pathMini.js and src/core/touchControls.js only. Measured on https://stratos-family-staging.vercel.app: no overlap from 280 to 1366 px, no console errors. Not in production (Saturday release). The site caches these files for 5 minutes, so a phone that just had the game open may show the old layout until it reloads.

### Top bar fits very narrow phones (25-Dec-2026, web edition)
- User: "yes, make the top bar fit narrow phones" (at 296 px, the width the Stratos page can give a phone, "Fuel 100%" ran 11 px past the bar).
- index.html, style only: on frames under 360 px the text of the dogfight bar and of the landing practice bar (same fault, up to 320 px) shrinks just enough to stay inside; 13 px as before from about 337 px. The "JET DOWN!" line may wrap there.
- Measured in Chrome (web edition, touch mode), both bars, with the longest texts: inside the bar and the screen at 280, 296 (11.3 px text), 320, 340, 360, 390, 480, 844 and 1366 px wide; no console errors; the four tools/*.mjs suites pass.
- On Stratos staging (25-Dec-2026, user: "yes, put the top bar fix on Stratos staging"): stratos-games-site staging commit 03a8183a, games/saiqulmodi-skyforge/index.html only. Before the push a test pilot won, restarted and lost a round at 296x779. On https://stratos-family-staging.vercel.app the same file is served and both bars fit at 296, 320 and 390 px; no console errors. Not in production (Saturday release).

### Real angle of attack, stall and recovery (25-Dec-2026, both editions)
- User: pasted the "Advanced flight dynamics engine" prompt: "Realistic Angle of Attack, Aerodynamic Stall, Flight Physics and Stall Recovery", "Do not rebuild the entire game", "Actually inspect and modify the existing SKYFORGE source code", "Do not implement stall physics as a simple rule such as if speed < 100 then stall".
- What changed in the air: lift, drag and pitching moment come from the angle between the wing and the air it flies through (wind is not airspeed). Lift rises to the critical angle, then falls smoothly while drag grows. The stall can happen at any speed (hard turn = accelerated stall). It ends only when the stick lets the angle come down; power alone does not end it. One wing drops first in the same way every time (no random numbers). Stall speeds are the same as before (119 / 70 / 114 kt).
- Files:
  - New: src/physics/aeroConfig.js (data of each aircraft, the three modes), src/physics/aeroModel.js (the coefficient curves, pure functions), src/game/flightModel.js (mode, cues, AoA box, developer panel), tools/test_stall.mjs.
  - Changed: src/physics/flight.js (the air step; same function name, used by the game, the manoeuvre pilot and the return pilot), index.html (wiring, stall horn, buffet rumble and shake, warnings, buttons), src/hud/fighterHud.js (AoA colour and words, phone HUD), src/multiplayer/wingman.js (player 2 now uses the same air physics), src/flight/maneuvers.js (path prediction copies the new state). web/ rebuilt.
- Axes and units: body x right, y up, z to the tail; angles in radians, SI units. AoA = atan2(air from below, air from ahead) in the body frame; below 1 m/s it is 0. Sideslip + = air from the right.
- Critical angle (stall) / negative: fighter 22 / -20 deg, trainer 18 / -14, airliner 16 / -12. THESE AND ALL MOMENT, POST-STALL AND CONTROL NUMBERS ARE TEST COEFFICIENTS, not measured data of a real aircraft.
- Modes (FLIGHT MODEL group in the control bar; "Flight" row on the web home screen, also on phones; remembered in the browser as skyforge.flight): ARCADE (held below the stall, no spins), REALISTIC (default; the fighter's limiter works as before), SIMULATION (stick moves the elevator directly on trainer and airliner, gusts are felt, the fighter's limiter starts off; [O] still switches it).
- Cues: AoA box (degrees, words, bar, warning mark), buffet, camera shake, cockpit vibration, stall horn; each button goes 100 % / 150 % / off / 50 %. The buffet moves only picture and sound. The banner says STALL from the angle; the old speed rule stays as LOW SPEED.
- Aircraft data example (src/physics/aeroConfig.js, checked by validateAero()): critNegDeg, warnMarginDeg, postStall [[deg past critical, share of the maximum lift], ...], cg, np, cm..., deMaxDeg, inertia, elevSep / ailSep / rudSep (share of control left in the stall), flaps, gearCd. Wing area, mass, lift slope, stall speed stay in src/aircraft/*.js.
- Debugging: open index.html?physics=1 for the live numbers (key ` hides them). In the console: skyforgeState.aero.
- Tests: node tools/test_stall.mjs (the 12 scenarios asked for, plus data, modes and speed of the calculation), tools/test_flight_model.mjs, test_threats.mjs, test_weapons.mjs, tools/validate_flight.py: all pass. Stalls at 22.2 deg / 138 kt (fighter), 17.8 / 83 (trainer), 16.4 / 139 (airliner); accelerated stall 198 kt at 2.74 g (Vs x sqrt(n) = 197); 20 to 240 frames a second give the same flight.
- In Chrome, full edition: stall and recovery flown with the keyboard in fighter, trainer and airliner; trainer take-off; player 2 take-off, stall and recovery; mode remembered after reload. Web edition: stall in the dogfight on 844x390 and 390x844, home screen fits without scrolling at 1366x768, 390x844, 844x390 and 667x375. No console errors.
- Compared with the build before (3ae53a6): same frame rate (27-32 before, 28-30 now, fighter); landing practice without steering ends the same way in both (a crash: too hard on desktop, off the runway on the phone frame), so it still needs the player.
- Cost: about 15 microseconds a frame on this PC. The frame is split into equal steps of at most 1/120 s (no leftover time, so no jitter).
- Known limits: test coefficients; flaps and landing gear drag are in the physics and tested, but the game has no lever for them, so they are not used in flight; no Mach effects on the critical angle; player 2 has no fighter limiter switch; the old src/physics/aero.js 6DOF engine (used only by the old src/main.js) was not touched; the helicopter is unchanged; a landing was not flown by hand in the browser for this round.
- Found, not caused by this change and not changed: right after switching to the trainer the cockpit screen can show 0 KT and 0 FT for some seconds (same in 3ae53a6).
- Rollback: git revert the commit "SkyForge: real angle of attack, stall and recovery" (the build before is 3ae53a6).
- On Stratos staging (25-Dec-2026, user: "Put this version on Stratos staging, so it can be played there on the phone"): stratos-games-site staging commit 46cff16b, 8 files in games/saiqulmodi-skyforge/ (index.html, src/flight/maneuvers.js, src/game/flightModel.js, src/hud/fighterHud.js, src/multiplayer/wingman.js, src/physics/aeroConfig.js, aeroModel.js, flight.js); game.json and preview.mp4 kept. Not in production (Saturday release).
  - Found before the push and fixed (index.html): at 296x779, the size the Stratos page can give a phone, the new Flight row made the home screen scroll by 32 px; now 0.
  - Checked on https://stratos-family-staging.vercel.app: same files served; at 296x779 in touch mode a test pilot (placed behind each jet by the test, firing with the game's own buttons) won a round 5 of 5, restarted, then lost by a dive into the ground; no console errors. /play/skyforge/ at 390x844 loads the game with the Flight row, no scrolling.

### Touch buttons fit narrow game frames (13-Dec-2026, phones)
- User: "yes, make the touch buttons fit narrow game frames" (found in the Stratos page check: at 390 px wide the page gives the game 296 px, and the left buttons and the weapon buttons overlapped by 72 px).
- src/core/touchControls.js: the button size (--tcb) is 54 px as before, but shrinks only when the frame is too narrow to hold the left buttons, the weapon buttons and the stick side by side (upright under about 374 px wide, sideways under about 554 px). The stick (--tcp, 116 px at full size) and its knob shrink with the buttons, and the stick's reach and knob travel follow its size on screen, so the stick feels the same (half way 15 %, edge 100 %). index.html: the icons on the web edition's buttons shrink with them. Desktop unchanged (these controls are only made on touch devices).
- Measured in Chrome (web edition, touch mode): no overlaps at 296x779 (buttons 41 px, stick 90 px), 320x568 (45 / 98), 360x740 (52 / 112), 480x296 sideways (46 / 100); 390x844, 568x320, 640x360, 844x390 and 1024x600 unchanged (54 / 117, same places as before). In a dogfight at 296x779 the stick gave 15 % at half way and full roll at the edge; no game errors; tools tests pass; test storage removed.
- On Stratos staging (13-Dec-2026, user: "yes, put the touch button fix on Stratos staging"): stratos-games-site staging commit 1fd62208, games/saiqulmodi-skyforge/ index.html and src/core/touchControls.js only. Checked on https://stratos-family-staging.vercel.app/play/skyforge/ in a 390x844 frame (game gets 296x779), touch mode, dogfight: buttons 41 px, stick 90 px, no overlap, no errors. Note: the site sends these files with a 5-minute cache, so a phone that opened the game in the last 5 minutes may show the old buttons until it reloads.

### Phone HUD and the other 13-Dec changes on Stratos staging (13-Dec-2026)
- User: "yes, put the phone HUD on Stratos staging". Asked whether to send the phone HUD alone or the whole current build; the user chose "All 5 changes": phone HUD, chase camera, cockpit panel and HUD, HUD fuel reading, FUEL warning (build d005922).
- stratos-games-site, branch staging, commit 167aa745: games/saiqulmodi-skyforge/ index.html, src/aircraft/cockpitInterior.js, src/hud/fighterHud.js, src/hud/weaponsHud.js (the folder's own game.json and preview.mp4 kept; the user's untracked files in that repo not added).
- Checked on https://stratos-family-staging.vercel.app/games/saiqulmodi-skyforge/: the new code is served. Phone frame (390x844, touch): dogfight starts and the phone HUD is drawn between the map and the controls. Desktop frame (1366x768): dogfight starts with the new cockpit panel and HUD. No console errors; test storage removed.
- Production: still waiting for the Stratos team's Saturday release and issue #109 (see "Waiting on the Stratos team").
- Page check (13-Dec-2026, user: "check the phone HUD loads on the Stratos staging page"): https://stratos-family-staging.vercel.app/play/skyforge/ opened in a 390x844 frame. It loads with SkyForge's home screen in its game frame. That game frame, restarted in touch mode, started a dogfight and drew the phone HUD in the free middle (no console errors). Found, not caused by this change (src/core/touchControls.js not changed): at 390 px wide the page gives the game only 296 px (the rest is the page's side strip), and there the left buttons (POWER / RUDDER / BRAKE) and the weapon buttons overlap by 72 px. Offered to the user as a "not asked, but better option". Fixed the same day after the user's yes (see "Touch buttons fit narrow game frames" above).

### Phone HUD (13-Dec-2026, web edition, phones)
- User: "yes, make the HUD clearer on phones" (the proposal: a small HUD on the see-through phone canvas, in the free middle of the screen only, never over the touch controls).
- What phones now show, in the pilot view and the chase view (src/hud/fighterHud.js drawPhoneHud() and phoneHudLayout(), drawn by drawPhoneMarker() in index.html on the #phone-fpm canvas, which ignores touches):
  - horizon and pitch ladder every 10 deg with numbers (dashed below the horizon);
  - heading strip at the top centre;
  - bank arc under it, with a pointer to the sky and the bank in degrees from 5 deg;
  - speed (KT) and altitude (FT, R near the ground) in boxes, left and right;
  - the flight path marker as before.
- Free area, measured with the controls of src/core/touchControls.js:
  - Upright (390x844): from under the map and the path view (202 px) to above the buttons (246 px from the bottom).
  - Sideways (844x390): from the path view (172 px) to the fire buttons (252 px from the right), and from under the top bar to above the left buttons.
  - The ladder stays below the bank arc and between the two boxes.
- Sharper on high-density screens: the phone canvas now holds up to 2 pixels per screen pixel (phoneDpr). Desktop is unchanged; the full HUD canvas still stays hidden on phones.
- Not on the phone HUD (kept off to leave the view clear): g, Mach, fuel (in the top bar), weapon text.
- Tested in Chrome (web edition, phone frames, touch mode, pilot view; before = ca3a7a3, after = this build): before/after pictures upright and sideways in level flight, a 60 deg bank, a 17 deg climb (bright sky) and a 16 deg dive (ground), with the controls' outlines drawn in. Nothing is drawn over the controls, the top bar, the map or the path view.
- Also tested on the upright frame: a dogfight won by the test pilot (5 of 5, score 774; the end screen covers the HUD and the home screen is clean); landing practice, SMOOTH LANDING 3 stars 119 fpm. No game errors (the only error was from the test helper loading three.js); tools tests all pass; test storage removed from Chrome.

### FUEL warning counts from the round's fuel (13-Dec-2026, both editions)
- User: "yes, make the FUEL warning count from the round's fuel".
- src/hud/fighterHud.js: the flashing FUEL warning now uses the same percent as the HUD fuel reading (fuelReadPct: the round's 2,400 kg in a dogfight, the full 8,200 kg otherwise), rounded the same way. So it comes on exactly when the reading turns red at 14 %. Before, in a dogfight it came on at 1,230 kg, about half of the round's fuel. The cockpit engine screen (its own full-tank percent) is not changed.
- Tested in Chrome (web edition, desktop 1366x768), from the text the HUD drew:
  - Dogfight: 50 % gives "FUEL 50%" green and no warning (before this change the warning was on); 14.6 % gives "FUEL 15%" amber and no warning; 14 % gives "FUEL 14%" red with FUEL flashing. Same in the cockpit and chase views.
  - Landing practice: 1,200 kg gives "FUEL 15%" and the warning; 3,000 kg gives "FUEL 37%" and no warning.
  - Landing practice from a fresh load: SMOOTH LANDING, 3 stars, 106 fpm.
  - No console errors; tools tests all pass; test storage removed from Chrome.

### HUD fuel reading (13-Dec-2026, both editions, desktop HUD)
- User: "yes, add the fuel reading to the HUD".
- "FUEL 62%" under the climb rate, on the right (src/hud/fighterHud.js). It is green, amber under 25 % and red under 15 %. It shows on the cockpit glass (right-aligned so it stays on the glass) and on the chase-view HUD. Phones are not changed (no HUD there).
- In a dogfight round the percent counts from the round's fuel (2,400 kg, DF_FUEL_KG via dogfightFuelKg in index.html), so it matches the top bar ("Fuel 100%" = "FUEL 100%"). Outside a round it counts from the full 8,200 kg (the same as the cockpit fuel page). New HUD data field: fuelReadPct.
- Tested in Chrome (web edition, desktop 1366x768): dogfight start 100 % (bar 100 %); fuel set to 20 % (amber), 10 % (red, also in the chase view) and 70 % (bar 70 %); landing practice from a fresh load, SMOOTH LANDING 3 stars 109 fpm (the build before this change: 108 fpm). Before that, two practice runs of the new build, in a test frame that had just played a dogfight and lost its browser connection, touched down off the runway. From a fresh load the same build and the build before the change both landed with 3 stars. No console errors; tools tests all pass; test storage removed from Chrome.
- At that time the flashing FUEL warning still used the full 8,200 kg (in a dogfight it came on at about half the round's fuel); changed next, after the user's yes (see above).

### Cockpit view: lower panel, clearer HUD (13-Dec-2026, fighter cockpit, desktop)
- User: "improve the cockpit view. 1. Cockpit instrument panel: move it a little lower on screen, so I see more of the sky and the view ahead. Keep the instruments readable. 2. HUD (head-up display): make it more prominent and clearly visible against bright sky, haze, sunset and ground ... 3. Phones: ... wait for my yes before changing phones." No staging.
- Panel (src/aircraft/cockpitInterior.js, layoutFighter): the glare shield is shorter (0.3 -> 0.1 m deep) and lower (y -0.12 -> -0.153), the HUD base is lower, and the panel moved down from y -0.25 to -0.262. That is as low as it goes before the screens' bottom lines (VS, fuel flow) leave the screen. In the 1366x768 picture the top of the glare shield moved from row 590 to row 672 of 973, about 8 % more sky and view ahead. All five screens keep their size and stay fully in view.
- HUD (fighter glass only; the chase-view HUD and the other aircraft are not changed):
  - glass 0.16 x 0.14 -> 0.21 x 0.18 m;
  - numbers font 15 -> 20 (about 1.7x taller on screen);
  - lines 2.5 -> 3.5 (about 1.75x thicker on screen);
  - dark outline blur 4 -> 7, and the dark copy under the symbols 0.6 -> 0.8 (glass.backOpacity).
- Fixed on the way: the pitch-ladder numbers sat at 8.6 deg off centre, past the glass edge, so they were always cut off in the cockpit. On the glass the rungs now reach 4.5 deg, with the numbers at 5.8 deg (L.ladder), and the numbers show. The weapon lines (ARM / stores / flares) ran off the left edge of the glass; they are now left-aligned inside it (L.wpnLeft), and damage moved to the right side.
- Readings on the HUD: pitch ladder, bank scale with pointer, heading tape, speed, altitude, G (with MAX), Mach, angle of attack, climb rate, flight path marker, weapon / target info. Fuel: at that time only a flashing FUEL warning under 15 %; the fuel reading was added next, after the user's yes (see above).
- Phones: not changed in this round (no cockpit panels and no HUD on phones; only the flight path marker). A proposal was given to the user; the phone HUD was added later, after the user's yes (see "Phone HUD" above).
- Tested in Chrome (web edition, desktop 1366x768, cockpit view): before/after pictures in level flight, a 60 deg bank, a 17-20 deg climb (bright sky) and a 15-17 deg dive (ground); a dogfight (2.5 min, gun fired; this round the test pilot shot no jet, and the change touches drawing only); landing practice (SMOOTH LANDING, 3 stars, 109 fpm). No console errors; tools tests all pass; test storage removed from Chrome. Sunset and haze were not pictured separately.

### Chase camera: the jet leans into turns (13-Dec-2026, both editions)
- User: "fix the outside (chase) camera feel. When the fighter banks or turns, the ground spins and the jet looks frozen on screen, so it doesn't feel like the jet is turning." Asked: partial bank follow, a small smooth lag in turns, cockpit view unchanged, same on phone and desktop, aiming no harder. No staging.
- Where and why: only the chase view (C key / phone view tab). The cockpit view rolls fully with the jet by design (realistic), and the fly-by / missile cameras don't follow the bank. Before, the chase camera kept the horizon level up to about 63 deg of bank and then rolled more and more with the jet, most of the way by about 90 deg. In hard turns the jet stayed at almost the same tilt on screen while the ground turned. The look point was also fixed to the nose, so the jet never moved on screen.
- Change (index.html chase branch, web rebuilt): the view leans by only 20 % of the bank (CHASE_ROLL_SHARE) up to 120 deg. Past 120 deg, or near the vertical, it still goes with the jet's own up (eased, at most 2 rad/s as before), so loops and rolls don't flip. The look direction now trails the nose (eased at rate 5, at most 6 deg), so the jet swings a little off centre into the turn and the view catches up. Cockpit view not changed.
- Aiming: the HUD, gun cross, lead ring and target boxes in the chase view are drawn through the same camera (projectToScreen), so they still sit on what they point at. The test pilot's gun and missiles hit as before.
- Measured in Chrome (web edition, desktop 1366x768; jet tilt measured from the wing tips against the horizon on screen):

| Case | Before: horizon tilt / jet leans on screen | After: horizon tilt / jet leans on screen |
|---|---|---|
| 60 deg bank, level turn | 0 deg / 67 deg (horizon fixed, view level) | 15 deg / 56 deg |
| Hard turn, 80-85 deg bank, 5-8 g | 33-41 deg / 55-60 deg, falling as the view rolled | 19 deg / 71 deg, steady |
| Over-banked, 110-115 deg | 42-75 deg (still rolling) / 46-71 deg | 26 deg / 90 deg, steady |
| Phone frame 844x390, 60 deg / hard turn | - | 12 deg / 48 deg; 16 deg / 64 deg |

- Lag check: going from level into a 75 deg turn, the jet slides smoothly about 40 px (desktop picture) towards the turn and settles; no jumps. Full loop with the stick held: camera up turns at most 17 deg/s, no flip at the top or bottom.
- Checked: dogfight in the chase view (test pilot shot one jet, gun fired, no errors); landing practice in the chase view (SMOOTH LANDING, 3 stars, 109 fpm); tools tests (flight model, threats, weapons) all pass; no console errors. Test storage removed from Chrome.

### Pilot career (13-Dec-2026, web edition)
- User: "yes, start building the pilot career plan,before you finish: apply these changes to the career plan: merge ranks 4 and 5 into "Flight Lead (solo)"; change "Score 780" to a score the computer pilot actually reaches in your tests; change "5 kills from 5 missiles" to "5 kills from 6 missiles"; drop the bomb goal until a range run mode exists; landing goals use the LANDING PRACTICE button. No to options 2 and 3. Test that each rank can really be earned, phone and desktop, upright and sideways. No staging."
- Six ranks, 25 goals (src/game/career.js):
  - **Student:** first kill; a round without flying into the ground; a round with no blackout; a 2-star landing in Landing practice.
  - **Wingman:** win a dogfight; beat 3 enemy missiles in one round; a smooth (3-star) landing in Landing practice; win without the fuel going below 20 %.
  - **Combat Mission Ready:** win with 70 % fuel or more; win with no damage; win without passing out; 3 landings in a row with 2+ stars in Landing practice.
  - **Flight Lead (solo):** ranks 4 and 5 merged, as asked. The note on the career screen says the game has no wingmen yet. Goals: win under 2:30; 5 kills with 7 missiles or fewer; win with no TERRAIN warning; pull 7 g without a blackout; win 3 in a row; score 765 or more; beat 4 enemy missiles in one round with no hits.
  - **Weapons School Graduate:** 5 kills from 6 missiles or fewer (as asked); a gun kill; win under 2:00 with 80 % fuel or more.
  - **Instructor Pilot:** 10 smooth landings in total and no crash in the last 10 flights; win 5 in a row; every earlier goal.
- Choices and changes to the plan:
  - No bomb goal, as asked.
  - All landing goals count only in Landing practice, as asked.
  - "Score 765": the computer pilot scored 766-776 in the recorded test wins, and 731-774 in this round of tests (768, 770, 772, 774 among them).
  - **Not in the plan (changed after testing):** the Flight Lead missile goal was "beat 5 enemy missiles in one round and take no hits". In about 15 test rounds the best was 4 of 4, never 5, so it is now 4. A round has 2 jets with 2 missiles each; a 5th missile needs a kill first, while the auto-flares (30) run low.
- Shown in the game:
  - Home: a CAREER button with the rank. On short screens it shows the badge only.
  - Career screen: rank badge (one chevron per rank, a star for Instructor Pilot), best score / fastest win / softest landing, and every rank's goals with ticks and progress ("2/3"). The list scrolls inside the screen and opens at the next rank.
  - In flight: a yellow "GOAL MET" banner with a chime for the first kill, a gun kill and the 3rd missile beaten.
  - After every dogfight and every landing practice:
    - rank badge and "PROMOTED: ..." when a rank is completed;
    - goals met (the first 3, then "+ N more (see CAREER)");
    - a short debrief from the real numbers: up to 3 "went well" and 2 "to work on" items.
- Saved on the device only: localStorage key `skyforge.career`, in try/catch. No account, no personal data, nothing sent anywhere.
- Hooks in index.html:
  - kills (with GUN / IR / RDR), missile launches, enemy missiles (launch / miss / hit);
  - crash reason, pilot g (blackout, G-LOC), TERRAIN warning;
  - dogfight.js and landingPractice.js call onEnd(result).
- Fixed while testing: an enemy missile pulled away by a flare reports the flare as its target when it misses. Every enemy-missile miss now counts as beaten, because enemy missiles are only fired at the player.
- Layout:
  - Result screens put the career box beside the result on wide screens (900 px and up) and short screens (520 px high or less).
  - Tall phones get tighter spacing.
  - Short screens get a one-line title and smaller buttons.
  - So the buttons stay on screen.
- Tested in Chrome on the web edition (served on 127.0.0.1 only, stopped afterwards).
  - A test pilot script (outside the repo) flew real rounds with the same stick input the touch stick gives, plus F and Space. Phone frame 390x844 with touch, and desktop frame 1366x768, each with its own saved career.
  - Every rank was earned on both, up to **Instructor Pilot, all 25 goals**.
  - Desktop: 5 wins in a row (731-774); a gun kill; 4 of 4 missiles beaten, round played to the end; 10+ smooth landings without the landing aid (best 108 fpm).
  - Phone: smooth landings with the landing aid; win streak 5; a gun kill; 4 of 4 missiles beaten.
  - Two test shortcuts:
    - In the phone missile round, the test ended the round right after the 4th missile was beaten, to save time. The desktop round was played to the end.
    - A few stuck test rounds were ended early as losses.
  - Screens checked at 1366x768, 390x844, 844x390 and 667x375, all with no scroll except the goal list scrolling inside the career screen: home (CAREER button), career screen at Instructor Pilot, landing result with "PROMOTED: INSTRUCTOR PILOT", and dogfight result after a first win that met 10 goals.
  - No console errors. tools tests all pass.
- Not tested: a real phone, and flying the goals by hand.
- On Stratos staging (13-Dec-2026, user: "yes, put the pilot career (2837d06) on Stratos staging"): index.html, src/game/career.js (new), src/game/dogfight.js and src/game/landingPractice.js copied from web/ into stratos-games-site `games/saiqulmodi-skyforge/` (game.json and preview.mp4 kept); staging commit d3ea5fc6. About 40 s later the staging site served the new page (CAREER button) and the same career.js as the build.
- Checked on staging afterwards (13-Dec-2026, user: "check the pilot career loads on phone and desktop"), frames on https://stratos-family-staging.vercel.app/games/saiqulmodi-skyforge/ (phone frames with touch), each with its own test progress, deleted afterwards:
  - home screen fits with no scroll at 1366x768, 390x844, 844x390 and 667x375, with the CAREER button showing "New pilot";
  - career screen fits at all four sizes (BACK on screen, goal list scrolls inside, "Next rank: Student");
  - a dogfight starts the career's flight; the dogfight result (ended by the test) shows the career box with 2 goals met;
  - a landing practice smooth landing (touchdown sent through the practice's own hook) shows the career box with 2 goals met;
  - both result screens fit with their buttons on screen at all four sizes;
  - progress saved on the device: 4 goals, rank still New pilot (Student also needs a kill), as it should;
  - no errors.
- Stratos page text (13-Dec-2026, user: "yes, mention the pilot career in the Stratos page text"): stratos-games-site `games/saiqulmodi-skyforge/game.json`: one sentence added to how_to_play, one paragraph added to description (now 479 words) and one tip added; nothing else changed. Staging commit 347cd25b, served about 40 s later. tools/build_web.py's own how_to_play got the same sentence (web/game.json is never copied to Stratos).
- Checked on the staging page (13-Dec-2026, user: "check the page text shows on the Stratos staging page"): the site's bot rebuilt https://stratos-family-staging.vercel.app/play/skyforge/ (staging commit 18e4ca10). In Chrome the new description paragraph ("The pilot career gives you goals to fly for..."), the how-to-play sentence and the new tip all show on the page, with the landing practice text still there.

### Landing practice button (13-Dec-2026)
- User: "not yet the career. First, only option 1 as a LANDING PRACTICE button: start 8 km out, lined up with a runway, so phone players can land. Test it on phone and desktop sizes, record in RECORD.md, commit and push, no staging." (Option 1 of the pilot career plan; the career itself is not built.)
- Web edition home screen: a LANDING PRACTICE button under PLAY. It starts a fresh fighter (full tanks, no damage, enemy jets off) on an 8 km final on a 3 deg glide path, lined up with the active runway (VOBL 09L), at the fighter's approach speed (160 kt), using the game's own startApproach(). The gear starts up, as in the dogfight air start, and comes down by itself below 300 ft. Phones also get the landing aid (13-Dec-2026) in the last 15 m.
- A top bar while flying it (same look as the dogfight's, blue edge): runway name, distance to the runway start, height above the runway and sink rate (green under 600 fpm, red over 900). Phones hide the HUD and the game's centre messages, so this bar is the phone player's guide (from 13-Dec-2026 phones also have a small HUD, see "Phone HUD" above).
- Result screen (#lp-end): after a landing (shown 4 s after touchdown): SMOOTH / NORMAL / FIRM LANDING with stars, sink rate, touchdown point and the star rule; after a crash: CRASHED with a plain reason and a tip (too hard, wing touched, nose first, too fast, off the runway); more than 12 km from the runway: PRACTICE OVER. Buttons: TRY AGAIN, PLAY DOGFIGHT, HOME. The jet goes back to the runway behind the screen.
- New file src/game/landingPractice.js; index.html: the button, #lp-end, #lp-bar and their styles, practice.onLanded() in onTouchdown, practice.onCrash() in crash(), and the start / stop / status setup next to the dogfight's. Landings in practice count like any landing (stars total and streak, Stratos level_complete with the airport, as before for any flight). The full edition is unchanged (it already has APPROACH [L]).
- Short screens (height 520 px or less, phones held sideways): LANDING PRACTICE and HOW TO FLY sit side by side and three small gaps are trimmed, so the home screen fits with no scroll (before this change it was 3 px too tall at 667x375).
- Tested in Chrome on the web edition (served on 127.0.0.1 only, stopped afterwards): home screen and result screen fit with no scroll at 1366x768, 390x844, 844x390 and 667x375; the practice starts 7.6 km from the runway start at 1,370 ft, 150 kt, threats off, phone stick showing; flown hands-off from 1 km out (moved along the same glide path to save time at the test browser's 1 FPS): phone SMOOTH LANDING 214 fpm (landing aid on), desktop FIRM LANDING 720 fpm; forced 1,115 fpm drop on desktop: CRASHED "You hit the runway too hard (1115 fpm)..."; 15 km away: PRACTICE OVER; TRY AGAIN restarts, PLAY DOGFIGHT starts the dogfight (practice off, its bar hidden), HOME returns; no console errors; tools tests all pass. Flying the full 8 km by hand on a real phone is still for the user to try.
- On Stratos staging (13-Dec-2026, user: "yes, put the landing practice button (359fdae) on Stratos staging"): web edition rebuilt; index.html and the new src/game/landingPractice.js copied into stratos-games-site `games/saiqulmodi-skyforge/` (game.json and preview.mp4 kept); staging commit 783cde2c. The staging site served the new page (LANDING PRACTICE and TRY AGAIN buttons) and the new file about 30 s later.
- Checked on staging afterwards (13-Dec-2026, user: "check the landing practice loads on phone and desktop"), frames on https://stratos-family-staging.vercel.app/games/saiqulmodi-skyforge/: home screen fits with no scroll at 1366x768, 390x844 and 844x390 with the LANDING PRACTICE button ready; pressing it on desktop and phone starts the practice (7.6 km, 1,370 ft, 150 kt, threats off, top bar showing, phone stick showing); same 1,180 fpm drop 14 m above VOBL 09L: desktop CRASHED "You hit the runway too hard (918 fpm)...", phone SMOOTH LANDING 228 fpm with the result screen fitting 390x844; no errors.
- Stratos page text (13-Dec-2026, user: "yes, mention landing practice in the Stratos page text"): stratos-games-site `games/saiqulmodi-skyforge/game.json`: one sentence added to how_to_play, one paragraph added to description (now 368 words) and one tip added; nothing else changed. Staging commit d4357f7a, served about 30 s later. tools/build_web.py's own how_to_play got the same sentence (web/game.json is never copied to Stratos).

### Touch stick a bit stronger at half way (13-Dec-2026)
- User, after trying it on a real phone: "on my real phone the stick feels too slow near centre, make it a bit stronger at half way".
- src/core/touchControls.js: the stick curve is now power 2.5 (was cubed, see the entry below; squared before that); same 6 % dead zone, edge still 100 %. Phones and tablets only; keyboard and gamepad unchanged.
- Measured on the phone stick (web edition, 390x844 touch frame, served on 127.0.0.1 only and stopped afterwards): 15 px (quarter) 2.1 % (cubed 0.9 %, squared 4.5 %), 29 px (half) 15 % (cubed 10 %, squared 22 %), 44 px (three-quarter) 48 % (cubed 41 %, squared 55 %), 58 px (edge) 100 %; let go = 0. In a phone dogfight a half push rolled the jet a steady 25 deg/s (cubed: 18); no errors; desktop builds no stick; tools tests all pass.
- On Stratos staging (13-Dec-2026, user: "yes, put the stronger stick (f845292) on Stratos staging"): web edition rebuilt; only src/core/touchControls.js differed, so only that file was copied into stratos-games-site `games/saiqulmodi-skyforge/` (game.json and preview.mp4 kept); staging commit af1e27bb. The staging site served the new file (power 2.5) about 30 s later and the game page answers 200.
- Checked on staging afterwards (13-Dec-2026, user: "check the stronger stick loads on phone and desktop"), desktop 1366x768 and phone 390x844 frames on https://stratos-family-staging.vercel.app/games/saiqulmodi-skyforge/: home screen fits with no scroll on both; phone stick gives the new curve (quarter 2.1 %, half 15 %, three-quarter 48 %, edge 100 %, let go 0); desktop builds no stick; a dogfight round starts in the air on both and a half push on the phone banked the jet smoothly (0 to 18 deg); no errors.

### Touch stick gentler near centre (13-Dec-2026)
- User: "make the touch stick gentler near centre".
- src/core/touchControls.js: the stick curve is now cubed (was squared); same 6 % dead zone, the edge still gives full deflection. Phones and tablets only (the stick is only built there); keyboard and gamepad unchanged.
- Measured on the phone stick (web edition, 390x844 touch frame, served on 127.0.0.1 only and stopped afterwards), finger distance from centre -> control: 15 px (quarter) 0.9 % (was 4.5 %), 29 px (half) 10 % (was 22 %), 44 px (three-quarter) 41 % (was 55 %), 58 px (edge) 100 % (same); let go = 0. In a phone dogfight a half push rolled the jet a steady 18 deg/s and full stick at the full roll rate; no errors; desktop builds no stick; tools tests all pass. Feel on a real phone still for the user to try.
- On Stratos staging (13-Dec-2026, user: "yes, put the gentler touch stick (011db4c) on Stratos staging, then check it loads on phone and desktop"): web edition rebuilt; only src/core/touchControls.js differed, so only that file was copied into stratos-games-site `games/saiqulmodi-skyforge/` (game.json and preview.mp4 kept); staging commit 4f0de59c, served about 30 s later. Checked on https://stratos-family-staging.vercel.app/games/saiqulmodi-skyforge/ with desktop 1366x768 and phone 390x844 frames: home screen fits with no scroll on both; phone stick gives the new curve (quarter 0.9 %, half 10 %, three-quarter 41 %, edge 100 %, let go 0); desktop builds no stick; a dogfight round starts in the air on both; no errors.

### Landing aid on phones (13-Dec-2026)
- User: "make phone landing easier with a landing aid".
- index.html, landingAid() (called right after the air flight step): phones only (touch play), fixed-wing, not during RTB (RTB already lands itself). In the last 15 m above a runway the jet is lined up with (within 20 deg of its line, from 300 m short of it), the aid eases the sink rate down (at most about 550 fpm at 15 m, falling to about 120 fpm at the wheels), rolls the wings level unless the pilot is rolling hard, and keeps the nose at least about 1 deg up so it never touches first. Climbing away (go-around) is never held back. A short green "LANDING AID - easing you down" message shows once per approach. Computers and the gamepad fly exactly as before; the landing rules (900 fpm, 15 deg bank, nose-first, too fast, off-runway) are unchanged.
- Tested in Chrome on the web edition (served on 127.0.0.1 only, stopped afterwards), desktop 1366x768 and phone 390x844 frames side by side, jet put 14 m above VOBL 09L sinking 1,180 fpm with 10 deg bank and the nose 2 deg down, 30 % power: desktop CRASH HARD LANDING 918 FPM (as before); phone LANDING AID message, wings level, SMOOTH LANDING 228 FPM, 778 m past the threshold. Phone over open ground 3 km short and 400 m to the side: no aid, CRASH HARD LANDING 932 FPM. Dogfight round starts on both afterwards; no console errors; tools/test_flight_model, test_threats, test_weapons all pass. The test browser ran at about 1 FPS, so the feel at a real phone's frame rate is still for the user to try.
- On Stratos staging (13-Dec-2026, user: "yes, put the landing aid (13c5bfb) on Stratos staging, then check it loads on phone and desktop"): web edition rebuilt; only index.html differed, so only that file was copied into stratos-games-site `games/saiqulmodi-skyforge/` (game.json and preview.mp4 kept); staging commit 150e47fa, served about 30 s later. Checked on https://stratos-family-staging.vercel.app/games/saiqulmodi-skyforge/ with desktop 1366x768 and phone 390x844 frames: home screen fits with no scroll on both; same 1,180 fpm drop onto VOBL 09L gave desktop CRASH HARD LANDING 918 FPM and phone LANDING AID + SMOOTH LANDING 228 FPM; a dogfight round starts in the air on both; no errors.

### Both flight path fixes on Stratos staging, checked (13-Dec-2026)
- User: "yes, rebuild the web edition and put both flight path fixes (c5376f7 and c839124) on Stratos staging, then check it loads on phone and desktop".
- `python tools/build_web.py` (2.3 MB). The fresh web/ matched stratos-games-site `games/saiqulmodi-skyforge/` file for file, apart from that folder's own game.json and preview.mp4, which are kept on purpose. Both fixes had already gone to staging in the earlier session (staging commits 43e5dc80 "flight path easier to see" and 1dc05845 "flight path marker on phones"), so nothing new was copied or pushed to stratos-games-site.
- Checked on https://stratos-family-staging.vercel.app/games/saiqulmodi-skyforge/ in Chrome, using frames on the staging page at 1366x768 (desktop) and 390x844 (phone, set to report a touch screen): the new files are served (drawPhoneFlightPathMarker, #phone-fpm); the home screen fits with no scroll on both; after Play the phone shows the green flight path marker with its dark backing and no HUD, and the desktop shows the full HUD with the phone canvas hidden; no console errors in either frame. The test browser ran at about 1 FPS (software renderer), so speed was not measured.

### Flight path marker on phones (13-Dec-2026)
- User: "yes 1, show the flight path marker on phones".
- Phones keep the clean screen (HUD canvas still hidden, user 03-Nov-2026); a separate canvas (#phone-fpm, made in index.html, phones only) shows just the flight path marker, in the pilot view and the chase view (from 13-Dec-2026 it also holds the small phone HUD, see "Phone HUD" above). Same symbol and look as the HUD (src/hud/fighterHud.js: the marker code moved into flightPathMarker(), used by the full HUD and by the new drawPhoneFlightPathMarker()): green with a dark backing, held at the edge with an X when the jet is going off-screen, dimmed at dusk like the HUD. Not drawn on the home screen, the win / lose screen, in a crash, the fly-by / missile camera or replay. Desktop unchanged.
- Tested in Chrome: phone 390x844 Low noon / High dusk, pilot and chase view; full dogfight won by the bot (101 s, 768), marker gone on the home and end screens and back after Play again; desktop 1366x768 dogfight won (116 s, 766) with the phone canvas hidden; no console errors.

### Flight path easier to see (13-Dec-2026)
- User: "I can't see the flight path clearly in the game - it isn't as clear as it should be."
- Found (Chrome, desktop 1366x768 and phone 390x844, Low / High, noon / dusk, compared with f5e72dc before the graphics upgrade): the HUD, map, top bar and trail code were not changed by the upgrade, but graphics step 2 made the horizon haze band taller and stronger (and added the sunset glow), and that is where the flight path sits in level flight. Things drawn by ADDING light washed out on it: the wing-tip ribbons (additive, 55 %), the glass HUD (additive, no outline), the future-path dots (5 px, no outline), near-white missile smoke. Top bar and map sit on dark panels and were not affected.
- Phones never show the HUD canvas or cockpit panels (user's decision, 03-Nov-2026, src/core/touchControls.js), so on a phone the flight path is the future-path dots, the top bar, the map and the small 3D path view; this was not changed in this round (the flight path marker was added on phones next, see above).
- Changes: src/hud/fighterHud.js - dark outline on all HUD symbols (screen and glass), thicker lines, the flight path marker drawn thicker over a dark backing stroke. src/aircraft/cockpitInterior.js - the glass HUD draws a dark copy of the symbols first, then the green added on top (bright as before, with a dark edge). src/fx/flightPath.js - future-path dots 12 px (were 5) with a dark rim, no fog; wing-tip ribbons wider and stronger with a dark edge strip under them, no fog. src/fx/ordnanceFx.js - missile smoke a little greyer and stronger.
- Tested: before / after screenshots for each item at both sizes; full dogfight won by the bot on desktop (103 s, 770) and phone (90 s, 772); win screen and Play again; no console errors.

### Graphics on Stratos staging (13-Dec-2026)
- User: "Put the SkyForge "graphics" branch on staging. Mohua has passed #109."
- `graphics` merged into `main` (fast-forward to b022ef7, no conflict); `python tools/build_web.py` (2.3 MB); web/ copied into stratos-games-site `games/saiqulmodi-skyforge/`, keeping that folder's own game.json and preview.mp4. Stratos staging commit 45aa090d.
- Tested in Chrome before the push (same-origin frames at 1366x768 and 390x844 phone, frames on a 16 ms timer because the Chrome window was minimised): home screen fits with no scroll; Graphics choice switches Low / Medium / High / Ultra (Auto picked Medium on desktop, Low on phone); new-player bot won a full dogfight on both (desktop 112 s, score 776; phone 80 s, score 774); win screen and Play again start a fresh 0/5 round; gear up from the first 0.2 s of every round, down on the runway after it; no console errors.

### Landing gear at the dogfight air start (branch `graphics`, 13-Dec-2026)
- User: "yes to folding the landing gear away in the air".
- Found: in normal flight the gear already folds above 300 ft, but every dogfight round starts in the air with the gear down and folding for 2.5 s (the jet comes from the runway reset). Fix: fighter.js setGear(down) puts the gear straight up or down; the dogfight start (index.html) calls setGear(false), and the round end (back on the runway) calls setGear(true). Normal take-off / landing gear is unchanged.
- Checked in Chrome: 0 wheels showing at the round start and after Play again, 6 wheels after the round ends on the runway, no console errors.

### Graphics step 5 (branch `graphics`, 13-Dec-2026): the jet model - FALLBACK used, nothing downloaded
- User's rules (one pre-approved download): CC0 / CC-BY only, separate control surfaces + gear + weapon points, < ~50k triangles, < 3 MB, modern fighter; if none meets rules 1-3, no download and rebuild the code-made jet instead.
- Checked: the free CC0 jets that download without an account (mint.gg "Modern Fighter Jet", 19,894 tris, and "Fighter Jet Low Poly") are single static meshes (no separate surfaces, gear or pylons); jets with separate parts were paid (CGTrader, Fab) or behind a sign-in. So no model, loader or texture was downloaded; no CREDITS change needed.
- Fallback (new src/aircraft/fighterBody.js): the stealth fighter rebuilt smooth (fuselage resampled with curves to 32 x 29 points, rounded intakes with dark mouths, smoother canopy with a frame, rounded wing / fin / tail edges, 32-sided polished nozzles with liner, lip ring and the engine glow disc), metal paint with a light clear coat that reflects the sky, panel lines kept. Same outline, sizes and part positions, so control surfaces, gear, stores, missile launch points, flames and flight numbers are unchanged. ~6,000 triangles.
- Quality: Medium / High / Ultra show the new body; Low keeps the old body (src/render/visuals.js registerDetail switches both on every quality change; fighter.js keeps the old body as fighter_body_simple). Nothing loads, so there is nothing to time out.
- Enemy jets (src/combat/threats.js): same new body, 1.25x, dark grey with red fins and weak reflections (so they read grey, as How to Fly says); Low keeps the old enemy jet. The wreck effect clones whichever body is showing.
- visuals.enhanceAircraft no longer caps metalness for materials marked userData.sfMetal (the new metal paint).
- Tested in Chrome (bench copies, frames driven by a timer because Chrome throttled the hidden window to 1.5 fps): chase, cockpit, fly-by and replay views; elevons and gear unchanged; IR missile leaves the wing-tip rail; full dogfight won by the new-player bot on phone-size Medium (95 s, 770) and desktop Ultra (76 s, 776); Play again starts a new round; wreck effect works; no console errors.
- Render time, old (step 4) vs new, measured back to back in the same session (the PC's GPU was slower than in steps 1-4, so these are lower than earlier tables): desktop 1366x768 Low 39 / 34, Medium 32 / 32, High 22 / 18, Ultra 18 / 18 max fps; phone 390x844 Low 81 / 93, Medium 58 / 59, High 32 / 28, Ultra 25 / 21. Low is the same jet in both, so +-10 % is noise; High / Ultra may cost ~10 % (clear-coat paint). Load to PLAY ready 1.2-3.1 s (old 1.5-2.4 s).

### Graphics step 4 (branch `graphics`, 13-Dec-2026): effects
- User: "Step 3 approved, go for step 4 (effects)". No downloads.
- Shot-down jets (new src/fx/wreckFx.js, hooked in index.html onDestroyed): before, the jet just vanished in a few orange dots. Now a copy of it falls away tumbling and on fire with a black smoke trail, six pieces break off, and it blows up where it hits the ground (all levels; Low uses half the puffs). Guarded so it can never stop a kill from counting in the dogfight.
- Gun: a short muzzle flash at the gun port while firing (src/combat/fighterWeapons.js gun()).
- Sun glare (src/render/visuals.js): a soft halo round the sun (hidden by the ground and the jet) and four faint lens rings across the screen when you look towards the sun; High / Ultra only, clear weather only.
- Own-jet damage smoke already existed (index.html), so it was not added again.
- FIX to step 2: the world axes are north = -x, east = -z (src/environment/phase6/geo.js); step 2 had them swapped, so the "moving sun" rose in the south and set in the north. Now checked in the game: morning 120 deg (ESE), noon 180 (S), golden hour 248 (WSW), dusk 267 (W).
- Render time (same method as steps 1-3; "wreck" = with a burning wreck on screen): desktop 1366x768 Low 77 (wreck 76) / Medium 74 (70) / High 34 (35) / Ultra 28 (28) max fps; phone 390x844 168 (160) / 125 (105) / 48 (46) / 38 (38). Load to PLAY ready 1.1-2.1 s.

### Graphics step 3 (branch `graphics`, 13-Dec-2026): ground and water
- User: "Step 2 approved, go for step 3 (ground)". No downloads: everything is drawn by shader code.
- Ground (src/render/visuals.js, terrain shader): the steepest ~10 % of the ground (Western Ghats scarps, hill sides) shows bare red earth and granite; low wet ground a little greener, the high dry plateau a little browner (all levels). Medium / High / Ultra add small hills and gullies lit by the sun (fades out from altitude, so no shimmer); Low keeps the old flat look for speed.
- Nandi Hills: the 13 x 10 km detail patch showed as a dark square from the air (own darker colours and flat shading). It now uses the ground's own colours at its foot and the same ground material (src/environment/phase6/nandiHills.js, phase6/index.js; src/world/terrain.js has the colour formula as colorAt, same colours as before).
- Sea: broad patches of deep blue and lighter teal; Medium and up add a second, larger swell moving the other way, which hides the repeating wave tile; waves calm with distance so the horizon does not glitter with noise.
- Render time (same method as steps 1-2): desktop 1366x768 Low 80 / Medium 72 / High 35 / Ultra 29 max fps (step 2: 82 / 75 / 35 / 28); phone 390x844 161 / 131 / 46 / 35 (step 2: 167 / 128 / 47 / 36). Load to PLAY ready 1.0-2.8 s.

### Graphics step 2 (branch `graphics`, 13-Dec-2026): sky
- User: "a sun that slowly moves, sunset colours, stronger horizon haze"; clouds: "A) Keep the sky clear - no clouds".
- src/render/visuals.js: the sun now moves like a clock at 20x real time (1 real minute = 20 minutes of sun) from the chosen time button and stops at dusk (no night). It rises in the east, stands in the south at noon and sets in the west (before, it sat in the east-south-east at every time, so facing west at dusk showed no sunset). [13-Dec-2026: as first built it rose in the south and set in the north (axes swapped); fixed in step 4.] Colours blend smoothly between 7 key times (sunrise 6:36, morning, noon, afternoon, golden hour, sunset 17:48, dusk). The time buttons set the clock.
- Sky shader: horizon haze band taller (0.16 > 0.24) and stronger (85 > 92 %), tinted warm on the sun's side; a warm sun glow sits on the horizon at sunrise and sunset. Weather presets work as before. The HUD still dims at dusk.
- Sky reflections rebuild as the sun moves (~16 ms each on this laptop): every 0.75 deg (~9 s) on computers, every 3 deg (~36 s) on phones and Low.
- No downloads. Same at every quality level, so render time is unchanged: desktop 1366x768 Low 82 / Medium 75 / High 35 / Ultra 28 max fps (step 1: 77 / 75 / 34 / 29); phone 390x844 167 / 128 / 47 / 36 (step 1: 165 / 127 / 46 / 39). Load to PLAY ready 1.1-2.2 s.

### Graphics step 1 (branch `graphics`, 12-Dec-2026): quality levels
- User rules: work only on branch `graphics` in this folder; nothing to stratos-games-site until Mohua passes #109; ask before any download; order quality levels > sky > ground > effects, stop after each step.
- Four levels (src/render/visuals.js): Low / Medium / High (bloom, 4x multisampled edges) as before, new **Ultra** = High + film finish (colour grade, soft vignette, speed blur at the screen edges from 350 kt, full by 900 kt; the centre stays sharp). Auto pick: phones Low (unchanged), computers with their own graphics card Ultra, other computers High. The FPS guard now steps one level at a time (Ultra > High > Medium > Low).
- Graphics choice on the home screen (web edition, also phones): Auto / Low / Medium / High / Ultra; Auto forgets a saved choice. Ultra button added to the computer bar. No downloads: only three.js add-ons already in vendor/.
- Render time per frame (this PC: AMD Radeon integrated graphics, Chrome; 20 frames each synced with a pixel read), desktop 1366x768 at 1.5x: before Low 83 / Medium 67 / High 35 max fps; after Low 77 / Medium 75 / High 34 / Ultra 29. Phone 390x844 at 3x: before 161 / 130 / 46; after 165 / 127 / 46 / 39. Load to PLAY ready 1.0-1.5 s at every level. Real phone fps not measured (no phone here).

### 12-Dec-2026: .gitignore for personal data
- User: "YES to the earlier option 3". New `.gitignore`: .env, .env.*, *creds*, *token*, *secret*, *.key, *.pem. No tracked file matched.

### Round 5, 12-Dec-2026: web edition home screen and dogfight goal (Stratos issue #109, Mohua's phone check)
- User: "OK, go with the dogfight goal". Goal: **shoot down 5 enemy jets before your fuel runs out**. Web edition only (`src/game/dogfight.js` + screens in `index.html`, all behind the edition switch); the full edition is unchanged (checked in the browser).
- Home screen (plain HTML, shows before the 3D scene loads; PLAY says LOADING… until the game is ready): title, goal in one line, big PLAY, HOW TO FLY.
- How to Fly: words + simple pictures, a phone tab and a computer tab (opens on the one that fits the device): goal, steer, power, find a jet, shoot, flares, win / lose.
- Play: the fighter starts in the air, 50 km north of VOBL (clear of the range's SAM sites), level at 4,000 m, 200 m/s, armed, mission fuel 2,400 kg (about 9 min on afterburner, 25 min at full dry power), threats on. BANDIT-1 patrols 16 km ahead, BANDIT-2 35 km ahead; a jet shot down comes back 6 s later, 14 km ahead of the player. Every kill reloads both missile pairs.
- Goal bar at the top during play: jets x/5, fuel %, nearest jet distance and TURN LEFT / RIGHT / AHEAD; "JET DOWN! n to go" after each kill.
- End screen: MISSION COMPLETE / MISSION FAILED (shot down, crashed, fuel ran out), score (100 per jet; on a win + fuel left % x 2 + health %), PLAY AGAIN, HOW TO FLY, HOME. A win sends `level_complete` (mission dogfight, score); the fighter goes back to the runway with threats off behind the screen.
- Phones: short words under the flight buttons (POWER +, POWER −, RUDDER, BRAKE, MISSILE, GUN, BOMB, FLARES, LOCK, RUNWAY) and STEER under the stick (web edition only).
- Fire logic: one tap of MISSILE (or F on a computer in the dogfight) now locks and fires; before, a lock made by that tap had no radar track yet, so the first tap only locked. In the dogfight, F on a computer works like the phone's missile button.
- Browser checks (Chrome, 1366 px desktop and 390x844 / 844x390 phone frames): home, How to Fly, start in the air, kills 1-5 counted with respawn after 6 s, real radar-missile kill, win screen 798, shot-down and fuel-out screens, PLAY AGAIN, no console errors.
- Beginner mission (same day, user: "enemy jets do about half the damage they do now, and fire less often. No difficulty menu yet"): in the dogfight only, enemy missiles do half damage (player damageScale 0.3 -> 0.15, a hit now 15-37 %), and each enemy jet waits 25 s before its first shot and 40 s between shots (normal 6 s / 12 s; `firstShot` / `fireEvery` in src/combat/threats.js, unset = normal). All put back when the mission ends; the full edition is unchanged.
- New-player test (a script flying the touch stick at the nearest jet, power up, tapping MISSILE when a jet is ahead inside 10 km): **with flares on the missile warning** (as How to Fly says) it won twice, 99 s / 772 and 109 s / 768, never hit. **Without flares** it was shot down every time (3 runs: after 2, 3 and 3 kills); close hits still take about 37 % each.
- Stratos page text (`stratos-games-site/games/saiqulmodi-skyforge/game.json`, user said yes): one line, how to play, a 263-word description, controls and tips rewritten around the dogfight goal (story and coins kept); also fixed "Nose up / down" to S / W. tools/build_web.py's own game.json text updated to match.
- Committed and pushed to staging in stratos-games-site ("SkyForge #109: home screen, dogfight goal, How to Fly, end screen"), at the user's request.
- Auto flares (same day, user: "yes to auto flares in the beginner mission"): in the dogfight only, a pair of flares goes off every 1.5 s while an enemy missile is in the air at the player (the FLARES button / U still add more), and each kill also refills the 30 flares. How to Fly, the Stratos game.json and tools/build_web.py text now say the jet drops flares by itself.
  New-player test without pressing flares: won 130 s / 772 and 105 s / 768, one run flew itself into the ground at 4 kills (the test script's dive, not the enemy); no enemy hits in any run (before: shot down 3 of 3).
- Clearer crash message on the end screen (same day, user: "yes to the clearer crash message"): any ground contact now reads "You flew into the ground. Pull the nose up early when you dive after a jet.", an overspeed break-up "Your jet broke apart: it flew far too fast. Ease off the power in a steep dive." (before: "You crashed (hard landing 79365 fpm)."); shot down unchanged. Only src/game/dogfight.js; the game's own crash reasons are unchanged. Also: PLAY now cancels a round's pending end screen (found in the test; a player cannot reach PLAY in those 2.5 s). Browser: both messages and PLAY AGAIN checked, no console errors.

### Round 4f, 09-Nov-2026: fighter upgrade, phase 6 (cameras, gamepad, phone, polish)
- Cameras (computer buttons in CAMERA & VIEW): [,] fly-by (a fixed camera beside the path, moved on as the aircraft passes), [.] missile camera (follows your next missile, holds 2 s on the hit, then back), [/] replay of the last 20 s (game paused, camera circles the aircraft along its recorded path, [/] again stops; the aircraft comes back exactly where it was). The HUD hides in fly-by / missile camera.
- Gamepad, fighter in the air: Circle = fire selected store, L3 = weapon select, R3 = radar lock (hold = unlock), D-pad left/right = flares/chaff, Cross = gun; hold L1+R1: D-pad = manoeuvres 1-4, Square/Triangle/Circle/Cross = 5-8, Options = RTB. Master arm comes on by itself with the pad (as on phones). On the ground the old pad map is unchanged.
- Phone (symbols only, fighter): fire column is now 2 wide: missile, gun, bomb, flares + chaff, radar lock (tap = lock / next, hold = unlock), return to runway; the CCIP pipper shows on phones while bombs are left.
- Sound: RWR tones (phase 5), lock beeps, launch / release / flare / blast (phase 4) join the engine spool, afterburner roar, wind with speed, sonic boom and g-strain already there.
- window.skyforgeFps gives frames a second (console). Browser checks: fly-by, missile camera, replay and its return, no console errors.

### Round 4e, 09-Nov-2026: fighter upgrade, phase 5 (targets that fight back)
- src/combat/threats.js: TGT-AIR-03 weaving drone (3 g), TGT-AIR-04 jinking drone (5 g) that breaks and drops flares against missiles, BANDIT-1/2 enemy fighters (patrol, then lead-pursuit turn fight at 7 g, 2 heat seekers each, flares + break against your missiles), SAM-SITE-01 radar SAM (tracks 20 km, locks 12 km, fires 3 s after lock, 2 ready, reload 20 s; RADAR-SITE-02 search radar feeds it, without it 10 km), SAM-SITE-03 heat-seeking SAM (no warning until launch, inside 5 km below 3,000 m), TRUCK-1..3 convoy. All join the range list: radar sees them, every weapon hits them, they come back after 45 s.
- Enemy missiles fly the same missile physics (FighterWeapons.launchFrom); your flares fool heat seekers, chaff + flying across the line of sight fools radar SAMs.
- RWR on the HUD (both views): ring round the centre, S / F / M at their bearing, lock = amber diamond, missile = red flashing + big MISSILE; tones (new radar chirp, lock beeps, fast launch beeps); launch / hit / defeated messages.
- Damage (src/combat/damage.js): a hit takes 30-75 %; below 85 % smoke, below 60 % engine (60 % power, no afterburner), below 40 % fire and half control authority, 0 % = shot down (eject, crash scene). HUD DMG line.
- [H] / THREATS button: threats on (default) or off (targets only); threats only engage the fighter in the air.
- Tests (node tools/test_threats.mjs, 8 checks): bandit hits a straight-flying player 12/12; flares + 6 g break: 1 hit from 18 missiles; SAM quiet at 24 km and below 100 m, fires 3.0 s after lock; beaming with chaff 0 hits from 61 SAMs, doing nothing 19/20 hit; search radar sets SAM range; damage steps; flaring jinker hit 2/16 vs weaver 16/16; IR SAM envelope. Browser: bandit locked and fired, HUD MISSILE + RWR shown, a flare decoyed it; damage smoke/fire/ENG CTRL shown.
- Can be better: enemy fighters use simple point-mass flight (not the full flight model); no enemy guns.

### Round 4d, 09-Nov-2026: fighter upgrade, phase 4 (radar, all weapons, CCIP)
- Radar (src/combat/radar.js): 40 km, 60 deg either side of the nose, hills hide targets. T = lock the contact nearest the nose, T again = next, hold T = unlock; lock lost 2 s after the target leaves the radar's view. Track: range, closure, target speed, heading, aspect; lock tone.
- Weapons (src/combat/fighterWeapons.js), real numbers: gun 511 rounds at 6,000/min, 1,036 m/s + own speed, drag + gravity, tracer every 5th round; 2 heat seekers (growl, high tone on lock, 0.8-18 km, 2.5 s motor to Mach 2.6, PN N=4, 35 g, 8 m fuse, flares can decoy them); 2 radar missiles (radar lock, 2-50 km, datalink then own radar at 15 km, chaff can fool them); 4 Mk-82 bombs; 30 flares + 30 chaff in pairs.
- Keys: Space gun (held), F fire the selected store, Y weapon select (GUN > IR MSL > RDR MSL > MK82), K master arm (refused with weight on wheels), U flares, I chaff. Buttons for all of them in the FIGHTER group (SAFE/ARM, weapon, LOCK, GUN, REL, FLR, CHF).
- Stores hang on the wings (tip rails, outer and inner pylons) and disappear when fired; their weight, drag and slower roll (bombs) go into the flight model and fall as they are fired (full load 1,568 kg, +24 % parasite drag).
- HUD (src/hud/weaponsHud.js, both views): target box with range or an arrow to an off-screen target, IR seeker circle, missile range scale (max / no-escape / min, caret + closure), SHOOT cue, lock data, LCOS gun ring only when locked inside 1.5 km with the gun selected, CCIP pipper + bomb fall line + TTI (DLY when below the HUD), ARM/SAFE + weapon + what is left.
- Radar picture and stores page (src/hud/radarScope.js): small display bottom left of the 3D view on a computer (sized to fit under the miniature), and two new cockpit displays (5 in all: flight, radar, map, stores, engine).
- Effects (src/fx/ordnanceFx.js, pooled, one draw call per cloud): missile smoke trails and plume, flares with light and smoke, chaff glints, gun sparks and dust, bomb fireball, dust wall, shock ring, crater, 30 s smoke column; sounds for launch, release, flare pop, blast, lock beeps.
- Phones (layout unchanged): weapons arm themselves in the air, the radar locks what is ahead (30 deg, 15 km) as before, the missile button fires a radar missile on a lock or else a heat seeker.
- Tests (node tools/test_weapons.mjs, 9 checks): IR 39/39 and radar 39/39 hits on straight drones inside the launch zone, IR Mach 2.65, radar missile 50 km head-on at 9 km, flares + hard turn beat 27/30 IR missiles, chaff while beaming 24/30, 24 bombs land 0.00 m from CCIP, bomb kills a SAM 14 m away, gun 100 rounds/s and a burst kills a drone at 600 m, stores weight/arm rules, radar lock rules. Browser: IR missile destroyed TGT-AIR-01, a bomb landed 0.00 m from the pipper, no console errors. Flight tests still 35/35.
- Can be better: enemy flares, SAMs, RWR and damage come in phase 5; gamepad has only the gun so far (phase 6); missile camera in phase 6.

### Round 4c, 09-Nov-2026: fighter upgrade, phase 3 (return to base, overhead break, landing) + controls bar + flight-path miniature
- [9] (cockpit: G then 9) or the RTB button: the fighter turns back to the nearest runway and flies the overhead break pattern itself (src/flight/returnToBase.js): RTB (to 12 km out on the centre line, above the hills on the way), INITIAL (1,500 ft, 350 kt), BREAK (60 deg bank, idle), DOWNWIND (200 kt, gear down), BASE (descending half circle), FINAL (localizer + 3 deg glide slope, the fighter's approach speed of 160 kt), FLARE, ROLLOUT (power off, brakes, nose-wheel steering on the centre line). Already lined up on final: it carries straight on. Press 9 again or move the stick to take over.
- HUD: phase and runway on top (e.g. FINAL VOBL 09L), steering diamond to the RTB's next heading, ILS needles (localizer, glide slope) on final, AoA approach bracket by the flight path marker when the gear is down. The map shows the nearest runway (not the route planner's legs) during RTB.
- Computer (user, 09-Nov-2026): every button, tab and switch is shown in a bar BELOW the 3D view, so nothing covers the picture; new FIGHTER group (manoeuvres 1-8, RTB, limiter, gun, missile). Phones keep their own layout.
- Miniature 3D flight-path display, top left under the badge (src/hud/pathMini.js): last 3 minutes coloured like the ribbons, drop lines to the ground, the manoeuvre ghost dashed, the landing runway during RTB; it turns slowly. Click it: full 3D view for 5 s, then small again.
- ILS box moved under the moving map (the shorter 3D view had put it behind the map).
- Tests: 6 RTB landings from different start points, all on the centre line (within 2 m), 400-420 m past the threshold, 222-236 fpm, 153 kt, pitch under 11 deg; 35 checks in all pass. In the browser: RTB from a short final -> FINAL -> FLARE -> touchdown -> ROLLOUT with brakes, landing rated by the game (2 stars at the browser's ~1.5 FPS), full-screen miniature returned after 5 s, no console errors.

### Round 4b, 09-Nov-2026: fighter upgrade, phase 2 (aerobatics, ghost guide, flight-path visuals)
- Eight manoeuvres flown by an autopilot that moves the stick, rudder and throttle through the same flight physics (src/flight/maneuvers.js). Chase view: number keys 1-8. Cockpit view (numbers turn the head there): G, then the number.
  1 Loop, 2 Immelmann, 3 Split-S (needs 1,500 m), 4 Break 180 (turns towards the nearest runway), 5 Aileron roll, 6 Barrel roll (true helix), 7 Cuban eight, 8 Wingover.
- Loops fly a true constant-radius circle; the throttle manages the energy like a pilot, so the exit speed matches the entry.
- Entry checks: too slow or too low and the HUD shows e.g. LOOP SPD LOW and nothing starts.
- Moving the stick or rudder hands the aircraft back at once (HUD: MANUAL); the ghost and the score stay, so the pilot can finish it by hand.
- Ghost guide: the manoeuvre is flown ahead on a copy of the aircraft; its path is drawn as a faint line with rings about every 250 m (the next three bright, passed ones dim).
- Score 0-100 and stars on the HUD at the end: closeness to the ghost path, exit heading and exit height. Letting go half way through a loop scores 0.
- Flight-path visuals (src/fx/flightPath.js): wing-tip ribbons for the last 20 s (cyan normal, amber Mach 0.85-1.2, white above Mach 1.2, red above 5 g), fading near the camera; dots for the next 8 s of flight; contrails from both engines above 8,000 m.
- Wing vapour over the upper wing at high angle of attack in a hard pull low down; shock diamonds in a strong afterburner flame.
- Tests: 11 more checks (every manoeuvre's exit heading and height, g within 7.6, entry refusals, manual score), 29 in all, all pass. In the browser: aileron roll scored 99 with 3 stars, cockpit G+1, entry refusal and MANUAL hand-over checked; no console errors.
- Not done: the hammerhead (stall turn). This fighter has no thrust vectoring, and its rudder loses its grip near zero speed, so the physics cannot cartwheel it; 8 is the wingover instead. Heat haze behind the engines was left out (it needs a screen-distortion pass that is too heavy for phones).

### Round 4, 09-Nov-2026: fighter upgrade, phase 1 (flight model, g effects, HUD)
- Weight: the fighter gets lighter as fuel burns (full tanks = the old weight, so take-off is unchanged). A light fighter pulls more g and accelerates faster.
- Roll rate up to 240 deg/s at full stick (was 172).
- [O] switches the angle-of-attack limiter off and on. Off: full back stick takes the wing past the stall, a wing drops, and a held stall turns into a spin. Stick forward + opposite rudder recovers. HUD shows LIM OFF. Every new start puts it back on.
- G on the HUD is the real g the pilot feels (all forces except weight, along the seat), with MAX G for the flight.
- Pilot g over time (src/physics/pilotG.js): colour drains from about 6.5 g, tunnel vision near 8 g, blackout near 9 g after about 7 s, then G-LOC (6 s unconscious, controls dead) and 3 s coming round. Red-out below -2.5 g. Straining-breath sound above 5.5 g.
- New fighter HUD (src/hud/fighterHud.js), the same on the cockpit glass and full screen in the chase view: horizon, 5-degree pitch ladder (solid above, dashed below, ends bent towards the horizon, numbers both ends), zenith/nadir marks, gun cross, flight path marker, heading tape, speed tape with Mach and angle of attack, altitude tape (height above ground, R below 5,000 ft) with climb rate, G + MAX, power/AB, bank scale with pointer and angle, route/runway steering diamond, flashing STALL / OVSPD / FUEL. Dimmer at dusk. Phones get a smaller HUD (ladder every 10 deg, speed, altitude, G, Mach).
- Bug fixed: the cockpit HUD picture was never refreshed after its first frame (fighter).
- Same fix for the trainer, airliner and helicopter cockpit HUDs (user, 09-Nov-2026).
- Tests: `node tools/test_flight_model.mjs`, 18 checks against the formulas (turn rate and radius within 10 %, 9 g limit, roll rate, stall/spin/recovery, weight, Mach 1.2+, pilot g timings), all pass. `tools/validate_flight.py` still OK.

### Round 3, 04-Nov-2026: fighter to the limit
- New fighter model: grey paint, lofted body, intakes, tailplanes, real nozzles with a glow that follows power.
- Afterburner flame grows and dies smoothly. Thrust climbs on through the 70 % gate with no jump.
- Gear folds away after take-off and comes down below 300 ft.
- Vapor cone near Mach 1, white wing-tip trails above 4 g, sonic boom sound.
- Smooth transitions: nose and wings settle at touchdown instead of snapping; slow steady rotation for take-off; wave drag rises smoothly; chase camera follows loops and rolls at a limited rate with no flip at the top.
- On the ground it moves like any aircraft: small power taxis, power off coasts, nose-wheel steering is tight at taxi speed and gentle at speed, brakes stop it. Nothing moves at a standstill, and the nose lifts only near take-off speed.
- Leftover banner behind the tabs removed.
- Crash in the air (user's report: wreck on the ground, altitude 7,734 ft): a crash now always reads 0 ft and 0 kt. The fighter's flight computer holds it inside its speed limit under power; only a steep dive can still overspeed it.
- Tested on the fighter: take-off roll 12 s on dry power, supersonic on afterburner and subsonic on dry, full loop, 360 roll in 2.4 s, split-S, dive into the ground, restart at 0 ft.

### Round 2, 04-Nov-2026: flight rules from the user's documents
- Stall speeds from each wing: fighter 119 kt, trainer 70 kt, airliner 114 kt (`tools/validate_flight.py`).
- Stall and recovery. The fighter's flight computer stops a pull-up stall.
- G limits +9/-3, +6/-3, +2.5/-1. Airliner bank limit 45 degrees. Never-exceed speeds, with break-up well past them.
- Engine spool per aircraft, empty tanks stop the engine, pilot blackout under sustained g.
- Phone: analog stick, picture tabs, sound button in the camera tab, sharper picture with an automatic step down on slow phones.
- Landing stars, running total, daily streak.
- Two versions split (table above).

### Round 1, 03-Nov-2026: phone and real flight
- On-screen flight buttons for phones.
- Phones show only the view, two tabs, flight buttons and a corner map with runways and flight path.
- Every version: two bottom tabs, no centre write-up, no aiming ring, fighter by default. Changing aircraft is a fresh start on the runway.
- Air flight rebuilt on lift, drag, thrust, standard atmosphere and true 3D velocity. Bank turns the aircraft, hard turns cost speed, a nose-down aircraft dives, pitch stays within 90 degrees.
- Altitude reads 0 on the ground; no power until it reads 0.
- Flight runs in real time at any frame rate.

## Waiting on the Stratos team

- Front-page hover clip: new clip made 04-Nov (`stratos-preview.mp4`, 480 x 300, 6 s, same format as the others). Sahariar or Sahil needs to put it in as `assets/previews/saiqulmodi-skyforge.mp4`, because makers cannot change that shared folder.
- Stratos team's reports on the fighter version.
- Production (13-Dec-2026, user: "put the pilot career on Stratos production"): not done by Claude. `main` (stratos.games) is locked; the Stratos team (Sahil, Sahariar, Sarfaraj or Mohua) releases staging to live at the Saturday release (next: 19-Dec-2026). Issue #33 on 13-Dec-2026 showed SkyForge "✅ goes live", but "hidden on live until Mohua passes it" (#109, phone home screen and goal). So the pilot career and everything since it reach stratos.games once Mohua passes #109 and the Saturday release runs.
- Issue #109 checked (13-Dec-2026, user: "check issue #109 status for SkyForge"): still OPEN, no comments since Mohua opened it on 20-Nov-2026, SkyForge box not ticked. Mohua asked to be told "publish" when it is fixed; nobody has told her yet on the issue. The hold is in stratos-games-site `site.json` `hidden_on_live` ("SkyForge: no home screen or goal on a phone (#109)", added by mody-sahariar1 on 30-Nov-2026, #120). The fix itself (home screen, goal, big Play button) is on staging since Round 5, 12-Dec-2026.

## Can still be better

Most useful first. "Needs the user" means it cannot be finished from this computer alone.

0. **Feel at real frame rate (needs the user): g effects, full-screen HUD, aerobatics, the RTB flare (3 stars in the 120 Hz test, 2 stars in the 1.5 FPS test browser).** The test browser runs at about 1.5 FPS, so the g build-up was checked by the test clock, not by eye.
1. **Real phone test (needs the user).** All tests ran at phone sizes on a computer. Frame rate and feel on a real phone are unmeasured.
2. **Easier landing on a phone.** Landing aid and a gentler touch stick near centre added 13-Dec-2026 (see Done). Still open: a real-phone feel test.
3. **Goals to fly for.** Pilot career added 13-Dec-2026 (see Done; on Stratos staging, d3ea5fc6). Still open: a range run mode (the bomb goal waits for it), a daily route, fastest-lap rings.
4. **Ground up close and from high.** Fields and hills are procedural and look plain from high up. Better terrain colours and more villages, roads and trees would help, within phone limits.
5. **More lifelike weapons and enemies.** Target drones on the range do not fight back. Enemy fighters with simple tactics would be the next step in the documents' roadmap.
6. **Sound.** Engine, boom and warnings are synthesised. Recorded sounds would be richer but add download size.
7. **Damage model.** The aircraft is either fine or destroyed. Partial damage and engine temperature limits are not modelled.
8. **Cross-check the flight data.** Compare against JSBSim's aircraft or published figures. The numbers are representative, not certified.
9. **Full version only:** helicopter and Player 2 still use older flight code.
10. **Online multiplayer (needs the user).** Needs an account and an online service, plus the decision to run one.

## Not possible in this game

- Unreal Engine 5: no browser export, so it would not run on Stratos or in a phone browser. It would be a separate desktop project and a full rewrite.
- MATLAB, XFLR5, OpenVSP, OpenFOAM: desktop design tools, not parts of a game.

## Known limits of the testing

- Flight tests use a simulated pilot on a test clock, with crosswind drift removed for the landing test.
- Pictures were checked on a software graphics renderer, so real colours and speed may differ a little.
