// Template: screen layout while driving. Gauge cluster bottom right (top centre on phones) with
// the warning lights and wear gauges beside it, money and clock, mission card and bus run panel top
// right, the cooperative house panel in the middle, the minimap bottom left, the Training Center (K, button top left) (bottom centre on
// phones, between the steering and pedal buttons), connection status, the leave-seat button top left, the garage popup at its door, the fuel station popup, the speed limit and next road sign (top centre, right column on phones) with the offense notice, the full-screen garage with its repairs list (it hides the rest; a rider sees it without the shop while their driver is inside), touch controls on phones, keyboard help on PCs, the start box
// (name, role, online / offline) and the bus list in the middle, loading screen over everything until the vehicle is
// ready.
import {
  garageChanged,
  garageWatched,
  type EventBus,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import type { AssetLoader } from '../../core/index.ts';
import { el } from '../atoms/element.ts';
import { createHelpBar } from '../molecules/help-bar.ts';
import { createBusList } from '../organisms/bus-list.ts';
import { createCityMap } from '../organisms/city-map.ts';
import { createConnectPanel } from '../organisms/connect-panel.ts';
import { createCoopHousePanel } from '../organisms/coop-house.ts';
import { createDashboard } from '../organisms/dashboard.ts';
import { createGarageDoor } from '../organisms/garage-door.ts';
import { createGarageScreen } from '../organisms/garage-screen.ts';
import { createGarageWatch } from '../organisms/garage-watch.ts';
import { createLoadingOverlay } from '../organisms/loading-overlay.ts';
import { createMinimap } from '../organisms/minimap.ts';
import { createMissionCard } from '../organisms/mission-card.ts';
import { createRunPanel } from '../organisms/run-panel.ts';
import { createServicePanel } from '../organisms/service-panel.ts';
import { createTrafficPanel } from '../organisms/traffic-panel.ts';
import { createTouchControls } from '../organisms/touch-controls.ts';
import { createTrainingCenter } from '../organisms/training-center.ts';
import { createTravelDoor } from '../organisms/travel-door.ts';
import { createVehicleLights } from '../organisms/vehicle-lights.ts';
import { createWalletPanel } from '../organisms/wallet-panel.ts';

export interface DrivingHudOptions {
  readonly root: HTMLElement;
  readonly events: EventBus;
  readonly i18n: Translator;
  readonly assets: AssetLoader;
  readonly cfg: UiConfig;
  /** Phone or tablet: touch controls instead of keyboard help. */
  readonly touch: boolean;
}

export function mountDrivingHud(o: DrivingHudOptions): () => void {
  const layer = el('div', 'ui-layer');
  const t = o.cfg.touch;
  layer.style.setProperty(
    '--button-size',
    `clamp(${t.buttonMinPx}px, ${t.buttonSizeVh}vh, ${t.buttonMaxPx}px)`,
  );
  layer.style.setProperty('--button-small-factor', String(t.smallButtonFactor));
  layer.style.setProperty('--ui-margin', `${t.marginPx}px`);

  const dashboard = createDashboard(o.events, o.i18n, o.cfg.dashboard, o.touch);
  const lights = createVehicleLights(o.events, o.i18n, o.touch);
  const service = createServicePanel(o.events, o.i18n);
  const traffic = createTrafficPanel(o.events, o.i18n, o.cfg.traffic);
  layer.style.setProperty(
    '--dashboard-space',
    `${o.touch ? o.cfg.dashboard.touchWidthPx : o.cfg.dashboard.widthPx}px`,
  );
  const loading = createLoadingOverlay(o.assets, o.events, o.i18n);
  const runPanel = createRunPanel(o.events, o.i18n);
  const wallet = createWalletPanel(o.events, o.i18n);
  const missionCard = createMissionCard(o.events, o.i18n);
  const coopHouse = createCoopHousePanel(o.events, o.i18n);
  const minimap = createMinimap(o.events, o.cfg.minimap, o.touch);
  const cityMap = createCityMap(o.events, o.i18n, o.cfg.map, o.cfg.minimap, o.touch);
  minimap.element.append(cityMap.button);
  const training = createTrainingCenter(o.events, o.i18n, o.cfg.training, o.touch);
  layer.style.setProperty(
    '--minimap-space',
    `${o.touch ? 0 : o.cfg.minimap.sizePx + o.cfg.touch.marginPx}px`,
  );
  const garageDoor = createGarageDoor(o.events, o.i18n, o.cfg.garage, o.touch);
  const travelDoor = createTravelDoor(o.events, o.i18n, o.cfg.garage, o.cfg.travel, o.touch);
  // Before the screen is told: it measures its cards when shown, with the rest already hidden
  const offGarage = o.events.on(garageChanged, (inside) =>
    layer.classList.toggle('is-in-garage', inside),
  );
  const offWatched = o.events.on(garageWatched, (inside) =>
    layer.classList.toggle('is-in-garage', inside),
  );
  const garageWatch = createGarageWatch(o.events, o.i18n);
  const garage = createGarageScreen({
    events: o.events,
    i18n: o.i18n,
    cfg: o.cfg.garage,
    touch: o.touch,
    onLeave: () => garageDoor.leave(),
  });
  garage.element.append(service.repairs);
  const connect = createConnectPanel(o.events, o.i18n, o.cfg.connect);
  const [startBox, connectionStatus] = connect.elements;
  const busList = createBusList(o.events, o.i18n);
  const [leaveSeat, busPanel] = busList.elements;
  const topLeft = el('div', 'ui-top-left');
  topLeft.append(connectionStatus!, leaveSeat!, training.button);
  const topRight = el('div', 'ui-top-right');
  topRight.append(wallet.element, missionCard.element, runPanel.element);
  // Top centre on a PC; on phones the gauges are there, so it joins the right column
  (o.touch ? topRight : layer).append(traffic.signal);
  layer.append(
    dashboard.element,
    lights.element,
    service.station,
    traffic.notice,
    topRight,
    topLeft,
    coopHouse.element,
    minimap.element,
    startBox!,
    busPanel!,
  );
  let help: ReturnType<typeof createHelpBar> | undefined;
  if (o.touch) layer.append(createTouchControls(o.events, o.i18n));
  else {
    help = createHelpBar(o.i18n);
    topLeft.append(help.element);
  }
  layer.append(
    cityMap.element,
    training.element,
    garage.element,
    garageWatch.element,
    ...garageDoor.elements,
    ...travelDoor.elements,
    loading.element,
  );
  o.root.append(layer);
  return () => {
    dashboard.dispose();
    lights.dispose();
    service.dispose();
    traffic.dispose();
    runPanel.dispose();
    wallet.dispose();
    missionCard.dispose();
    coopHouse.dispose();
    minimap.dispose();
    cityMap.dispose();
    training.dispose();
    offGarage();
    offWatched();
    garageWatch.dispose();
    garage.dispose();
    garageDoor.dispose();
    travelDoor.dispose();
    connect.dispose();
    busList.dispose();
    loading.dispose();
    help?.dispose();
    layer.remove();
  };
}
