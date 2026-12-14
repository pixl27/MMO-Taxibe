// Organism: the minimap, bottom left (bottom centre on phones), a rounded square that turns with
// the bus like a car GPS. The city (streets, blocks, parks, buildings) is drawn once into an
// offscreen canvas when it opens; each frame copies it turned and moved, then draws the mission
// route, the places (cooperative house, garage) in their colors, the objective (stuck to the
// edge when out of range) and the bus arrow, at the player's bus (theirs, or the one they ride in:
// playerLocated). One 2D canvas, no WebGL.
import {
  cityOpened,
  objectiveChanged,
  playerLocated,
  runAssigned,
  type CityLayout,
  type EventBus,
  type GroundPoint,
  type UiConfig,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { clampToSquare, mapRotation, toMinimap } from '../atoms/minimap-math.ts';
import {
  drawBusArrow,
  drawCity,
  drawDoorIcon,
  drawObjective,
  drawRoute,
  drawSpeedRoad,
  mapDoors,
} from '../molecules/map-drawing.ts';

export interface Minimap {
  readonly element: HTMLElement;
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

/** The city, drawn once. */
function cityImage(layout: CityLayout, c: UiConfig['minimap']): CityImage {
  const { width, depth } = layout.ground;
  const ppm = c.pixelsPerMeter;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * ppm);
  canvas.height = Math.ceil(depth * ppm);
  const g = canvas.getContext('2d')!;
  g.scale(ppm, ppm);
  g.translate(width / 2, depth / 2);
  drawCity(g, layout, c.colors);
  return { canvas, x: -width / 2, z: -depth / 2, width, depth };
}

export function createMinimap(events: EventBus, c: UiConfig['minimap'], touch: boolean): Minimap {
  const element = el('div', `minimap${touch ? ' minimap--touch' : ''}`);
  const canvas = el('canvas', 'minimap__canvas');
  element.append(canvas);
  const size = touch ? c.touchSizePx : c.sizePx;
  const ratio = Math.min(window.devicePixelRatio || 1, c.maxPixelRatio);
  canvas.width = Math.round(size * ratio);
  canvas.height = Math.round(size * ratio);
  element.style.setProperty('--minimap-size', `${size}px`);
  element.style.setProperty('--minimap-radius', `${c.cornerRadiusPx}px`);
  element.hidden = true;
  const g = canvas.getContext('2d')!;
  const half = size / 2;
  /** Pixels per meter on screen. */
  const scale = half / c.rangeMeters;

  let city: CityImage | undefined;
  let layout: CityLayout | undefined;
  let showRoute = false;
  let objective: GroundPoint | null = null;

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
    drawSpeedRoad(g, layout, c.colors);
    if (showRoute) drawRoute(g, layout, c.colors, c.routeWidthPx / scale);
    g.restore();

    // Screen layer: icons stay upright
    g.save();
    g.translate(half, half);
    for (const { door, color } of mapDoors(layout)) {
      const p = toMinimap(door, bus, yaw, scale);
      if (Math.max(Math.abs(p[0]), Math.abs(p[1])) < half) drawDoorIcon(g, p, color, c.iconSizePx);
    }
    if (objective) {
      const { point } = clampToSquare(toMinimap(objective, bus, yaw, scale), half - c.edgeInsetPx);
      drawObjective(g, point, c.colors.objective, c.iconSizePx);
    }
    drawBusArrow(g, [0, 0], 0, c.colors.player, c.playerSizePx);
    g.restore();
  };

  const offs = [
    events.on(cityOpened, ({ layout: opened }) => {
      layout = opened;
      city = cityImage(opened, c);
      element.hidden = false;
    }),
    events.on(runAssigned, (assignment) => {
      showRoute = assignment !== null;
    }),
    events.on(objectiveChanged, (o) => {
      objective = o?.position ?? null;
    }),
    events.on(playerLocated, ({ position, yaw }) => draw([position[0], position[2]], yaw)),
  ];
  return {
    element,
    dispose() {
      for (const off of offs) off();
    },
  };
}
