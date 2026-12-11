// Template: screen layout while driving. HUD at the top, bus run panel top right, connection
// status and garage top left, touch controls on phones, keyboard help on PCs, the start box
// (name, role, online / offline) and the bus list in the middle, loading screen over everything until the vehicle is
// ready.
import type { EventBus, Translator, UiConfig } from '@taxibe/shared';
import type { AssetLoader } from '../../core/index.ts';
import { el } from '../atoms/element.ts';
import { createHelpBar } from '../molecules/help-bar.ts';
import { createBusList } from '../organisms/bus-list.ts';
import { createConnectPanel } from '../organisms/connect-panel.ts';
import { createHud } from '../organisms/hud.ts';
import { createGaragePanel } from '../organisms/garage-panel.ts';
import { createLoadingOverlay } from '../organisms/loading-overlay.ts';
import { createRunPanel } from '../organisms/run-panel.ts';
import { createTouchControls } from '../organisms/touch-controls.ts';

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

  const hud = createHud(o.events, o.i18n);
  const loading = createLoadingOverlay(o.assets, o.events, o.i18n);
  const runPanel = createRunPanel(o.events, o.i18n);
  const garage = createGaragePanel(o.events, o.i18n, o.cfg.garage);
  const connect = createConnectPanel(o.events, o.i18n, o.cfg.connect);
  const [startBox, connectionStatus] = connect.elements;
  const busList = createBusList(o.events, o.i18n);
  const [leaveSeat, busPanel] = busList.elements;
  const topLeft = el('div', 'ui-top-left');
  topLeft.append(connectionStatus!, leaveSeat!, ...garage.elements);
  layer.append(hud.element, runPanel.element, topLeft, startBox!, busPanel!);
  let help: ReturnType<typeof createHelpBar> | undefined;
  if (o.touch) layer.append(createTouchControls(o.events, o.i18n));
  else {
    help = createHelpBar(o.i18n);
    topLeft.append(help.element);
  }
  layer.append(loading.element);
  o.root.append(layer);
  return () => {
    hud.dispose();
    runPanel.dispose();
    garage.dispose();
    connect.dispose();
    busList.dispose();
    loading.dispose();
    help?.dispose();
    layer.remove();
  };
}
