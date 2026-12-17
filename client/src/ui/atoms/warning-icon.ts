// Atom: a dashboard warning light icon, a small line drawing (24 × 24, drawn in currentColor so
// CSS colours it off, amber or red). Made with DOM calls, never HTML strings (design-notes 1.18).
const SVG = 'http://www.w3.org/2000/svg';

export type WarningIconId = 'fuel' | 'tyres' | 'brakes' | 'engineHot' | 'engine' | 'handbrake';

/** Path data of each icon: original simple shapes in the spirit of car dashboard symbols. */
const PATHS: Readonly<Record<WarningIconId, readonly string[]>> = {
  // Fuel pump with its hose
  fuel: [
    'M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16',
    'M3 21h14',
    'M7 7h6v4H7z',
    'M15 9h2l2 2v7a1.5 1.5 0 0 0 3 0V9l-3-3',
  ],
  // Tyre seen in section, with an exclamation mark
  tyres: ['M5 6c-2 3-2 9 0 12', 'M19 6c2 3 2 9 0 12', 'M5 18h14', 'M12 8v5', 'M12 15.5v.5'],
  // Brake disc between two pads, with an exclamation mark
  brakes: [
    'M12 4a8 8 0 1 0 0.01 0',
    'M3 6a11 11 0 0 0 0 12',
    'M21 6a11 11 0 0 1 0 12',
    'M12 8v5',
    'M12 15.5v.5',
  ],
  // Thermometer in coolant waves
  engineHot: [
    'M12 3v11',
    'M10 3h4',
    'M10 7h2',
    'M10 10h2',
    'M12 14a2.5 2.5 0 1 0 0.01 0',
    'M3 20c2-1.5 4 1.5 6 0s4 1.5 6 0 4 1.5 6 0',
  ],
  // Engine block
  engine: ['M4 10h2V8h3V6h6v2h3l2 3v5h-2v3H8l-2-2H4z', 'M2 11v5', 'M9 6V4h6'],
  // Handbrake: P in a circle between brackets
  handbrake: [
    'M12 4a8 8 0 1 0 0.01 0',
    'M3 6a11 11 0 0 0 0 12',
    'M21 6a11 11 0 0 1 0 12',
    'M10 16V8h3a2 2 0 0 1 0 4h-3',
  ],
};

export function warningIcon(id: WarningIconId): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of PATHS[id]) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
