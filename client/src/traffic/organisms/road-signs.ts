// Organism: the road signs in the world: stop signs, speed limit signs, traffic lights and the
// painted stop lines. Four draw calls for the whole city: everything that never changes (posts,
// light boxes, lines) in one mesh, then both kinds of plates and the lamps as instances. Lamp
// colors are only written when the lights change.
import {
  CircleGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type BufferGeometry,
  type Material,
  type Scene,
} from 'three';
import {
  LIGHT_COLORS,
  lightColor,
  type CityBox,
  type RoadSign,
  type TrafficConfig,
  type TrafficSigns,
} from '@taxibe/shared';
import { boxMesh } from '../../driving/index.ts';
import { plateGeometry, plateTexture } from '../atoms/plate.ts';

export interface RoadSigns {
  /** Shows a phase of the traffic lights. Cheap when it didn't change. */
  show(phase: number): void;
  dispose(): void;
}

const STOP_SIDES = 8;
const ROUND_SIDES = 24;
const LAMP_SIDES = 12;
/** Plates and lamps stand this far in front of their post or box, so they don't flicker. */
const IN_FRONT = 0.02;
/** The same word on stop signs everywhere, Madagascar included: not a translated text. */
const STOP_WORD = 'STOP';

export function createRoadSigns(
  signs: TrafficSigns,
  cfg: TrafficConfig,
  groundY: number,
  scene: Scene,
): RoadSigns {
  const v = cfg.visuals;
  const c = v.colors;
  const lights = signs.approaches.filter((a) => a.kind === 'light');
  const stops = signs.approaches.filter((a) => a.kind === 'stop');

  const boxes: CityBox[] = [];
  for (const { position, direction, line } of signs.approaches) {
    const alongX = direction[0] !== 0;
    const lane = signs.streets.width / 2;
    boxes.push({
      x: line[0],
      y: 0, // road surface
      z: line[1],
      width: alongX ? v.lineWidth : lane,
      depth: alongX ? lane : v.lineWidth,
      height: v.lineHeight,
      color: c.paint,
    });
    boxes.push(post(position));
  }
  for (const { position } of signs.speedSigns) boxes.push(post(position));
  for (const { position } of lights) {
    boxes.push({
      x: position[0],
      y: groundY + v.postHeight,
      z: position[1],
      width: v.housingWidth,
      depth: v.housingWidth,
      height: v.housingHeight,
      color: c.housing,
    });
  }
  function post([x, z]: RoadSign['position']): CityBox {
    const size = { width: v.postWidth, depth: v.postWidth, height: v.postHeight };
    return { x, y: groundY, z, ...size, color: c.post };
  }
  const fixed = boxMesh(boxes, 1);

  const matrix = new Matrix4();
  /** Puts an instance in front of a sign's post, facing the drivers who come to it. */
  const place = (
    mesh: InstancedMesh,
    index: number,
    { position, direction }: RoadSign,
    front: number,
    y: number,
  ): void => {
    const [dx, dz] = direction;
    matrix.makeRotationY(Math.atan2(-dx, -dz));
    matrix.setPosition(position[0] - dx * front, y, position[1] - dz * front);
    mesh.setMatrixAt(index, matrix);
  };
  const plates = (
    at: readonly RoadSign[],
    geometry: BufferGeometry,
    paint: Parameters<typeof plateTexture>[1],
  ): InstancedMesh => {
    const map = plateTexture(v.plateTexturePx, paint);
    const mesh = new InstancedMesh(geometry, new MeshLambertMaterial({ map }), at.length);
    const y = groundY + v.postHeight - v.plateRadius;
    at.forEach((sign, k) => place(mesh, k, sign, v.postWidth / 2 + IN_FRONT, y));
    return mesh;
  };
  const stopPlates = plates(stops, plateGeometry(v.plateRadius, STOP_SIDES), {
    text: STOP_WORD,
    ink: c.signWhite,
    fill: c.signRed,
    rim: c.signRed,
    textSize: 0.32,
    rimWidth: 0,
  });
  const limitPlates = plates(signs.speedSigns, plateGeometry(v.plateRadius, ROUND_SIDES), {
    text: String(cfg.limitKmh),
    ink: c.signInk,
    fill: c.signWhite,
    rim: c.signRed,
    textSize: 0.45,
    rimWidth: 0.12,
  });

  const perLight = LIGHT_COLORS.length;
  const lamps = new InstancedMesh(
    new CircleGeometry(v.lampRadius, LAMP_SIDES),
    new MeshBasicMaterial(), // lit by itself, also at night
    lights.length * perLight,
  );
  lights.forEach((sign, k) =>
    LIGHT_COLORS.forEach((_, lamp) => {
      // Red on top, green at the bottom
      const y = groundY + v.postHeight + v.housingHeight * (1 - (lamp + 0.5) / perLight);
      place(lamps, k * perLight + lamp, sign, v.housingWidth / 2 + IN_FRONT, y);
    }),
  );

  const off = new Color(c.lampOff);
  const on = { red: new Color(c.red), orange: new Color(c.orange), green: new Color(c.green) };
  let shown = -1;
  const show = (phase: number): void => {
    if (phase === shown) return;
    shown = phase;
    lights.forEach(({ junction, direction }, k) => {
      const lit = lightColor(junction, direction[0] === 0 ? 'z' : 'x', phase);
      LIGHT_COLORS.forEach((color, lamp) =>
        lamps.setColorAt(k * perLight + lamp, color === lit ? on[color] : off),
      );
    });
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };
  show(0); // before the first draw, so the material is built with instance colors

  const meshes = [fixed, stopPlates, limitPlates, lamps];
  scene.add(...meshes);
  return {
    show,
    dispose() {
      scene.remove(...meshes);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as Material & { map?: { dispose(): void } | null }).map?.dispose();
        (mesh.material as Material).dispose();
      }
      for (const mesh of [stopPlates, limitPlates, lamps]) mesh.dispose();
    },
  };
}
