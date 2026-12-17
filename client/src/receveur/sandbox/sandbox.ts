// Receveur sandbox: the real render, passengers and receveur modules with a fake server and crew
// (fake-bus.ts) instead of networking and crews. One bus, parked or driving in a circle, with
// riders on its places; you are its receveur: walk in first person, aim and collect fares.
// Open with `pnpm dev:client`, then /src/receveur/sandbox/index.html. Developer text only.
import { CircleGeometry, GridHelper, Mesh, MeshBasicMaterial, Object3D } from 'three';
import {
  messageFromServer,
  messageToServer,
  playersRendered,
  receveurConfig,
  RECEVEUR_ROLE,
  localCrewChanged,
  roomJoined,
  type VehicleSpec,
} from '@taxibe/shared';
import { defineClientModule, startClient } from '../../core/index.ts';
import passengersModule from '../../passengers/module.ts';
import { vehicleGround, vehicleInterior } from '../../passengers/index.ts';
import type { GLTF } from '../../render/index.ts';
import renderModule from '../../render/module.ts';
import { renderWorld } from '../../render/index.ts';
import receveurModule from '../module.ts';
import { createFakeBus, type FakeBus, type FakeReply } from './fake-bus.ts';

// Sandbox settings (developer page only)
const VEHICLE_ID = 'van';
const BUS_ID = 'sandbox-bus';
const SESSION_ID = 'sandbox-receveur';
const START_RIDERS = 10;
const CIRCLE_RADIUS_METERS = 25;
const GROUND_RADIUS_METERS = 80;
const GRID_DIVISIONS = 80;
const GROUND_COLOR = '#56604a';

const vehicleFiles = import.meta.glob<VehicleSpec>('../../../../shared/data/vehicles/*.json', {
  eager: true,
  import: 'default',
});
const spec = Object.values(vehicleFiles).find((v) => v.id === VEHICLE_ID)!;
const interior = vehicleInterior(VEHICLE_ID)!;

const status = document.getElementById('sandbox-status') as HTMLElement;
const speedSelect = document.getElementById('speed') as HTMLSelectElement;
let fake: FakeBus | undefined;
let lastReply = '';
/** Set once the fake networking module is initialized. */
let sandboxFrame: (seconds: number) => void = () => {};

/** Stands in for networking: the fake server's state, poses and answers, through the same events. */
const fakeNetworking = defineClientModule({
  id: 'networking',
  init(context) {
    fake = createFakeBus({
      busId: BUS_ID,
      vehicleId: VEHICLE_ID,
      sessionId: SESSION_ID,
      interior,
      receveur: context.config.get(receveurConfig),
      bodyY: -vehicleGround(VEHICLE_ID),
    });
    fake.board(START_RIDERS);
    context.events.on(messageToServer, ({ type, payload }) => {
      const reply: FakeReply | undefined = fake?.receive(type, payload);
      if (!reply) return;
      lastReply = `${reply.type} ${JSON.stringify(reply.payload)}`;
      context.events.emit(messageFromServer, reply);
    });
    let joined = false;
    const rendered = { players: fake.players() };
    sandboxFrame = (seconds) => {
      if (!fake) return;
      if (!joined) {
        // Like joining a room and taking the receveur seat of the bus
        joined = true;
        context.events.emit(roomJoined, { sessionId: SESSION_ID, state: fake.state });
        context.events.emit(localCrewChanged, { busId: BUS_ID, role: RECEVEUR_ROLE });
      }
      fake.step(seconds, Number(speedSelect.value), CIRCLE_RADIUS_METERS);
      rendered.players = fake.players();
      context.events.emit(playersRendered, rendered);
    };
  },
  frame(seconds) {
    sandboxFrame(seconds);
  },
});

/** Stands in for crews (the receveur module depends on it); the fake bus is the crew. */
const fakeCrew = defineClientModule({ id: 'crew' });

/** Draws the ground and the bus's body model where the fake server has it. */
const scenery = defineClientModule({
  id: 'sandbox-scenery',
  dependsOn: ['render', 'networking'],
  async init(context) {
    const { scene } = renderWorld();
    const ground = new Mesh(
      new CircleGeometry(GROUND_RADIUS_METERS).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: GROUND_COLOR }),
    );
    scene.add(ground, new GridHelper(GROUND_RADIUS_METERS * 2, GRID_DIVISIONS));
    const body = new Object3D();
    const gltf = await context.assets.load<GLTF>(`/${spec.models.body}`);
    const model = gltf.scene.clone(true);
    model.position.y = spec.bodyOffsetY;
    body.add(model);
    scene.add(body);
    renderWorld().onBeforeRender(() => {
      const bus = fake?.players()[0];
      if (!bus) return;
      body.position.set(bus.x, bus.y, bus.z);
      body.quaternion.set(bus.qx, bus.qy, bus.qz, bus.qw);
    });
  },
  frame() {
    if (!fake) return;
    const riders = [...fake.state.passengers.values()];
    const me = fake.state.receveurs.get(BUS_ID)!;
    status.textContent = [
      `Riders: ${riders.length} (${riders.filter((r) => r.paid).length} paid)`,
      `Receveur (server): ${me.outside ? 'stepped out, world' : 'aboard, bus'} x ${me.x.toFixed(2)} z ${me.z.toFixed(2)}, ${me.firstPerson ? 'first person' : 'outside camera'}`,
      `Last answer: ${lastReply || '—'}`,
    ].join('\n');
  },
});

const button = (id: string, action: () => void) =>
  document.getElementById(id)?.addEventListener('click', (event) => {
    action();
    (event.currentTarget as HTMLElement).blur();
  });
button('board', () => fake?.board(1));
button('fill', () => fake?.board(Number.POSITIVE_INFINITY));
button('empty', () => fake?.empty());
button('unpay', () => fake?.unpay());
speedSelect.addEventListener('change', () => speedSelect.blur());

await startClient({
  root: document.getElementById('app') as HTMLElement,
  modules: [renderModule, fakeNetworking, fakeCrew, passengersModule, receveurModule, scenery],
});
