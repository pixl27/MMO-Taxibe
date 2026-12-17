// Passengers sandbox, people: the stand-in people (standing and seated) as the game draws them,
// with the real config, in rows in front of the camera, to review their looks and sway.
// Open with `pnpm dev:client`, then /src/passengers/sandbox/people.html. Developer text only.
import { BoxGeometry, GridHelper, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { passengersConfig } from '@taxibe/shared';
import { defineClientModule, startClient } from '../../core/index.ts';
import renderModule from '../../render/module.ts';
import { renderWorld } from '../../render/index.ts';
import { personLook } from '../atoms/person-look.ts';
import { createPeopleMesh } from '../molecules/people-mesh.ts';

// Sandbox settings (developer page only)
const PER_ROW = 10;
const SPACING_METERS = 0.75;
const ROW_GAP_METERS = 1.6;
const SEAT_HEIGHT_METERS = 0.45;
const SEAT_SIZE_METERS = 0.42;
const SEAT_COLOR = '#8a3b2e';
const CAMERA = { position: [0, 1.6, 6.5], target: [0, 0.9, 0] } as const;
const GRID_SIZE_METERS = 40;
const UP = new Vector3(0, 1, 0);

let batch = 0;
let yaw = 0;
let draw: () => void = () => {};

const people = defineClientModule({
  id: 'people-view',
  dependsOn: ['render'],
  init(context) {
    const cfg = context.config.get(passengersConfig);
    const { scene, camera } = renderWorld();
    scene.add(new GridHelper(GRID_SIZE_METERS, GRID_SIZE_METERS));
    const standing = createPeopleMesh(scene, cfg.people, 'standing', 'Standing', PER_ROW);
    const seated = createPeopleMesh(scene, cfg.people, 'seated', 'Seated', PER_ROW);
    const seatMaterial = new MeshBasicMaterial({ color: SEAT_COLOR });
    const left = (-(PER_ROW - 1) * SPACING_METERS) / 2;
    for (let i = 0; i < PER_ROW; i++) {
      const seat = new Mesh(
        new BoxGeometry(SEAT_SIZE_METERS, SEAT_HEIGHT_METERS, SEAT_SIZE_METERS),
        seatMaterial,
      );
      seat.position.set(left + i * SPACING_METERS, SEAT_HEIGHT_METERS / 2, -ROW_GAP_METERS);
      scene.add(seat);
    }
    const position = new Vector3();
    const facing = new Quaternion();
    draw = () => {
      facing.setFromAxisAngle(UP, yaw);
      for (let i = 0; i < PER_ROW; i++) {
        const x = left + i * SPACING_METERS;
        standing.set(i, position.set(x, 0, 0), facing, personLook(`s${batch}-${i}`, cfg.people));
        seated.set(
          i,
          position.set(x, SEAT_HEIGHT_METERS, -ROW_GAP_METERS),
          facing,
          personLook(`p${batch}-${i}`, cfg.people),
        );
      }
      standing.show(PER_ROW);
      seated.show(PER_ROW);
    };
    draw();
    camera.position.set(...CAMERA.position);
    camera.lookAt(...CAMERA.target);
  },
});

document.getElementById('reroll')?.addEventListener('click', () => {
  batch++;
  draw();
});
document.getElementById('turn')?.addEventListener('click', () => {
  yaw += Math.PI / 4;
  draw();
});

await startClient({
  root: document.getElementById('app') as HTMLElement,
  modules: [renderModule, people],
});
