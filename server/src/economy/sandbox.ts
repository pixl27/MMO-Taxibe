// Economy and day cycle sandbox (M9): fast-forwards a few game days with a made-up day of work
// (fares and kilometers per real minute, with rush hours) through the real clock, phase
// announcer, economy and in-memory ledger, using the real config values. Prints each day's
// numbers so fare, fuel and versement values can be checked before they're tuned.
// Run: pnpm --filter @taxibe/server sandbox:economy
// Edit the scenario below (or shared/config/server/economy.json) and run it again.
import {
  configId,
  createEventBus,
  createLogger,
  daySeconds,
  daySettled,
  economyConfig,
  linesFromFiles,
  passengersConfig,
  busAccount,
  playerAccount,
  readClock,
  timeConfig,
  type EconomyConfig,
  type PassengersConfig,
  type TimeConfig,
} from '@taxibe/shared';
import { loadConfig, loadModuleData } from '@taxibe/shared/node';
import { createPhaseAnnouncer } from '../time/index.ts';
import { createEconomy } from './economy.ts';
import { createMemoryLedger } from './memory-ledger.ts';

// Sandbox scenario (developer script, not game values)
const DAYS = 3;
/** Game hours with more riders, as in Tana's morning and evening rush. */
const RUSH_HOURS = new Set([6, 7, 8, 16, 17, 18]);
/** Players work in real minutes: an 18-seat bus with short rides, at city speed (~30 km/h). */
const FARES_PER_REAL_MINUTE = { rush: 3, normal: 1.5 };
const KM_PER_REAL_MINUTE = 0.5;
/** A crew that skips work on this day: no versement is due for it. */
const DAY_OFF = 2;
const STEP_SECONDS = 1;
const SECONDS_PER_MINUTE = 60;
const METERS_PER_KM = 1000;

const values = await loadConfig();
const time = values.get(configId(timeConfig.side, timeConfig.domain)) as TimeConfig;
const economy = values.get(configId(economyConfig.side, economyConfig.domain)) as EconomyConfig;
const passengers = values.get(
  configId(passengersConfig.side, passengersConfig.domain),
) as PassengersConfig;
const variantId = passengers.npcs.standInBus.variantId;
const fare = linesFromFiles(await loadModuleData('lines'))
  .families.flatMap((family) => family.variants)
  .find((variant) => variant.id === variantId)!.fare;

const events = createEventBus();
const ledger = createMemoryLedger();
const logger = createLogger({ scope: 'sandbox', level: 'warn' });
// One bus with a driver and a receveur: its day is shared equally between them
const bus = busAccount('sandbox-bus');
const crew = playerAccount('Rabe');
const partner = playerAccount('Koto');
const run = createEconomy({ config: economy, ledger, events, logger });
const joinCrew = () => {
  run.addCrew(bus, crew);
  run.addCrew(bus, partner);
};
joinCrew();

const ar = (amount: number) => `${amount.toLocaleString('fr-FR')} Ar`;
console.log(
  `Line ${variantId}, fare ${ar(fare)} · versement ${ar(economy.versementAriary)} · ` +
    `diesel ${ar(economy.fuel.pricePerLiterAriary)}/L at ${economy.fuel.litersPer100Km} L/100 km`,
);
console.log(`Day: ${time.serviceMinutes} min of service, ${time.nightMinutes} min of night\n`);

// The day's work, read at nightfall (the counters restart with the next day)
const worked = new Map<number, { fares: number; earned: number; meters: number }>();
events.on(daySettled, (settled) => {
  if (settled.account !== crew) return;
  const today = worked.get(settled.day)!;
  const net = today.earned - settled.fuel - settled.versement;
  console.log(
    `Day ${settled.day}: ${today.fares} fares = ${ar(today.earned)}, ` +
      `${(today.meters / METERS_PER_KM).toFixed(1)} km, fuel ${ar(settled.fuel)}, ` +
      `versement ${ar(settled.versement)} → bus ${net >= 0 ? '+' : ''}${ar(net)}, ` +
      `each crew member ${ar(settled.share)}, balance ${ar(settled.balance)}`,
  );
});

const announcer = createPhaseAnnouncer((day, phase) => {
  if (phase === 'service') {
    run.startDay(day);
    joinCrew();
    return;
  }
  const today = run.bus(bus);
  worked.set(day, {
    fares: today?.faresToday ?? 0,
    earned: today?.earnedToday ?? 0,
    meters: today?.metersToday ?? 0,
  });
  void run.settle(day);
});

// Fast-forward through the days, carrying fractional fares over to the next step
let owedFares = 0;
for (let seconds = 0; seconds <= DAYS * daySeconds(time); seconds += STEP_SECONDS) {
  const clock = readClock(seconds, time);
  announcer.check(clock);
  if (clock.phase !== 'service' || clock.day === DAY_OFF) continue;
  const minutes = STEP_SECONDS / SECONDS_PER_MINUTE;
  const rate = RUSH_HOURS.has(clock.hour)
    ? FARES_PER_REAL_MINUTE.rush
    : FARES_PER_REAL_MINUTE.normal;
  owedFares += rate * minutes;
  for (; owedFares >= 1; owedFares--) void run.earnFare(bus, fare, `sandbox-${seconds}`);
  run.addDistance(bus, KM_PER_REAL_MINUTE * METERS_PER_KM * minutes);
}
await run.idle();

const entries = await ledger.entries(crew);
console.log(
  `\nLedger: ${entries.length} entries for ${crew}, balance ${ar(await ledger.balance(crew))}`,
);
for (const kind of ['crewShare'] as const) {
  const rows = entries.filter((e) => e.kind === kind);
  console.log(`  ${kind}: ${rows.length} rows, ${ar(rows.reduce((sum, e) => sum + e.amount, 0))}`);
}
