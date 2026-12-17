// Organism: the big map, opened with M or the button on the minimap, over the game (which goes
// on: this is a shared world). The whole city, or the whole speed road when the bus is there,
// with the places, the mission's route and stops, the objective and the player's bus (playerLocated). Two canvases: the
// map, drawn when it opens or changes, and the moving bus on top.
import {
  cityOpened,
  garageChanged,
  objectiveChanged,
  playerLocated,
  runAssigned,
  type CityLayout,
  type EventBus,
  type GroundPoint,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import {
  areaOf,
  arrowRotation,
  mapView,
  type MapArea,
  type MapView,
} from '../atoms/city-map-math.ts';
import { el } from '../atoms/element.ts';
import type { Point2 } from '../atoms/minimap-math.ts';
import {
  drawBusArrow,
  drawCity,
  drawDoorIcon,
  drawObjective,
  drawRoute,
  drawSpeedRoad,
  mapDoors,
} from '../molecules/map-drawing.ts';

export interface CityMap {
  readonly element: HTMLElement;
  /** Opens and closes it; the HUD puts it on the minimap. */
  readonly button: HTMLElement;
  dispose(): void;
}

export function createCityMap(
  events: EventBus,
  i18n: Translator,
  cfg: UiConfig['map'],
  mini: UiConfig['minimap'],
  touch: boolean,
): CityMap {
  const { colors } = mini;
  const button = el('button', 'minimap__open');
  button.type = 'button';
  if (!touch) button.append(el('kbd', 'minimap__key', i18n.t('ui.map.key')));
  button.append(el('span', '', i18n.t('ui.map.open')));

  const element = el('div', 'city-map');
  element.hidden = true;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', i18n.t('ui.map.title'));
  const title = el('div', 'city-map__title');
  const close = el('button', 'city-map__close', '✕');
  close.type = 'button';
  close.setAttribute('aria-label', i18n.t('ui.map.close'));
  const view = el('div', 'city-map__view');
  const ground = el('canvas', 'city-map__canvas');
  const moving = el('canvas', 'city-map__canvas');
  view.append(ground, moving);
  const legend = el('ul', 'city-map__legend');
  element.append(title, close, view, legend);

  let layout: CityLayout | undefined;
  let objective: GroundPoint | null = null;
  let showRoute = false;
  let inGarage = false;
  let bus: { readonly position: Point2; readonly yaw: number } | undefined;
  /** What is drawn now. */
  let shown: { readonly area: MapArea; readonly map: MapView } | undefined;

  const drawLegend = (area: MapArea): void => {
    if (!layout) return;
    const { places, portals } = layout;
    const items: [string, string, string][] = [['you', colors.player, 'arrow']];
    if (area === 'city') {
      items.push(
        ['coopHouse', places.coopHouse.building.color, 'door'],
        ['garage', places.garage.building.color, 'door'],
        ['fuelStation', places.fuelStation.building.color, 'door'],
      );
    }
    const way = portals.find(({ to }) => to !== area);
    if (way) items.push([way.to, way.color, 'door']);
    if (objective && areaOf(layout, objective) === area) {
      items.push(['objective', colors.objective, 'diamond']);
    }
    if (showRoute && area === 'city') items.push(['route', colors.route, 'line']);
    legend.replaceChildren(
      ...items.map(([key, color, shape]) => {
        const item = el('li', 'city-map__item');
        const mark = el('span', `city-map__mark city-map__mark--${shape}`);
        mark.style.setProperty('--mark', color);
        item.append(mark, el('span', '', i18n.t(`ui.map.legend.${key}`)));
        return item;
      }),
    );
  };

  /** Context of a canvas cleared and sized for the screen, drawing in CSS pixels. */
  const prepare = (canvas: HTMLCanvasElement, size: number): CanvasRenderingContext2D => {
    const ratio = Math.min(window.devicePixelRatio || 1, mini.maxPixelRatio);
    const pixels = Math.round(size * ratio);
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    const g = canvas.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, size, size);
    return g;
  };

  const drawBus = (): void => {
    if (!shown || !bus) return;
    const g = prepare(moving, view.clientWidth);
    const at = shown.map.toMap(bus.position);
    drawBusArrow(g, at, arrowRotation(bus.yaw), colors.player, cfg.playerSizePx);
  };

  const drawMap = (): void => {
    if (element.hidden || !layout) return;
    const size = view.clientWidth;
    if (size === 0) return;
    const area = areaOf(layout, bus?.position ?? [0, 0]);
    const map = mapView(layout, area, size, cfg.marginPx);
    shown = { area, map };
    title.textContent = i18n.t(`ui.map.areas.${area}`);
    const g = prepare(ground, size);
    g.save();
    g.translate(...map.toMap([0, 0]));
    g.scale(map.scale, map.scale);
    if (area === 'city') {
      drawCity(g, layout, colors);
      if (showRoute) drawRoute(g, layout, colors, cfg.routeWidthPx / map.scale);
    } else drawSpeedRoad(g, layout, colors, cfg.roadMinWidthPx / map.scale);
    g.restore();

    if (showRoute && area === 'city') {
      g.font = `700 ${cfg.stopSizePx * 0.65}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const stop of layout.route.stops) {
        const [x, y] = map.toMap(stop.position);
        g.fillStyle = colors.route;
        g.beginPath();
        g.arc(x, y, cfg.stopSizePx / 2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff';
        g.fillText(stop.number === 0 ? i18n.t('ui.map.terminus') : String(stop.number), x, y);
      }
    }
    for (const { door, color } of mapDoors(layout)) {
      if (areaOf(layout, door) === area) drawDoorIcon(g, map.toMap(door), color, cfg.iconSizePx);
    }
    if (objective && areaOf(layout, objective) === area) {
      drawObjective(g, map.toMap(objective), colors.objective, cfg.iconSizePx);
    }
    drawLegend(area);
    drawBus();
  };

  const show = (open: boolean): void => {
    if (open && (!layout || inGarage)) return;
    element.hidden = !open;
    // The mouse is needed for the close button
    if (open) document.exitPointerLock?.();
    drawMap();
  };
  const toggle = (): void => show(element.hidden === true);
  for (const [control, act] of [
    [button, toggle],
    [close, () => show(false)],
  ] as const) {
    control.addEventListener('click', () => {
      control.blur(); // or the handbrake (space) would press it again
      act();
    });
  }
  const onKey = (event: KeyboardEvent): void => {
    if (event.repeat || event.target instanceof HTMLInputElement) return;
    if (event.code === cfg.keys.toggle) toggle();
    else if (event.code === cfg.keys.close) show(false);
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', drawMap);

  const offs = [
    events.on(cityOpened, ({ layout: opened }) => {
      layout = opened;
      drawMap();
    }),
    events.on(runAssigned, (assignment) => {
      showRoute = assignment !== null;
      drawMap();
    }),
    events.on(objectiveChanged, (next) => {
      objective = next?.position ?? null;
      drawMap();
    }),
    events.on(garageChanged, (inside) => {
      inGarage = inside;
      if (inside) show(false);
    }),
    events.on(playerLocated, ({ position, yaw }) => {
      bus = { position: [position[0], position[2]], yaw };
      if (element.hidden || !layout) return;
      if (shown?.area === areaOf(layout, bus.position)) drawBus();
      else drawMap();
    }),
  ];
  return {
    element,
    button,
    dispose() {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', drawMap);
      for (const off of offs) off();
    },
  };
}
