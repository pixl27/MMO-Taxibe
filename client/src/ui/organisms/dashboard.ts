// Organism: the gauge cluster, a rev counter and a speedometer side by side (after "HTML5 Canvas
// Car Speedometer" by Vladislav Pavlov, MIT, docs/credits.md). Driven by the engine: the rev
// counter shows the gearbox rpm with a red zone past the vehicle's redline, the speedometer the
// road speed on a dial sized to the vehicle; the needles follow with a little lag, like real ones.
// The gear (R when reversing) and the trip distance sit in small displays under the hubs.
// The faces are drawn once per vehicle into an offscreen canvas; each frame copies them and
// draws the needles and displays: one 2D canvas. Hidden while the player rides in someone else's
// bus (a receveur): those gauges aren't theirs.
import {
  playerVehicleTuned,
  ridingChanged,
  vehicleSpawned,
  vehicleTelemetry,
  type EventBus,
  type Translator,
  type UiConfig,
} from '@taxibe/shared';
import { el } from '../atoms/element.ts';
import { dialMax, drawGaugeFace, drawNeedle, type GaugeFace } from '../atoms/gauge.ts';

export interface Dashboard {
  readonly element: HTMLCanvasElement;
  dispose(): void;
}

// Layout in canvas units (the canvas is scaled to its CSS width)
const WIDTH = 420;
const HEIGHT = 250;
const METERS_PER_KM = 1000;
const SECONDS_PER_HOUR = 3600;
const MS_PER_SECOND = 1000;

export function createDashboard(
  events: EventBus,
  i18n: Translator,
  c: UiConfig['dashboard'],
  touch: boolean,
): Dashboard {
  const element = el('canvas', `dashboard${touch ? ' dashboard--touch' : ''}`);
  const width = touch ? c.touchWidthPx : c.widthPx;
  const ratio = Math.min(window.devicePixelRatio || 1, c.maxPixelRatio) * (width / WIDTH);
  element.width = Math.round(WIDTH * ratio);
  element.height = Math.round(HEIGHT * ratio);
  element.style.setProperty('--dashboard-width', `${width}px`);
  element.hidden = true;
  const g = element.getContext('2d')!;
  const faces = document.createElement('canvas');
  faces.width = element.width;
  faces.height = element.height;

  let tach: GaugeFace | undefined;
  let speedo: GaugeFace | undefined;

  const display = (text: string, x: number, y: number, w: number, h: number): void => {
    g.fillStyle = c.colors.display;
    g.beginPath();
    g.roundRect(x - w / 2, y - h / 2, w, h, h / 5);
    g.fill();
    g.fillStyle = c.colors.text;
    g.font = `bold ${Math.round(h * 0.75)}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y + 1);
  };

  let spawned = false;
  let riding = false;
  const show = (): void => {
    element.hidden = !spawned || riding;
  };

  let rpm = 0;
  let speed = 0;
  let tripMeters = 0;
  let last = 0;

  const drawFaces = (maxSpeedKmh: number, redlineRpm: number): void => {
    tach = {
      x: 118,
      y: 140,
      radius: 100,
      max: dialMax(redlineRpm, 1, c.rpmStep) + c.rpmStep,
      step: c.rpmStep,
      label: (value) => String(value / c.rpmStep),
      dangerFrom: redlineRpm,
      unit: i18n.t('ui.dashboard.rpmUnit'),
    };
    speedo = {
      x: 296,
      y: 125,
      radius: 120,
      max: dialMax(maxSpeedKmh, c.speedHeadroom, c.speedStepKmh),
      step: c.speedStepKmh,
      label: String,
      unit: i18n.t('ui.dashboard.speedUnit'),
    };
    const f = faces.getContext('2d')!;
    f.setTransform(ratio, 0, 0, ratio, 0, 0);
    f.clearRect(0, 0, WIDTH, HEIGHT);
    drawGaugeFace(f, tach, c.colors);
    drawGaugeFace(f, speedo, c.colors);
  };

  const offs = [
    events.on(vehicleSpawned, ({ maxSpeedKmh, redlineRpm }) => {
      drawFaces(maxSpeedKmh, redlineRpm);
      tripMeters = 0;
      spawned = true;
      show();
    }),
    events.on(ridingChanged, (ride) => {
      riding = ride !== null;
      show();
    }),
    // Parts changed the top speed: the dial follows
    events.on(playerVehicleTuned, ({ spec }) =>
      drawFaces(spec.performance.maxSpeedKmh, spec.gearbox.redlineRpm),
    ),
    events.on(vehicleTelemetry, (t) => {
      if (!tach || !speedo) return;
      const now = performance.now();
      const dt = last === 0 ? 0 : (now - last) / MS_PER_SECOND;
      last = now;
      const follow = 1 - Math.exp(-c.needleResponse * dt);
      rpm += (t.rpm - rpm) * follow;
      speed += (Math.abs(t.speedKmh) - speed) * follow;
      tripMeters += ((Math.abs(t.speedKmh) * METERS_PER_KM) / SECONDS_PER_HOUR) * dt;

      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, element.width, element.height);
      g.drawImage(faces, 0, 0);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      const reversing = t.speedKmh < -1;
      display(
        reversing ? i18n.t('ui.dashboard.reverse') : String(t.gear),
        tach.x,
        tach.y + 52,
        30,
        24,
      );
      const km = (tripMeters / METERS_PER_KM).toFixed(1);
      display(i18n.t('ui.dashboard.trip', { km }), speedo.x, speedo.y + 62, 86, 22);
      drawNeedle(g, tach, rpm, c.colors);
      drawNeedle(g, speedo, speed, c.colors);
    }),
  ];
  return {
    element,
    dispose() {
      for (const off of offs) off();
    },
  };
}
