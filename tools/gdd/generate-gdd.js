// Generates docs/MMO-Taxibe-GDD.docx (the Game Design Document).
// Source of truth is docs/design-notes.md: update the notes first, then mirror the change here.
// Usage (from the repo root): corepack pnpm gdd   (optional: -- <output.docx>)

const fs = require('fs');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ShadingType,
  LevelFormat,
  AlignmentType,
  TableOfContents,
  PageBreak,
  Footer,
  PageNumber,
  BorderStyle,
} = require('docx');

const path = require('path');
const out = process.argv[2] || path.join(__dirname, '..', '..', 'docs', 'MMO-Taxibe-GDD.docx');
const FONT = 'Arial';
const ACCENT = '1F4E79';

// Inline markup: **bold** and *italic*
function runs(text) {
  const parts = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0,
    m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(new TextRun(text.slice(last, m.index)));
    const t = m[0];
    if (t.startsWith('**')) parts.push(new TextRun({ text: t.slice(2, -2), bold: true }));
    else parts.push(new TextRun({ text: t.slice(1, -1), italics: true }));
    last = m.index + t.length;
  }
  if (last < text.length) parts.push(new TextRun(text.slice(last)));
  return parts;
}
const p = (t) => new Paragraph({ children: runs(t), spacing: { after: 120 } });
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const h3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const b = (t, level = 0) =>
  new Paragraph({
    numbering: { reference: 'bullets', level },
    children: runs(t),
    spacing: { after: 60 },
  });
const n = (t, ref = 'num') =>
  new Paragraph({
    numbering: { reference: ref, level: 0 },
    children: runs(t),
    spacing: { after: 60 },
  });
const bl = (arr) => arr.map((x) => (Array.isArray(x) ? b(x[0], 1) : b(x)));
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
const borders = { top: border, bottom: border, left: border, right: border };
function table(widths, rows) {
  const total = widths.reduce((a, c) => a + c, 0);
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map(
      (r, i) =>
        new TableRow({
          tableHeader: i === 0,
          children: r.map(
            (c, j) =>
              new TableCell({
                width: { size: widths[j], type: WidthType.DXA },
                borders,
                margins: { top: 60, bottom: 60, left: 100, right: 100 },
                shading:
                  i === 0
                    ? { type: ShadingType.CLEAR, fill: ACCENT, color: 'auto' }
                    : i % 2 === 0
                      ? { type: ShadingType.CLEAR, fill: 'EEF3F8', color: 'auto' }
                      : undefined,
                children: [
                  new Paragraph({
                    children:
                      i === 0 ? [new TextRun({ text: c, bold: true, color: 'FFFFFF' })] : runs(c),
                  }),
                ],
              }),
          ),
        }),
    ),
  });
}
const gap = () => new Paragraph({ children: [], spacing: { after: 120 } });

const W = 9026; // A4 width minus 1" margins (11906 - 2*1440)

const content = [
  // ---------- Title page ----------
  new Paragraph({
    spacing: { before: 3000 },
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'MMO Taxi-be', bold: true, size: 64, color: ACCENT })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
    children: [new TextRun({ text: 'Game Design Document', size: 36 })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({
        text: 'A massively multiplayer game about the shared minibuses of Antananarivo, Madagascar',
        italics: true,
        size: 24,
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 1200 },
    children: [new TextRun({ text: 'Version 0.18 (draft)  ·  11 December 2026', size: 22 })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({
        text: 'Based on the first design discussion. Items marked "Open" are not decided yet.',
        size: 20,
        color: '666666',
      }),
    ],
  }),
  pageBreak(),

  // ---------- TOC ----------
  new Paragraph({
    children: [new TextRun({ text: 'Contents', bold: true, size: 32, font: FONT })],
    spacing: { after: 200 },
  }),
  new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),
  pageBreak(),

  // ---------- 1 ----------
  h1('1. Overview'),
  h2('1.1 High concept'),
  p(
    'MMO Taxi-be is an online multiplayer game in which many players, mostly Malagasy, work the taxi-be lines of Antananarivo (Tana) at the same time. Players join a cooperative, are assigned a numbered line, and either drive the bus or work as the *receveur* who calls destinations, packs passengers in and collects fares. The game copies the real system closely, so Malagasy players recognize it immediately.',
  ),
  h2('1.2 What a taxi-be is'),
  p(
    'A taxi-be ("big taxi" in Malagasy) is the shared minibus that is Madagascar\'s main public transport, especially in Antananarivo.',
  ),
  ...bl([
    '**Fixed numbered lines:** each bus runs a set route, and private cooperatives (*kaoperativa*) operate the lines.',
    '**Two-person crew:** the driver drives; the *receveur* hangs out of the side door, shouts the destinations, packs passengers in and collects a flat fare.',
    '**Flexible stops:** people flag the bus down anywhere along the route and get off wherever they ask.',
    "**Old, crowded vehicles:** often aging Mercedes Sprinters and older Renault or Peugeot vans, full past capacity and stuck in Tana's traffic jams.",
    '**Not the taxi-brousse:** that is the long-distance bush taxi between cities (a planned later expansion, see section 8).',
  ]),
  h2('1.3 Target audience'),
  ...bl([
    'Mainly Malagasy players.',
    'Most play on mobile, often low-end Android phones with little storage.',
    'Mobile data is expensive and connections are unstable.',
    'Few own a PC, but the game must also run on PC.',
    '**Languages:** French and Malagasy, every text in both. **French is the default** until the player picks a language.',
  ]),
  h2('1.4 Design pillars'),
  ...bl([
    '**Authentic:** cooperatives, line numbers, crews and economics that match real life in Tana.',
    '**Social:** cooperatives act as guilds; the driver and receveur depend on each other.',
    '**Accessible:** opens from a link in any browser, no install, small download, tolerant of bad networks.',
    '**Beautiful but light:** semi-realistic visuals and warm lighting that still run on cheap phones.',
    '**Built to grow:** Tana first, but the architecture is ready for the whole country from day one.',
  ]),
  h2('1.5 Scope'),
  table(
    [2600, W - 2600],
    [
      ['Phase', 'Scope'],
      ['Launch', 'The city of Antananarivo only.'],
      [
        'Later',
        'Other cities (e.g. Toamasina, Fianarantsoa) as their own zones, linked by intercity routes and the taxi-brousse.',
      ],
    ],
  ),

  // ---------- 2 ----------
  pageBreak(),
  h1('2. Core gameplay'),
  h2('2.1 Player onboarding'),
  n('The player creates an account.', 'onb'),
  n('The player chooses a cooperative to join (any one they like).', 'onb'),
  n(
    'The cooperative assigns the player a line (e.g. 147 D Mena) from its own list of lines.',
    'onb',
  ),
  n('The player chooses a role: **driver** or **receveur**.', 'onb'),
  h2('2.2 Cooperatives'),
  ...bl([
    'Cooperatives are the main social group of the game, working like guilds.',
    'Each cooperative owns a set list of taxi-be lines and their variants.',
    'Cooperatives compete with one another for passengers and territory.',
    'Long-term goal for players: found their own cooperative (see section 4).',
    '**Cooperative house:** a guild house in the city. Players start parked there and drive freely (free roam, no route shown). Stopping at its door opens it: join a cooperative, then take one of its **missions** (a number of loops on one of its lines, with a text from the cooperative). The mission text shows on screen, an arrow leads to the terminus, and each loop counts until the mission is done.',
  ]),
  h2('2.3 Lines and routes'),
  p(
    'Each line defines one fixed route through the city: every Red 147 follows the same path. Real Tana lines are identified by much more than a number, so the game must be flexible here.',
  ),
  h3('How real lines are identified'),
  ...bl([
    '**Designation:** a number (147, 135) or a letter (Ligne E). Always stored as text, never as a number.',
    '**Suffix:** 147 and 147 D are different routes.',
    '**Color:** 147 Mena (red) and 147 Manga (blue) are different routes. Colors combine with suffixes: Red 147 D, Blue 147 D…',
    '**Branch symbol:** Line E has branches marked by glyphs; the epsilon-shaped ε branch runs a different route than the capital E.',
  ]),
  h3('Data model: line families and variants'),
  ...bl([
    'A **line family** (e.g. "147", "E") groups several **line variants**.',
    'Each variant is one route with its own stable ID, stops (*arrêts*), terminus at each end, cooperative, fare and bus cap.',
    'The game, server and route editor always identify a route by the variant ID, never by its number.',
  ]),
  h3('Extensible variant marks'),
  p(
    'Suffix, color and branch symbol are not hard-coded. They are **mark types** defined in a data registry, so new kinds of variants can be added later without changing code or migrating data.',
  ),
  table(
    [2600, W - 2600],
    [
      ['Part', 'Description'],
      [
        'Mark type registry',
        'Each entry: key (suffix, color, branch…), labels in Malagasy and French, kind (text, choice from a list, or symbol), allowed values for choices (e.g. mena, manga, each with a display color), optional icon, position in the display name.',
      ],
      [
        'Variant data',
        'A required designation plus a list of optional marks as {type, value} pairs. Example: 147 + {suffix: D} + {color: mena} gives "147 D Mena".',
      ],
      [
        'Adding a new kind',
        'Add one registry entry (e.g. an express or night-service mark). Existing variants stay valid since every mark is optional.',
      ],
      [
        'Generated from the registry',
        'Route editor form fields, display names, bus signboards and liveries, filters and search.',
      ],
      [
        'Unknown marks',
        'Kept and shown as plain text, never dropped (e.g. data from a newer version).',
      ],
      [
        'Where the data lives',
        'One JSON file per line family plus the registry, checked against schemas in CI. Mark labels are translated (Malagasy and French); stop names are place names and are not.',
      ],
    ],
  ),
  gap(),
  ...bl([
    'Routes are authored in the route editor (section 9) and exported as GeoJSON, which both the game client and server read.',
    'Passengers can also flag the bus down between stops, as in real life.',
  ]),
  h2('2.4 Roles'),
  h3('Driver'),
  ...bl([
    "Drives the bus along the line's route with arcade-style handling (tuned for touch controls).",
    "Deals with Tana's traffic, hills, jams and narrow streets.",
    'Decides when to stop for waiting passengers and races rival buses to the next group of passengers.',
  ]),
  h3('Receveur'),
  p('Driving sounds more fun on paper, so the receveur needs a real skill game of its own:'),
  ...bl([
    '**Calling destinations** to attract passengers at the roadside.',
    '**Choosing passengers:** deciding who to take on, by destination and fare.',
    '**Packing seats:** fitting as many passengers as possible into the bus.',
    '**Collecting each fare by hand** and **giving correct change**. Fares are never collected automatically: a passenger the receveur forgets rides for free.',
  ]),
  p(
    'The receveur plays in the 3D world, not in a menu. Like the driver, they have a camera outside the bus and a **first-person** view. In first person they walk freely inside the bus while it drives, and can step out through a door when the bus is stopped, and back in at the door, even while it pulls away. A receveur left behind by the bus, or wandering off, is put back aboard after a few seconds. To collect a fare they point at a passenger, who gets an outline, and click; on phones they tap the passenger. The server checks that the receveur is close enough and the passenger has not paid. Calling, choosing, packing and giving change come in later phases.',
  ),
  p(
    '**Bus interiors are data:** each vehicle type has a walkable floor, doors, and seat and standing spots, made with the bus interior editor. Their number is the capacity: the server boards riders up to it. Riders take a spot when they board and are drawn there for every player, seen through the windows. Until interior art exists, each cabin is drawn from the same data: a seat at each seat place and the walkable floor. Until character models exist, passengers are simple low-poly people whose clothes and skin come from their id, with a gentle idle sway; only the receveur sees a marker over riders who have not paid.',
  ),
  h2('2.5 Crew pairing'),
  ...bl([
    'Two players can share one bus, one as driver and one as receveur. Co-op pairing could be the heart of the game.',
    'Pairing should not be forced. An AI could fill the missing role for solo players (later phase).',
    '**First version:** players pick Driver or Receveur when they start. A driver gets their own bus; a receveur picks a bus that has no receveur and starts inside it.',
    'A bus without a receveur collects fares automatically, so solo drivers can play.',
    'The receveur is built as a separate module: if it turns out not to be fun, it can be removed, leaving a game with drivers only.',
    'Money is counted per bus: fuel and the versement are paid once per bus, and the rest is split equally between the crew.',
  ]),
  h2('2.6 Competition'),
  ...bl([
    'Buses on the same line race each other for passengers, as they do in real life.',
    'Rivalry exists both **inside** a cooperative (same line, different crews) and **between** cooperatives.',
    "The route editor's overlap view shows where lines compete for the same passengers.",
  ]),
  h2('2.7 Line capacity (Open)'),
  p(
    'If hundreds of players all pick line 147, the route turns into a traffic jam of players. Options under consideration:',
  ),
  ...bl([
    'A cap on the number of buses per line (set per line in the route editor).',
    'Spreading new players across lines based on how full each line is.',
  ]),
  h2('2.8 Passengers'),
  ...bl([
    'NPC passengers spawn along routes, wait at stops or flag the bus down anywhere.',
    'Where and when they appear varies by time of day (to be tuned with the passenger heatmap tool).',
    "Each passenger has a destination and pays the line's flat fare.",
  ]),

  h2('2.9 MVP: first playable version'),
  ...bl([
    '**A closed circuit**, not the real city yet: one loop of road with a few stops.',
    '**Both roles:** driver and receveur, including manual fare collection.',
    '**Basic economy:** fares, the daily versement, fuel.',
    '**About 20 players** at once on one server.',
    '**Functional passenger NPCs:** they wait, board, pay and get off at their destination.',
  ]),
  h3('Passenger NPCs'),
  ...bl([
    '**Appearing:** at a steady rate per line variant, with a cap on how many wait. Most wait at a stop, the rest flag the bus down anywhere on the route. Each has a destination further along the route. Demand by time and area comes later (Phase 4).',
    '**Boarding:** a bus of their line must stop next to them, with room, for a moment. The receveur will be able to accept or refuse them (Crews).',
    '**Getting off:** near their destination they ask to stop and get off when the bus stops; if the driver drives on, they get off at the next stop.',
    '**Fares:** everyone boards unpaid; the receveur collects by hand. The server tracks paid and unpaid riders separately.',
    'A passenger who waits too long leaves. Until real buses run on the server, every player counts as a bus of test line 0 Mena with 18 seats.',
  ]),
  p(
    'The real city, more lines and the systems below come after the MVP. The full task list is kept in docs/roadmap.md.',
  ),
  h2('2.10 Time and the day cycle'),
  ...bl([
    '**One game day lasts 1 real hour**, the same for everyone in a world.',
    "Taxi-be don't run at night, so the night is a **short end-of-day phase**, not idle time: **50 minutes of service** (roughly 05:00 to 21:00 game time, with dusk and headlights at the end), then **10 minutes of night**. All durations are config values (section 2.16).",
    '**At night:** buses return to the terminus or garage, the versement is settled, players repair and upgrade at shops, customize their bus, manage their cooperative and chat. Players who join at night start in the garage.',
    'When night starts, a bus on a run finishes it: passengers on board are dropped off, but no new ones board.',
    'The versement is only due for days a player actually worked, never while offline.',
    '**First version (built):** at night, waiting passengers go home and the day is settled: the fuel bought at the station that day, and the versement if the player earned at least one fare. Until the receveur arrives, passengers pay the fare as they board.',
  ]),
  h2('2.11 Fare collection and disconnects'),
  p(
    "The server tracks which passengers have paid and which haven't. What happens when a player closes the app or loses signal mid-run depends on the rest of the crew:",
  ),
  table(
    [3000, W - 3000],
    [
      ['Situation', 'What happens'],
      [
        'Partner still connected',
        'An **AI takes over the disconnected role** right away. The player gets their role back **whenever they reconnect, as long as the run is still going** (no time limit). No refunds needed.',
      ],
      [
        'Nobody in the crew connected',
        "The server pulls the bus over and a **1-minute grace period** (config value) starts. If a crew member reconnects within it, the run continues. If not, the bus is **emptied**: passengers who paid are **refunded** from the crew's earnings, unpaid ones leave without paying, and the bus is parked.",
      ],
    ],
  ),
  gap(),
  p(
    'Fines and penalties are tied to the account, so closing the app never avoids them. Until the AI crew member exists (after the MVP), every disconnect uses the pull-over-and-refund path.',
  ),
  h2('2.12 Accidents, police, fines and bribes'),
  ...bl([
    '**Collisions are real, with penalties**, both between players and with NPC vehicles.',
    "**Fault is based on traffic law** (simplified for the game). The server keeps a short rolling record of every vehicle's last few seconds (position, lane, speed, signals, lights) and checks it after a crash: speeding before impact, being out of place (wrong lane, wrong way, sidewalk), red lights, failing to give way, hitting from behind. Fault can be shared as a percentage, and fines follow the split.",
    '**NPC driver profiles:** each NPC vehicle has a hidden profile (careful, normal, reckless) that sets how often it speeds, cuts lanes or runs red lights, so traffic feels like Tana. The profile **only drives behavior**: fault is always judged from the record, never from the profile.',
    'Players have no profile; their record is their actual behavior. Option for later: a police record that makes cops stricter with repeat offenders.',
    '**Road signs and offenses (built):** traffic lights, stop signs and 50 km/h limit signs. Speeding, running a red light, not stopping at a stop sign and driving on the left are judged by the server and fined at once (1,500 to 3,000 Ar), paid by the bus and shared by the crew at night. The screen shows the limit, the next sign with its distance, and each offense. Offline there is no fine.',
    '**Police:** NPC cops patrol and man checkpoints. A cop who witnesses an accident or offense (crash, speeding, overloading, stopping where forbidden) stops the bus and **fines** the responsible crew.',
    "**Bribes:** the crew can try to bribe the cop. It **doesn't always work** and depends on the cop's hidden personality and the amount offered. Cops are fairly inclined to accept: about **76% on average** (defaults in section 2.16). A refused bribe costs more than the fine.",
    'Crashes also damage the bus, which costs repairs (section 3.6).',
    'Tone: authentic to daily life in Tana, treated lightly, never glorified.',
  ]),
  h2('2.13 City life: traffic and weather'),
  ...bl([
    '**NPC traffic:** cars and motorbikes, plus pedestrians around stops and markets. Traffic jams are part of the gameplay.',
    '**Patrolling police** (section 2.12).',
    "**Weather:** rain, fog, wind and thunderstorms. **No snow**: Madagascar has none. Rain makes roads slippery and can flood low-lying streets; morning fog sits on Tana's hills.",
    '**Seasons:** rainy and dry seasons change how often each weather appears.',
    '**Day-night lighting** follows the day cycle.',
  ]),
  h2('2.14 Communication and moderation'),
  ...bl([
    '**Text chat:** world/local, crew and cooperative channels.',
    '**Quick phrases:** one-tap messages in Malagasy and French, light on data and usable while driving.',
    '**Proximity voice chat:** hear players near your bus. Opt-in, push-to-talk by default, low bitrate, easy to mute per player.',
    '**Moderation:** reporting, muting, blocking, a word filter and admin tools, with extra care because some players will be minors.',
  ]),
  h2('2.15 Sound'),
  ...bl([
    '**Procedurally generated sounds for now** (Web Audio synthesis): engines, horns, brakes, doors, rain, crowds.',
    '**Easy to replace:** the game plays sounds by ID (e.g. horn.default). A sound manifest (data file) maps each ID to a procedural generator or an audio file, so replacing a sound needs no code change.',
    'Custom recordings come later: horns, receveurs shouting destinations in Malagasy, music (licenses recorded in docs/credits.md).',
  ]),

  h2('2.16 Tunable values and config files'),
  p(
    '**No magic numbers:** every tunable number or setting lives in a schema-validated config file (one per domain: time, network, economy, police, traffic, weather…), never in code. Files in shared/config/client/ are bundled into the game client; files in shared/config/server/ never leave the server, so hidden values such as bribe odds stay secret. Validation runs in CI and at server startup. Changing a value means editing the file. Initial defaults, to tune in playtests:',
  ),
  table(
    [4200, 2600, W - 6800],
    [
      ['Value', 'Default', 'Domain'],
      ['Real duration of a game day', '60 min', 'time'],
      ['Service (day) phase', '50 min (05:00–21:00)', 'time'],
      ['Night phase', '10 min (21:00–05:00)', 'time'],
      ['Grace period before refunds (whole crew offline)', '1 min', 'network'],
      ['Players per room (MVP)', '20', 'network'],
      ['Server steps / state updates per second', '30 / 10', 'network'],
      ['Seat held for a dropped player', '60 s', 'network'],
      ['Player name length', '2–16 characters', 'network'],
      ['New passenger per line variant / waiting limit', 'every 4 s / 12', 'passengers'],
      ['Passengers waiting at a stop (others flag the bus down)', '60%', 'passengers'],
      ['Ride length', '300–2,200 m', 'passengers'],
      ['Passenger gives up waiting', '300 s', 'passengers'],
      ['Share of honest / normal / greedy cops', '10% / 70% / 20%', 'police'],
      ['Bribe acceptance: honest / normal / greedy', '20% / 80% / 90%', 'police'],
      ['Refused bribe penalty', 'fine × 1.5 (proposal)', 'police'],
      ['Share of careful / normal / reckless NPC drivers', 'to tune', 'traffic'],
    ],
  ),
  gap(),

  // ---------- 3 ----------
  h1('3. Economy and progression'),
  h2('3.1 The versement system'),
  p(
    'The game uses the real *versement* system: the crew owes the bus owner a fixed sum every day, and keeps whatever they earn above it. This creates daily pressure and a reason to hustle for every passenger.',
  ),
  h2('3.2 Progression loop'),
  n('Work a line as driver or receveur and pay the daily versement.', 'prog'),
  n('Save the surplus.', 'prog'),
  n('Buy your own bus (no more versement to an owner).', 'prog'),
  n('Start your own cooperative and run your own lines.', 'prog'),
  p(
    '**Skills (Training Center):** 72 skills, 24 per role (driver, receveur) and 24 for the cooperative, with three levels each (Trained, Experienced, Mastered) along family paths. Only a few are active at once (4 driver, 4 receveur, 2 cooperative). Effects are small and capped (information, efficiency, recovery, comfort, coordination), never top speed. Credits buy training, challenges unlock it and XP builds mastery. First version: a free test button per level. The Training Center draws each role as a skill tree from bottom to top.',
  ),
  h2('3.3 Economic values to tune (Open)'),
  ...bl([
    'Fares per line',
    'Fuel prices',
    'Versement amounts',
    'Bus prices and running costs',
    'Player earnings and balance',
  ]),
  p('These will be tracked in the economy dashboard (section 9.9).'),
  p(
    '**First values (to tune):** fare 600 Ar on the test line, versement 10,000 Ar per worked day, diesel 5,200 Ar per liter at 12 liters per 100 km. A made-up day of about 100 fares and 25 km ends at about +36,000 Ar.',
  ),
  h2('3.4 Business model: free-to-play + membership'),
  p(
    'Like RuneScape: the game is free to play with limits, and a cheap **membership** unlocks the rest. Free players and members share the **same world** (no separate servers), so the city stays crowded and free players see what membership offers.',
  ),
  h3('Proposed split (to tune)'),
  table(
    [2000, 3500, W - 5500],
    [
      ['', 'Free', 'Member'],
      ['Roles', 'Driver and receveur', 'Same'],
      ['Cooperatives', 'Join one', 'Join, and found your own'],
      ['Lines', 'A few starter lines per cooperative', 'All lines and variants'],
      ['Progression', 'Earn money, pay the versement', 'Buy and own buses, run a fleet'],
      ['City', 'Core neighborhoods', 'Whole city; later other cities and the taxi-brousse'],
      [
        'Cosmetics',
        'Basic earnable items; can buy from the store',
        'Members-only earnable items too',
      ],
    ],
  ),
  gap(),
  h3('Rules'),
  ...bl([
    'The free tier must be a real game, not a demo, so word of mouth works.',
    "Membership unlocks **content and progression**, never raw power: a member's bus on the same line is not faster and does not earn more per passenger.",
    '**Open:** a RuneScape-style "bond" (membership bought with in-game money, after another player paid real money for it). It lets dedicated free players earn membership, but it effectively sells in-game money for real money.',
  ]),
  h3('Membership pricing and payment'),
  ...bl([
    'About **4,000–5,000 Ar per month** (roughly 1 USD).',
    '**Mobile money first** (MVola, Orange Money, Airtel Money), since few players have bank cards. Card and Google Play as secondary options.',
    'Selling on the web avoids store fees; an Android app sold through the Play Store must use Google Play billing for digital goods.',
    '**Short passes:** daily and weekly passes next to the monthly one, matching how players already buy phone data in small bundles.',
  ]),
  h2('3.5 Cosmetic microtransactions'),
  ...bl([
    'Cosmetics only, **never pay-to-win**: nothing that makes a bus faster, earns more or wins passengers.',
    'Fits real taxi-be culture, where crews personalize their buses: paint jobs and liveries, names and slogans painted on the bus, stickers and decals, horns (including musical horns), interior music, curtains, seat covers, dashboard decorations, lights, receveur outfits, cooperative-wide liveries.',
    'Items sold directly at a visible price. **No loot boxes** or random paid rewards.',
    'Some cosmetics are earnable in-game, so non-paying players have goals too.',
    "Keep the store modest so members don't feel they are paying twice.",
  ]),

  h2('3.6 Bus upkeep, shops and upgrades'),
  ...bl([
    '**Fuel:** buses use fuel and refuel at stations; a major running cost.',
    '**Wear and breakdowns:** parts wear with use; worn parts make breakdowns (stalling, flat tire, overheating) more likely, costing time and passengers.',
    '**Vehicle condition (built):** fuel, tyre wear, brake wear and engine heat change the driving, with warning lights beside the dashboard. A fuel station in the city fills the tank, paid by the bus and shared by the crew at night; the garage repairs tyres, brakes and the engine for a price that follows the damage, paid by the player. Free offline.',
    '**Damage and repairs:** crashes damage the bus; repairs cost money.',
    '**Shops:** garages and parts shops sell **replacement parts** and **upgrades**, for in-game money only.',
    '**Fair upgrades:** mainly reliability, fuel efficiency, comfort and capacity, with a capped effect on speed. Never sold for real money.',
    '**Parts shop, first version:** the garage sells 14 parts (engine, brakes, tyres, gearbox, weight, aero), each with levels bought in order (Street, Pro, Ultra for the van), that change real driving values, with the numbers shown before and after. Bigger parts need smaller ones first; some exclude each other. No nitrous. Level names, number of levels, parts and prices come from one data file per car, so a new car needs no code. A bus with every part at its highest level gains at most 35% top speed (150 to about 200 km/h for the van) and 35% on its 0 to 100 time.',
    '**The garage is a place to enter:** stopping in the circle at its door and pressing Enter (or tapping) loads its inside, with the bus on display and a full-screen shop for parts and skins.',
    '**The crew shares it:** online, everyone sees each bus in the skin its driver chose, and while the driver is in the garage the receveur sees it too, with the bus, but only the driver buys.',
    '**Speed road:** a red circle in the test city leads to a straight road 4 km long, to try how fast a tuned bus goes. The camera view widens a little with speed and shakes very slightly when really fast (off with reduced motion).',
    '**Who pays:** owners pay upkeep. A crew renting a bus pays for fuel and the damage they cause; the owner handles normal wear.',
    "These are the economy's **money sinks**, keeping in-game money from inflating.",
  ]),
  h2('3.7 Legal, names and payments'),
  ...bl([
    '**Fictional cooperatives:** no real cooperative names or logos.',
    '**Fictional vehicles:** similar-looking to real taxi-be models so players recognize them, but no brand names, logos, badges or copied grilles and body shapes.',
    "**Payments:** mobile money integration usually needs a merchant account and a registered company. Plan for company registration, taxes, terms of service, a privacy policy and compliance with Madagascar's personal data protection law.",
  ]),

  // ---------- 4 ----------
  h1('4. Open design questions'),
  table(
    [2600, W - 2600],
    [
      ['Topic', 'Question'],
      [
        'Pairing',
        'Can two players share one bus? Does an AI fill the missing role for solo players?',
      ],
      ['Role balance', 'How do we make the receveur as engaging as the driver?'],
      ['Line capacity', 'Cap buses per line, or spread players across lines?'],
      ['Competition', 'How do we balance rivalry within and between cooperatives?'],
      ['Economy', 'Exact versement, fares, fuel, bus prices; rules for founding a cooperative.'],
      [
        'Free vs member',
        'Exact split of lines, neighborhoods and features between the free tier and membership.',
      ],
      ['Bonds', 'Allow membership to be bought with in-game money (RuneScape-style bonds)?'],
      ['Hosting', 'Final host, chosen after ping measurements (section 5.5).'],
      [
        'Tuning',
        'Exact fault rules and thresholds, upgrade effects, and all defaults in section 2.16, through playtesting.',
      ],
    ],
  ),

  // ---------- 5 ----------
  pageBreak(),
  h1('5. Platform and technology'),
  h2('5.1 Platform'),
  ...bl([
    '**Web-first:** runs in PC and mobile browsers. Players open a link; nothing to install.',
    'One codebase for mobile and desktop.',
    'Later: wrap as an Android app with **Capacitor** for the Play Store.',
  ]),
  h2('5.2 Engine choice'),
  p(
    'Three.js was chosen. It is a rendering library rather than a full engine, but most of the heavy work (city generation, building assembly, light baking, compression) runs beforehand in scripts and Blender. Three.js only displays the finished result. It is also all code, which suits a project that is vibe coded with Claude.',
  ),
  table(
    [2000, W - 2000],
    [
      ['Option', 'Verdict'],
      [
        'Three.js',
        '**Chosen.** Web-first, light, largest community, easiest to vibe code. No visual editor: Blender plus custom web tools fill that gap.',
      ],
      [
        'Unity',
        'Strong tools and native Android, but heavy web builds and editor-based work. **Fallback** if native performance becomes critical; the data pipeline and art would carry over.',
      ],
      ['Unreal', 'Too heavy for low-end phones.'],
      ['Godot', 'Free and capable, but heavy web export on mobile browsers.'],
      [
        'Babylon.js',
        'Valid alternative with more built in; Three.js has a larger community and more examples.',
      ],
    ],
  ),
  gap(),
  h2('5.3 Technology stack'),
  table(
    [2800, W - 2800],
    [
      ['Layer', 'Choice'],
      ['Language', 'TypeScript everywhere (client, server, tools), with shared types'],
      ['Repo layout', 'One repo: shared/ (types, schemas, game rules), client/, server/, tools/'],
      ['Code quality', 'ESLint + Prettier; automated tests per module'],
      [
        'Schemas',
        'Zod, on the server, at build time and in tools; the client imports schema types only',
      ],
      ['Package manager', 'pnpm workspaces (through Node Corepack)'],
      ['Client build', 'Vite'],
      ['Tests', 'Vitest, for every package'],
      [
        'TypeScript',
        '6.0.x (7 once typescript-eslint supports it); the server runs TypeScript directly on Node 24',
      ],
      [
        'CI',
        'GitHub Actions: lint, formatting, type check, tests, client build, dependency audit; Docker build and start test; Dependabot',
      ],
      ['Rendering', 'Three.js (WebGPU renderer with WebGL fallback)'],
      ['Physics / driving', 'Rapier (arcade-style driving)'],
      ['City generation', 'Node.js scripts (OSM, Open Buildings, Copernicus DEM)'],
      ['Art and light baking', 'Blender (BlenderGIS as a helper)'],
      ['Asset compression', 'glTF + glTF-Transform (KTX2 textures, meshopt/Draco geometry)'],
      ['Multiplayer', 'Colyseus on Node.js, authoritative server'],
      ['UI', 'HTML/CSS overlays, touch controls'],
      ['Android app', 'Capacitor (later)'],
      ['Database', 'PostgreSQL + Drizzle; Redis when scaling (section 5.10)'],
      ['Internal tools', 'Web app with MapLibre GL / Leaflet + OSM'],
    ],
  ),
  gap(),
  h2('5.4 Server architecture'),
  ...bl([
    'Node.js + Colyseus. The server is **authoritative**, so game state cannot be cheated from the client.',
    'One room or cluster per city area or region.',
    'Regional servers, one per city/region, rather than one giant world. This matches reality: each city has its own lines and cooperatives.',
  ]),
  h2('5.5 Server hosting'),
  p(
    'Hosting the servers in Madagascar could lower latency. The agreed approach is to measure before committing to a host.',
  ),
  table(
    [W / 2, W / 2],
    [
      ['For local hosting', 'Risks'],
      ['Lower ping for players in Tana', 'Power cuts (needs a UPS and generator)'],
      ['Possibly lower cost', 'A single internet uplink; limited upload bandwidth'],
      ['Local control', 'Static IP, DDoS protection, hardware failure, on-call staff'],
      [
        '',
        'Traffic between Telma, Orange and Airtel may be routed abroad and back, cancelling the benefit for players on another network',
      ],
    ],
  ),
  gap(),
  p(
    'Latency matters less than it seems: with client prediction, an arcade driving game plays fine at moderate ping. Reliability hurts more than distance.',
  ),
  h3('Agreed plan'),
  n('Keep the server code host-independent (Colyseus runs anywhere).', 'host'),
  n('Use a home or office server for development and closed tests.', 'host'),
  n(
    'Before launch, measure real ping from phones on each operator to a local data center (colocation) and to the nearest cloud regions (e.g. South Africa, Europe).',
    'host',
  ),
  n(
    'Pick the winner for game rooms. Keep database backups off-site either way, and serve static game files from a CDN.',
    'host',
  ),
  p(
    "**Team test host (until then):** Render's free plan. The game server runs in a Docker container in Frankfurt and the game pages are a static site on Render's CDN. GitHub deploys both automatically once the automated checks pass on main. The free server sleeps after 15 minutes without players (about a minute to wake up) and suits a few testers, not real players.",
  ),
  h2('5.6 Network constraints'),
  ...bl([
    '**Lag tolerance:** client-side prediction.',
    '**Smooth reconnection:** a driver who loses signal must not wreck the bus.',
    '**Lean traffic:** minimize bandwidth because mobile data is expensive.',
    '**Small initial download:** under 20–30 MB. Optional HD packs for players on good connections.',
  ]),

  h2('5.7 Accounts and login'),
  ...bl([
    'Login with **phone number + SMS code**, **Google** or **Facebook**; several methods can be linked to one account.',
    'Account recovery through any linked method.',
    'One account per person; detect obvious multi-accounting.',
  ]),
  h2('5.8 Caching and updates'),
  ...bl([
    "Game files are cached in the browser (service worker / PWA), so returning players don't download them again.",
    'Updates download only what changed (versioned, content-hashed files).',
  ]),
  h2('5.9 Analytics and crash reports'),
  ...bl([
    'From day one: errors and crashes, performance (FPS, load times) per device, session length, where players drop off.',
    'Light on data (batched, small payloads) and privacy-friendly: only the data needed, explained in the privacy policy.',
  ]),

  h2('5.10 Server architecture and database'),
  h3('Language'),
  ...bl([
    '**TypeScript on Node.js**, the same as the client: shared types, config, line data and game rules run unchanged on both sides.',
    'Rapier physics has a WebAssembly build (with a deterministic version), so server driving and client prediction share code.',
    'Node handles rooms of 20–100 players well; any part that becomes too slow can be rewritten in Rust compiled to WebAssembly.',
  ]),
  h3('Architecture'),
  p(
    'Start as **one modular server process** built from the roadmap modules, and split into services when the player count needs it. Everything runs in **Docker containers**, so the same setup works on a local server or in the cloud.',
  ),
  table(
    [3000, W - 3000],
    [
      ['Service', 'Job'],
      [
        'Game servers (Colyseus rooms)',
        'Live simulation, one room per city area. In memory, authoritative, 30 steps per second (config). Clients send inputs; the server sends only what changed, 10 times per second.',
      ],
      [
        'API server (HTTP)',
        'Login, accounts, profiles, store, payment notifications. No game state, scales easily.',
      ],
      ['Background jobs', 'Payment checks, daily economy tasks, analytics.'],
      [
        'Voice server',
        'Proximity voice chat on a separate self-hostable voice server (e.g. LiveKit).',
      ],
      ['CDN', 'Game files.'],
    ],
  ),
  gap(),
  h3('Networking'),
  ...bl([
    '**Colyseus 0.18**, minimal packages, pinned (below 1.0, minor versions can break the protocol). Adds about 75 KB gzipped to the game.',
    '**One origin:** the game reaches the server under `/net` on its own site. The HTTPS reverse proxy forwards it, so the page always talks WSS and the game server is never exposed directly.',
    '**Authoritative fixed step:** one two-byte input per step (throttle, steering), clamped by the server, which applies one per step.',
    '**Prediction:** the own bus moves at once and is corrected smoothly from the server; other players are drawn 150 ms in the past, interpolated, with their name above the roof.',
    '**Reconnection:** a dropped player keeps the seat 60 s and the client retries on its own; crew rules on top come from Crews.',
    '**Limits:** more than 120 messages per second or a message over 4 KB disconnects the client. Test login with a checked name until accounts exist.',
    '**World features:** modules that live inside the world room (passengers, later traffic and weather) add their own synced state and per-step logic without editing Networking.',
    '**Open question:** a full room opens another copy of itself (like a second channel); decide whether to keep that, refuse players or queue them.',
  ]),
  h3('Database'),
  ...bl([
    '**PostgreSQL** for everything permanent: accounts, cooperatives, buses, money, fines, purchases, cosmetics.',
    '**Drizzle** as the TypeScript database library, with migrations in the repo.',
    '**Redis** when there is more than one game server: presence, matchmaking, sessions, chat between rooms.',
    '**MVP:** state can stay in memory; PostgreSQL arrives with accounts (Phase 3), or earlier in Docker.',
  ]),
  h3('Money and persistence rules'),
  ...bl([
    '**Money is a ledger:** every change is a new row in an append-only transactions table; balances are computed from it, and rows are never edited.',
    '**Whole ariary (integers)**, never decimals.',
    '**Important events are written immediately** (payments, fines, purchases, ownership): a crash can lose a bus position, never money.',
  ]),
  h2('5.11 Security'),
  p(
    "No architecture is secure by itself. Everything on the player's device is visible and can be modified, so the game never relies on hiding code; it relies on these protections:",
  ),
  table(
    [2600, W - 2600],
    [
      ['Threat', 'Protection'],
      [
        'Client cheating',
        'The client only sends inputs; the server validates every input (speed, position, passenger on board, distances, actions per second) and rate-limits messages.',
      ],
      [
        'Login abuse',
        'Short-lived SMS codes with few attempts and lockouts; limits per number, IP and device against SMS pumping; Google/Facebook as a second method against SIM swap; re-login before sensitive actions; no stored passwords; hashed, expiring, revocable session tokens.',
      ],
      [
        'Payment fraud',
        'Items granted only after the server confirms the payment with the provider; signed notifications verified; each payment ID handled once; full traceability through the ledger.',
      ],
      [
        'Economy exploits and bots',
        'Ledger alerts (impossible earnings, money moving between linked accounts); admin tools to freeze and roll back.',
      ],
      [
        'DDoS and server attacks',
        'DDoS protection in front of the game and API servers; database, Redis and internal services never reachable from the internet; HTTPS/WSS everywhere.',
      ],
      [
        'Data theft and loss',
        'Parameterized queries only; least-privilege database users; encrypted, off-site, tested backups; minimal personal data.',
      ],
      [
        'Malicious text',
        'Chat and all player-written text validated, length-limited, filtered and shown as plain text only.',
      ],
      [
        'Admin access',
        'Two-factor login, VPN or allowed addresses only, log of every admin action.',
      ],
      ['Supply chain', 'Lockfile, automated vulnerability checks in CI, secrets never in git.'],
      [
        'Unknown gaps',
        'External security review or penetration test before the open beta; monitoring and alerts.',
      ],
    ],
  ),
  gap(),
  h2('5.12 Code architecture and scale'),
  p(
    'The world will hold hundreds of thousands of objects on low-end phones. Decision: no single data-oriented entity system (ECS, like Unity DOTS) for the whole game. Feature modules that talk through events stay the overall structure, with the game rules as code shared by the server and the client. Every module that handles large populations stores and processes them in a data-oriented way.',
  ),
  table(
    [2600, 2000, W - 4600],
    [
      ['Objects', 'How many', 'Answer'],
      [
        'Buildings and the city',
        '100,000+',
        'Static data, never updated one by one: merged or instanced meshes, levels of detail, loading in chunks',
      ],
      [
        'Passengers and pedestrians',
        'Thousands to tens of thousands',
        'Simulated one by one only near players; counts per stop elsewhere',
      ],
      [
        'NPC traffic',
        'Hundreds to thousands',
        'Packed arrays, a spatial grid, simpler simulation far away, instanced drawing',
      ],
      ['Players, crews, money', 'Up to a few hundred per area', 'Plain modules'],
    ],
  ),
  gap(),
  ...bl([
    '**Network:** each player only receives what is near them, and the city is split into areas with players handed over between servers.',
    '**Measure before choosing:** a benchmark on the reference phone (about 5,000 NPC cars, several storage methods, and how much the network can sync) decides how vehicles are stored before NPC traffic is built.',
  ]),

  // ---------- 6 ----------
  h1('6. Visuals and art direction'),
  h2('6.1 Target look'),
  p(
    'Semi-realistic and beautiful, with strong lighting and atmosphere, while keeping resource use low. The key is to **bake** the lighting rather than compute it live, as most good-looking mobile games do. A dusty Tana sunset over the hills is the mood to aim for.',
  ),
  h2('6.2 Lighting and materials'),
  ...bl([
    '**Baked lighting:** sunlight, shadows and ambient occlusion baked in Blender into lightmaps.',
    '**Light probes**, fog, a gradient sky and a warm golden-hour color grade for atmosphere.',
    '**PBR materials:** worn paint on buses, dusty roads, wet asphalt.',
    "**Real-time lights only where they count:** live sun shadows near the player's bus only; headlights at night.",
  ]),
  h2('6.3 Optimization techniques'),
  table(
    [3000, W - 3000],
    [
      ['Technique', 'Purpose'],
      [
        'InstancedMesh / BatchedMesh',
        'Draw thousands of houses, poles and trees in a few draw calls.',
      ],
      [
        'LOD + impostors',
        'Detailed models up close, simpler ones farther away, flat images for distant hills and buildings.',
      ],
      ['KTX2 textures', 'Stay compressed in GPU memory; cut RAM and download size.'],
      ['meshopt / Draco', 'Shrink 3D geometry.'],
      ['Texture atlases', 'Fewer textures and draw calls.'],
      [
        'Chunked streaming',
        'The city loads in tiles along the route; a phone never holds all of Tana.',
      ],
      [
        'Frustum + occlusion culling',
        'Skip what is off-screen or hidden behind hills and buildings.',
      ],
      [
        'Adaptive quality',
        'Resolution and effects drop automatically when frame rate falls; Low/Medium/High presets.',
      ],
      ['WebGPU', 'Stronger phones get a boost; WebGL fallback for the rest.'],
    ],
  ),
  gap(),
  p(
    '**Main trade-off:** textures, not models, drive download size and memory. Keep texture resolutions careful, use atlases, and ship high-quality textures as an optional download.',
  ),
  h2('6.4 Art production'),
  p(
    'These techniques depend on well-made 3D assets and baking in Blender, which vibe coding cannot fully do. Open: whether the team has a 3D modeler, or plans around free and low-cost asset packs.',
  ),

  // ---------- 7 ----------
  pageBreak(),
  h1('7. World building: Antananarivo'),
  h2('7.1 Approach'),
  p(
    'The world is **data-driven**: generated by scripts from open map data, not placed by hand. The data supplies the shape; the art supplies the look, since raw data alone looks flat up close.',
  ),
  h2('7.2 Data sources'),
  table(
    [2400, 3600, W - 6000],
    [
      ['Data', 'Source', 'Notes'],
      [
        'Building footprints',
        'OpenStreetMap + Google Open Buildings',
        'Open Buildings is openly licensed and covers Madagascar.',
      ],
      [
        'Building heights',
        'Open Buildings 2.5D Temporal',
        'About 4 m effective resolution, yearly 2016–2023. Approximate but good enough.',
      ],
      [
        'Terrain',
        'Copernicus DEM',
        "About 30 m resolution. Tana's hills, stairs and the Haute-Ville matter.",
      ],
      [
        'Roads and routes',
        'OpenStreetMap',
        'Street names; some taxi-be lines may already be mapped (check).',
      ],
      [
        'Street reference',
        'Mapillary + own photos',
        'Reference only unless the license allows direct use.',
      ],
    ],
  ),
  gap(),
  h2('7.3 Forbidden sources'),
  p(
    'Do **not** use the following as game content. Their terms forbid extraction, derived content and offline use:',
  ),
  ...bl(['Google Maps and Google Photorealistic 3D Tiles', 'Bing imagery', 'Esri imagery']),
  p(
    'They may be viewed on screen as reference only (e.g. BlenderGIS basemaps), never baked into shipped textures.',
  ),
  h2('7.4 Licensing'),
  ...bl([
    'OpenStreetMap data is under ODbL: attribution and share-alike on the data itself (does not affect game code).',
    'Check every dataset license before shipping.',
  ]),
  h2('7.5 Generation pipeline'),
  n(
    'Node.js scripts read OSM, Open Buildings and DEM data. **These scripts are the source of truth for the city.**',
    'pipe',
  ),
  n(
    'Footprints + heights + terrain become 3D blocks, dressed procedurally with Malagasy-style façades, roofs, balconies and colors.',
    'pipe',
  ),
  n(
    'Blender (with BlenderGIS as a helper) is used for landmarks, the modular kit and light baking.',
    'pipe',
  ),
  n('glTF-Transform compresses everything and exports it for Three.js.', 'pipe'),
  p(
    'Because generation is scripted, fixing one bug or changing one style regenerates the whole city (or later the country) with one command.',
  ),
  h2('7.6 Building appearance'),
  p(
    "No dataset describes what Tana's buildings look like, so the look is created with a modular kit, photos and selective scanning.",
  ),
  h3('Modular kit by Tana building style'),
  ...bl([
    'Red-brick highland houses (*trano gasy*) with wooden balconies, columns and steep roofs',
    'Colonial-era buildings around Analakely and the Haute-Ville',
    'Concrete blocks with shops on the ground floor',
    'Tin-roof houses in the low-lying neighborhoods',
    'Market stalls and the Analakely pavilions',
  ]),
  p(
    'Each style has a set of parts: walls, windows, doors, balconies, roofs, signs. A script assembles each building from its footprint and height, picks the style by neighborhood, and varies color, wear and details. A few dozen well-made parts can produce thousands of unique-looking buildings.',
  ),
  h3('Photos'),
  ...bl([
    'Own photos of façades, walls, rust and painted signs make the best textures and give the game its authentic feel.',
    'Mapillary street-level photos for reference (check license before any direct use).',
  ]),
  h3('Scans (landmarks and props only)'),
  ...bl([
    'Tools: RealityScan, Polycam, KIRI Engine (phone photogrammetry).',
    'Candidates: the Rova, the train station, the Analakely stairs, a real taxi-be, market props, Lake Anosy area.',
    'Raw scans are simplified and their detail baked into textures on lighter models for mobile.',
  ]),
  h2('7.7 BlenderGIS'),
  p('A useful side tool, not the main pipeline.'),
  table(
    [W / 2, W / 2],
    [
      ['Good for', 'Not suitable as main pipeline because'],
      [
        'Quick prototype of a neighborhood (OSM + terrain) to feel density and hills',
        'Manual and not repeatable',
      ],
      [
        'Accurate base for modeling landmark areas',
        'Uses OSM heights only (mostly missing in Tana)',
      ],
      [
        'Bringing terrain into Blender for baking',
        'Basemap imagery has license issues (reference only)',
      ],
      ['', 'Community add-on: check compatibility with our Blender version'],
    ],
  ),

  // ---------- 8 ----------
  h1('8. Scaling to the whole country'),
  h2('8.1 Built in from day one'),
  ...bl([
    '**Data-driven world:** adding a city is mostly importing new map data.',
    '**Procedural buildings** from the kit, with hand-made landmarks on top.',
    '**Tile-based chunk streaming:** a country is just more tiles.',
    '**Floating origin:** Madagascar is about 1,600 km long, and coordinates get jittery far from the origin. Cheap to add early, painful later.',
    '**Regional servers:** one per city or region.',
  ]),
  h2('8.2 Expansion model'),
  ...bl([
    'Each city is its own playable zone with its own lines and cooperatives.',
    'Cities are connected by intercity routes, which can be simplified compared with cities.',
    'The **taxi-brousse** becomes a second vehicle type and career path, e.g. a long drive down the RN7 to Fianarantsoa.',
  ]),
  h2('8.3 Real limits'),
  ...bl([
    'Content: making each city recognizable.',
    'Server costs as the player count grows.',
    'Download size.',
  ]),
  p('All of these grow step by step, so they are paid for as the game succeeds.'),

  // ---------- 9 ----------
  pageBreak(),
  h1('9. Tools'),
  p(
    'All tools live in one internal web app with a login (working name: **Taxi-be Studio**), so the team can edit from any computer. Its modules share a map component (MapLibre GL or Leaflet on OpenStreetMap) and a 3D preview component (Three.js, the same renderer as the game). Command-line scripts handle the build pipeline.',
  ),
  p(
    '**Principle:** every tool saves **data** (JSON / GeoJSON) into the repository or database, never finished art. Build scripts turn that data into game files.',
  ),
  table(
    [3000, W - 3000],
    [
      ['Tool', 'Purpose'],
      ['Line and route editor', 'Lines, variants and their routes and stops.'],
      ['Bus livery editor', 'Bus looks as layered recipes.'],
      ['City and building style editor', 'Neighborhood styles and per-building overrides.'],
      ['Texture library', 'Tagged catalog of the texture pool; photo-to-texture processing.'],
      ['Road network editor', 'Fix the road graph for driving, traffic and routing.'],
      ['City viewer', 'Inspect the generated city and its performance.'],
      ['Asset budget checker (CLI)', 'Compress assets and enforce mobile budgets.'],
      ['Load and network tester (CLI)', 'Bot players with bad connections against the server.'],
      [
        'Later tools',
        'Passenger heatmap, economy simulator, store catalog, admin panel, translations.',
      ],
    ],
  ),
  gap(),
  h2('9.1 Line and route editor (first tool)'),
  ...bl([
    '**Lines:** create line families and variants. Form fields are generated from the mark type registry (section 2.3), and the registry itself is editable here.',
    '**Drawing:** click points along the streets; the path snaps to the road graph the game uses. Moving a point redraws the route.',
    '**Stops:** place, drag and name stops (*arrêts*); mark the terminus at each end.',
    '**Line details:** cooperative, fare, bus cap.',
    '**Overlap view:** show several lines at once to see where they compete.',
    '**New routes and stops:** create them from scratch, not only edit or import, e.g. when ground checks find a line or stop missing from the data.',
    '**Import:** existing OSM bus routes, if Tana lines are mapped. Real routes still need checking on the ground.',
    '**Export:** GeoJSON, read by the game client and server.',
  ]),
  h2('9.2 Bus livery editor'),
  p(
    'Blender and image files do most of the work, but a small tool on top keeps the download small and the looks consistent.',
  ),
  ...bl([
    '**Blender:** one model per vehicle type (Mercedes Sprinter, Renault, Peugeot…), each with a clean UV layout and base textures (body, glass, wheels, interior, wear and dirt).',
    '**Liveries as layers**, not one painted texture per bus. The game combines the layers into one texture on the phone.',
  ]),
  table(
    [2600, W - 2600],
    [
      ['Layer (bottom to top)', 'Source'],
      ['1. Base paint', 'Vehicle model base textures'],
      ['2. Cooperative livery', 'Set per cooperative'],
      [
        '3. Line signboard and colors',
        'Generated automatically from line data (designation, Mena/Manga, symbol)',
      ],
      ['4. Decals and cosmetics', 'Store items and earned items'],
      ['5. Wear and dust', 'Per bus, varies over time'],
    ],
  ),
  gap(),
  ...bl([
    '**Why layers:** hundreds of line × cooperative × cosmetic combinations would each need a full texture if painted by hand.',
    '**The tool:** a 3D bus preview where you pick layers and place decals, saved as a small JSON recipe.',
    'The in-game customization screen reuses the same layer system, so this tool also defines store cosmetics.',
  ]),
  h2('9.3 City and building style editor'),
  p(
    "Goal: every building looks the same for every player, without hand-assigning a texture to each of Tana's buildings.",
  ),
  ...bl([
    '**Deterministic by default:** each building has a stable ID (from OSM or Open Buildings). The generator picks its style, palette, texture set and details from the neighborhood style plus a random seed derived from that ID. Same ID → same look for everyone, with no stored data.',
    '**Neighborhood style zones:** paint areas on the map (e.g. colonial in the Haute-Ville, tin roofs in low-lying areas) with their style mix and color palette.',
    '**Per-building overrides:** click a building on the map or in the 3D preview and pin its style, texture set, colors or signage, or replace it with a hand-made landmark model. Saved by building ID, with the footprint position as a fallback because IDs can change when map data is updated.',
    '**Also here:** place landmarks and props on the terrain; fix bad footprints or heights.',
    '**Output:** the build script bakes the result into the city chunk files. Players download finished chunks, so everyone sees the same city and phones compute none of it.',
  ]),
  h2('9.4 Texture library'),
  ...bl([
    'Catalog of the texture pool, tagged by style, material (brick, plaster, tin, wood…), color and neighborhood, with previews.',
    'Turns our own façade photos into tileable, compressed game textures (crop, make seamless, resize, KTX2).',
    'The building and livery editors pick textures from here; nothing is referenced by file path by hand.',
  ]),
  h2('9.5 Road network editor'),
  p(
    "OSM data for Tana's roads is incomplete for driving. This tool fixes the road graph that routes snap to and that NPC traffic and pathfinding use: lanes, one-way streets, road surface (paved or dirt), traffic lights, speed, turn restrictions, stairs and footpaths. It shares the map module with the route editor.",
  ),
  h2('9.6 City viewer'),
  p(
    'Fly or drive through the generated city in the browser. Click any object to see its ID, style, source data and overrides, and jump to the right editor. Toggle LOD levels and show performance stats (draw calls, triangles, memory) per chunk.',
  ),
  h2('9.7 Asset pipeline and budget checker (CLI)'),
  p(
    'Runs glTF-Transform on every model and texture, then checks budgets: triangles per model, texture sizes, file size per chunk and the total initial download (< 20–30 MB). The build fails when something goes over budget, so mobile limits are enforced automatically.',
  ),
  h2('9.8 Load and network tester (CLI)'),
  p(
    'Simulates hundreds of bot players connecting to a Colyseus server, with fake lag, packet loss and disconnects. Tests the server under load and on unstable, Malagasy-style connections before real players do.',
  ),
  h2('9.9 Later tools'),
  table(
    [3000, W - 3000],
    [
      ['Tool', 'Purpose'],
      [
        'Passenger demand editor and heatmap',
        'Where and when NPC passengers appear, and where they go.',
      ],
      [
        'Economy dashboard and simulator',
        'Fares, fuel, versement, bus prices, earnings; simulate a week of play before changing live values.',
      ],
      [
        'Store and cosmetics catalog',
        'Items, prices, members-only and earnable flags (uses the livery layers).',
      ],
      [
        'Server admin panel',
        'Live map of all buses and players, moderation, cooperative management.',
      ],
      ['Translation table', 'Game text in Malagasy and French.'],
    ],
  ),
  gap(),
  h2('9.10 Build order'),
  n('Line and route editor, with the road network fixes it needs.', 'tools'),
  n('City generator + city viewer.', 'tools'),
  n('Texture library + city and building style editor.', 'tools'),
  n('Bus livery editor.', 'tools'),
  n(
    'Asset budget checker (as soon as real assets exist) and load tester (before multiplayer scales up).',
    'tools',
  ),
  n('Bus interior editor, before the receveur gameplay needs real interiors.', 'tools'),
  n('The rest when their game systems are built.', 'tools'),
  h2('9.11 Bus interior editor'),
  p(
    "A Studio tool with a 3D preview of a vehicle's model: draw the walkable floor inside the cabin, place the doors, and place seat and standing spots with their facing and fill order. It checks that spots sit on the floor and the floor is reachable from a door, then saves the vehicle's interior data, read by the game and the server.",
  ),
  p(
    "**Built first (2026-12-14):** run locally with `pnpm studio`. It shows the vehicle's body model see-through, in a top view or an orbit view. Spots are numbered in fill order (seats first). Saving is blocked until the checks pass: the floor is in one piece, doors are on its edge, standing places are on it, seats are within the receveur's reach, and spots don't overlap. The file is validated with the same schema as the build before it is written.",
  ),

  // ---------- 10 ----------
  h1('10. Development roadmap'),
  h2('10.1 Phases'),
  p(
    'The full checklist lives in docs/roadmap.md, **grouped by module** (M1–M30) so each person can own a module and work without merge conflicts. Each task carries a phase tag (P0–P5). A module only edits its own folders, other modules use it only through its public interface, and config, translations, sounds and data are per-module files discovered automatically. Core is the only shared hotspot.',
  ),
  p(
    '**Interfaces first:** M1 sets up the repo, then Core publishes its interfaces as typed stubs, and each module defines its public interface before implementing it. Each module lists what it needs to start (usually the repo and the interfaces of other modules) separately from what it needs to test in-game, and has its own **sandbox** to run alone with fake inputs. That way most modules can be built in parallel after the first week or so.',
  ),
  table(
    [2600, W - 2600],
    [
      ['Phase', 'Content'],
      [
        '0. Foundations',
        'Repo packages, TypeScript, lint, tests, data schemas, CI, reference phone.',
      ],
      [
        '1. MVP',
        'Closed circuit, both roles, basic economy, ~20 players, passenger NPCs, day cycle, disconnect handling.',
      ],
      [
        '2. First neighborhood',
        'Road network and route editors, city generation for one neighborhood, building kit, texture library, budget checker.',
      ],
      [
        '3. Core MMO systems',
        'Accounts, cooperatives, collisions and police, traffic, bus upkeep and shops, weather, chat and voice, admin panel.',
      ],
      [
        '4. Progression and business',
        'Bus ownership, membership, liveries and cosmetics, payments and legal, whole of Tana, landmarks, open beta.',
      ],
      ['5. Later', 'Android app, HD packs, other cities, taxi-brousse.'],
    ],
  ),
  gap(),
  h2('10.2 Working conventions'),
  ...bl([
    'Keep mobile performance and download size (< 20–30 MB initial) in mind for every feature.',
    'Scripts are the source of truth for the generated city; Blender is for landmarks, the kit and baking.',
    'Respect data licenses (OSM ODbL attribution and share-alike).',
    'The code is vibe coded with Claude.',
  ]),
  h2('10.3 Development rules'),
  p(
    'These apply to every change, by humans or AIs. The authoritative list is in CLAUDE.md in the repository.',
  ),
  table(
    [3000, W - 3000],
    [
      ['Rule', 'What it means'],
      [
        'Clean and modular',
        'Small independent modules with one job and explicit inputs and outputs, each debuggable and testable on its own.',
      ],
      [
        'No bandage fixes',
        'Fix root causes; favor maintainable, extensible structure; propose structural changes when needed.',
      ],
      ['Optimized', 'Watch CPU, GPU, memory, download size and network traffic in every feature.'],
      [
        'Docs with every change',
        'Design notes, module READMEs and CLAUDE.md change together with the code.',
      ],
      [
        'Feature log',
        'Every added, modified or removed feature goes in docs/feature-updates.md with date, commit ID and author (git account name).',
      ],
      ['Test instructions', 'Every change ends with what to test, how, and the expected result.'],
      [
        'TypeScript and shared types',
        'One language and shared type definitions across client, server and tools.',
      ],
      [
        'Package layout',
        'shared/, client/, server/, tools/; shared/ never imports from the others.',
      ],
      [
        'Module READMEs and sandboxes',
        'Purpose, inputs and outputs, how to run, how to test; a sandbox runs the module alone with fake inputs.',
      ],
      [
        'Content is data',
        'Content lives in data files validated by schemas; the build fails on invalid data.',
      ],
      [
        'No magic numbers',
        'Every tunable value lives in a schema-validated config file, never in code.',
      ],
      ['Reproducible generation', 'All randomness comes from seeds.'],
      [
        'Tests with the code',
        'Automated tests per feature; each bug fix first adds a test reproducing the bug.',
      ],
      ['Lint and format', 'ESLint + Prettier, enforced.'],
      [
        'Performance budgets',
        'Measured on a real low-end reference phone; budgets are hard limits.',
      ],
      ['Never trust the client', 'The server validates every action and input.'],
      ['Money ledger', 'Every money change is a new row in an append-only table, in whole ariary.'],
      [
        'Security by default',
        'Server, login, payment, chat and admin changes follow the protections in section 5.11.',
      ],
      ['No secrets in git', '.env files ignored by git, with a committed .env.example.'],
      [
        'Justify dependencies',
        'Check size, license and maintenance; ask before adding large ones.',
      ],
      [
        'No text in code',
        'All player-facing text goes through the Malagasy/French translation table.',
      ],
      [
        'Credit sources',
        'Source and license of every outside asset and dataset in docs/credits.md.',
      ],
      ['Small commits', 'One focused change per commit, with a clear message.'],
    ],
  ),

  // ---------- Appendix ----------
  h1('Appendix A. Glossary'),
  table(
    [2400, W - 2400],
    [
      ['Term', 'Meaning'],
      ['Taxi-be', 'Shared minibus on a fixed numbered city line ("big taxi").'],
      ['Taxi-brousse', 'Long-distance bush taxi between cities.'],
      ['Receveur', 'Conductor: calls destinations, packs passengers, collects fares.'],
      ['Kaoperativa', 'Cooperative that operates taxi-be lines.'],
      ['Versement', 'Fixed daily sum the crew owes the bus owner.'],
      ['Arrêt', 'Bus stop.'],
      ['Mena / Manga', 'Red / blue: colors that distinguish variants of the same line number.'],
      [
        'Line family / variant',
        'A family groups routes sharing a designation (147, E); each variant is one specific route (e.g. 147 D Mena).',
      ],
      ['Membership', 'Paid tier unlocking content on top of the free game.'],
      ['Trano gasy', 'Traditional red-brick highland house.'],
      ['Tana', 'Short name for Antananarivo.'],
      [
        'Floating origin',
        'Keeping the 3D world centered on the player to avoid precision errors over large distances.',
      ],
      ['Lightmap', 'Texture holding pre-computed (baked) lighting.'],
    ],
  ),
  gap(),
  h1('Appendix B. References'),
  ...bl([
    'Google Map Tiles API policies: https://developers.google.com/maps/documentation/tile/policies',
    'Google Photorealistic 3D Tiles FAQ: https://mapsplatform.google.com/resources/blog/commonly-asked-questions-about-our-recently-launched-photorealistic-3d-tiles/',
    'Open Buildings dataset: https://blog.google/products-and-platforms/products/maps/google-open-buildings-dataset/',
    'Open Buildings 2.5D Temporal: https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1',
  ]),
];

const numList = (ref) => ({
  reference: ref,
  levels: [
    {
      level: 0,
      format: LevelFormat.DECIMAL,
      text: '%1.',
      alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } },
    },
  ],
});

const doc = new Document({
  creator: 'MMO Taxi-be team',
  title: 'MMO Taxi-be Game Design Document',
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      {
        id: 'Heading1',
        name: 'Heading 1',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 32, bold: true, color: ACCENT },
        paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 },
      },
      {
        id: 'Heading2',
        name: 'Heading 2',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 26, bold: true, color: '2E75B6' },
        paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 },
      },
      {
        id: 'Heading3',
        name: 'Heading 3',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 23, bold: true, color: '404040' },
        paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, outlineLevel: 2 },
      },
    ],
  },
  numbering: {
    config: [
      {
        reference: 'bullets',
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: '•',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } },
          },
          {
            level: 1,
            format: LevelFormat.BULLET,
            text: '◦',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 1440, hanging: 360 } } },
          },
        ],
      },
      numList('onb'),
      numList('prog'),
      numList('pipe'),
      numList('road'),
      numList('num'),
      numList('host'),
      numList('tools'),
      numList('disc'),
    ],
  },
  sections: [
    {
      properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: 'MMO Taxi-be GDD  ·  page ', size: 18, color: '808080' }),
                new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '808080' }),
              ],
            }),
          ],
        }),
      },
      children: content,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(out, buf);
  console.log('wrote', out);
});
