# SkyForge - South India travel, STAGE 4 + phases 7-9 (stage 3 below)

STATUS: DONE

User said "go" for stage 3 and "yes" (2026-10-31) to downloading OurAirports airports.csv (12.8 MB) +
runways.csv (4.0 MB) into the scratchpad. Ship only assets/airports/south_india_airports.json (~20 KB).
Game must stay under 20 MB. Phased: finish stage 3, commit, wait for "go" (stage 4 = route between airports).
World: origin = VOBL 09L/27R centre, y = 0 = 915 m AMSL; -Z east, +Z west, -X north, +X south.

## Steps
- [x] tools/build_airports.py -> assets/airports/south_india_airports.json (scheduled-service airports in KA/TN/KL/AP/TG/PY, paved runways >= 1500 m, runway end lat/lon, heading, length, width, elevation)
- [x] src/world/airports.js: load JSON, runway registry (incl. VOBL's two runways), runwayAt(x, z, heading), terrain flatten zones per airport, scenery streamed within ~45 km
- [x] Generic airport scenery: oriented runway, markings, edge lights, MALSR + PAPI both ends, taxiway, apron, terminal, tower (helpers shared with voblAirport.js)
- [x] Active runway: take-off / approach / route home use the chosen runway (not just VOBL 09L); airport picker in the control deck; touchdown rating on any runway
- [x] Moving map shows other airports' runways + ICAO
- [x] Test several airports (take-off, approach, landing), no console errors, FPS, size; commit "Stage 3: South India airports"; STATUS: DONE

## Waiting for my yes
Not approved: do none of these until the user says yes to that number.
- 1: Make the ground cheaper to draw and lower the default sharpness (more FPS).
- 2: Correct the fighter and airliner weights, then add flaps and landing gear drag.
- 3: Stop drawing the cockpit screens on phones, where they are never seen.
- 4: Replace the cargo plane with a real passenger jet.
- 5: Add the airliner to web/ (today it has only the fighter).
- 6: Create a CLAUDE.md for this project.
- 8: Skip drawing water hidden under the ground and ground detail too faint to see (more FPS).
- 9: SKIPPED (user, 25-Dec-2026): correct the 2-player start message in web/ ("D-pad < > aircraft").
- 11: (A) MORE button on phones: always show only STEER, GUN, MISSILE and POWER; BOMB, FLARES, LOCK, RUNWAY, RUDDER and BRAKE behind one small button.
- 12: (B) Smaller top maps on phones: one small map that grows when touched, and hide the 3D path panel.

## Log
- 2026-10-31: stage 3 started.
- 2026-10-31: stage 3 done. 29 airports (8.7 KB JSON). runwayAt verified (VOMM 07/25, VOTV 14, VOCI 27, VOHS 09L, VOBL, VOML 24; abeam = none). Spawn VOMM 07 at field 56 ft, scenery + PAPI + crossing 12/30 visible; approach VOMM 07 / VOTV 14 with route home to the chosen runway; chase camera snaps after jumps. Browser window was throttled to ~1.6 FPS (stage-2 build identical there) - FPS not re-measured. Waiting for go on stage 4.
- 2026-10-31: visual upgrade (src/render/visuals.js): physical sky + matching haze, sky reflections, sun shadows following the aircraft, farmland/asphalt/concrete detail, glossy sea, aircraft paint + panel lines, lit runway paint, Time of Day (Noon/Morning/Golden/Dusk) and Graphics (Low/Medium/High+Bloom) panels. No clouds (user: keep views clear). Stage 4 still waiting for go.
- 2026-10-31: user "go": stage 4 + phases 7-9 done.
  Stage 4: DESTINATION picker (any of the 29 airports) -> route TOC / WPn (every ~60 km) / TOD (3 NM per 1,000 ft) / arrival JOIN-IF-FAF-RW; cruise per aircraft (trainer 9,500, jets 25,000, heli 5,500) raised to clear ground +2,000 ft; NAV [V] autopilot banks to the next waypoint + holds its altitude; ARRIVED message with flight time.
  Nearest runway always on the map (user request): ICAO, runway end on the approach side, NM + KM, bearing, minutes; [J] / LAND NEAREST routes there.
  Phase 7: wind per weather button (clear 290/6, crosswind 28 kt square to the active runway, monsoon 240/16 G26 + rain + wet runway, CAT III calm + wet), drift + gust turbulence, wet braking; rain streaks only (no cloud decks, no fog override).
  Phase 8: two airliners fly touch-and-go circuits at VOBL (09L left, 09R right); ILS cross-pointer for the destination/active runway on final. Old fixed SID list superseded by the stage 4 route.
  Phase 9: fighter gun with hit detection, [F] missiles (6) on radar lock (orange box), target drones + ground sites on real terrain, respawn after 45 s, kills announced.
  Chase camera rides with the aircraft (always centred; world moves at true relative speed).
- 2026-11-01: 2 players on ONE screen (user: no split screen): [P] / 2 PLAYERS button; P2 flies with the second controller (same flight equations, own aircraft, gun + missiles on the range); shared camera frames both aircraft and pulls back as they separate; P1/P2 tags + separation on screen, edge arrows when off screen; P2 HUD bottom-right.
- 2026-11-01: fighter fins fixed (twin fins were built side-on, sticking out across the tail; now run nose-to-tail with their outward cant) in fighter.js and the TrainerModel copy. Graphics start on High on every computer (phones Low); the FPS guard no longer drops a computer below Medium.
- 2026-11-01: moving map: runway end names, take-off runway green with T/O arrow, landing runway cyan with LAND label and KM on the line, bigger YOU symbol + heading line, on the ground "ON RWY xx: N M LEFT OF L M" or distance to the take-off runway. Crash: src/fx/crashSequence.js - fireball, shockwave, scorch, big flames + smoke column, burning debris, pilot ejects (rocket seat) under a rainbow parachute, crash camera circles; new start on the active runway when the 10 s scene ends.
- 2026-11-01: SkyForge emblem (assets/skyforge-icon.svg: hex badge, twin-fin jet over a forge flame) replaces the written name: fixed top-left badge + browser tab icon; help text moved right of it.
- 2026-11-01: left-side controls write-up removed (emblem stays). Crash checks now use the attitude at the moment of contact (nose-first and wingtip strikes were missed because pitch/bank were levelled first) and a touchdown above 1.5 x approach speed is a crash. Verified: nose-down hit -> crash scene; normal landing -> NORMAL LANDING.
- 2026-11-01: track guidance banner (top centre, #track-cue): green ON TRACK / yellow TURN LEFT-RIGHT n deg, CLIMB-DESCEND n FT / red TURN NOW, CLIMB-DESCEND NOW; warnings flash red with a beep (TERRAIN - PULL UP, TERRAIN AHEAD - CLIMB, STALL - NOSE DOWN + POWER, BANK ANGLE - ROLL LEVEL); without a route it steers to the nearest runway. Map guidance line uses the same colours.
- 2026-11-01: bottom row: every group with more than one button is one "GROUP: current choice" button that pops up its list above it (buttons moved unchanged, keys/gamepad still work; label follows the active choice); airport/destination lists stay inline.
- 2026-11-01: ready for GitHub + Stratos: Three.js 0.160.0 and its add-ons bundled in vendor/three (no outside scripts), Stratos analytics (level_start on leaving the ground, level_complete on a good landing, game_over on a crash, with seconds), README + thumbnail.
- 2026-11-09: fighter upgrade phase 1 (flight model + pilot g + HUD): weight with fuel, roll 240 deg/s, [O] AoA limiter off (stall/spin), real g + MAX G, src/physics/pilotG.js (grey-out, tunnel, blackout, G-LOC, red-out, strain sound), src/hud/fighterHud.js on the combiner and full screen in chase view (bank pointer from the aircraft's bank there), combiner texture refresh fixed; tools/test_flight_model.mjs 18/18 pass. Waiting for go on phase 2.
- 2026-11-09: fighter upgrade phase 2: src/flight/maneuvers.js (8 manoeuvres on the real physics, constant-radius loops with energy management, direction tracking for barrel roll/wingover, predictPath ghost, ManeuverScore), keys 1-8 chase / G+1-8 cockpit, src/fx/flightPath.js (tip ribbons, future dots, ghost rings, contrails), wing vapour, shock diamonds; tests 29/29. Hammerhead not possible without thrust vectoring (8 = wingover); heat haze skipped. Waiting for go on phase 3.
- 2026-11-09: fighter upgrade phase 3: src/flight/returnToBase.js (key 9 / G+9 / RTB button: overhead break to touchdown and roll-out, joins an established final directly), HUD ILS needles + AoA bracket + RTB cue, map shows nearest runway during RTB; computer control bar under the 3D view with every button (window.skyforgeViewH, visuals uses it), FIGHTER group; src/hud/pathMini.js (top-left 3D path, click = 5 s full screen); tests 35/35. Waiting for go on phase 4.
- 2026-11-09: fighter upgrade phase 4: radar (T lock/next/hold unlock), gun 511, 2 IR + 2 radar missiles, 4 Mk-82 with CCIP, 30 flares + 30 chaff, master arm K, weapon select Y, stores on the wings (weight/drag), weapon HUD, radar + stores displays (corner + cockpit), ordnance effects; tools/test_weapons.mjs 9/9. Waiting for go on phase 5.
- 2026-11-09: fighter upgrade phase 5: src/combat/threats.js (manoeuvring drones, 2 enemy fighters with heat seekers, radar SAM + search radar, IR SAM, trucks), enemy missiles via launchFrom, RWR ring + tones, damage model (smoke/engine/fire/stiff stick/shot down), [H] threats on/off; tools/test_threats.mjs 8/8.
- 2026-11-09: fighter upgrade phase 6: fly-by [,], missile cam [.], replay 20 s [/]; gamepad fighter layer (Circle/L3/R3/D-pad, L1+R1 chord for manoeuvres + RTB); phone bomb/flare/lock/RTB symbol buttons; skyforgeFps. All 6 phases done; not published.
- 2026-12-25: real angle of attack, stall and recovery: src/physics/aeroConfig.js + aeroModel.js, flight.js air step rewritten on them, src/game/flightModel.js (ARCADE / REALISTIC / SIMULATION, AoA box, buffet, horn, ?physics=1 panel), player 2 on the same physics; tools/test_stall.mjs. Details in RECORD.md.
- 2026-12-25: that version is on Stratos staging (46cff16b); home screen fits the 296 px Stratos phone frame.
- 2026-12-25: dogfight and landing practice top bars fit frames under 360 px (text shrinks to fit).
- 2026-12-25: top bar fix on Stratos staging (03a8183a).
- 2026-12-25: flight-path picture and map side by side on phone frames under 364 px.
- 2026-12-25: side by side layout on Stratos staging (75017738).
- 2026-12-25: helicopter and trainer hidden in the full edition (menu, both gamepad lists); files kept.
- 2026-12-25: cockpit HUD and screens drawn by the CPU on computers: cockpit view about twice as fast.
- 2026-12-25: airliner cockpit readings fixed (were frozen at the fighter's last values).
- 2026-12-25: web edition rebuilt with the faster cockpit (on Stratos staging, d09cfa1f).
- 2026-12-25: web edition, player 2's D-pad no longer makes the jet vanish (aad5f1f; on Stratos staging, 5747252b).
- 2026-12-25: phone touch controls small and see-through, below the jet's engines (23.3 % -> 8.8 % of a 360x598 screen; c37f487, on Stratos staging, afe71a86).
- 2026-12-25: option 10 done: RUNWAY no longer gives page errors, the NAV screen shows the runway and distance (9081c63, on Stratos staging, 02cf1e84).
- 2026-12-25: web edition fits the Stratos play window and small phones (user: "Make my held-back games READY FOR LIVE on staging"): home, How to Fly, dogfight and landing result screens; in short computer windows (700 px or less) each control group is one button (body.deck-mini, index.html); sound is optional; Missions icon hidden in the web edition (it sat under the flight-path picture). All in index.html, web/ rebuilt; on Stratos staging, 37bd33b0.
