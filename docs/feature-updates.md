# Feature updates

A log of every added, modified or removed feature, newest first.

## How to add an entry

- One entry per change, written in the same commit as the change.
- A commit can't contain its own ID, so write `Commit: pending` when you add the entry. Then, in the next commit, replace `pending` with the short ID (`git log --oneline`) of the commit that made the change.
- **Author** is the git account name of the person who made the change (`git config user.name`). When an AI made the change for someone, write that person's account and add "(with Claude)" or the AI's name.
- Type is one of **Added**, **Modified**, **Removed**.
- Say what changed from a user's or developer's point of view, and which modules or files it touches.

Template:

```markdown
### YYYY-MM-DD: Short title
- **Type:** Added | Modified | Removed
- **Commit:** pending
- **Author:** git account name
- **Area:** module or folder
- **What changed:** one or two sentences.
```

---

## Log

### 2026-12-17: Road signs, traffic lights and traffic fines
- **Type:** Added
- **Commit:** pending
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/traffic/`, `server/src/traffic/`, `client/src/traffic/` (M11, config `client/traffic.json` and `server/traffic.json`, `sandbox:traffic`), `client/src/ui/organisms/traffic-panel.ts` (M13), `shared/src/economy/` and `server/src/economy/` (M9: `fineCharged`, `fine` ledger rows, `settledFines`), `shared/src/city/grid-city.ts` (M20: `streets`)
- **What changed:** The city has traffic lights, stop signs with painted lines and 50 km/h limit signs. Speeding, running a red light, not stopping at a stop sign and driving on the left are offenses: online the server judges them and fines the bus at once, and the crew shares the cost at night (shown in the settlement). Offline the offense is shown without a fine. The screen shows the speed limit and the next light or stop sign with its distance.

### 2026-12-17: Passengers look like people
- **Type:** Modified
- **Commit:** 1827ab8
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/passengers/` (M7: `person-geometry.ts`, `person-look.ts`, `person-material.ts`, `people-mesh.ts`, riders and crowds, sandbox `people.html`), config `people` and `riders.unpaidMarker` in `client/passengers.json` (capsule settings removed), `client/src/receveur/templates/receveur-play.ts`
- **What changed:** Capsules are replaced by low-poly people, standing at stops and in the aisle, seated on seats. Each passenger's skin, clothes and height come from their id, the same for every player, with a gentle idle sway. Receveurs are the same people in a yellow shirt (capsule gone). Paid riders no longer turn green for everyone: the receveur alone sees a yellow marker over the unpaid riders of their bus. Still one draw call per pose.

### 2026-12-17: The receveur steps out of the bus at stops
- **Type:** Added
- **Commit:** 1827ab8
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/receveur/` (M30: `door.ts`, messages, state, collect rule, config `door`, translations), `server/src/receveur/world-feature.ts`, `client/src/receveur/` (door key and button, walking and camera outside, sandbox)
- **What changed:** In first person, near a door of a stopped bus, E or the "Descendre" button steps the receveur out onto the ground; "Monter" at the door steps back in, even as the bus pulls away slowly. No collecting from outside. If the bus drives off, or they wander beyond 12 m, a countdown warns them and they are put back aboard after 6 s. The server checks every step. Outside, the ground is flat and nothing blocks walking yet.

### 2026-12-17: Fuel station and paid repairs
- **Type:** Added
- **Commit:** e091cee
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/upkeep/service.ts` and `messages.ts` (M10), `server/src/upkeep/world-feature.ts`, `shared/src/economy/` and `server/src/economy/` (M9: `fuelPurchaseRequested`, no night fuel charge), `shared/src/city/grid-city.ts` (place `fuelStation`), `client/src/upkeep/organisms/vehicle-condition.ts`, `client/src/ui/organisms/service-panel.ts` (M13)
- **What changed:** Added a fuel station in the city (green place, on the minimap and the big map): stop in its circle to fill the tank; online the fuel is paid by the bus at once and shared by the crew at night. The night settlement no longer charges fuel by distance driven. Added a repairs list in the garage (tyres, brakes, engine) with a price that follows the damage, paid by the player. The free refuel and repair at the garage are removed. The server checks the place, the price and the money; offline both are free.

### 2026-12-17: Vehicle condition and dashboard warning lights; skill tree
- **Type:** Added
- **Commit:** e091cee
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/upkeep/` (M10: `condition.ts`, config `client/upkeep.json`, `ConditionState`), `server/src/upkeep/world-feature.ts`, `client/src/upkeep/organisms/vehicle-condition.ts`, `client/src/ui/organisms/vehicle-lights.ts` and `atoms/warning-icon.ts` (M13), `client/src/ui/organisms/training-center.ts` and `atoms/skill-tree-layout.ts`
- **What changed:** Vans now burn fuel, wear tyres and brakes and heat their engine, and it changes the driving: empty tank or overheated engine loses power, bald tyres grip less, worn brakes stop longer. The server runs it online; the garage refuels and repairs. Warning lights (fuel, hot engine, tyres, brakes, engine fault, handbrake) and wear gauges sit beside the gauge cluster. Equipped skills lower the wear (offline). The Training Center shows each role as a skill tree from bottom to top.

### 2026-12-17: Skills and the Training Center
- **Type:** Added
- **Commit:** e091cee
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/skills/` (M17: rules, schema, config `client/skills.json`, events), `shared/data/skills/`, `shared/i18n/skills/`, `client/src/skills/`, `client/src/ui/organisms/training-center.ts` (M13, config `training` in `client/ui.json`)
- **What changed:** 72 skills (24 driver, 24 receveur, 24 cooperative) with three levels, family paths, an active loadout (4/4/2 slots) and capped totals. The Training Center (K, or the button top left) shows them by role with a test button that adds one level for free. The profile is kept in the browser; skills don't change the game yet.

### 2026-12-17: Recorded van sounds, sounds per vehicle
- **Type:** Added
- **Commit:** ae0a1d8
- **Author:** NyAvoKevin (with Claude)
- **Area:** `client/src/audio/` (M14: `vehicle-audio.ts`, `vehicle-mix.ts`, config `client/audio.json` `idle`, `startup`, `brake`, `handbrake`); `shared/data/audio/van.json`, `client/public/sounds/vehicles/van/`; `shared/src/vehicles/` (M4: `sounds` in vehicle data, brake and handbrake in telemetry)
- **What changed:** The van now sounds like a recorded four-cylinder turbo diesel (ElevenLabs): engine, idle, turbo, tyres and road, plus a startup when it appears, a hard-brake sound and the handbrake ratchet. Each vehicle can name its own sounds in its data; the others stay procedural.

### 2026-12-17: Crews sandbox: roles and disconnects played by bots
- **Type:** Added
- **Commit:** aea14c9
- **Author:** MiradoRalafi (with Claude)
- **Area:** `server/src/crew/sandbox.ts` (M8, `pnpm --filter @taxibe/server sandbox:crew`), `launch-crews-sandbox.bat`, `README.md`; `server/src/crew/crew.test.ts` (a dead capacity override removed)
- **What changed:** A script plays the crew cases with bot players through the real server and prints a timeline. It covers roles and seats, who collects fares (the bus alone, with a receveur, with the receveur dropped), a driver dropping and coming back in time, and a driver away past the grace period (bus emptied, fares refunded). It runs in seconds, with no real players or browser.

### 2026-12-17: Stand-in bus cabin drawn from the interior data
- **Type:** Added
- **Commit:** 19c9af9
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/passengers/` (M7: `bus-cabins.ts`, `cabin-seats.ts`, `synced-riders.ts`), config `cabin` in `client/passengers.json`
- **What changed:** Inside a bus the receveur saw riders floating in a dark, empty van. Every bus now has a stand-in cabin drawn from its interior data: a seat (cushion and backrest on a base) at each seat place and the walkable floor, so it always matches the bus interior editor. Cheap to draw (one draw call for all seats). The van's walls stay dark until interior art.

### 2026-12-14: Receveur sandbox: walk and collect fares without a server
- **Type:** Added
- **Commit:** 5a2721e
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/receveur/sandbox/` (M30: `index.html`, `sandbox.ts`, `fake-bus.ts`), `launch-receveur-sandbox.bat`, `README.md`
- **What changed:** A developer page (`/src/receveur/sandbox/index.html` on the client dev server) runs the real render, passengers and receveur modules with a fake server and crew. One van with riders on their places, parked or driving in a circle; you are its receveur in first person. Walk, aim and collect fares; board, fill or empty the bus from a panel. No game server or second tab needed. `launch-receveur-sandbox.bat` at the repo root starts the client and opens the page.

### 2026-12-14: Bus capacity comes from the vehicle's interior
- **Type:** Modified
- **Commit:** 25c2300
- **Author:** MiradoRalafi (with Claude)
- **Area:** `server/src/passengers/` (M7: `capacity.ts`, `world-feature.ts`, `module.ts`), `client/src/passengers/module.ts` (run panel), `shared/src/passengers/config.schema.ts` (`standInBus.capacity` is now only a fallback)
- **What changed:** The server boarded at most 18 riders per bus, whatever the vehicle. Now a bus carries as many riders as its vehicle's interior has places (the van: 28), so the bus interior editor alone decides it. The run panel shows the same number. `standInBus.capacity` only applies to a vehicle without an interior.

### 2026-12-14: Riders drawn inside every bus, for every player
- **Type:** Modified
- **Commit:** cda04b4
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/passengers/` (M7: `synced-riders.ts`, `bus-riders.ts`, `rider-places.ts`, `drawn-riders.ts`; interiors and bus frame moved here from the receveur), `client/src/receveur/` (M30: picks and outlines through the passengers module), config `riders` moved from `client/receveur.json` to `client/passengers.json`
- **What changed:** Riders were drawn only on the receveur's screen, in first person. Now every player sees them in every bus: on their seat or standing place from the bus's interior data, coloured unpaid or paid, through the windows from outside. The receveur's aim and fare collection work as before.

### 2026-12-14: New van interior made with the bus interior editor
- **Type:** Modified
- **Commit:** f0db840
- **Author:** MiradoRalafi
- **Area:** `shared/data/vehicle-interiors/van.json` (M29 data, read by M30 and M7); `server/src/receveur/` (`createReceveurModule`, test fixture)
- **What changed:** The van now has a center aisle and a back door. The receveur starts at the back, and the van carries 28 riders (22 seats, 6 standing places). The receveur server tests now use a fixed copy of the old van, so later interior edits don't break them.

### 2026-12-14: Windows launchers for the game and the bus editor
- **Type:** Added
- **Commit:** 4605bf5
- **Author:** MiradoRalafi (with Claude)
- **Area:** `launch-game.bat`, `launch-bus-editor.bat` (repo root), `README.md`
- **What changed:** Double-clicking `launch-game.bat` starts the game server and the client in their own windows and opens the game in the browser. `launch-bus-editor.bat` does the same for the Studio's bus interior editor. Both install the dependencies on the first run and only open the browser when the servers are already running.

### 2026-12-14: Bus interior editor, the first Taxi-be Studio tool
- **Type:** Added
- **Commit:** d1ee6e3
- **Author:** MiradoRalafi (with Claude)
- **Area:** new package `tools/studio/` (Studio app, `pnpm studio`) with `tools/studio/vehicles/` (M29); root `package.json`, `vitest.config.ts`, `eslint.config.js`; design notes 7.10–7.11, GDD 9.11
- **What changed:** A local web app to edit a vehicle's interior over its 3D model. You draw the walkable floor, place doors, seats and standing places (facing, fill order), the receveur's start and the driver's seat, with snapping, undo and a top or 3D view. Saving is blocked until the checks pass (floor in one piece, doors on its edge, standing places on it, seats within the receveur's reach, no overlaps). The file is validated with the shared schema before `shared/data/vehicle-interiors/<id>.json` is written.

### 2026-12-13: The receveur sees the bus's garage visits, skins, map and money
- **Type:** Modified
- **Commit:** b6d6620
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/ui/` (M13: `wallet-panel.ts`, `garage-watch.ts`, gauges and maps), `client/src/driving/` (M4: `playerLocated`, `ridingChanged`, `otherVehicle()`, `attachLook` exported), `client/src/receveur/` (M30: outside camera), `shared/src/livery/` + `server/src/livery/` (new) + `client/src/livery/` (M19: synced skins), `shared/src/upkeep/` + `server/src/upkeep/` + `client/src/upkeep/` (M10: `upkeep.garage`, `garage-sync.ts`)
- **What changed:** A receveur no longer sees the driver's gauges; their minimap and big map follow the bus; outside the bus the mouse turns the camera and the wheel zooms. Skins are synced, so every player (the receveur included) sees each bus in its driver's skin. When the driver goes into the garage, the receveur sees the garage with the bus (no shop). A new panel top right shows the game clock, the player's balance and the bus's takings today (shared by the crew at night).

### 2026-12-12: Big map
- **Type:** Added
- **Commit:** 57ff1f8
- **Author:** NyAvoKevin (with Claude)
- **Area:** `client/src/ui/` (M13: `city-map.ts`, `map-drawing.ts` shared with the minimap, config `client/ui.json` `map`, translations `ui.map`)
- **What changed:** A small "M Map" button on the minimap, or the `M` key, opens a large map of the whole city with a legend: places, the way to the speed road, the mission route and its stops, the objective and the bus, live. On the speed road it shows that road. `M`, Escape or the cross closes it.

### 2026-12-12: Speed road
- **Type:** Added
- **Commit:** 4acbe61
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/city/` (M20: `speed-road.ts`, portals, config `client/city.json` `speedRoad`); `client/src/driving/` (M4: `travel.ts`, camera jump `camera.snapDistance`) + `server/src/driving/` (M4: `travel-feature.ts`); `client/src/ui/` (M13: `travel-door.ts`, shared `door-popup.ts`, minimap)
- **What changed:** A red circle in the test city, two blocks past the garage on the same street, takes the bus to a straight road 4 km long to try its top speed (Enter or a tap, behind a black fade). Posts, arches and red posts before the ends show the speed and when to brake; a red circle near each end leads back. Works offline and online, with the fitted parts; the server checks the trip. The camera now jumps to the vehicle when it is moved far away instead of flying across.

### 2026-12-12: Top speed follows the upgrades, and speed is felt
- **Type:** Modified
- **Commit:** 4acbe61
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/data/upkeep/van.json` (M10); `client/src/driving/` (M4: `speed-feel.ts`, `chase-camera.ts`, config `client/driving.json` `camera.speedFeel`); `shared/src/networking/state.ts` (M5: synced speed range); `client/src/receveur/` (M30: releases the outside camera)
- **What changed:** Every level of the engine parts now raises the top speed: 150 km/h stock, up to about 198 km/h fully tuned (the fairness limit went from 12% to 35% more top speed). Synced speeds are no longer cut at 180 km/h. The camera view widens a little with speed and shakes very slightly when really fast; off with reduced motion.

### 2026-12-12: Upgrade levels for every part, set per car
- **Type:** Modified
- **Commit:** 4acbe61
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/upkeep/`, `server/src/upkeep/`, `client/src/upkeep/` (M10), data `shared/data/upkeep/van.json` (replaces one file per category), translations `upkeep` and `ui`; `client/src/ui/` (M13: `garage-screen.ts`, `level-track.ts`, config `client/ui.json` `garage.keys.remove`)
- **What changed:** Every part now has levels (Street, Pro, Ultra on the van), bought in order, each with its price and effect. The garage shows the levels of each part, sells the next one, and has a separate button (or Delete) to take a part off. Everything a car can get is in one JSON file per car: level names, number of levels, parts, prices and effects, so a new car (with seven levels, for example) needs no code. Brake and tyre parts were merged into one leveled part each (14 parts instead of 16).

### 2026-12-12: Walk-in garage: its own level and a full-screen shop
- **Type:** Modified
- **Commit:** 4acbe61
- **Author:** NyAvoKevin (with Claude)
- **Area:** `client/src/upkeep/` + `shared/src/upkeep/` (M10: garage visit, interior, data `shared/data/garages/`); `client/src/ui/` (M13: `garage-door.ts`, `garage-screen.ts`, `carousel.ts`, `stat-bars.ts`, config `client/ui.json` `garage`); `client/src/render/` (M3: `setView`); `client/src/driving/` (M4: `driveInputBlocked`); `client/src/livery/` (M19: no longer watches the door)
- **What changed:** The small garage panel is gone. Stopping at the garage shows a popup (Enter, or a tap); going in fades to black and loads the inside of the garage, with the van on display. A full-screen shop has a section bar, a carousel of parts or skins to scroll, bars before and after, and a camera that moves to the side of the van concerned and can be dragged around it. Escape goes back to the street.

### 2026-12-12: Parts shop at the garage (vehicle upgrades)
- **Type:** Added
- **Commit:** 4acbe61
- **Author:** NyAvoKevin (with Claude)
- **Area:** new `shared/src/upkeep/`, `server/src/upkeep/`, `client/src/upkeep/` (M10), data `shared/data/upkeep/`, translations `upkeep` and `ui`; `client/src/ui/` (M13: gauge dial); `shared/src/physics/vehicle-body.ts` (`setSpec`), `server/src/driving/`, `client/src/driving/` (M4); `shared/src/economy/` + `server/src/economy/` (M9: `purchaseRequested`, `purchase` rows)
- **What changed:** The garage sells parts: 16 parts in six sections that change how the van really drives (engine force, top speed, brakes, weight, grip, downforce), with the numbers before and after, parts needed first and parts that come off. Online, the server checks the place, the rules and the money, takes the price through the ledger and keeps the parts by player (in memory until accounts). Offline, parts are free to try and not kept. The van changes at once, on the client and the server, and the speedometer dial follows its top speed.

### 2026-12-12: A reloaded tab takes its held seat back
- **Type:** Modified
- **Commit:** 2ad6b98
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/networking/` (M5: `held-seat.ts`, session, module; config `client/network.json` `reconnect.storageKey`); `client/src/ui/organisms/connect-panel.ts` (M13)
- **What changed:** Reloading or reopening a tab used to ask for the name again and join as a new player (a new bus), while the old seat sat held. Now the tab keeps the seat's reconnection token in `sessionStorage` and takes the seat back on load (same player, same bus, crew rules see a reconnection), without the start box. If the server no longer holds it, the start box shows as before.

### 2026-12-12: Disconnects: stopped bus, grace period, refunds (M8 step 5)
- **Type:** Added
- **Commit:** 78c58f5
- **Author:** MiradoRalafi (with Claude)
- **Area:** `server/src/crew/` + `shared/src/crew/` (M8: stop input, rules, config `server/crew.json`); `shared/src/passengers/` + `server/src/passengers/` (M7: `busEmptied`, `passengerRefunded`, no boarding while the driver is dropped); `server/src/economy/` (M9: refund rows); `server/src/networking/` (M5: `adjustCommands` hook)
- **What changed:** When a driver drops, the server stops their bus (brakes, then holds the handbrake) and nobody new boards it. If the driver is back within the grace period (1 minute), the run goes on. If not, the bus is emptied: riders who paid get their fare back from the bus's earnings (a `refund` row), the others leave without paying. A driver who leaves the game takes the bus away, emptied the same way. While a receveur is dropped, their bus collects fares on boarding until they are back. World features can now replace a player's input for a step (`adjustCommands`).

### 2026-12-11: Collecting fares by hand (M8 step 4)
- **Type:** Added
- **Commit:** 9036ced
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/receveur/`, `server/src/receveur/`, `shared/src/receveur/` (M30); `shared/src/passengers/` + `server/src/passengers/` (M7: rider places); `shared/src/vehicles/interior.ts` (`placeSpot`); config `client/receveur.json`
- **What changed:** Each rider now has a place in the bus (the lowest free one when boarding, seats first), synced. In first person the receveur sees the riders of their bus on their places, blue until they pay and green after. The rider under the aim is outlined: the centre of the view (marked by a dot) while the mouse is captured, otherwise the mouse cursor, so it keeps working after switching windows. The outline is white when collectable and red when not; a click (or a tap on phones) collects the fare. The server checks it again (first person, a rider of their bus, unpaid, within reach plus lag slack, rate-limited), then the fare goes to the bus's account; a refusal comes back with its reason and flashes the outline red.

### 2026-12-11: Role choice, bus list and the receveur in first person (M8 step 3)
- **Type:** Added
- **Commit:** 136eefa
- **Author:** MiradoRalafi (with Claude)
- **Area:** new `client/src/crew/` (M8) and `client/src/receveur/` (M30); `server/src/receveur/` (M30); `client/src/ui/` (M13: start box, new bus list); `client/src/networking/` + `shared/src/networking/` (M5); `client/src/driving/` (M4: riding mode, chase camera export); `shared/src/vehicles/interior.ts` (`groundInBody`); config `client/receveur.json`; translations `ui`
- **What changed:** The start box offers Chauffeur or Receveur. A receveur joins without a van and picks a bus from a list (by driver name), and can leave it to pick another. Once seated they are inside the bus in first person: they walk on its floor (driving keys or touch buttons), look with the mouse or a finger, and switch to the chase camera outside with C. The server keeps their position (own bus only, on the floor, no faster than walking) and syncs it, and every receveur is drawn standing in their bus. Driving stops placing the camera and hides its van while the player rides someone else's bus. Modules now send and receive their own server messages through Networking events. The van has no windows or seats inside, so first person is dark until interior art exists.

### 2026-12-11: Buses separate from players, money per bus (M8 step 2)
- **Type:** Added
- **Commit:** dc578ca
- **Author:** MiradoRalafi (with Claude)
- **Area:** new `server/src/crew/` (M8) and `server/src/receveur/` (M30); `server/src/networking/` + `shared/src/networking/` (M5); `server/src/driving/van-movement.ts` (M4); `server/src/passengers/` + `shared/src/passengers/events.ts` (M7); `server/src/economy/` + `shared/src/economy/` (M9); config `server/crew.json`, `server/economy.json`
- **What changed:** On the server, a bus is now separate from the players in it. A driver gets a bus of their own; a player who joins as receveur (the role the receveur module adds) has no vehicle, takes the free seat of a bus with `crew.takeSeat` and rides along with it; a taken seat or a missing bus is refused; when the driver leaves, the bus goes and the receveur picks another; without the receveur module that role is refused (drivers-only game). Networking: players have `hasVehicle` and `ridesWith`, join options carry a `crew` choice, and world features get join hooks (refuse, before placement) and their own client messages. Fares: a bus without a fare collector aboard collects on boarding (moved from the economy to crews), and Passengers reports each paid fare with its bus (`passengerPaid`). Money: buses have ledger accounts; fuel and the versement are charged per bus at night and the rest is split equally between its crew (`crewShare` rows), losses too. The client is unchanged: everyone still joins as a driver.

### 2026-12-11: Gauge cluster replaces the speed text
- **Type:** Modified
- **Commit:** 750ad11
- **Author:** NyAvoKevin (with Claude)
- **Area:** `client/src/ui/` (new `dashboard.ts`, `atoms/gauge.ts`; removed `hud.ts`, `molecules/speedometer.ts`), config `ui.json` (`dashboard`), translations `ui`, `docs/credits.md`
- **What changed:** The big speed number and the "max km/h" line at the top are gone. A car-style gauge cluster (rev counter and speedometer, ported from "HTML5 Canvas Car Speedometer", MIT) sits bottom right, top centre on phones. Its needles follow the engine rpm and the speed with a short lag, the rev counter is red past the vehicle's redline, and small displays show the gear (R in reverse) and the trip distance.

### 2026-12-11: Minimap with the objective
- **Type:** Added
- **Commit:** 750ad11
- **Author:** NyAvoKevin (with Claude)
- **Area:** `client/src/ui/` (new `minimap.ts`, `atoms/minimap-math.ts`), `shared/src/ui/events.ts` (`objectiveChanged`), `client/src/passengers/` (sets the objective), `vehicleTelemetry` gets `yaw` (`client/src/driving/atoms/yaw.ts`), config `ui.json` (`minimap`)
- **What changed:** A GTA-style minimap sits bottom left (bottom centre on phones) and turns with the bus. It shows the city, the cooperative house and garage, the mission route, and the objective (terminus or next stop), which sticks to the edge when far.

### 2026-12-11: Garage is a building in the city
- **Type:** Modified
- **Commit:** 750ad11
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/city/` (places: cooperative house and garage, `doors.ts`), config `city.json` (`places`, `doors`, `spawnBehind`), `client/src/livery/`, `client/src/ui/organisms/garage-panel.ts`, `client/src/coops/`, `client/src/driving/organisms/city-level.ts`, config `ui.json` and `coops.json`
- **What changed:** The GARAGE button and the `G` key are removed. The garage is now a blue building in the test city, and stopping in the circle at its door opens the skin panel. The city now has places (cooperative house, garage), each with a door circle drawn by the city level, and one shared door check that both use.

### 2026-12-11: Cooperative house, free roam and missions (M17)
- **Type:** Added
- **Commit:** 750ad11
- **Author:** NyAvoKevin (with Claude)
- **Area:** new module `shared/src/coops/` + `client/src/coops/` (M17), data `shared/data/coops/`, config `client/coops.json`, translations `coops` and `ui`; `shared/src/city/` (house block, spawn), `shared/src/passengers/` + `client/src/passengers/` (route assigned by a mission), `client/src/ui/` (house panel, mission card), design notes 1.21
- **What changed:** The player now starts parked at a cooperative house and drives freely, with no arrow or run panel. Stopping in the yellow circle at the house door opens a panel to join a cooperative and take one of its missions; the mission text shows in a card, the arrow leads to the terminus, the run starts there by itself and each loop counts until the mission is done. The `E` key and the accept button are removed.

### 2026-12-11: Crews and receveur interfaces, bus interior data (M8 step 1)
- **Type:** Added
- **Commit:** e3a2d3d
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/crew/` (M8), new module `shared/src/receveur/` (M30), `shared/src/vehicles/interior*.ts` + `shared/data/vehicle-interiors/van.json` (M4), config `client/receveur.json`, translations `crew`, `receveur`, design notes 1.20, GDD 2.5
- **What changed:** Crew decisions recorded: players pick a role at the start (a receveur joins a bus without one), a bus without a receveur keeps collecting fares on boarding, money is counted per bus and split equally. The two roles are separate modules: crews know buses and the driver, and the receveur (new module M30) registers its role, so it can be removed for a drivers-only game. Interfaces: join choice, bus state, role registration and events (crews); the receveur's messages with validators, fare collection rule (first person, same bus, unpaid, within reach), synced state and events. Vehicle interiors become data: walkable floor, doors, receveur start, driver seat and passenger spots, with floor geometry; a hand-made interior for the van (18 spots). Nothing changes in the game yet.

### 2026-12-11: Receveur in first person, and bus interiors as data (design)
- **Type:** Modified
- **Commit:** c32c665
- **Author:** MiradoRalafi (with Claude)
- **Area:** `docs/design-notes.md` (section 1 roles, new 1.20, new 7.11), `docs/roadmap.md` (M4, M7, M8, new M29), GDD 2.4 and 9.11, `CLAUDE.md`
- **What changed:** The receveur plays in the world, not a UI screen: an outside camera and a first-person view, walking inside the moving bus and out at stops; fares are collected by pointing at a passenger (outlined) and clicking, or tapping on phones, checked by the server. Calling, choosing, packing and giving change move to later phases. Bus interiors (walkable floor, doors, seat and standing spots) become vehicle data made with a new Studio bus interior editor (new module M29).

### 2026-12-11: Player names above their vans
- **Type:** Added
- **Commit:** 8aeefe1
- **Author:** MiradoRalafi (with Claude)
- **Area:** `client/src/driving/` (M4: `atoms/name-tag.ts`, `organisms/remote-vehicles.ts`), config `client/driving.json` (`nameTags`)
- **What changed:** Online, every other player's van shows their name above the roof. The tag keeps the same size on screen at any distance, is hidden behind buildings and beyond 90 m, and is dimmed while that player is disconnected. Your own van has no tag.

### 2026-12-11: Code architecture and scale decision
- **Type:** Added
- **Commit:** 75222b2
- **Author:** MiradoRalafi (with Claude)
- **Area:** `docs/design-notes.md` 1.19, `CLAUDE.md`, `docs/roadmap.md` (M3, M4, M5, M7, M11, M24), GDD 5.12
- **What changed:** Decided how the game scales to hundreds of thousands of objects: no game-wide ECS; feature modules stay the structure, and modules with large populations (city, passengers, traffic) use data-oriented storage, simulation level of detail, instanced drawing and interest-managed sync. A benchmark on the reference phone decides the shared vehicle store before NPC traffic (M11). New roadmap tasks for each part.

### 2026-12-11: Economy and day cycle (M9)
- **Type:** Added
- **Commit:** 544698f
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/economy/`, `server/src/economy/`, `server/src/time/`, `client/src/economy/` (M9); `shared/src/passengers/` + `server/src/passengers/` (M7); config `client/time.json`, `server/economy.json`
- **What changed:** The server runs a 1-hour game day (50 minutes of service, 10 of night) and syncs it to clients. Passengers pay the line fare (600 Ar) as they board, written to an append-only money ledger in whole ariary (in memory until accounts). At night, waiting passengers go home, nobody boards, and each player's day is settled: fuel for the distance driven, and the 10,000 Ar versement if they earned a fare. Clients get `gameClockChanged` and `walletChanged` for the HUD (not shown in game yet). New: economy sandbox page, and `pnpm --filter @taxibe/server sandbox:economy` to fast-forward days and check the numbers. `passengerBoarded` now carries the fare, `passengerGaveUp` a reason.

### 2026-12-11: Hosted test version on Render, deployed from GitHub
- **Type:** Added
- **Commit:** 1e98ef0
- **Author:** MiradoRalafi (with Claude)
- **Area:** `render.yaml`, `.github/workflows/deploy.yml`, `client/src/networking/endpoint.ts` + `module.ts` (M5), `client/src/env.d.ts`, `README.md`
- **What changed:** The team can play a hosted version: the game server and the game pages run on Render's free plan, and GitHub deploys both once CI passes on `main` (or by hand from the Actions tab). The client build can point at a game server on another origin (`VITE_GAME_SERVER_URL`, `wss://` required on HTTPS pages; a wrong address shows as a failed connection). Without it, nothing changes: same origin under `/net`.

### 2026-12-11: French is the default language
- **Type:** Modified
- **Commit:** 50aae41
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/config/client/i18n.json` (Core, M2)
- **What changed:** The game starts in French instead of Malagasy until the player picks a language. Malagasy is still available; French stays the fallback for missing text.

### 2026-12-11: Online play: server-run vans, other players and server passengers in the 3D city
- **Type:** Added
- **Commit:** 3091a48
- **Author:** NyAvoKevin (with Claude)
- **Area:** new `@taxibe/shared/physics` (van physics, city colliders, moved from `client/src/driving/`), new `server/src/driving/` (M4), `shared/src/networking/` + `server/src/networking/` + `client/src/networking/` (M5: pluggable world movement, full van state on the wire, van prediction), `shared|server|client/src/passengers/` (M7: server passengers on the test city loop), `client/src/ui/` (start box), configs `shared/config/server/driving.json`, `network.json` (`correctionSnapMeters`), `passengers.json` (`standInBus.testCityRoute`), `ui.json` (`connect`)
- **What changed:** The game opens with a name box: **Play online** joins the world room, **Play offline** plays alone as before. Online, the server runs the same Rapier van in the same seeded test city (authoritative); the client predicts its own van and corrects smoothly, and draws the other players' vans. The people at the stops are the server's passenger NPCs on the city loop (waiting at the signs or flagging on the sidewalk); they board and get off the player's van and the run panel counts them. Free / working status, the guide arrow and the stop circles stay. The 2D sandboxes keep the dot movement and line 0 Mena when run without driving.

### 2026-12-10: Passengers: server NPCs and the test-city bus run side by side
- **Type:** Modified
- **Commit:** f8eaac2
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/passengers/`, `client/src/passengers/`, `server/src/passengers/`, `shared/config/client/passengers.json` (M7)
- **What changed:** The server passenger NPCs and the test-city bus run (both M7, built in parallel) now live in one module: one config file with the `run`, `visuals` and `guide` sections plus `npcs` for the server simulation; `run.ts` and `simulation.ts` side by side (the simulation's passenger type is now `SimPassenger`); the client module runs the bus run and also reports the server's passengers (`organisms/synced-passengers.ts`). No behavior change.

### 2026-12-10: Passenger NPCs (M7)
- **Type:** Added
- **Commit:** 51e9f1e (Networking part: ce8ece2, Lines part: abf87d6)
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/passengers/`, `server/src/passengers/`, `client/src/passengers/`, `shared/config/client/passengers.json`; Lines: world origin and map-to-meters conversion (`shared/config/client/lines.json`); Networking: world features (other modules add state and per-step logic to the world room) and the client `roomJoined` event
- **What changed:** Passengers appear along test line 0 Mena (at stops or anywhere on the route), board a bus that stops next to them with room, ask to stop near their destination and get off when the bus stops there (or at the next stop if it drives past). Each rider is paid or unpaid, ready for fare collection (M8); server events for boarding, stop requests, getting off and giving up. Until real buses exist, every player is a bus of line 0 Mena. Sandbox: `/src/passengers/sandbox/index.html`, offline with a scripted bus or online with your own dot.

### 2026-12-10: Direction arrow and stop circle for bus runs
- **Type:** Added
- **Commit:** ab0ef38
- **Author:** NyAvoKevin (with Claude)
- **Area:** `client/src/passengers/organisms/guide.ts` + `guide` in `shared/config/client/passengers.json` (M7), `routeGuide` in `shared/src/city/` (M20)
- **What changed:** An arrow above the bus shows the way to the terminus (free) or the next stop (working), along the route when the bus is on it; a circle on the road marks where to stop, red at the terminus and blue at stops.

### 2026-12-10: Vehicle skins and garage panel
- **Type:** Added
- **Commit:** ab0ef38
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/livery/` + `shared/data/livery/` + `shared/config/client/livery.json`, `client/src/livery/` (M19), garage panel in `client/src/ui/` (M13), `materialSlots` in vehicle data and `playerVehicle()` in `client/src/driving/` (M4), van body re-exported from `van-body.blend` (`tools/assets/blender/export-vehicle.py`)
- **What changed:** A garage panel (key G or the button top left) picks a skin for the van: stock (PBR), or toon skins from the .blend ToonShader recipe (yellow and green, red and white) with cel shading, dark edges and ink outlines. Skins paint generic slots, so any vehicle whose materials are named or mapped to slots can take any skin. The choice is kept in the browser.

### 2026-12-10: Bus run with passengers in the test city
- **Type:** Added
- **Commit:** ab0ef38
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/passengers/` + `shared/config/client/passengers.json`, `client/src/passengers/` (M7), route in `shared/src/city/` (M20), run panel in `client/src/ui/` (M13), position in `vehicleTelemetry` and `cityOpened` from `client/src/driving/` (M4)
- **What changed:** The test city has a bus route (loop, terminus and stops with signs). Stopped at the terminus, the crew accepts the route and the bus turns from free to working; people wait at the stops, each with their own stop to get off, and get on and off while the bus stands at a stop. A panel shows the status, the next stop and who gets off there. The vehicle now starts just before the terminus.

### 2026-12-10: Generated test city as the default driving level
- **Type:** Added
- **Commit:** e0353b3
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/city/` + `shared/config/client/city.json` (M20), `client/src/driving/` (M4)
- **What changed:** A seeded street-grid city (blocks with kerbs, box buildings, parks, lane marks, edge walls) generated from config, drawn in a few merged meshes with box colliders, opens by default; the Godot test track stays available with `?level=test-track`. The driving template now takes a level builder.

### 2026-12-10: Test track: van handling fixed with Vehicle Fundamentals formulas
- **Type:** Modified
- **Commit:** a3094c0
- **Author:** NyAvoKevin (with Claude)
- **Area:** `shared/src/vehicles/` (assists, new `suspension.ts`), `shared/data/vehicles/van.json`, `client/src/driving/molecules/vehicle-body.ts` (M4)
- **What changed:** Softer springs (rest sink at half the travel) with a 0.4 damping ratio, road-tyre grip 1.1 instead of 4.5, higher centre of mass, front and rear anti-roll bars. The stability torque now only acts in the air and the yaw assist is capped at the grip limit, so the van no longer corners at 4 g or spins out at full steering, and handbrake drifts really slide.

### 2026-12-09: Test track: driving prototype ported from Godot to Three.js
- **Type:** Added
- **Commit:** f3e73c8
- **Author:** NyAvoKevin (with Claude)
- **Area:** `client/src/render/` (M3), `client/src/driving/` + `shared/src/vehicles/` + `shared/data/vehicles/` (M4), `client/src/ui/` (M13), `client/src/audio/` + `shared/src/audio/` + `shared/data/audio/` (M14), `tools/assets/` (M24), `assets/` (M26)
- **What changed:** The game page now opens a drivable test track: the simple road level and minibus of the Godot driving prototype (city maps not ported), rendered with Three.js (WebGPU, WebGL fallback) and driven with Rapier ray-cast wheels plus arcade assists. Chase, cab and far cameras with mouse or finger look; HUD, phone touch controls, keyboard help and loading screen in Malagasy and French; procedural engine, turbo, tyre, road and impact sounds played by id through a sound manifest. Vehicles, driving, rendering, UI and audio values are data and config. New asset pipeline `pnpm assets` (meshopt + WebP: 12.7 MB of models down to 2.3 MB). Client feature modules follow Atomic Design (atoms, molecules, organisms, templates, pages). Fixed a steering bug carried over from the prototype: the first turn-in step from centre used the faster return speed.

### 2026-12-10: Networking (M5)
- **Type:** Added
- **Commit:** a1a28ca (Core part: 1f67c3e)
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/networking/`, `server/src/networking/`, `client/src/networking/`, `shared/config/*/network.json`, `shared/i18n/networking/`; Core: modules loaded at client start, `MS_PER_SECOND`
- **What changed:** Colyseus game server with one test room (about 20 players): authoritative fixed step (30/s), state sent 10 times per second, two-byte inputs, clamped and rate-limited. Simple test login (validated player name). Client prediction of the own player with smooth server corrections; other players interpolated. Dropped players keep their seat for 60 s and the client reconnects on its own. Connection events for other modules on both sides. The game page reaches the server under `/net` on its own origin (HTTPS → WSS). Sandboxes: a browser page with dots, and a headless script with two bots, lag and a dropped connection. Tests cover the protections (rate limit, message size, input bounds, seat timeout). CI's Docker job now checks that the server answers on its port, not only that the container runs.

### 2026-12-09: Lines and routes data (M6), data files in Core
- **Type:** Added
- **Commit:** e9016b8
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/lines/`, `shared/data/lines/`, `shared/i18n/lines/`, `shared/src/core/node/data-files.ts`
- **What changed:** Line families and variants with marks from a data registry (suffix, color, branch symbol), stops and routes, all schema-validated with cross-file checks. Display names and signboard parts are generated from the registry; unknown mark types are kept as text. MVP test circuit: line 0, variants 0 Mena and 0 Manga. Core can now validate any module's content files (`shared/data/<module>/`, schemas in `data.schema.ts`), in `pnpm validate` and when loaded. Sandbox: `pnpm --filter @taxibe/shared sandbox:lines`.

### 2026-12-09: Core (M2)
- **Type:** Added
- **Commit:** f09d4b4
- **Author:** MiradoRalafi (with Claude)
- **Area:** `shared/src/core/`, `client/src/core/`, `server/src/core/`, `shared/config/`, `shared/i18n/`
- **What changed:** The framework every module builds on. Modules register with a `module.ts` file and are discovered and started in dependency order. Config in `shared/config/client|server/*.json`, validated against Zod schemas (`pnpm validate`, CI, server startup); client config bundled without Zod. Translations in Malagasy and French with fallback and placeholders. Typed event bus, seeded random numbers, logger. Client: app shell, fixed-timestep game loop, asset loader. Server: environment validation, bootstrap with clean shutdown, room registry. Sandboxes for both sides, 64 tests.

### 2026-12-09: CI runs once per change; TypeScript 7 updates held back
- **Type:** Modified
- **Commit:** 6e0b970
- **Author:** MiradoRalafi (with Claude)
- **Area:** `.github/`
- **What changed:** CI now runs on pushes to `main` and on pull requests, instead of on every branch push too, so each pull request runs it once instead of twice. Dependabot no longer proposes TypeScript major updates (7.x) until typescript-eslint supports them.

### 2026-12-09: Repository setup (M1)
- **Type:** Added
- **Commit:** 925cdb6
- **Author:** MiradoRalafi (with Claude)
- **Area:** repo root, `shared/`, `client/`, `server/`, `tools/gdd/`, `.github/`
- **What changed:** pnpm workspace with `@taxibe/shared`, `@taxibe/client` (Vite), `@taxibe/server` (TypeScript run directly on Node 24) and `@taxibe/tool-gdd`; shared TypeScript config; ESLint (with the rule that `shared/` can't import other packages) and Prettier; Vitest in every package; `.gitattributes`, `.editorconfig`, `.env.example`; server Dockerfile and `compose.yaml`; GitHub Actions CI (a `check` job, and a `docker` job that builds the server image with Docker Compose and checks the container starts) and Dependabot; root README. New commands: `pnpm check`, `pnpm dev:client`, `pnpm dev:server`, `pnpm gdd`.

### 2026-12-09: Game design document generator
- **Type:** Added
- **Commit:** 59a5875
- **Author:** MiradoRalafi (with Claude)
- **Area:** `tools/gdd/`, `docs/`
- **What changed:** Design notes (`docs/design-notes.md`) as the design source of truth, and a script that generates the Word game design document (`docs/MMO-Taxibe-GDD.docx`) with `npm run build` in `tools/gdd`.
