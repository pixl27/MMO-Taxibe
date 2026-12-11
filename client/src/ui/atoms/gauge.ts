// Atom: a round gauge of the dashboard (after "HTML5 Canvas Car Speedometer" by Vladislav Pavlov,
// MIT, docs/credits.md): a black face with minor and major ticks, numbers, an optional red zone
// and a needle on a hub. The face is drawn once (drawGaugeFace); only the needle each frame.
// Angles: canvas convention (0 = right, clockwise), the dial sweeps SWEEP from START.

/** Where the dial starts (value 0), and how far it turns to its end. Unit: radians. */
export const START = (150 * Math.PI) / 180;
export const SWEEP = (240 * Math.PI) / 180;

/** Needle angle of a value on a dial from 0 to `max` (clamped). */
export const needleAngle = (value: number, max: number): number =>
  START + SWEEP * Math.min(Math.max(value / max, 0), 1);

/** End of a dial: `top × headroom`, rounded up to a whole step. */
export const dialMax = (top: number, headroom: number, step: number): number =>
  Math.ceil((top * headroom) / step) * step;

export interface GaugeColors {
  readonly face: string;
  readonly rim: string;
  readonly mark: string;
  readonly danger: string;
  readonly needle: string;
  readonly hub: string;
  readonly hubRim: string;
  readonly text: string;
}

export interface GaugeFace {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** Dial end and the value between two numbers. */
  readonly max: number;
  readonly step: number;
  /** Number shown for a step value (e.g. rpm / 1000). */
  readonly label: (value: number) => string;
  /** Red zone from this value to the end, if any. */
  readonly dangerFrom?: number;
  /** Small text under the centre (unit). */
  readonly unit: string;
}

const RIM = 0.035; // rim width, × radius
const MAJOR = 0.16; // major tick length, × radius
const MINOR = 0.08;
const FONT = 0.15; // number size, × radius
const NUMBERS = 0.7; // number distance from the centre, × radius

export function drawGaugeFace(g: CanvasRenderingContext2D, f: GaugeFace, c: GaugeColors): void {
  const r = f.radius;
  g.save();
  g.translate(f.x, f.y);
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fillStyle = c.face;
  g.fill();
  g.lineWidth = r * RIM;
  g.strokeStyle = c.rim;
  g.stroke();

  const inner = r * (1 - RIM);
  if (f.dangerFrom !== undefined && f.dangerFrom < f.max) {
    g.beginPath();
    g.arc(0, 0, inner - r * MINOR * 0.5, needleAngle(f.dangerFrom, f.max), START + SWEEP);
    g.lineWidth = r * MINOR;
    g.strokeStyle = c.danger;
    g.stroke();
  }

  const steps = Math.round(f.max / f.step);
  g.lineCap = 'butt';
  for (let k = 0; k <= steps * 2; k++) {
    const value = (k * f.step) / 2;
    const a = needleAngle(value, f.max);
    const major = k % 2 === 0;
    const len = r * (major ? MAJOR : MINOR);
    g.beginPath();
    g.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    g.lineTo(Math.cos(a) * (inner - len), Math.sin(a) * (inner - len));
    g.lineWidth = r * (major ? 0.03 : 0.018);
    g.strokeStyle = f.dangerFrom !== undefined && value > f.dangerFrom ? c.danger : c.mark;
    g.stroke();
    if (!major) continue;
    g.fillStyle = c.text;
    g.font = `italic ${Math.round(r * FONT)}px Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(f.label(value), Math.cos(a) * r * NUMBERS, Math.sin(a) * r * NUMBERS);
  }

  g.font = `italic ${Math.round(r * FONT * 0.7)}px Arial, sans-serif`;
  g.fillText(f.unit, 0, -r * 0.3);
  g.restore();
}

/** The needle at `value` and the hub over its base. */
export function drawNeedle(
  g: CanvasRenderingContext2D,
  f: GaugeFace,
  value: number,
  c: GaugeColors,
): void {
  const r = f.radius;
  g.save();
  g.translate(f.x, f.y);
  g.rotate(needleAngle(value, f.max));
  g.beginPath();
  g.moveTo(-r * 0.12, -r * 0.03);
  g.lineTo(r * 0.85, 0);
  g.lineTo(-r * 0.12, r * 0.03);
  g.closePath();
  g.fillStyle = c.needle;
  g.fill();
  g.restore();
  g.beginPath();
  g.arc(f.x, f.y, r * 0.13, 0, Math.PI * 2);
  g.fillStyle = c.hub;
  g.fill();
  g.lineWidth = r * 0.05;
  g.strokeStyle = c.hubRim;
  g.stroke();
}
