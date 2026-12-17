# MMO Taxi-be: design notes

Decisions and ideas from the first design discussion (2026-12-09).

This file is the **source of truth** for the design. `docs/MMO-Taxibe-GDD.docx` is generated from `tools/gdd/generate-gdd.js`, which mirrors this file: change this file first, then the generator.

## 0. Background and vision

### 0.1 What a taxi-be is

A taxi-be ("big taxi" in Malagasy) is the shared minibus that is Madagascar's main public transport, especially in Antananarivo (Tana).

- **Fixed lines:** each bus runs a set route, and private cooperatives (*kaoperativa*) operate the lines.
- **Two-person crew:** the driver drives; the *receveur* hangs out of the side door, shouts the destinations, packs passengers in and collects a flat fare.
- **Flexible stops:** people flag the bus down anywhere along the route and get off wherever they ask.
- **Old, crowded vehicles:** often aging Mercedes Sprinters and older Renault or Peugeot vans, full past capacity and stuck in Tana's traffic jams.
- **Not the taxi-brousse:** that's the long-distance bush taxi between cities (a later expansion, see 4).

### 0.2 Target audience

- Mainly Malagasy players.
- Most play on mobile, often low-end Android phones with little storage.
- Mobile data is expensive and connections are unstable.
- Few own a PC, but the game must also run on PC.
- **Languages:** French and Malagasy, every text in both. **French is the default** until the player picks a language (decided 2026-12-11, config `client/i18n.json`); French also fills in any text missing in Malagasy.

### 0.3 Design pillars

- **Authentic:** cooperatives, lines, crews and economics that match real life in Tana, so Malagasy players recognize it right away.
- **Social:** cooperatives act as guilds; the driver and receveur depend on each other.
- **Accessible:** opens from a link in any browser, no install, small download, tolerant of bad networks.
- **Beautiful but light:** semi-realistic visuals and warm lighting that still run on cheap phones.
- **Built to grow:** Tana first, but the architecture is ready for the whole country from day one.

### 0.4 Scope

- **Launch:** the city of Antananarivo only.
- **Later:** other cities (e.g. Toamasina, Fianarantsoa) as their own zones, linked by intercity routes and the taxi-brousse.

## 1. Game concept

- An MMO where many players, mainly Malagasy, play at the same time in Antananarivo.
- **Onboarding:** (1) create an account, (2) choose any cooperative to join, (3) the cooperative assigns a line (e.g. 147 D Mena) from its list, (4) choose a role: driver or receveur.
- **Cooperatives:** At the start, the player joins a cooperative of their choice. Cooperatives are the main social group, working like guilds, and compete with each other for passengers and territory. Long-term player goal: found your own cooperative.
- **Lines:** Each cooperative owns a set list of taxi-be lines. Each line defines a fixed route: every Red 147 follows the same path through the city. The player is assigned a line from their cooperative. Lines are **not just numbers** (see 1.1).
- **Roles:** The player chooses to be either the **driver** or the **receveur** (the conductor who calls destinations, packs passengers and collects fares).
  - **Driver:** drives the route with arcade-style handling tuned for touch controls; deals with Tana's traffic, hills, jams and narrow streets; decides when to stop for waiting passengers; races rival buses to the next group of passengers.
  - **Receveur:** driving sounds more fun on paper, so the receveur needs a real skill game: calling destinations to attract passengers, choosing who to take on (by destination and fare), packing as many passengers as possible into the seats, and **collecting each passenger's fare by hand** and giving correct change. A fare isn't collected automatically: a passenger the receveur forgets to collect from rides for free (see 1.6). The receveur plays in the 3D world, not in a menu: they walk inside the bus in first person and collect a fare by pointing at the passenger (1.20).
- **Passengers:** NPCs spawn along routes, wait at stops or flag the bus down anywhere, as in real life. Where and when they appear varies by time of day (tuned with the passenger heatmap tool, 7.9). Each has a destination and pays the line's flat fare.
- **Routes** are authored in the route editor (7.1) and exported as GeoJSON, read by both the game client and the server.

### 1.1 Line identity (decided 2026-12-09)

Real Tana lines are identified by more than a number, and the data model must allow for all of it:

- **Designation:** a number (`147`, `135`) or a letter (`E`, as in *Ligne E*). Always stored as text, never as an integer.
- **Suffix / variant:** `147` and `147 D` are different routes.
- **Color:** `147 Mena` (red) and `147 Manga` (blue) are different routes. Color combines with the suffix: Red 147 D, Blue 147 D…
- **Branch symbol:** a line can have branches marked by a glyph, e.g. the epsilon-shaped `ε` branch of Line E runs a different route than the capital `E`.

Model: a **line family** (e.g. "147", "E") groups several **line variants**. Each variant is one route with its own stable ID, stops, terminus, cooperative, fare and bus cap. The game, server and route editor always identify a route by the variant's ID, never by its number.

#### Extensible variant marks

Suffix, color and branch symbol are not hard-coded fields. They are **mark types** defined in a data file (a registry), so a new kind of variant can be added later without changing code or migrating data:

- **Mark type registry:** each entry has a key (`suffix`, `color`, `branch`, …), a display label (Malagasy and French), a kind (`text`, `choice` from a list, or `symbol`), the allowed values for `choice` types (e.g. color: `mena`, `manga`, each with a display color), an optional icon, and its position in the display name.
- **Variant data:** a variant stores its designation (text, required) plus a list of marks, each a `{type, value}` pair, e.g. `147` + `{suffix: "D"}` + `{color: "mena"}` → "147 D Mena".
- **Adding a new kind** (say, a night service or an express mark) = adding one registry entry. Existing variants stay valid, since every mark is optional.
- **Generated from the registry:** the route editor's form fields, the display name, the bus signboard and livery, filters and search. Code reads the registry and never switches on specific mark keys, except for optional special visuals (e.g. the color tinting the livery), which fall back to a plain text label for unknown types.
- Unknown mark types in data (e.g. from a newer version) are kept and shown as text, never dropped.

#### Where line data lives (decided 2026-12-09, M6)

- `shared/data/lines/mark-types.json` is the registry; every other file in that folder is one line family (`147.json`, `e.json`), validated against schemas in `shared/src/lines/data.schema.ts` by `pnpm validate` (CI).
- Mark type labels and choice value labels are translated (`shared/i18n/lines/`: `lines.markTypes.<key>`, `lines.marks.<key>.<value>`). Stop names are place names, not translated. Choice values like Mena and Manga keep their Malagasy name in French too, as on the real buses.
- Stops and routes are `[longitude, latitude]` points (GeoJSON order). A route is a `loop` (closed circuit) or `outAndBack` (with an optional different way back).
- Cross-file checks: unique variant IDs across all families, known mark types and allowed choice values, no two variants of a family with the same marks, unique stop IDs per variant.
- **MVP circuit:** line `0` is a fictional test loop (~3 km, 4 stops) with two variants, `0 Mena` (one direction) and `0 Manga` (the other), placed near Antananarivo. It is replaced by real lines in Phase 2.

### Open design questions

- **Pairing:** Can two players share one bus (driver + receveur)? Co-op pairing could be the heart of the game, but shouldn't be forced. Should an AI fill the missing role for solo players? Also open: matchmaking rules, what happens when a partner disconnects, how earnings are split. **Decided for the MVP (2026-12-11), see 1.20 Crews;** disconnects are in 1.6.
- **Role balance:** How to make the receveur as engaging as the driver (see Roles above).
- **Line capacity:** If hundreds of players pick line 147, the route becomes a traffic jam of players. Cap the buses per line (set per line in the route editor), or spread new players across lines by how full each one is.
- **Competition:** Rivalry between buses on the same line (racing for passengers), both inside a cooperative and across cooperatives. The route editor's overlap view shows where lines compete.
- **Economy:** The real *versement* system, where the crew owes the bus owner a fixed daily sum and keeps the surplus. It creates daily pressure to hustle for every passenger. Progression loop: (1) work a line and pay the versement, (2) save the surplus, (3) buy your own bus (no more versement to an owner), (4) start your own cooperative and run your own lines.
- **Economy values to tune:** fares per line, fuel prices, versement amounts, bus prices and running costs, player earnings (tracked in the economy dashboard, 7.9).
- **Free vs member split** and **bonds** (see 1.2), **final server host** (see 1.3).
- **Tuning:** exact fault rules and thresholds (1.7), upgrade effects (1.8), and every other value in 1.16, through playtesting.
- **Art production:** the look depends on well-made 3D assets and Blender baking, which vibe coding can't fully do. Does the team have a 3D modeler, or do we plan around free and low-cost asset packs?

## 1.2 Business model

### Free-to-play + membership (decided 2026-12-09, details open)

Model like RuneScape: the game is free to play with limits, and a cheap **membership** unlocks the rest. Free and member players share the **same world** (no separate servers), so the city stays crowded and free players see what membership offers.

Proposed split (to tune):

| | Free | Member |
|---|---|---|
| Roles | Driver and receveur | Same |
| Cooperatives | Join one | Join, and found your own |
| Lines | A few starter lines per cooperative | All lines and variants |
| Progression | Earn money, pay the versement | Buy and own buses, run a fleet |
| City | Core neighborhoods | Whole city; later other cities and the taxi-brousse |
| Cosmetics | Basic earnable items; can buy from the store | Members-only earnable items too |

Rules:

- The free tier must be a real game, not a demo, so word of mouth works.
- Membership unlocks **content and progression**, never raw power: a member's bus on the same line is not faster and does not earn more per passenger than a free player's.
- Open: a RuneScape-style "bond" (membership bought with in-game money, after another player paid real money for it). It lets dedicated free players earn membership, but it effectively sells in-game money for real money, so decide carefully.

### Membership pricing

- About **4,000–5,000 Ar per month** (roughly 1 USD).
- **Payment:** mobile money first (MVola, Orange Money, Airtel Money), since few players have bank cards. Card/Google Play as secondary options. Selling on the web avoids the Play Store's cut; an Android app sold through the Play Store must use Google Play billing for digital goods.
- **Short passes:** players are used to buying phone data in daily/weekly bundles, so offer daily or weekly passes next to the monthly one (e.g. a weekly pass priced a bit above a quarter of the monthly).

### Cosmetic microtransactions (decided 2026-12-09)

- Cosmetics only, **never pay-to-win:** nothing that makes a bus faster, earns more or wins passengers.
- Fits real taxi-be culture, where crews personalize their buses: paint jobs and liveries, names and slogans painted on the bus, stickers and decals, horns (including musical horns), interior music, curtains, seat covers, dashboard decorations, lights, receveur outfits, cooperative-wide liveries.
- Sell items directly at a visible price. No loot boxes or random paid rewards.
- Some cosmetics should also be earnable in-game, so non-paying players have goals too.
- With a subscription on top, keep the store modest so it doesn't feel like paying twice.

## 1.3 Server hosting (plan decided 2026-12-09, final host chosen by measurement)

Idea: host the servers in Madagascar to minimize latency. Decision: don't commit to a host yet; follow the measure-then-choose plan below.

- **For:** lower ping for players in Tana; possibly lower cost; local control.
- **Risks:** power cuts (needs a UPS and generator), reliability of a single uplink, upload bandwidth, a static IP, DDoS protection, hardware failure, and someone available to fix it at any hour. Also check that traffic between Malagasy ISPs (Telma, Orange, Airtel) is routed locally; if it goes abroad and back, a local server loses its advantage for players on another network.
- **Latency matters less than it seems:** with client prediction, an arcade driving game plays fine at moderate ping. Reliability and stability hurt more than distance.
- **Plan (agreed):** keep the server code host-independent (Colyseus runs anywhere). Use a home/office server for development and closed tests. Before launch, measure real ping from phones on each operator to (a) a local server or local data center (colocation), and (b) the nearest cloud regions (e.g. South Africa, Europe). Then pick: local colocation for game rooms if it wins, with off-site database backups either way. Static assets (game files) go on a CDN.

- **Team test host (decided 2026-12-11):** until the measured choice above, the team tests on Render's free plan (`render.yaml`): the game server in a Docker container (Frankfurt) and the game pages as a static site on Render's CDN. They are on two origins, so the client build gets the server's address (`VITE_GAME_SERVER_URL`, always `wss://` for an HTTPS page); without it the client keeps using its own origin under `/net` (development proxy, reverse proxy). GitHub deploys both once CI passes on `main` (`.github/workflows/deploy.yml`, Render deploy hooks as repository secrets). Free plan limits: the server sleeps after 15 minutes idle (about a minute to wake) and has a small CPU share; fine for a few testers, not for players.

## 1.4 MVP: first playable version (decided 2026-12-09)

- **A closed circuit**, not the real city yet: one loop of road with a few stops.
- **Both roles:** driver and receveur, including manual fare collection.
- **Basic economy:** fares, the daily versement, fuel.
- **About 20 players** at once on one server.
- **Functional passenger NPCs:** they wait, board, pay, and get off at their destination.

### Passenger NPCs (decided 2026-12-10, M7)

- **Appearing:** passengers appear along a line variant at a steady rate, with a cap on how many wait at once. Most wait at a stop; the rest wait anywhere along the route and flag the bus down. Each picks a destination further along the route. Demand by time of day and area comes later (Phase 4, from the passenger demand editor).
- **Boarding:** a bus of their line has to **stop** next to them, with room, for a moment; they don't jump on a moving bus. When the receveur (M30) can call and choose passengers (later phase), they can accept or refuse them.
- **Getting off:** near their destination they ask the bus to stop; they get off when it stops there. If the driver drives on, they get off at the next place the bus stops.
- **Fares:** everyone boards **unpaid**; the receveur collects by hand (M30), or the bus collects on boarding when it has no receveur (1.20). The server tracks paid and unpaid riders separately, and tells other modules when an unpaid rider got off (a free ride).
- **Giving up:** a passenger who waits too long leaves. Riders of a bus that leaves the game are dropped (the crew disconnect rules in 1.6 come with M8).
- **Until crews exist** (M8), every player's van counts as a bus with 18 seats. The game serves the **test city's bus loop** (`npcs.standInBus.testCityRoute`); turned off, the stand-in buses serve line variant `npcs.standInBus.variantId` (test line 0 Mena, used by the tests and the 2D sandbox).
- **Two rule sets for now:** these server NPCs (`simulation.ts`), synced to every player, and the client-only **bus run** of the test city (below, `run.ts`). They live side by side in the passengers module and share one config file (`npcs` and `run` sections); they merge when driving runs on the server and the bus run moves there (rule 16).
- **Looks (stand-in people, 2026-12-17):** until character models exist (art kit, M26), passengers are low-poly people made of boxes (head, hair, torso, arms, hands, legs, shoes), standing at stops or in the aisle, seated on seats with their legs forward and down. Each one's skin, shirt and trousers colors and a small height difference are picked from their id (rule 12), so a passenger looks the same to every player. A gentle idle sway runs in the vertex shader (no CPU cost). They are unlit with a fixed shading, so they read in a dark bus and cost little; one draw call per pose for all buses, one for the people at stops. Receveurs are drawn as the same people, in a yellow receveur's shirt, so riders and other players spot them. Clothes no longer show who has paid: the receveur sees a small marker over the unpaid riders of their own bus, and nobody else does. Sizes, palettes and the sway are in `people` of `client/passengers.json`.
- **Cost:** the server runs the rules and sends clients only changes (a waiting passenger's position once, then its boarding and fare state). The same rules run in the browser sandbox.

### Vehicle skins and the garage (decided 2026-12-10)

A first **skin changer**: the **garage** is a building in the city (blue, one block; decided 2026-12-11, it replaced a button and the `G` key). Stopping in the circle at its door shows a popup, "Enter to go into the garage" (a button on phones).

**Inside the garage (decided 2026-12-12):** going in fades to black and loads a level of its own, a closed workshop with the van in the middle, drawn instead of the city. The shop fills the screen, racing-game style: a bar of sections (engine, brakes, tyres, gearbox, weight, aero, skins), a carousel of big cards to scroll (wheel, arrows or swipe), bars showing the van before and after the chosen part, its levels, and one action (Enter buys the next level or fits the part; Delete takes it off). The camera moves to the side of the van the section is about, and dragging turns around it. The room, its lights and the camera views are data (`shared/data/garages/`). Outside, the van stays parked at the door with the handbrake on, where other players see it and the server checks it is. Choosing a skin repaints the van at once.

**The crew in the garage (decided 2026-12-13):** online, the driver's client tells the server when they go in or come out; the server accepts "in" only at the door, and takes the driver out again if they drop or leave the door. While the driver is inside, the bus's receveur sees the same garage with the bus, without the shop (only the driver buys), with a line saying the driver is at the garage; dragging turns the view. They see a repaint at once.

- **Skins paint slots, not models:** paint, second paint, trim, glass, chrome, lights, interior, metal, rim, tire. A model names its materials after the slots (or its vehicle data maps them), so every skin fits every vehicle without new textures.
- **Two kinds:** PBR (the stock look) and **toon** (flat cel shading with a hard highlight, dark edges and an ink outline). The toon look is the ToonShader4 recipe of the van's .blend file, rebuilt as a shader in the game; its colors are data, so a new colorway is a JSON file.
- The van body was re-exported from that .blend: its paint is now split into two zones (upper and lower), used by `paint` and `paint2`.
- Cheap on phones: toon skins are unlit (no light loop) and share one shader program; outlines cost one draw call per part and can be turned off in config.
- For now every skin is free and the choice is kept in the browser. Later it becomes a cosmetic owned on the server (store, M18) and the base layer of the layered liveries (7.2).
- **Everyone sees it (decided 2026-12-13):** online, the client tells the server which skin its vehicle wears (when joining, when picking one, when driving again after riding); the server checks the skin exists and syncs it, and every client paints the other players' vans with it. The receveur sees their bus as the driver painted it.

### Driving HUD: gauge cluster and minimap (decided 2026-12-11)

- **Gauge cluster** (bottom right, top centre on phones), replacing the big speed number and the "max km/h" line: a rev counter and a speedometer, drawn like a real car dashboard (look ported from "HTML5 Canvas Car Speedometer", MIT, see credits). Driven by the engine: the rev counter shows the gearbox rpm with a red zone past the vehicle's redline, the speedometer is sized to the vehicle (top speed × 1.15, rounded up to 20 km/h), the needles follow with a short lag. Small displays show the gear (R when reversing) and the trip distance. The fuel and wear gauges and the warning lights sit beside it (1.8).
- **Minimap** (bottom left, bottom centre on phones), GTA-style: a rounded square that turns with the bus (ahead is up), about 110 m from centre to edge. It shows the streets, blocks, parks and buildings, the cooperative house and garage in their colors, the mission route while a mission is held, and the **objective** (the terminus or next stop) as a yellow diamond, stuck to the edge when out of range. In free roam there is no objective.
- **Big map (decided 2026-12-12):** a small button on the minimap, or `M`, opens the whole city in a large window with a legend: the places, the way to the speed road, the mission route with its numbered stops, the objective and the bus, moving live. It does not turn with the bus. On the speed road it shows that road instead. The game goes on behind it (shared world), so the bus can still be driven. `M`, Escape or the cross closes it.
- **Riders (decided 2026-12-13):** a receveur sees no gauges (they aren't theirs). The minimap and big map follow the bus they ride in.
- **Money and clock (decided 2026-12-13):** a small panel top right, while online: the game day and time, the player's balance, the bus's takings today (fares collected, whoever collected them, and how many passengers), and after a night the last settlement (versement, fuel bought and fines of that day, the player's share). Fares go to the bus, not to the player: the crew shares them at night (1.20), so the balance only changes then.
- **Cheap:** both are 2D canvases. The dial faces and the city are drawn once into offscreen canvases; each frame only copies them and draws the needles, icons and arrow.

### Test city: bus route and passengers (decided 2026-12-10)

The test city has a **bus route** to try the core loop before the closed circuit: a loop around a seeded rectangle of blocks (right turns only), with stops mid-block on the right-hand kerb. Stop 0 is the **terminus** (red sign), the others are blue signs.

- **Free roam and missions (decided 2026-12-11):** the player starts parked at the **cooperative house** and drives freely: no arrow, no circle, no run panel. Stopped in the yellow circle at the house door, the house panel opens: join a cooperative, then pick one of its **missions** (a number of loops on one of its line variants, with a text the cooperative gives). Taking a mission shows its text in a mission card and assigns the route: the arrow leads to the terminus. Cancelling, leaving the cooperative or finishing the last loop brings back free roam. See 1.21.
- **Free / working:** with a mission held, the bus is **free** until it stops next to the terminus sign: the run starts by itself and the bus is **working** until the loop ends. With loops left, the next one starts at once.
- **Passengers:** when a run starts, a few people wait at each stop (seeded per route and run number, rule 12). Each knows the stop where they get off, further along the loop. While the bus stands at a stop, riders for that stop get off one by one, then the people waiting get on while seats are left (bus cap). A skipped stop: its people miss the bus, and riders for it get off at the next stop. Back at the terminus everyone gets off and the bus is free again.
- Rules in `shared/src/passengers/` (pure, so the server room reuses them). Offline the client runs them alone. **Online** (decided 2026-12-11), the people are the server's passenger NPCs on the same loop: they wait at the stop signs (or on the sidewalk to flag the bus down), board when the van stops next to them and get off near their destination; the run panel counts the server's riders. The free / working status, the arrow and the circles stay on the client until crews (M8) move the run to the server (rule 16).
- **Where to go:** only while a mission is held, an arrow above the bus points to the terminus while free and to the next stop while working, following the route (driving direction, corners) once the bus is on it; a circle on the road marks where to stop, red at the terminus, blue at the other stops. The arrow hides inside the circle.
- Not yet: flag-down and getting off between stops (1.2 flexible stops), fares and the receveur (M30), real passenger models.

### Test city: generated street grid (decided 2026-12-10)

The default driving level is a **generated test city**, so driving is tested in streets rather than on the open road: a square grid of streets (6 × 6 blocks of 50 m, 12 m streets with dashed centre lines), raised sidewalks with a kerb, box buildings on lots (2 to 9 floors, colours from a small palette, darker roofs), some parks (off-road) and walls around the edge. The vehicle starts on the right-hand lane (Madagascar drives on the right), a little before the door of the cooperative house (one block, 4 floors, yellow).

- Generated by a pure function from a seed (`generateGridCity`, `shared/src/city/`), each block from its own seed: the same config always gives the same city (rule 12), and tools and the server can rebuild it.
- All values (sizes, floors, park share, colours) are in `shared/config/client/city.json`; nothing to download (no model file).
- **Speed road (decided 2026-12-12):** a red circle on the garage's street, two blocks past it (in front of block 5, 1), takes the vehicle to a place of its own: a straight road 4 km long and 24 m wide, to try how fast a tuned bus goes. Stopping in the circle shows the same popup as the garage (Enter, or a tap) and a black fade. White posts every 50 m and arches every 500 m show the speed; posts turn red for the last 400 m, time to brake. A red circle near each end leads back to the city. It is in the same world, 3 km from the city, so it works online (the server checks the vehicle is stopped in the circle and places it) and fitted parts stay on. Values in `city.json` `speedRoad`.
- It is a stand-in until the real Tana generator (M20, section 4) outputs city chunks; the Godot test track stays available with `?level=test-track`.

### Test track: driving prototype ported from Godot (decided 2026-12-09)

Driving was first prototyped in Godot (separate project). Its **simple road level** (terrain and a winding road, no city) and its minibus were ported to Three.js as the **test track**: the first playable scene, used to tune driving before the closed circuit exists. The city maps of the Godot prototype (Antananarivo + RN7, real RN7 Ambatolampy) were not ported: the real city comes from the generation pipeline (sections 4–5).

- Same feel as the prototype: ray-cast wheels (Rapier), Forza-style assists (yaw assist capped at the tyres' grip, slide assist, downforce, righting in the air only), suspension and anti-roll bars tuned with the Vehicle Fundamentals formulas (rest sink at half travel, damping ratio 0.4 to 0.55, road-tyre grip), automatic 6-speed gearbox, chase / cab / far cameras with mouse or finger look, handbrake drifts, self-reset when flipped or fallen off.
- **Feeling of speed (decided 2026-12-12):** above 30 km/h the camera's view widens little by little (up to 12 degrees at 190 km/h) and, when really fast, shakes very slightly. Kept small on purpose, values in `driving.json` `camera.speedFeel`, off when the player's system asks for reduced motion.
- Vehicles are data (`shared/data/vehicles/`); the driving rules are pure functions in `shared/src/vehicles/` so the server can run them later (authoritative driving, M4/M5).
- The prototype minibus keeps a fictional name ("Tsaradia"); its real-brand name was dropped (1.13).
- Models go through the asset pipeline (`pnpm assets`: meshopt + WebP textures): 12.7 MB of source models became 2.3 MB.

The real Tana city, more lines and the rest of the systems below come after the MVP. The full task list is in `docs/roadmap.md`.

## 1.5 Time and the day cycle (decided 2026-12-09)

- **One game day lasts 1 real hour**, the same for everyone in a world.
- Taxi-be don't run at night, so the night is a **short end-of-day phase**, not an idle period: **50 minutes of service** (roughly 05:00 to 21:00 game time, with dusk and headlights at the end), then **10 minutes of night** (21:00 to 05:00). All durations are config values (1.16).
- **What happens at night:** buses return to their terminus or garage; the versement is settled; players repair and upgrade at shops, customize their bus, manage their cooperative and chat. Players who join at night start in the garage.
- When the night starts, a bus on a run finishes it: passengers on board are dropped at their destinations, but no new ones board.
- The versement is only due for days a player actually worked, never while they're offline.
- **Built (M9, 2026-12-11):** one world clock per server; the game time is synced as whole seconds and each client computes the time of day. At night, waiting passengers go home and nobody boards; riders on board are still dropped off. The night settles each bus's day (per player before crews, 1.20): the **fuel** bought at the station that day (since 2026-12-17; before, fuel was charged at night for the distance driven) and the **versement** to the (NPC) bus owner if they earned at least one fare. A "worked day" is a day with at least one fare. **Passengers pay the line fare as they board on a bus without a receveur** (1.20; collected by Crews) (config `standInFareCollection`). First values, to tune (M23): versement 10,000 Ar; `server/economy.json`.

## 1.6 Fare collection and disconnects (decided 2026-12-09)

- The receveur collects each fare **by hand**, passenger by passenger. Collected and uncollected passengers are tracked separately by the server.
- **Closing the app or losing signal mid-run** depends on the rest of the crew:
  - **The other crew member is still connected:** an **AI takes over the disconnected role** right away, so the partner keeps playing. The player gets their role back **whenever they reconnect, as long as the run is still going** (no time limit). No refunds are needed, since the bus keeps running.
  - **Nobody in the crew is connected** (solo player, or both dropped): the server pulls the bus over and stops it, and a **grace period of 1 minute** (config value, 1.16) starts. If a crew member reconnects within it, the run continues as if nothing happened. If not, the bus is **emptied**: every passenger who already paid is **refunded** from the crew's earnings, passengers who hadn't paid leave without paying, and the bus is parked. The grace period is only this cooldown before refunds.
- Penalties and fines are tied to the account, so closing the app never avoids them.
- The AI crew member is the same one that fills the empty role for solo players (Phase 3 in the roadmap). Until it exists (MVP), every disconnect uses the pull-over-and-refund path.
- **Built (M8 step 5, 2026-12-12), MVP:** with no AI driver yet, a bus whose **driver** drops stops (the server brakes it, then holds it with the handbrake) and takes no new riders, even if the receveur is still online; the grace period (`emptyBusGraceSeconds`, 60 s) runs until the driver reconnects. Back in time: the run goes on. Not back: the bus is emptied, each paid rider refunded from the bus's earnings (a `refund` ledger row), unpaid riders leave without paying. A dropped **receveur** doesn't stop the bus: it collects fares on boarding (like a solo driver's) until they are back; riders already aboard stay unpaid meanwhile. A driver who leaves the game for good (left, or not back within the 60 s seat hold) takes the bus away, emptied the same way. The bus stops where it is: pulling over to the curb needs NPC traffic's road data (M11). The grace period should stay at most the seat hold (`reconnectSeconds`), since a driver who is not back by then has left.

## 1.7 Accidents, police, fines and bribes (decided 2026-12-09, tuning open)

- **Collisions are real, with penalties** instead of ghost buses. Crashes between players and with NPC vehicles both count.
- **Fault is based on traffic law** (Madagascar's road rules, simplified for the game). The server keeps a short rolling record of every vehicle's last few seconds (position, lane, speed, signals, traffic lights) and, after a crash, checks it for offenses: speeding just before the impact, being out of place (wrong lane, wrong way, on the sidewalk), running a red light, failing to give way, hitting a vehicle from behind. Fault can be shared, as a percentage per vehicle, and fines follow that split. Exact rules and thresholds are config values (1.16).
- **NPC driver profiles, not an "outlaw" verdict flag:** each NPC vehicle gets a hidden driving profile (careful, normal, reckless) that sets how often it speeds, cuts lanes, runs red lights or stops abruptly. That makes traffic feel like Tana and means accidents aren't always the players' fault. But the profile **only drives behavior**: fault is always judged from what actually happened in the record, never from the profile, so a reckless driver who obeyed the law in that moment isn't blamed, and a careful one who broke it is.
- **Players have no profile;** their record is their actual behavior. Option for later: a police record of past offenses that makes cops stricter with repeat offenders.
- **Police:** NPC cops patrol the city and man checkpoints. A cop who witnesses an accident or an offense (crash, speeding, overloading, stopping where it's forbidden) stops the responsible bus and **fines** the crew.
- **Road signs and offenses, first version (decided 2026-12-17):** the city has traffic lights, stop signs with painted stop lines, and speed limit signs (50 km/h), placed from the city seed. At a T crossing the street that ends stops. Four offenses are found: **speeding** (more than 5 km/h over for 2 s), **running a red light** (none for the first 0.6 s of red, for lag), **not stopping** at a stop sign (a full stop in the last 12 m before the line), and **driving on the left** (4 s; overtaking is fine). The speed road has no limit. The server judges its own simulated motion (rule 16), and syncs the lights as one number for the whole city. Until cops exist every offense is fined: speeding 2,000 Ar, red light 3,000 Ar, stop sign 1,500 Ar, wrong side 2,000 Ar. The **bus** pays at once (a `fine` ledger row, even below 0) and the crew shares it at night, shown in the settlement. Offline the same rules show the offense without a fine. The screen shows the limit, the next light or stop sign with its distance, and each offense. Cops who must see the offense, bribes and crash fault come next.
- **Damage** to the bus also costs repairs (see 1.8).
- **Bribing:** the crew can try to bribe a cop instead of paying the fine. It **doesn't always work** and depends on the cop: each cop has a personality (honest, open to bribes, greedy) that players can't see for sure. Cops are fairly inclined to accept: **on average 70–80% of bribes are accepted**. Default split (all config values, 1.16): honest cops (10% of cops) accept 20%, normal cops (70%) accept 80%, greedy cops (20%) accept 90% but ask for more; that averages about 76%. Offering too little lowers the chance. A refused bribe costs more than the fine would have.
- Tone: authentic to daily life in Tana, treated lightly, never glorified.

## 1.8 Bus simulation and shops (decided 2026-12-09)

- **Fuel:** buses use fuel and must refuel at stations; fuel is a major running cost.
- **Wear and breakdowns:** parts wear with use; worn parts make breakdowns more likely (stalling, flat tire, overheating). A broken-down bus loses time and passengers.
- **Damage and repairs:** crashes damage the bus; repairs cost money.
- **Shops:** garages and parts shops sell **replacement parts** and **upgrades** for in-game money only.
- **Upgrades stay fair:** they mainly improve reliability, fuel efficiency, comfort and capacity, and their effect on speed is capped (see the parts shop below), so a wealthier player can't simply outrun everyone on a line. Upgrades are never sold for real money.
- **Parts shop, first version (decided 2026-12-12):** the garage sells 14 parts for the player's own money, in six sections (engine, brakes, tyres, gearbox, weight, aero). A part changes real driving values of the van (drive force, top speed, brakes, weight, grip, downforce), never a hidden speed bonus, and there is no nitrous. Bigger engine parts need the smaller ones first; turbo and supercharger exclude each other, like the city and highway gearboxes (quick starts or top speed, never both). The shop shows the numbers before and after. To stay fair, a bus with every part at its highest level is limited to 35% more top speed (raised from 12% on 2026-12-12: upgrades could not be felt) and 35% less 0 to 100 time, and a test enforces it.
  - **Levels, per car (decided 2026-12-12):** every part has levels, bought in order. The van has three: Street, Pro, Ultra. The level names, the number of levels (1 to 10), the parts, prices and effects all belong to the car, in one file per car (`shared/data/upkeep/<vehicle id>.json`), so a later car can have seven levels or other parts without new code. A part can need another one at a given level (the turbo needs a Pro engine map). More levels make finer steps, not a faster bus: the fairness limit is the same for every car.
  - **Top speed follows the upgrades:** there is no fixed limit at 150 km/h, that is only the stock van. Intake, exhaust, engine map, injection, turbo and pistons each raise it at every level, the highway gearbox too; the van goes up to about 198 km/h with everything. The supercharger and the city gearbox are for quick starts and don't.
  - Parts belong to the player and follow them to the bus they drive. A part taken off stays owned and goes back on for free.
  - Only parts whose effect can be felt are sold: suspension and anti-roll parts were measured and change almost nothing in the current physics, and cooling waits for overheating. Parts for reliability, fuel and comfort come with wear, fuel and passenger comfort.
  - Offline there is no money, so parts are free to try and not kept.
- **Vehicle condition, first version (decided 2026-12-17):** every van has fuel, tyre wear, brake wear and an engine temperature, and they really change the driving. Fuel burns per km (more with throttle) and a little at idle; an empty tank leaves 20% engine force, enough to crawl to the garage. Tyres wear per km and much faster when skidding; bald tyres keep 70% grip. Brakes wear with hard braking at speed; worn brakes keep 55% force. The engine heats with throttle and cools with airflow: pushing hard at low speed overheats it (light at 108 °C), and past 118 °C it loses power (45%) until it cools below 100 °C. Rates are game-scaled (a tank lasts about 25 km), all in `client/upkeep.json`. The driving values change in 5% steps, so the van is retuned a few times per drive. Online the server runs the condition for every van (rule 16) and syncs it with the driving factors it applies, so the driver's prediction drives the same van; offline the client runs the same rules and the driver's skills (1.22: fuel, tyre, brake, wear and heat savings) lower the wear. Warning lights and small gauges sit beside the gauge cluster: fuel low, hot engine, worn tyres, worn brakes, engine fault (red, blinking: power lost) and handbrake. **Fuel station and repairs (2026-12-17):** a fuel station stands in the city (a green place, on the minimap and the big map). A driver who stops in its circle can fill the tank: the price is liters × `fuelPricePerLiter` (250 Ar/L, game-scaled), paid by the **bus** (a `fuel` row on `bus:<id>` written at once, even below 0), so the crew shares it at night. In the garage a repairs list fixes tyres, brakes or the engine; the price is the full repair price × the damage (tyres 20,000 Ar, brakes 12,000 Ar, engine 5,000 Ar for an overheated engine), paid by the **player** (a purchase). The server checks the place (stopped in the station circle, or inside the garage), the price and the money (rule 16) and refuses with a reason. Offline both are free. Wear stops inside the garage. Breakdowns come next.
- **Who pays:** owners of a bus pay its upkeep. A crew renting a bus from an (NPC or player) owner pays for damage they cause and for fuel; the owner handles normal wear.
- These are the economy's **money sinks**, which keep in-game money from inflating.

## 1.9 City life: traffic, police and weather (decided 2026-12-09)

- **NPC traffic:** cars and motorbikes (and later other local vehicles), plus pedestrians around stops and markets. Traffic jams are part of the gameplay.
- **Patrolling police** (see 1.7).
- **Weather:** rain, fog, wind and thunderstorms. **No snow** (Madagascar has none). Rain makes roads slippery and can flood low-lying streets in the rainy season; fog is thick on Tana's hills in the morning.
- **Seasons:** a rainy season and a dry season change how often each weather appears.
- **Day-night lighting** follows the day cycle (1.5).

## 1.10 Communication and moderation (decided 2026-12-09)

- **Text chat:** world/local, crew and cooperative channels.
- **Quick phrases:** one-tap messages (in Malagasy and French), light on data and usable while driving.
- **Proximity voice chat:** hear players near your bus. Opt-in, push-to-talk by default, low bitrate to save data, easy to mute per player.
- **Moderation:** reporting, muting and blocking, word filter for text, admin tools in the server admin panel. Extra care because some players will be minors.

## 1.11 Accounts and login (decided 2026-12-09)

- Login with **phone number + SMS code**, **Google** or **Facebook**. A player can link several methods to one account.
- Account recovery through any linked method.
- One account per person as the rule; detect obvious multi-accounting.

## 1.12 Sound (decided 2026-12-09)

- **Procedurally generated sounds for now** (Web Audio synthesis): engines, horns, brakes, doors, rain, crowds.
- **Manifests** live in `shared/data/audio/<group>.json` (decided 2026-12-09, M14). Recipes so far: `diesel` (engine loop at a given rpm and load), `tones`, `squeal` (tyres), `rumble` (road and wind), `thud` (hits). The first set is the vehicle sounds of the Godot prototype.
- **Easy to replace:** the game plays sounds by ID (e.g. `horn.default`, `engine.sprinter`). A sound manifest (data file) maps each ID to either a procedural generator with its settings or an audio file. Replacing a sound = adding the file and changing its manifest entry, with no code change.
- **Sounds per vehicle (decided 2026-12-17):** a vehicle's data can name its own sounds (`sounds` in `shared/data/vehicles/<id>.json`: engine on and off load, idle, turbo, tyres, road, hits, startup, brake, handbrake); the others come from `audio.json`. The van uses recordings generated with ElevenLabs (a four-cylinder turbo diesel van), stored as small mono Ogg files in `client/public/sounds/vehicles/<id>/`. The engine starts with its startup sound before the engine loops fade in; an idle loop plays near idle rpm; a hard brake at speed plays a stopping sound (cut when the pedal is let go) and pulling the handbrake a ratchet.
- Custom recordings (horns, receveurs shouting destinations in Malagasy, music) come later. Music licenses must be checked and recorded in `docs/credits.md`.

## 1.13 Legal, names and payments (decided 2026-12-09)

- **Fictional cooperatives:** no real cooperative names or logos.
- **Fictional vehicles:** similar-looking to the real taxi-be models, so players recognize them, but not copies: no brand names, logos, badges or exact grilles and body shapes, to avoid trademark and design-right problems.
- **Payments:** mobile money integration (MVola, Orange Money, Airtel Money) usually needs a merchant account and a registered company. Plan for: company registration, taxes, terms of service, privacy policy, and compliance with Madagascar's personal data protection law.

## 1.14 Caching and updates (decided 2026-12-09)

- Game files are cached in the browser (service worker / PWA), so returning players don't download them again.
- Updates download only what changed (versioned, content-hashed files), keeping patches small.

## 1.15 Analytics and crash reports (decided 2026-12-09)

- Collect crash reports and basic analytics from day one: errors, performance (FPS, load times) per device, session length, where players drop off.
- Light on data (batched, small payloads, sent on good connections when possible) and privacy-friendly: no more personal data than needed, explained in the privacy policy.

## 1.16 Tunable values and config files (decided 2026-12-09)

**No magic numbers.** Every number or setting someone might want to tune (durations, prices, odds, limits, speeds, thresholds) lives in a **config file**, never in code. Code reads values by name.

- **Where:** `shared/config/client/` or `shared/config/server/`, one JSON file per domain (e.g. `time.json`, `network.json`, `economy.json`, `police.json`, `traffic.json`, `weather.json`). Each module defines the schema in `shared/src/<module>/config.schema.ts` (Zod) and a typed key in `config.ts`. `pnpm validate` (CI) and the server at startup fail on missing, unknown or invalid values.
- **Who reads what:** the server is authoritative and loads all of them. Only `client/` files are bundled into the game client; hidden values (e.g. bribe odds) go in `server/` and never reach players.
- **Changing a value** = editing the file (and restarting the server). Later, the admin panel can edit live values.
- Each value has a short comment or description in its schema: what it does, its unit and a sensible range.

Initial defaults (to tune in playtests):

| Value | Default | Config domain |
|---|---|---|
| Real duration of a game day | 60 min | time |
| Service (day) phase | 50 min (05:00–21:00 game time) | time |
| Night phase | 10 min (21:00–05:00 game time) | time |
| Grace period before refunds (whole crew offline) | 1 min | network |
| Players per room (MVP) | 20 | network |
| Server steps / state updates per second | 30 / 10 | network |
| Seat held for a dropped player | 60 s | network |
| Player name length | 2–16 characters | network |
| Other players drawn in the past | 150 ms | network (client) |
| New passenger per line variant / waiting limit | every 4 s / 12 | passengers |
| Passengers waiting at a stop (others flag the bus down) | 60% | passengers |
| Ride length | 300–2,200 m | passengers |
| Passenger gives up waiting | 300 s | passengers |
| Bus "stopped" / boarding distance / time to board | ≤ 0.5 m/s / 8 m / 1 s | passengers |
| Rider asks to stop / gets off within | 150 m / 25 m of the destination | passengers |
| Share of honest / normal / greedy cops | 10% / 70% / 20% | police |
| Bribe acceptance: honest / normal / greedy | 20% / 80% / 90% | police |
| Refused bribe penalty | fine × 1.5 (proposal) | police |
| Speed limit / tolerance | 50 km/h / 5 km/h | traffic |
| Traffic light green / orange | 10 s / 3 s | traffic |
| Fines: speeding / red light / stop sign / wrong side | 2,000 / 3,000 / 1,500 / 2,000 Ar | traffic (server) |
| Share of careful / normal / reckless NPC drivers | to tune | traffic |

## 1.17 Server architecture and database (decided 2026-12-09)

### Language

**TypeScript on Node.js**, the same language as the client:

- The `shared/` package (types, config, line data, game rules, fault rules) runs unchanged on client and server, avoiding "client and server disagree" bugs.
- Rapier physics has a JavaScript/WebAssembly build (with a deterministic version), so the server's authoritative driving and the client's prediction use the same code.
- Node handles rooms of 20–100 players well. If one part becomes too slow (e.g. city-wide NPC traffic), only that part is rewritten in Rust compiled to WebAssembly.

### Architecture

- **Start as one modular server process** (MVP and early phases), built from the roadmap modules. Simple to run, debug and host; modules talk through interfaces, so splitting later is easy.
- **Split into services when the player count needs it:**

| Service | Job |
|---|---|
| Game servers (Colyseus rooms) | Live simulation, one room per city area. In memory, authoritative, fixed tick rate (30 steps per second, config value). Clients send inputs; the server sends back only what changed (10 updates per second). |
| API server (HTTP) | Login, accounts, profiles, store, payment notifications. Holds no game state, so it scales easily. |
| Background jobs | Payment checks, daily economy tasks, analytics. |
| Voice server | Proximity voice chat on a separate open-source, self-hostable voice server (e.g. LiveKit), kept off the game servers. |
| CDN | Game files. |

- **Everything runs in Docker containers**, so the same setup works on a local Malagasy server or in the cloud (fits the hosting plan in 1.3).

### Networking (decided 2026-12-10, M5)

- **Colyseus 0.18**, minimal packages only: `@colyseus/core`, `@colyseus/ws-transport` and `@colyseus/schema` on the server, `@colyseus/sdk` in the client (about 55 KB gzipped; with the shared wire schemas the networking code adds about 75 KB gzipped to the game). MIT licensed. Pinned to `~0.18`: Colyseus is below 1.0 and minor versions break things, so a minor upgrade is a deliberate change. The optional native speed-up `msgpackr-extract` is not built (installs run no scripts).
- **One origin:** the game reaches the server under a path of its own site (`/net`, config). The reverse proxy in front terminates TLS and forwards that path, so a page on HTTPS always talks WSS and the game server itself is never exposed (1.18). In development, the Vite dev server forwards the path the same way.
- **Authoritative fixed step:** the server simulates 30 steps per second and sends state 10 times per second. Each client sends one input per step (two bytes: throttle and steering, quantized), the server buffers a few per player, clamps them (never trust the wire) and applies one per step; with no input, the player stands still.
- **Prediction:** the client applies its own inputs at once with the same shared step function, then rewinds and replays when the server's state arrives, blending corrections in over 100 ms so they never jump (Colyseus' built-in reconciler). Other players are drawn 150 ms in the past and interpolated.
- **Reconnection:** a dropped player's seat and position are held 60 s (shown as not connected); the client retries automatically (up to 15 times, 0.2 s to 5 s apart). A reloaded or reopened tab takes its held seat back with the seat's reconnection token, kept in the tab's `sessionStorage` (never by name: anyone can type a name); a new tab or another browser can't until accounts (M15). The crew rules on top (AI takes over, pull over, refunds; 1.6) belong to Crews (M8), which listens to the connection events.
- **Rate limits:** a client sending more than 120 messages per second, or one message over 4 KB, is disconnected.
- **Test login (until accounts, M15):** a player name of 2–16 characters, trimmed, without control characters or text-direction tricks, always shown as plain text.
- **Modules never touch Colyseus:** they use events (connected, dropped, reconnected, left on the server; connect, leave, input, connection status and players to draw on the client) and register their own rooms in Core's room registry.
- **Movement is pluggable:** Networking moves players with a registered world movement. Without one (tests, sandboxes) players are dots with a simple shared rule (12 m/s, 1.8 rad/s).
- **Online driving (decided 2026-12-11):** the server runs the **real van physics** (Rapier, the same code as the client, `@taxibe/shared/physics`) in the generated test city, built from the same seed on both sides. The client only sends pedals and steering (throttle/brake axis, steering, handbrake, reset: 3 bytes). It predicts its own van by stepping the same physics with each input, and on each server answer restores the server's state (position, rotation, velocities, wheel angle) and replays the inputs not yet handled (Colyseus' `predict.sim`). Corrections blend in over 100 ms; one bigger than 6 m (respawn, reset) shows at once. Other players' vans are drawn 150 ms in the past, with the player's **name above the roof** (decided 2026-12-11): the same size on screen at any distance, hidden behind buildings and beyond 90 m, dimmed while the player is disconnected; never above your own van. The name is drawn as plain text into a small texture once per player (one draw call each). Players spawn at the city spawn, spread 8 m apart along the street. Known limits: Rapier's internal contact state is not rolled back, so small corrections happen after hits; the client does not predict hitting other players' vans (the server does, and corrects).
- **Bandwidth:** a moving van costs about 50 bytes per state patch (position 12 bytes, rotation and velocities quantized to 16 bits), 10 patches per second: about 0.5 KB/s per moving player, about 10 KB/s with 20 players in view (about 35 MB per hour). Too much for a long session on mobile data: before the MVP, send velocities only to the player who owns the van and limit updates to nearby players (interest management).
- **Start box:** the game asks for a name once the van is ready, with **Play online** and **Play offline**. Offline, everything runs in the browser as before.
- **World features:** modules that live inside the world room (passengers now; traffic, weather later) add their own synced state fields and per-step logic through Networking's feature hook, without editing Networking. Two features claiming the same field stop the server at start.
- **Open question:** when a room is full, Colyseus opens another copy of it (like a second channel of the same area). Decide whether full rooms should do that, or refuse players, or send them to a queue.

### Database

- **PostgreSQL** for everything permanent: accounts, cooperatives, buses, money, fines, purchases, cosmetics. The data is relational, money needs reliable transactions, and it's free, mature and self-hostable.
- **Drizzle** as the TypeScript database library: light, type-safe, with migrations tracked in the repo.
- **Redis**, added when there is more than one game server: online presence, matchmaking across servers, sessions, chat between rooms (Colyseus supports it natively).
- **MVP:** the server can keep everything in memory; PostgreSQL arrives with accounts (M15, Phase 3), or earlier in Docker if the economy should write to the ledger from the start. **Decided (2026-12-11):** the M9 ledger lives in memory behind a store interface (`LedgerStore`) that PostgreSQL implements later; money resets when the server restarts (on the free test host, after every sleep), and players are identified by their name until accounts.

### Money and persistence rules

- **Money is a ledger:** every change is a row in an append-only transactions table (fare, versement, fuel, fine, bribe, refund, repair, purchase). A balance is the sum of its rows; rows are never edited or deleted, only corrected by new rows.
- **Money is stored as whole ariary (integers)**, never as decimals.
- **Rooms keep live state in memory but write important events to the database immediately:** payments, fines, purchases, bus ownership. A server crash can lose a bus's position, never money.

## 1.18 Security (decided 2026-12-09)

No architecture is secure by itself; security comes from specific protections, kept up to date. Assume everything on the player's device is visible and can be modified (web game code is public), and never rely on hiding or scrambling it.

| Threat | Protection |
|---|---|
| **Cheating from the client** | Authoritative server: the client only sends inputs, never results. The server validates every input (speed and position limits, passenger really on board, receveur close enough, actions per second) and rate-limits messages. |
| **Login abuse** | SMS codes: short lifetime, few attempts, then lockout. Limits per number, IP and device against SMS pumping (fraud that runs up SMS costs), plus a cost alert with the SMS provider. Google/Facebook as a second login method against SIM swap, and a fresh login before sensitive actions (transferring buses or money). No stored passwords; session tokens are hashed, expire and can be revoked. |
| **Payment fraud** | Never trust the client's "I paid": membership and items are granted only after the server confirms the payment with the provider. Verify the signature of every payment notification; handle each payment ID only once. Combined with the ledger, every ariary is traceable. |
| **Economy exploits and bots** | Bots, multi-accounts, gold farming and real-money trading are expected. Automatic alerts on the ledger (impossible earnings, money moving between linked accounts), admin tools to freeze accounts and roll back. |
| **Server attacks (DDoS)** | A DDoS protection service or proxy in front of the game and API servers (biggest risk for a local server; part of the hosting decision). Only the game and API servers are reachable from the internet; PostgreSQL, Redis and internal services never are. HTTPS/WSS everywhere. |
| **Data theft and loss** | Parameterized queries only (Drizzle), never SQL built from strings. A database user per service with only the access it needs. Encrypted, off-site backups, tested by actually restoring them. Minimal personal data (data protection law). |
| **Malicious text** | Chat and every player-written text (bus names, slogans, cooperative names) is validated, length-limited, filtered, and always shown as plain text, never as HTML. |
| **Admin and studio access** | Two-factor login, access only through a VPN or allowed addresses, a log of every admin action. |
| **Supply chain** | Locked dependency versions (lockfile), automated vulnerability checks in CI, secrets only in `.env` files and the host's secret storage. |
| **Unknown gaps** | An external security review or penetration test of login, payments and admin before the open beta. Monitoring and alerts: error spikes, login spikes, unusual money movements. |

## 1.19 Code architecture and scale (decided 2026-12-11)

The world will hold hundreds of thousands of objects (buildings, people, vehicles), on low-end phones. The question was whether to build the whole game as a data-oriented entity system (ECS, like Unity's DOTS). Decision: **no single ECS for the whole game; feature modules stay the overall structure, and every module that handles large populations stores and processes them in a data-oriented way.**

**The overall structure stays:** feature modules (M1–M30) that talk through typed events and their `index.ts`, with game rules as pure shared code (the same on the server, in the client and in sandboxes) and a thin layer that connects them to the network, the renderer and the DOM. It is not GameObject-oriented: the Three.js scene graph only draws; what happens is decided by the simulations. This keeps modules independent for a team of several people and AIs (development rules 1, 8), and much of the game isn't entity-shaped anyway (money, crews, the day cycle, translations).

**Where the numbers are, and what limits them:**

| Objects | How many | First limit | Answer |
|---|---|---|---|
| Buildings, props, the city | 100,000+ | GPU draw calls, memory, download | Static data, never updated per object: merged, instanced or batched meshes, LOD and impostors, chunk streaming (4) |
| Passengers and pedestrians | thousands to tens of thousands | Server CPU, network | Simulation LOD: one by one only near buses and players; counts per stop or per street elsewhere |
| NPC traffic | hundreds to thousands | CPU per step, network | Data-oriented storage, spatial grid, simpler simulation far from players, instanced drawing |
| Players, crews, police, money | ~20 to a few hundred per area | Game rules | Plain modules as now |

**Rules for large populations** (a module with more than a few hundred of something):

- **Data-oriented storage:** typed arrays per field (struct of arrays) or fixed pools, not one JavaScript object per thing; no allocation per object per step or frame (the garbage collector causes stutters on phones).
- **Spatial lookups** through a grid, never "check everything against everything".
- **Simulation level of detail:** full detail near players, cheap or statistical far away, nothing where nobody can see or be affected.
- **Drawing:** instanced or batched meshes, one draw call per kind of thing, culled by distance and view.
- **Network:** **interest management** before the city grows past the test circuit: each player gets only what is near them, and a vehicle's velocities only go to its owner (1.17, Networking). The city is split into areas, one room (or cluster) per area, with players handed over between them; Colyseus syncing one object per thing to the whole room does not scale.

**Measure before choosing (rule 15):** before NPC traffic (M11) starts, a benchmark on the reference phone: about 5,000 NPC cars stepped as plain objects, as typed arrays and with a small ECS library (e.g. bitECS: tiny, typed arrays, MIT), drawn instanced; and how many synced entities per player Colyseus handles. Its result decides the **shared vehicle store**: vehicles are the one thing many modules act on (driving, traffic, police, collisions, upkeep), so they may get a small ECS or typed-array store of their own, owned by one module and used by the others through its interface. That store, if any, stays inside the world simulation; it does not become the architecture of the whole game.

**Known rework:** the passenger simulation (M7) keeps one object per passenger and syncs every passenger to the whole room. Fine for one route; before the first real neighborhood it moves to simulation LOD, typed-array storage for the crowd and interest-managed sync.

## 1.20 Receveur gameplay and bus interiors (decided 2026-12-11)

**The receveur plays in the world, not in a UI screen.**

- **Two cameras, like the driver:** a camera outside the bus (chase view) and a **first-person** view. Fares can only be collected in first person.
- **Moving in first person:** the receveur walks freely inside the bus, on its **walkable floor**, while the bus drives (their position is kept relative to the bus, so it carries them along). **At stops they can step out** through the side door onto the sidewalk to call and pack passengers, and step back in. Leaving the bus is only possible while it is stopped; what happens when the bus drives off without them (catch the door when close enough, or be put back aboard after a delay) is tuned in play, with config values (1.16).
- **Collecting a fare:** point at a passenger (mouse on PC, look direction in first person): the passenger under the pointer gets an **outline**; click to collect. On phones, **tap the passenger**. The outline is drawn only on that one passenger, cheap enough for low-end phones. Correct change is given automatically for now.
- **The server checks every collection** (never trust the client, rule 16): the receveur is in first person, close enough to the passenger (reach distance in config), the passenger is on their bus and hasn't paid; collections are rate-limited. Paid and unpaid riders stay tracked separately (1.6); this replaces M9's stand-in "pay on boarding".
- **Later phases:** calling destinations, choosing who boards, packing seats, and a change mini-game (the rest of the receveur's skill game in section 1) build on this.

**Crews (decided 2026-12-11, MVP).**

- **The two roles are separate modules.** Crews (M8) know buses and the driver only; the **receveur is its own module (M30)** that registers its role with crews. If playtests show the receveur isn't fun, removing that module leaves a working drivers-only game: every bus then collects fares on boarding. Nothing outside the receveur module may depend on it.

- **Pairing:** the start box asks **Driver** or **Receveur**. A driver gets a bus of their own. A receveur joins without a vehicle, then picks a bus that has no receveur from the list of buses in the game (by driver name) and starts inside it in first person; they can leave and pick another bus. If the driver leaves the game, the bus goes with them and the receveur picks another. A bus has at most one driver and one receveur. Invitations, matchmaking and walking up to a bus can come later.
- **A bus without a receveur** (a solo driver, until the AI crew member in phase 3; or every bus if the receveur module is removed) **collects fares automatically** as passengers board (M9's stand-in collection stays for those buses). With a receveur on board, fares are collected only by hand.
- **Money is counted per bus:** fares go to the bus's day; the fuel bought and the traffic fines of the day, and the versement at night, are charged **once per bus**, and what is left is **split equally** between the crew members who worked on it that day (whole ariary; the remainder of the division goes to the driver). A losing day is shared the same way. Custom splits can come with cooperatives (M17).
- **Built (step 2, 2026-12-11):** a bus is its driver's vehicle (bus id = the driver's session); other crew members have no vehicle and ride along (`hasVehicle`, `ridesWith` on the player, moved with the bus by Networking). In the ledger a bus has its own account (`bus:<id>`): it earns the fares and pays fuel and versement, then shares the rest out (`crewShare` rows) and ends each night at 0. Who collects is separate from the money: Crews pay on boarding for buses without a fare collector aboard, the receveur by hand, and Passengers reports each paid fare (`passengerPaid`) to the economy.
- **Built (step 3, 2026-12-11):** the start box offers the registered roles; a receveur picks a bus from a list (by driver name) and can leave it to pick another. Once seated they start in first person at the interior's start point, walk on its floor with the driving keys and touch buttons, look with the mouse or a finger, and switch to the chase camera outside the bus with the camera key, where the mouse or a finger turns the camera around the bus and the wheel zooms, like the driver's. Their client sends where they stand a few times a second while it changes; the server keeps it on the floor, refuses moves faster than walking, and syncs it so others see each receveur standing in their bus. Driving keeps the camera only while the player has a vehicle of their own. Modules send and receive their own messages through Networking's events (`messageToServer`, `messageFromServer`), never Colyseus. The van model has no windows or seats inside, so first person was dark. **Stand-in cabin (2026-12-14):** until interior art exists, every bus's cabin is drawn from its interior data: a seat (cushion and backrest on a base) at each seat place and the walkable floor, so the cabin always matches what the bus interior editor saved. It is cheap: one draw call for all seats, one for their bases, one floor per vehicle type, lit with a little glow so it reads without extra lights. The van's own walls stay dark until interior art.
- **Built (step 4, 2026-12-11):** each rider gets a place number when boarding (the lowest free one; place 0 is the first spot in the interior's fill order, seats first), synced with the passenger. In first person the receveur sees the riders of their bus on their places (stand-in figures; since 2026-12-17 low-poly people with a marker over the unpaid ones, shown only to the receveur); the one at the centre of the view (PC) is outlined, white when it can be collected, red when not. A click (PC) or a short tap (phone) collects. The client checks the same rule first; the server checks it again (first person, a rider of their bus, unpaid, within reach on the floor plan plus lag slack, at most `maxCollectsPerSecond`), then the fare goes through Passengers to the bus's account like any other. A refusal comes back with its reason and flashes the outline red. Reach is measured on the floor plan, so seated and standing riders count the same.

- **Built (step 5, 2026-12-12):** disconnects, see 1.6.
- **Built (stepping out, 2026-12-17):** in first person, near a door of a stopped bus, the door key (E) or a button steps out through the nearest door: the receveur lands on the ground just outside it, facing out, and walks in the world (their synced position switches from the bus frame to the world). At a door they step back in the same way, even while the bus pulls away slowly ("catching the door"). Fares are collected aboard only. A receveur outside while the bus drives, or farther than a leash from its door, for a few seconds is put back aboard at the door (a countdown warns them). The server checks every step (first person, distance to a door plus slack, bus speed) and keeps the timer; config `door` in `client/receveur.json` (reach 1.2 m, stopped below 0.5 m/s, catch below 2.5 m/s, leash 12 m, 6 s). Shortcuts: outside, the ground is taken as flat at the bus's ground height and nothing blocks walking (no walls or buildings yet).

**Bus interiors are data.**

- Each vehicle type has **interior data**: the walkable floor (polygons on the floor of the cabin, plus the step at the door), the doors, and the **passenger spots**: seats and standing places, each with a position and facing. The number of spots is the vehicle's capacity: the server boards riders up to it (the bus's vehicle comes from its crew), so the bus interior editor alone decides how many a bus carries.
- Riders take a free spot when they board (seats first, then standing places) and are drawn there for every player (seen through the windows), so the receveur can walk up to them and the driver and passers-by see a full bus.
- The data is made with the **bus interior editor** (7.11) and validated by a schema in the vehicles module, like other content (rule 10). The server uses the same data to check the receveur's position and reach.

## 1.21 Cooperative house and missions (decided 2026-12-11)

Cooperatives (1.4 onboarding) get a place in the world: the **cooperative house**, a guild house where players join a cooperative and take its work. First version in the test city (M17).

- **Free roam first:** a player starts parked at the house and drives freely, with no arrow and no route. Work is something taken at the house, not forced.
- **The house:** a big building filling one block, with a yellow circle on the road at its door. The house and the garage are **places** of the city (`layout.places`): one building per block and a door on the street, shown on the minimap. Stopping in the circle opens the house panel; driving away closes it.
- **Cooperative management (first step):** join one cooperative from the list (one at a time), leave it. Cooperatives are data (`shared/data/coops/`, fictional names).
- **Missions:** each cooperative lists missions: a number of loops (1 to 20) on one of its line variants, with a title and a text (what the cooperative asks). A player holds one mission at a time. Taking it shows a **mission card** (title, text, loops done) and assigns the route to the bus run: the arrow and circles lead to the terminus, the run starts when the bus stops there, and each loop back at the terminus counts. After the last loop the card says the mission is done and the bus is back in free roam. A mission can be cancelled at the house.
- **For now (shortcuts):** membership is kept in the browser and missions are checked on the client; both move to the server with accounts and crews (rule 16). The test city has one route, driven for every mission. No reward yet: fares and pay come with the economy (M9) and crews (M8).
- **Later:** line assignment and capacity (M17), versement and pay per mission, cooperative chat, founding a cooperative (P4).

## 1.22 Skills and the Training Center (decided 2026-12-17)

Long-term progression for both roles and the cooperative, without selling power (1.2). Credits buy training access, challenges prove competence, gameplay XP builds mastery.

- **72 skills:** 24 driver (vehicle control, route, mechanical and resources), 24 receveur (fares, passengers, local demand, team), 24 cooperative (operations, reputation, route planning). Content is data (`shared/data/skills/<role>.json`); names, effects and unlock challenges are text (`shared/i18n/skills/`).
- **Three levels:** Trained, Experienced, Mastered. Each effect gives its value per level.
- **Paths:** skills follow family paths (e.g. Defensive Driving → Smooth Operator → Progressive Throttle → Braking Discipline → Hill Start Control). A skill needs the one before it at level 1. Tier 1 is the start of a path, tier 2 its 2nd and 3rd steps, tier 3 the rest. Skills outside a path have no prerequisite.
- **Active loadout:** more skills exist than can be used: 4 driver, 4 receveur and 2 cooperative skills equipped at once (`slots` in `client/skills.json`). Only equipped skills count.
- **Small capped effects, never speed:** skills give information, efficiency, recovery, comfort and coordination, never top speed, flat acceleration or automatic driving. Percents and warning seconds add up across equipped skills; information tiers take the best one. Totals are capped (`caps`): fuel, tyre, brake, wear and heat savings 12 %, boarding and fare time 15 %, collision and incident penalties 20 %, income 15 %, team downtime 15 %, comfort and reputation 15 %, hazard warning 6 s, breakdown warning 10 s, information 3 tiers.
- **Prices (first values):** driver and receveur skills 2,000 / 6,000 / 15,000 Ar by tier; cooperative skills 15,000 / 25,000 / 40,000 Ar.
- **Training Center:** a window (K, or the button top left) with a tab per role and one for the active loadout. Each role shows its skill tree from bottom to top: each path is a column with its first skill at the bottom, linked to the next one above (the link lights up once the skill below is trained); skills outside a path stand in columns by family. Clicking a skill shows its card beside the tree. Each card shows the name, tier and level, the effect at each level, the price, the challenge and the prerequisites, and equip/unequip. The loadout tab lists equipped skills and the capped totals.
- **For now (shortcuts):** a **test button** gives one level for free; no price, challenge or XP. The profile lives in the browser. Fuel, tyre, brake, wear and heat savings lower the vehicle's wear offline (1.8); the other totals change nothing yet. Next: the server owns the profile (rule 16) and checks training, prerequisites, challenges, slots, levels and caps; then challenges and XP, totals fed to upkeep, fares and passengers, synergies, and a respec with a fee and cooldown.

## 2. Platform and engine

- Most Malagasy players are on mobile, often low-end Android with expensive data and unstable connections.
- **Choice:** Three.js, web-first, with no install needed. One codebase for PC and mobile, and later an Android wrapper (Capacitor).
- Rejected or alternative options:
  - Unity: good tools and native Android, but heavy web builds and harder to vibe code. It's the fallback if native performance becomes critical.
  - Unreal: too heavy for low-end phones.
  - Godot: heavy web export on mobile.
  - Babylon.js: a valid alternative, but Three.js has a larger community.
- **Why Three.js is enough:** it's a rendering library, not a full engine, but most of the heavy work (city generation, building assembly, light baking, compression) runs beforehand in scripts and Blender. Three.js only displays the finished result. It's also all code, which suits a project vibe coded with Claude, and it has the largest community and most examples.
- Three.js lacks a visual editor. Blender acts as the level editor, plus custom web tools.
- If Unity ever becomes necessary, the data pipeline and art carry over.
- **Server:** authoritative (game state can't be cheated from the client), one room or cluster per city area or region. Regional servers, one per city/region, rather than one giant world; this matches reality, since each city has its own lines and cooperatives.

### Stack

| Layer | Choice |
|---|---|
| Language | TypeScript everywhere (client, server, tools), with shared types |
| Repo layout | One repo: `shared/` (types, schemas, game rules), `client/`, `server/`, `tools/` |
| Code quality | ESLint + Prettier; automated tests per module |
| Schemas | Zod, for config, data and environment validation on the server, at build time and in tools. The client imports schema types only, so Zod isn't in the phone download |
| Package manager | pnpm workspaces (through Node's Corepack) |
| Client build | Vite |
| Tests | Vitest, for every package |
| TypeScript | 6.0.x (7 once typescript-eslint supports it); the server runs TypeScript directly on Node 24, no build step |
| CI | GitHub Actions: lint, formatting, type check, tests, client build, dependency audit; Docker image build and start test; Dependabot weekly |
| Rendering | Three.js (WebGPU + WebGL fallback) |
| Physics / driving | Rapier (arcade-style driving) |
| City generation | Node.js scripts (OSM, Open Buildings, DEM) |
| Art / baking | Blender |
| Asset compression | glTF-Transform (KTX2, meshopt/Draco) |
| Multiplayer | Colyseus on Node.js, authoritative server |
| UI | HTML/CSS overlays, touch controls |
| Android app | Capacitor (later) |
| Database | PostgreSQL + Drizzle; Redis when scaling to several game servers (1.17) |

### Network constraints

- Tolerate lag (client prediction), reconnect smoothly (a driver who loses signal must not wreck the bus), keep traffic lean (mobile data is expensive).
- Small initial download (< 20–30 MB). Optional HD packs for players on good connections.

## 3. Visuals: semi-realistic, low resource

- Target look: semi-realistic and beautiful, with strong lighting and atmosphere, at low resource cost. The mood to aim for: a dusty Tana sunset over the hills.
- The key is to **bake** the lighting rather than compute it live, as most good-looking mobile games do.
- Lighting **baked** in Blender (lightmaps, AO). Light probes, fog, gradient sky, golden-hour color grading.
- PBR materials (worn paint on buses, dusty roads, wet asphalt).
- Real-time shadows only near the player's bus. Headlights at night.

### Optimization techniques

- InstancedMesh / BatchedMesh for repeated objects
- LOD + impostors for distant hills and buildings
- KTX2 textures, meshopt/Draco geometry, texture atlases
- Chunked city streaming along routes
- Frustum culling + occlusion by hills and buildings
- Adaptive resolution and quality presets (Low/Medium/High); quality drops automatically when the frame rate falls
- WebGPU renderer gives stronger phones a boost, with WebGL fallback for the rest
- Textures, not models, are the main cost for download size and memory: careful resolutions, atlases, and high-quality textures as an optional download

## 4. World scale: Tana first, then the country

- Data-driven world built from OSM, not hand-placed.
- Procedural buildings from a modular kit; hand-made landmarks.
- Tile-based chunk streaming.
- **Floating origin** from day one (Madagascar is about 1,600 km long, so float precision becomes a problem).
- Regional servers, one per city/region.
- Expansion: each city is its own zone with its own lines and cooperatives, connected by intercity routes (taxi-brousse as a second vehicle type and career, e.g. a long drive down the RN7 to Fianarantsoa). Intercity roads can be simplified compared with cities.
- Real limits: content (making each city recognizable), server cost as the player count grows, download size. All grow step by step, so they're paid for as the game succeeds.

## 5. Map data sources

- **Building footprints:** OpenStreetMap + Google Open Buildings (open license, covers Madagascar).
- **Building heights:** Open Buildings 2.5D Temporal dataset (about 4 m effective resolution, 2016–2023).
- **Terrain:** Copernicus DEM (about 30 m). Tana's hills matter.
- **Roads / routes:** OpenStreetMap (some taxi-be lines may already be mapped; check).
- **Street reference:** Mapillary street-level photos + our own photos (reference only unless the license allows direct use).
- **Forbidden as game content:** Google Maps / Photorealistic 3D Tiles (terms ban extraction, derived content and offline use). Bing and Esri imagery are similar. They may be viewed on screen as reference only (e.g. BlenderGIS basemaps), never baked into shipped textures.
- Check licenses before shipping (OSM ODbL: attribution + share-alike on the data itself; doesn't affect game code).

### Generation pipeline

1. Node.js scripts read OSM, Open Buildings and DEM data. **These scripts are the source of truth for the city.**
2. Footprints + heights + terrain become 3D blocks, dressed procedurally with Malagasy-style façades, roofs, balconies and colors. The data supplies the shape; the art supplies the look, since raw data alone looks flat up close.
3. Blender (with BlenderGIS as a helper) is used for landmarks, the modular kit and light baking.
4. glTF-Transform compresses everything and exports it for Three.js.

Because generation is scripted, fixing one bug or changing one style regenerates the whole city (or later the country) with one command.

## 6. Building appearance

No dataset exists for the appearance of Tana's buildings. Plan:

1. **Modular kit by Tana building style:**
   - red-brick highland houses (*trano gasy*) with wooden balconies, columns, steep roofs
   - colonial buildings (Analakely, Haute-Ville)
   - concrete blocks with ground-floor shops
   - tin-roof houses in low-lying neighborhoods
   - market stalls / Analakely pavilions

   Each style has a set of parts: walls, windows, doors, balconies, roofs, signs. A script assembles buildings from footprint + height, picks the style by neighborhood, and varies color, wear and details. A few dozen well-made parts can produce thousands of unique-looking buildings.
2. **Photos:** Mapillary street-level photos for reference (check the license). Our own photos of façades, walls, rust and painted signs make the best textures and give the game its authentic feel.
3. **Scans** (RealityScan, Polycam, KIRI Engine, phone photogrammetry) only for landmarks and props: the Rova, the train station, Analakely stairs, a real taxi-be, market props, the Lake Anosy area. Raw scans are simplified and their detail baked into textures on lighter models for mobile.

## 7. Tools

One internal web app with a login (working name: **Taxi-be Studio**), with modules that share a map component (MapLibre GL / Leaflet + OSM) and a 3D preview component (Three.js, the same renderer as the game). Plus command-line scripts for the build pipeline. Every tool saves **data** (JSON/GeoJSON) into the repo or database; the build scripts turn that data into game files. (Tool list decided 2026-12-09.)

### 7.1 Line and route editor (first tool)

- Create line families and variants; form fields are generated from the mark type registry (see 1.1), and the registry itself is editable here.
- Draw routes on the map, snapped to the road graph. Place and name stops (*arrêts*), set the terminus at each end.
- Set cooperative, fare and bus cap. Show several lines at once to see where they overlap and compete.
- **Create new routes and stops** from scratch, not only edit or import existing ones, e.g. when ground checks find a line or stop that's missing from the data, or for new lines.
- Import existing OSM bus routes if mapped. Export GeoJSON, read by the game and the server.
- Real routes need checking on the ground: OSM will be incomplete, so someone verifies each line's actual path and stops.

### 7.2 Bus livery editor

Blender plus image files do most of the work, but a small tool is still worth having:

- **Blender:** one model per vehicle type (Mercedes Sprinter, Renault, Peugeot…), each with a clean UV layout and base textures (body, glass, wheels, interior, wear/dirt).
- **Liveries as layers, not one painted texture per bus:** base paint → cooperative livery → line signboard and colors → decals and cosmetics → wear and dust. The game combines the layers on the phone into one texture.
- **Why:** hundreds of line × cooperative × cosmetic combinations would each need a full texture if painted by hand. Layers keep the download small, and the signboard is generated automatically from the line's data (designation, Mena/Manga color, symbol).
- **The tool:** a 3D preview of the bus where you pick layers, place decals and see the result, then save it as a small JSON recipe.
- The in-game customization screen (for cosmetics) reuses the same layer system, so the tool also serves as the editor for store items.

### 7.3 City and building style editor

Goal: every building looks the same for every player, without hand-assigning a texture to each of Tana's buildings.

- **Deterministic by default:** each building has a stable ID (from OSM or the Open Buildings dataset). The generator picks its style, palette, texture set and details from the neighborhood style plus a random seed derived from that ID. Same ID → same look, everywhere, with no stored data.
- **Neighborhood style zones:** paint areas on the map (e.g. colonial in Haute-Ville, tin roofs in low-lying areas) with their style mix and color palette.
- **Per-building overrides:** click a building in the map or 3D preview and pin its style, texture set, colors or signage, or replace it with a hand-made landmark model. Overrides are saved by building ID, with the footprint's position as a fallback, because IDs can change when map data is updated.
- **Also here:** placing landmarks and props on the terrain, and fixing bad footprints or heights.
- The build script bakes the result into the city chunk files. Players download finished chunks, so everyone sees the same city and the phone doesn't compute any of it.

### 7.4 Texture library

- Catalog of the texture pool: tag each texture by style, material (brick, plaster, tin, wood…), color and neighborhood, with a preview.
- Turn our own façade photos into tileable, compressed game textures (crop, make seamless, resize, KTX2).
- The building and livery editors pick textures from here, so nothing is referenced by file path by hand.

### 7.5 Road network editor

OSM data for Tana's roads is incomplete for driving: lanes, one-way streets, road surface (paved, dirt), traffic lights, speed, turn restrictions, stairs and footpaths. This tool fixes the road graph that routes snap to and that NPC traffic and pathfinding use. It can live in the same map module as the route editor.

### 7.6 City viewer

Fly or drive through the generated city in the browser. Click any object to see its ID, style, source data and overrides (and jump to the editor). Toggle LOD levels and show performance stats (draw calls, triangles, memory) per chunk.

### 7.7 Asset pipeline and budget checker (command line)

Runs glTF-Transform on every model and texture, then checks budgets: triangles per model, texture sizes, file size per chunk, total initial download (< 20–30 MB). The build fails when something goes over budget, so mobile limits are enforced automatically.

### 7.8 Load and network tester (command line)

Simulates hundreds of bot players connecting to a Colyseus server, with fake lag, packet loss and disconnects, to test the server under load and on Malagasy-style unstable connections before real players do.

### 7.9 Later

- **Passenger demand editor and heatmap:** where and when NPC passengers appear, and where they go.
- **Economy dashboard and simulator:** fares, fuel, versement, bus prices, earnings; simulate a week of play to check balance before changing live values.
- **Store and cosmetics catalog:** items, prices, members-only and earnable flags (uses the livery layers).
- **Server admin panel:** live map of all buses and players, moderation, cooperative management.
- **Translation table:** game text in Malagasy and French.

### 7.10 Suggested order

1. Line and route editor (with the road network fixes it needs).
2. City generator + city viewer.
3. Texture library + city and building style editor.
4. Bus livery editor.
5. Asset budget checker (as soon as real assets exist) and load tester (before multiplayer scales up).
6. Bus interior editor (7.11), before the receveur gameplay needs real interiors. (Built first, 2026-12-14.)
7. The rest when their game systems are built.

### 7.11 Bus interior editor (decided 2026-12-11)

A Studio tool with a 3D preview of a vehicle's model (the same renderer as the game):

- **Draw the walkable floor** inside the cabin (and the door step) as polygons on the floor.
- **Place the doors** (where the receveur and passengers get on and off).
- **Place passenger spots:** seats and standing places, each with a position and a facing, numbered in the order riders fill them.
- **Checks:** every spot sits on or next to the floor, the floor is reachable from a door, spots don't overlap.
- Saves the vehicle's interior data (JSON, schema in the vehicles module), read by the game and the server (1.20). Needed before the receveur gameplay (M30) can use real interiors.

**Built (2026-12-14):** the first Studio tool, `tools/studio/vehicles/`, run with `pnpm studio` (http://localhost:5174).

- It is a local web app: its dev server reads `shared/data/vehicles/` and `shared/data/vehicle-interiors/` and writes the interior file back. Before writing, the server validates the file with the same schema and checks as `pnpm validate`, and formats it with Prettier. The login and hosted Studio come later, with the tools that need them.
- **Preview:** the vehicle's body model as the game downloads it (see-through on demand), with a top view and an orbit view. It draws with Three.js's WebGL renderer, not the game's WebGPU setup, since only desktop machines run it.
- **Tools:** draw floor, door, seat, standing place, receveur start, driver seat. In the select tool, dragging moves points, whole floors and markers on a snap grid. Q/E turn the selection, Delete removes it, undo and redo work, and number fields set exact values.
- **Fill order:** spots are numbered in fill order (seats first) and can be moved earlier or later.
- **Checks before saving** (saving is blocked until they pass):
  - the floor is in one piece;
  - every door is on the edge of the floor;
  - standing places are on the floor;
  - seats are within the receveur's reach of the floor (`reachMeters` in `client/receveur.json`, the same value the game uses);
  - spots don't overlap;
  - the shared shape checks pass.
- Editor tunables (snap steps, check thresholds, marker sizes and colors) are in `tools/studio/vehicles/editor.json`.

### BlenderGIS

Useful as a side tool: quick prototyping of a neighborhood (OSM + terrain) to feel density and hills, an accurate base for modeling landmark areas, bringing terrain into Blender for baking.
Not the main pipeline: it's manual, not repeatable, OSM-only heights (mostly missing in Tana), and its basemap imagery has license issues (on-screen reference only). It's a community add-on: check that it works with our Blender version.

## 8. Roadmap

The full task list is in `docs/roadmap.md`, **grouped by module** (M1–M30) so each person can own a module and work without merge conflicts. Each task has a phase tag: P0 foundations, P1 MVP (1.4), P2 first real neighborhood and route editor, P3 core MMO systems, P4 progression and business, P5 later.

Module rules (decided 2026-12-09): one owner per module at a time; a module only edits its own folders (e.g. `shared/police/`, `server/police/`, `client/police/`); modules use each other only through their `index.ts`; config, translations, sounds and data are per-module files discovered automatically, so no central list is edited by several modules; Core (M2) is the only shared hotspot and changes there are agreed first.

**Interfaces first** (decided 2026-12-09): M1 sets up the repo, then M2 publishes its interfaces as typed stubs, and each module defines its own `index.ts` interface before implementing it. Each module lists what it **needs to start** (usually M1 and other modules' interfaces) separately from what it **needs to test in-game**. Every code module has a **sandbox** (a small test page or script running it alone with fake inputs), so most modules can be built and tested in parallel after the first week or so.

**Atomic Design inside modules** (decided 2026-12-09): each feature module splits its code into `atoms/` (one small job), `molecules/` (a few atoms together), `organisms/` (a self-contained part such as a vehicle, a camera or the HUD), `templates/` (how organisms are assembled, without concrete content) and `pages/` (a template filled with real content, e.g. the test track). Lower levels never import higher ones, and a module only creates the levels it needs. It applies to 3D code as well as UI.

### Working conventions

- Keep mobile performance and download size (< 20–30 MB initial) in mind for every feature.
- Scripts are the source of truth for the generated city; Blender is for landmarks, the kit and baking.
- Respect data licenses (OSM ODbL attribution and share-alike).
- The code is vibe coded with Claude.
- The full development rules (modularity, no bandage fixes, tests, data schemas, security, dependencies, translations, credits, commits, feature log) are in `CLAUDE.md` under "Development rules" (decided 2026-12-09).

## Glossary

| Term | Meaning |
|---|---|
| Taxi-be | Shared minibus on a fixed city line ("big taxi"). |
| Taxi-brousse | Long-distance bush taxi between cities. |
| Receveur | Conductor: calls destinations, packs passengers, collects fares. |
| Kaoperativa | Cooperative that operates taxi-be lines. |
| Versement | Fixed daily sum the crew owes the bus owner. |
| Arrêt | Bus stop. |
| Mena / Manga | Red / blue: colors that distinguish variants of the same line number. |
| Line family / variant | A family groups routes sharing a designation (147, E); each variant is one specific route (e.g. 147 D Mena). |
| Membership | Paid tier unlocking content on top of the free game. |
| Trano gasy | Traditional red-brick highland house. |
| Tana | Short name for Antananarivo. |
| Floating origin | Keeping the 3D world centered on the player to avoid precision errors over large distances. |
| Lightmap | Texture holding pre-computed (baked) lighting. |

## References

- Google Map Tiles API policies: https://developers.google.com/maps/documentation/tile/policies
- Google Photorealistic 3D Tiles FAQ: https://mapsplatform.google.com/resources/blog/commonly-asked-questions-about-our-recently-launched-photorealistic-3d-tiles/
- Open Buildings dataset: https://blog.google/products-and-platforms/products/maps/google-open-buildings-dataset/
- Open Buildings 2.5D Temporal: https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1
