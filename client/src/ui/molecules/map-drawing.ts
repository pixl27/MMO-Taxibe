// Molecule: what the minimap and the big map draw the same way, on a 2D canvas: the city seen
// from above and the route (in meters, the caller sets the transform), and the icons (in pixels).
import { PLACE_IDS, type CityBox, type CityLayout, type UiConfig } from '@taxibe/shared';
import type { Point2 } from '../atoms/minimap-math.ts';

type Canvas2D = CanvasRenderingContext2D;
type MapColors = UiConfig['minimap']['colors'];

export function drawCity(g: Canvas2D, layout: CityLayout, colors: MapColors): void {
  const { width, depth } = layout.ground;
  g.fillStyle = colors.road;
  g.fillRect(-width / 2, -depth / 2, width, depth); // ground centred on the origin
  const boxes = (list: readonly CityBox[], color: string): void => {
    g.fillStyle = color;
    for (const b of list) g.fillRect(b.x - b.width / 2, b.z - b.depth / 2, b.width, b.depth);
  };
  boxes(layout.blocks, colors.block);
  boxes(layout.parks, colors.park);
  boxes(layout.buildings, colors.building);
  boxes(layout.walls, colors.wall);
  // Places keep their own color, so they are found on the map
  for (const id of PLACE_IDS) {
    const b = layout.places[id].building;
    boxes([b], b.color);
  }
}

/** `minWidth`: drawn at least this wide, so the thin road shows on the big map. Unit: meters. */
export function drawSpeedRoad(
  g: Canvas2D,
  { speedRoad: { road } }: CityLayout,
  colors: MapColors,
  minWidth = 0,
): void {
  const width = Math.max(road.width, minWidth);
  g.fillStyle = colors.road;
  g.fillRect(road.x - width / 2, road.z - road.depth / 2, width, road.depth);
}

/** `lineWidth` in meters. */
export function drawRoute(
  g: Canvas2D,
  layout: CityLayout,
  colors: MapColors,
  lineWidth: number,
): void {
  g.strokeStyle = colors.route;
  g.lineWidth = lineWidth;
  g.lineJoin = 'round';
  g.beginPath();
  for (const [x, z] of layout.route.path) g.lineTo(x, z);
  g.closePath();
  g.stroke();
}

function fillOutlined(g: Canvas2D, color: string, lineWidth: number): void {
  g.fillStyle = color;
  g.strokeStyle = '#000';
  g.lineWidth = lineWidth;
  g.fill();
  g.stroke();
}

/** Circles on the road: places and ways to the speed road and back. */
export function mapDoors(
  layout: CityLayout,
): readonly { readonly door: Point2; readonly color: string }[] {
  return [
    ...PLACE_IDS.map((id) => layout.places[id]).map(({ door, building }) => ({
      door,
      color: building.color,
    })),
    ...layout.portals,
  ];
}

export function drawDoorIcon(g: Canvas2D, [x, y]: Point2, color: string, size: number): void {
  g.beginPath();
  g.roundRect(x - size / 2, y - size / 2, size, size, size / 4);
  fillOutlined(g, color, 1.5);
}

/** The objective: a diamond. */
export function drawObjective(g: Canvas2D, [x, y]: Point2, color: string, size: number): void {
  const s = size * 0.75;
  g.beginPath();
  g.moveTo(x, y - s);
  g.lineTo(x + s, y);
  g.lineTo(x, y + s);
  g.lineTo(x - s, y);
  g.closePath();
  fillOutlined(g, color, 2);
}

/** The bus: an arrow, pointing up when `rotation` is 0. */
export function drawBusArrow(
  g: Canvas2D,
  [x, y]: Point2,
  rotation: number,
  color: string,
  size: number,
): void {
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.beginPath();
  g.moveTo(0, -size / 2);
  g.lineTo(size * 0.4, size / 2);
  g.lineTo(0, size * 0.25);
  g.lineTo(-size * 0.4, size / 2);
  g.closePath();
  fillOutlined(g, color, 2);
  g.restore();
}
