// Organism: the minimap, bottom left (bottom centre on phones), a rounded square that turns with
// the bus like a car GPS. The city (streets, blocks, parks, buildings) is drawn once into an
// offscreen canvas when it opens; each frame copies it turned and moved, then draws the mission
// route, the places (cooperative house, garage) in their colors, the objective (stuck to the
// edge when out of range) and the bus arrow. One 2D canvas, no WebGL.
import {
  cityOpened,
  objectiveChanged,
  PLACE_IDS,
  runAssigned,
  vehicleTelemetry,
  type CityBox,
  type CityLayout,
  type EventBus,
  type GroundPoint,
  type UiConfig,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { clampToSquare, mapRotation, toMinimap } from '../atoms/minimap-math.ts';

export interface Minimap {
  readonly element: HTMLCanvasElement;
  dispose(): void;
}

interface CityImage {
  readonly canvas: HTMLCanvasElement;
  /** World corner the image starts at, and its size. Unit: meters. */
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

function drawCity(layout: CityLayout, c: UiConfig['minimap']): CityImage {
  const { width, depth } = layout.ground;
  const ppm = c.pixelsPerMeter;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * ppm);
  canvas.height = Math.ceil(depth * ppm);
  const g = canvas.getContext('2d')!;
  g.fillStyle = c.colors.road;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.scale(ppm, ppm);
  g.translate(width / 2, depth / 2); // ground centred on the origin
  const boxes = (list: readonly CityBox[], color: string): void => {
    g.fillStyle = color;
    for (const b of list) g.fillRect(b.x - b.width / 2, b.z - b.depth / 2, b.width, b.depth);
  };
  boxes(layout.blocks, c.colors.block);
  boxes(layout.parks, c.colors.park);
  boxes(layout.buildings, c.colors.building);
  boxes(layout.walls, c.colors.wall);
  // Places keep their own color, so they are found on the map
  for (const id of PLACE_IDS) {
    const b = layout.places[id].building;
    boxes([b], b.color);
  }
  return { canvas, x: -width / 2, z: -depth / 2, width, depth };
}

export function createMinimap(events: EventBus, c: UiConfig['minimap'], touch: boolean): Minimap {
  const element = el('canvas', `minimap${touch ? ' minimap--touch' : ''}`);
  const size = touch ? c.touchSizePx : c.sizePx;
  const ratio = Math.min(window.devicePixelRatio || 1, c.maxPixelRatio);
  element.width = Math.round(size * ratio);
  element.height = Math.round(size * ratio);
  element.style.setProperty('--minimap-size', `${size}px`);
  element.style.setProperty('--minimap-radius', `${c.cornerRadiusPx}px`);
  element.hidden = true;
  const g = element.getContext('2d')!;
  const half = size / 2;
  /** Pixels per meter on screen. */
  const scale = half / c.rangeMeters;

  let city: CityImage | undefined;
  let layout: CityLayout | undefined;
  let showRoute = false;
  let objective: GroundPoint | null = null;

  const icon = (p: readonly [number, number], color: string, s: number): void => {
    g.fillStyle = color;
    g.strokeStyle = '#000';
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(p[0] - s / 2, p[1] - s / 2, s, s, s / 4);
    g.fill();
    g.stroke();
  };

  const draw = (bus: GroundPoint, yaw: number): void => {
    if (!city || !layout) return;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = c.colors.wall;
    g.fillRect(0, 0, size, size);

    // World layer: turned so the bus faces up
    g.save();
    g.translate(half, half);
    g.rotate(mapRotation(yaw));
    g.scale(scale, scale);
    g.translate(-bus[0], -bus[1]);
    g.drawImage(city.canvas, city.x, city.z, city.width, city.depth);
    const { road } = layout.speedRoad;
    g.fillStyle = c.colors.road;
    g.fillRect(road.x - road.width / 2, road.z - road.depth / 2, road.width, road.depth);
    if (showRoute) {
      g.strokeStyle = c.colors.route;
      g.lineWidth = c.routeWidthPx / scale;
      g.lineJoin = 'round';
      g.beginPath();
      for (const [x, z] of layout.route.path) g.lineTo(x, z);
      g.closePath();
      g.stroke();
    }
    g.restore();

    // Screen layer: icons stay upright
    g.save();
    g.translate(half, half);
    const doorIcon = (door: GroundPoint, color: string): void => {
      const p = toMinimap(door, bus, yaw, scale);
      if (Math.max(Math.abs(p[0]), Math.abs(p[1])) < half) icon(p, color, c.iconSizePx);
    };
    for (const id of PLACE_IDS) doorIcon(layout.places[id].door, layout.places[id].building.color);
    for (const portal of layout.portals) doorIcon(portal.door, portal.color);
    if (objective) {
      const { point } = clampToSquare(toMinimap(objective, bus, yaw, scale), half - c.edgeInsetPx);
      g.fillStyle = c.colors.objective;
      g.strokeStyle = '#000';
      g.lineWidth = 2;
      g.beginPath(); // a diamond
      const s = c.iconSizePx * 0.75;
      g.moveTo(point[0], point[1] - s);
      g.lineTo(point[0] + s, point[1]);
      g.lineTo(point[0], point[1] + s);
      g.lineTo(point[0] - s, point[1]);
      g.closePath();
      g.fill();
      g.stroke();
    }
    // The bus: an arrow at the centre, pointing up
    const a = c.playerSizePx;
    g.fillStyle = c.colors.player;
    g.strokeStyle = '#000';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -a / 2);
    g.lineTo(a * 0.4, a / 2);
    g.lineTo(0, a * 0.25);
    g.lineTo(-a * 0.4, a / 2);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  };

  const offs = [
    events.on(cityOpened, ({ layout: opened }) => {
      layout = opened;
      city = drawCity(opened, c);
      element.hidden = false;
    }),
    events.on(runAssigned, (assignment) => {
      showRoute = assignment !== null;
    }),
    events.on(objectiveChanged, (o) => {
      objective = o?.position ?? null;
    }),
    events.on(vehicleTelemetry, ({ position, yaw }) => draw([position[0], position[2]], yaw)),
  ];
  return {
    element,
    dispose() {
      for (const off of offs) off();
    },
  };
}
