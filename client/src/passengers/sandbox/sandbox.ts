// Passengers sandbox: draws test line 0, its stops, waiting passengers and buses with their
// riders. Offline mode runs the shared simulation here with a scripted bus; online mode shows
// what the server simulates, with your own dot as the bus.
// Open with `pnpm dev:client`, then /src/passengers/sandbox/index.html. Developer text only.
import {
  connectionStatusChanged,
  connectRequested,
  createPassengerSimulation,
  createScriptedBus,
  disconnectRequested,
  linesConfig,
  linesFromFiles,
  moveIntentChanged,
  passengersConfig,
  playersRendered,
  pointAlong,
  routePath,
  type PassengerSimulation,
  type PlayerView,
  type RoutePath,
  type ScriptedBus,
  type SimBus,
} from '@taxibe/shared';
import { defineClientModule, startClient, type ClientContext } from '../../core/index.ts';
import { createNetworkingModule } from '../../networking/module.ts';
import { passengersRendered, type BusLoad, type WaitingPassengerView } from '../events.ts';
import { createSyncedPassengers } from '../organisms/synced-passengers.ts';

// Sandbox drawing and scripted-bus settings (developer page only)
const MARGIN_PX = 40;
const PASSENGER_RADIUS_PX = 3;
const BUS_RADIUS_PX = 9;
const SCRIPTED_SPEED_METERS_PER_SECOND = 10;
const SCRIPTED_STOP_SECONDS = 3;
const SCRIPTED_REQUEST_METERS = 5;
const LOG_LINES = 10;

// Line data, read straight from the data files (validated in CI); sandbox only
const lineFiles = import.meta.glob<unknown>('../../../../shared/data/lines/*.json', {
  eager: true,
  import: 'default',
});
const lines = linesFromFiles(
  new Map(
    Object.entries(lineFiles).map(([file, value]) => [
      file.slice(file.lastIndexOf('/') + 1, -'.json'.length),
      value,
    ]),
  ),
);

const canvas = document.getElementById('view') as HTMLCanvasElement;
const draw = canvas.getContext('2d') as CanvasRenderingContext2D;
const statusLine = document.getElementById('status') as HTMLElement;
const logBox = document.getElementById('log') as HTMLElement;
const log: string[] = [];
const keys = new Set<string>();

let context: ClientContext | undefined;
let route: RoutePath | undefined;
let offline: { simulation: PassengerSimulation; bus: ScriptedBus; last?: SimBus } | undefined;
let players: readonly PlayerView[] = [];

function addLog(line: string): void {
  log.unshift(line);
  log.length = Math.min(log.length, LOG_LINES);
  logBox.textContent = log.join('\n');
}

/** Fits the route in the canvas. */
function projector(path: RoutePath) {
  const xs = path.points.map((p) => p.x);
  const zs = path.points.map((p) => p.z);
  const [minX, maxX, minZ, maxZ] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...zs),
    Math.max(...zs),
  ];
  const scale = Math.min(
    (canvas.width - 2 * MARGIN_PX) / Math.max(1, maxX - minX),
    (canvas.height - 2 * MARGIN_PX) / Math.max(1, maxZ - minZ),
  );
  return (x: number, z: number): [number, number] => [
    MARGIN_PX + (x - minX) * scale,
    canvas.height - MARGIN_PX - (z - minZ) * scale,
  ];
}

function render(
  waiting: readonly WaitingPassengerView[],
  buses: readonly { id: string; x: number; z: number; label: string; local: boolean }[],
  loads: ReadonlyMap<string, BusLoad>,
): void {
  if (!route) return;
  const at = projector(route);
  draw.clearRect(0, 0, canvas.width, canvas.height);

  draw.strokeStyle = '#c62828';
  draw.lineWidth = 4;
  draw.beginPath();
  route.points.forEach((p, i) =>
    i === 0 ? draw.moveTo(...at(p.x, p.z)) : draw.lineTo(...at(p.x, p.z)),
  );
  draw.stroke();

  draw.fillStyle = '#222';
  for (const stop of route.stops) {
    const point = pointAlong(route, stop.at);
    const [x, y] = at(point.x, point.z);
    draw.fillRect(x - 5, y - 5, 10, 10);
    draw.fillText(stop.name, x + 8, y - 8);
  }

  draw.fillStyle = '#ef6c00';
  for (const p of waiting) {
    const [x, y] = at(p.x, p.z);
    draw.beginPath();
    draw.arc(x, y, PASSENGER_RADIUS_PX, 0, Math.PI * 2);
    draw.fill();
  }

  const capacity = context?.config.get(passengersConfig).npcs.standInBus.capacity ?? 0;
  for (const bus of buses) {
    const [x, y] = at(bus.x, bus.z);
    const load = loads.get(bus.id);
    draw.fillStyle = bus.local ? '#1565c0' : '#6a1b9a';
    draw.beginPath();
    draw.arc(x, y, BUS_RADIUS_PX, 0, Math.PI * 2);
    draw.fill();
    draw.fillStyle = '#222';
    const riders = load?.riders ?? 0;
    const flags = `${load?.unpaid ? `, ${load.unpaid} unpaid` : ''}${load?.stopRequested ? ', stop!' : ''}`;
    draw.fillText(`${bus.label} ${riders}/${capacity}${flags}`, x + BUS_RADIUS_PX + 3, y + 4);
  }
}

function startOffline(): void {
  if (!context || !route) return;
  context.events.emit(disconnectRequested, {});
  const config = context.config.get(passengersConfig).npcs;
  const simulation = createPassengerSimulation({
    config,
    routes: new Map([[route.variantId, route]]),
    rng: context.rng.fork('offline'),
  });
  const bus = createScriptedBus({
    id: 'scripted',
    route,
    capacity: config.standInBus.capacity,
    speedMetersPerSecond: SCRIPTED_SPEED_METERS_PER_SECOND,
    stopSeconds: SCRIPTED_STOP_SECONDS,
    requestedStopMeters: SCRIPTED_REQUEST_METERS,
  });
  offline = { simulation, bus };
  statusLine.textContent = 'Offline: scripted bus';
  log.length = 0;
}

// The passengers module itself needs the 3D renderer; the sandbox only needs the synced reader
let synced: ReturnType<typeof createSyncedPassengers> | undefined;
const syncedModule = defineClientModule({
  id: 'synced-passengers',
  dependsOn: ['networking'],
  init: (ctx) => void (synced = createSyncedPassengers(ctx.events)),
  frame: () => synced?.frame(),
});

const sandbox = defineClientModule({
  id: 'sandbox',
  dependsOn: ['synced-passengers'],
  init(ctx) {
    context = ctx;
    const variantId = ctx.config.get(passengersConfig).npcs.standInBus.variantId;
    const variant = lines.families.flatMap((f) => f.variants).find((v) => v.id === variantId);
    if (variant) route = routePath(variant, ctx.config.get(linesConfig).worldOrigin);

    ctx.events.on(connectionStatusChanged, (s) => {
      if (offline) return;
      const text = ctx.i18n.t(`networking.status.${s.status}`);
      statusLine.textContent = s.reasonKey ? `${text}: ${ctx.i18n.t(s.reasonKey)}` : text;
    });
    ctx.events.on(playersRendered, (list) => (players = list.players));
    ctx.events.on(passengersRendered, ({ waiting, buses }) => {
      if (offline) return;
      render(
        waiting,
        players.map((p) => ({ id: p.sessionId, x: p.x, z: p.z, label: p.name, local: p.local })),
        buses,
      );
    });
  },
  fixedUpdate(dt) {
    if (!offline) return;
    const bus = offline.bus.step(dt, offline.simulation);
    offline.last = bus;
    for (const event of offline.simulation.step(dt, [bus])) {
      if (event.type === 'spawned') continue;
      const reason =
        event.type === 'alighted' ? ` (${event.reason}${event.paid ? '' : ', unpaid'})` : '';
      addLog(`${event.type.padEnd(14)} ${event.passengerId}${reason}`);
    }
  },
  frame() {
    if (!offline || !offline.last) return;
    const waiting: WaitingPassengerView[] = [];
    let riders = 0;
    let stopRequested = false;
    for (const p of offline.simulation.passengers.values()) {
      if (p.phase === 'waiting') waiting.push({ id: p.id, variantId: p.variantId, x: p.x, z: p.z });
      else {
        riders++;
        stopRequested ||= p.stopRequested;
      }
    }
    const bus = offline.last;
    render(
      waiting,
      [{ id: bus.id, x: bus.x, z: bus.z, label: 'Scripted bus', local: true }],
      new Map([[bus.id, { riders, unpaid: riders, stopRequested }]]),
    );
  },
});

await startClient({
  root: document.getElementById('app') as HTMLElement,
  modules: [createNetworkingModule(), syncedModule, sandbox],
});
startOffline();

function sendIntent(): void {
  const forward = keys.has('w') || keys.has('arrowup') ? 1 : 0;
  const back = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
  const left = keys.has('a') || keys.has('arrowleft') ? 1 : 0;
  const right = keys.has('d') || keys.has('arrowright') ? 1 : 0;
  context?.events.emit(moveIntentChanged, { throttle: forward - back, steer: right - left });
}
for (const type of ['keydown', 'keyup'] as const) {
  window.addEventListener(type, (event) => {
    if ((event.target as HTMLElement).tagName === 'INPUT') return;
    const key = event.key.toLowerCase();
    if (type === 'keydown') keys.add(key);
    else keys.delete(key);
    sendIntent();
  });
}
document.getElementById('offline')?.addEventListener('click', startOffline);
document.getElementById('online')?.addEventListener('click', () => {
  offline = undefined;
  const name = (document.getElementById('name') as HTMLInputElement).value;
  context?.events.emit(connectRequested, { name });
});
document
  .getElementById('leave')
  ?.addEventListener('click', () => context?.events.emit(disconnectRequested, {}));
