// Organism: the editor's side panel. Vehicle choice and saving, the tools, view options, the list
// of everything placed (spots in fill order), the selected item's numbers, and the problems that
// block saving. Changes go through the InteriorDoc, so they can be undone.
import { spotFillOrder, type VehicleInterior } from '@taxibe/shared';
import { button, el, numberField as rawNumberField, textField } from '../atoms/dom.ts';
import { directionYaw, roundTo, yawDirection } from '../atoms/geometry.ts';
import type { EditorSettings } from '../atoms/settings.ts';
import type { Problem } from '../molecules/checks.ts';
import { spotLabels } from '../molecules/checks.ts';
import { ops, sameSelection, type InteriorDoc, type Selection } from '../molecules/interior-doc.ts';
import { TOOLS, type PointerTools, type Tool } from './pointer-tools.ts';

const TOOL_NAMES: Record<Tool, string> = {
  select: 'Select / move',
  floor: 'Draw floor',
  door: 'Door',
  seat: 'Seat',
  stand: 'Standing place',
  receveurStart: 'Receveur start',
  driverSeat: 'Driver seat',
};

export interface PanelActions {
  loadVehicle(id: string): void;
  save(): void;
  setXray(on: boolean): void;
  viewTop(): void;
  view3d(): void;
  setSnap(step: number): void;
}

export interface SidePanel {
  setVehicles(vehicles: readonly { id: string; hasInterior: boolean }[], current: string): void;
  setStatus(text: string, kind?: 'ok' | 'error' | 'info'): void;
  refresh(problems: readonly Problem[]): void;
}

const deg = (radians: number) => Math.round(((radians * 180) / Math.PI) * 10) / 10;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

export function createSidePanel(
  host: HTMLElement,
  doc: InteriorDoc,
  tools: PointerTools,
  settings: EditorSettings,
  actions: PanelActions,
): SidePanel {
  const vehicleSelect = el('select');
  vehicleSelect.addEventListener('change', () => actions.loadVehicle(vehicleSelect.value));
  const saveButton = button('Save', actions.save, 'Ctrl+S');
  const status = el('div', { class: 'status' });

  const toolButtons = new Map<Tool, HTMLButtonElement>();
  const toolBar = el('div', { class: 'tools' });
  TOOLS.forEach((tool, index) => {
    const b = button(TOOL_NAMES[tool], () => tools.setTool(tool), `Key ${index + 1}`);
    toolButtons.set(tool, b);
    toolBar.append(b);
  });
  const floorHint = el('p', { class: 'hint' });
  floorHint.textContent =
    'Click to add points; click the first point or press Enter to close. Esc cancels.';
  const markTool = (tool: Tool) => {
    toolButtons.forEach((b, t) => b.classList.toggle('active', t === tool));
    floorHint.hidden = tool !== 'floor';
  };
  tools.onToolChange(markTool);
  markTool(tools.tool);

  const xray = el('input', { type: 'checkbox', checked: '' });
  xray.addEventListener('change', () => actions.setXray(xray.checked));
  const snapSelect = el('select');
  for (const step of settings.snapSteps) {
    const option = el('option', { value: String(step) });
    option.textContent = step === 0 ? 'off' : `${step} m`;
    option.selected = step === settings.defaultSnap;
    snapSelect.append(option);
  }
  snapSelect.addEventListener('change', () => actions.setSnap(Number(snapSelect.value)));
  const viewRow = el(
    'div',
    { class: 'row' },
    button('Top view', actions.viewTop, 'T'),
    button('3D view', actions.view3d, 'V'),
    el('label', { class: 'inline' }, xray, 'See-through body'),
    el('label', { class: 'inline' }, 'Snap ', snapSelect),
  );

  const floorHeight = el('div');
  const summary = el('div', { class: 'summary' });
  const properties = el('div', { class: 'properties' });
  const list = el('div', { class: 'list' });
  const problemList = el('ul', { class: 'problems' });

  host.append(
    el('h1', {}, 'Bus interior editor'),
    el(
      'div',
      { class: 'row' },
      el('label', { class: 'inline' }, 'Vehicle ', vehicleSelect),
      saveButton,
    ),
    status,
    el('h2', {}, 'Tools'),
    toolBar,
    floorHint,
    el('h2', {}, 'View'),
    viewRow,
    floorHeight,
    el('h2', {}, 'Selected'),
    properties,
    el('h2', {}, 'Problems'),
    problemList,
    el('h2', {}, 'Interior'),
    summary,
    list,
    el(
      'p',
      { class: 'hint' },
      'Left drag: move · Right drag: turn the view · Middle drag / Shift: pan · Wheel: zoom · Q/E: turn · Del: delete · Ctrl+Z / Ctrl+Y: undo / redo',
    ),
  );

  let shownSelection: Selection | undefined;
  let shownProperties = '';

  /** Number fields show values rounded like the saved file. */
  const numberField = (
    label: string,
    value: number,
    onChange: (value: number) => void,
    step?: number,
  ) => rawNumberField(label, roundTo(value, settings.decimals), onChange, step);

  const edit = (change: (draft: VehicleInterior) => void) => doc.edit(change);

  function renderProperties(): void {
    const s = doc.selection;
    const interior = doc.interior;
    const key = JSON.stringify([s, s && selectionData(interior, s)]);
    // Don't rebuild under the user's typing; do rebuild when the data changed elsewhere
    if (sameSelection(s, shownSelection) && key === shownProperties) return;
    if (sameSelection(s, shownSelection) && properties.contains(document.activeElement)) return;
    shownSelection = s;
    shownProperties = key;
    properties.replaceChildren();
    if (!s) {
      properties.append(
        el('p', { class: 'hint' }, 'Nothing selected. Click a marker in the view or the list.'),
      );
      return;
    }
    const remove = () => {
      const target = s;
      let removed = false;
      edit((d) => (removed = ops.remove(d, target)));
      if (removed)
        doc.select(
          target.kind === 'floor' && target.vertex !== undefined
            ? { kind: 'floor', index: target.index }
            : undefined,
        );
    };
    switch (s.kind) {
      case 'floor': {
        const polygon = interior.walkable[s.index]!;
        properties.append(el('div', {}, `Floor ${s.index + 1}: ${polygon.length} points`));
        if (s.vertex !== undefined) {
          const [x, z] = polygon[s.vertex]!;
          const v = s.vertex;
          properties.append(
            el('div', {}, `Point ${v + 1}`),
            numberField('x (left +)', x, (value) =>
              edit((d) => ops.moveVertex(d, s.index, v, [value, z])),
            ),
            numberField('z (forward +)', z, (value) =>
              edit((d) => ops.moveVertex(d, s.index, v, [x, value])),
            ),
          );
        }
        properties.append(
          el(
            'div',
            { class: 'row' },
            button('Insert point after', () => {
              let at = 0;
              edit((d) => (at = ops.insertVertex(d, s.index, s.vertex ?? polygon.length - 1)));
              doc.select({ kind: 'floor', index: s.index, vertex: at });
            }),
            s.vertex !== undefined && button('Delete point', remove),
            button('Delete floor', () => {
              edit((d) => ops.remove(d, { kind: 'floor', index: s.index }));
              doc.select(undefined);
            }),
          ),
        );
        break;
      }
      case 'door': {
        const door = interior.doors[s.index]!;
        properties.append(
          textField('Id', door.id, (value) => edit((d) => ops.setDoor(d, s.index, { id: value }))),
          numberField('x (left +)', door.position[0], (value) =>
            edit((d) => ops.setDoor(d, s.index, { position: [value, door.position[1]] })),
          ),
          numberField('z (forward +)', door.position[1], (value) =>
            edit((d) => ops.setDoor(d, s.index, { position: [door.position[0], value] })),
          ),
          numberField(
            'Outward (°)',
            deg(directionYaw(door.outward)),
            (value) => {
              const [x, z] = yawDirection(rad(value));
              edit((d) => ops.setDoor(d, s.index, { outward: [x, z] }));
            },
            1,
          ),
          el('div', { class: 'row' }, button('Delete door', remove)),
        );
        break;
      }
      case 'spot': {
        const spot = interior.spots[s.index]!;
        const kind = el('select');
        for (const value of ['seat', 'stand'] as const) {
          const option = el('option', { value });
          option.textContent = value === 'seat' ? 'Seat' : 'Standing place';
          option.selected = spot.kind === value;
          kind.append(option);
        }
        kind.addEventListener('change', () => {
          const next = kind.value as 'seat' | 'stand';
          const y =
            next === 'seat' ? interior.floorY + settings.seatHeightAboveFloor : interior.floorY;
          edit((d) =>
            ops.setSpot(d, s.index, {
              kind: next,
              position: [spot.position[0], y, spot.position[2]],
            }),
          );
        });
        const [x, y, z] = spot.position;
        properties.append(
          el('div', {}, spotLabels(interior)(s.index)),
          el('label', { class: 'field' }, el('span', {}, 'Kind'), kind),
          numberField('x (left +)', x, (value) =>
            edit((d) => ops.setSpot(d, s.index, { position: [value, y, z] })),
          ),
          numberField('y (height)', y, (value) =>
            edit((d) => ops.setSpot(d, s.index, { position: [x, value, z] })),
          ),
          numberField('z (forward +)', z, (value) =>
            edit((d) => ops.setSpot(d, s.index, { position: [x, y, value] })),
          ),
          numberField(
            'Facing (°)',
            deg(spot.yaw),
            (value) => edit((d) => ops.setSpot(d, s.index, { yaw: rad(value) })),
            1,
          ),
          el(
            'div',
            { class: 'row' },
            button('Fill earlier', () => {
              let at = s.index;
              edit((d) => (at = ops.reorderSpot(d, s.index, -1)));
              doc.select({ kind: 'spot', index: at });
            }),
            button('Fill later', () => {
              let at = s.index;
              edit((d) => (at = ops.reorderSpot(d, s.index, 1)));
              doc.select({ kind: 'spot', index: at });
            }),
            button(
              'Duplicate',
              () => {
                let at = s.index;
                const [ox, oz] = settings.duplicateOffset;
                edit((d) => (at = ops.duplicateSpot(d, s.index, [ox!, oz!])));
                doc.select({ kind: 'spot', index: at });
              },
              'Ctrl+D',
            ),
            button('Delete', remove),
          ),
        );
        break;
      }
      case 'receveurStart': {
        const start = interior.receveurStart;
        properties.append(
          el('div', {}, 'Where a receveur appears when joining the bus'),
          numberField('x (left +)', start.position[0], (value) =>
            edit((d) => (d.receveurStart.position = [value, start.position[1]])),
          ),
          numberField('z (forward +)', start.position[1], (value) =>
            edit((d) => (d.receveurStart.position = [start.position[0], value])),
          ),
          numberField(
            'Facing (°)',
            deg(start.yaw),
            (value) => edit((d) => (d.receveurStart.yaw = rad(value))),
            1,
          ),
        );
        break;
      }
      case 'driverSeat': {
        const seat = interior.driverSeat;
        const [x, y, z] = seat.position;
        properties.append(
          el('div', {}, 'Where the driver sits'),
          numberField('x (left +)', x, (value) =>
            edit((d) => (d.driverSeat.position = [value, y, z])),
          ),
          numberField('y (height)', y, (value) =>
            edit((d) => (d.driverSeat.position = [x, value, z])),
          ),
          numberField('z (forward +)', z, (value) =>
            edit((d) => (d.driverSeat.position = [x, y, value])),
          ),
          numberField(
            'Facing (°)',
            deg(seat.yaw),
            (value) => edit((d) => (d.driverSeat.yaw = rad(value))),
            1,
          ),
        );
        break;
      }
    }
  }

  function renderList(): void {
    const interior = doc.interior;
    const item = (label: string, target: Selection) => {
      const b = button(label, () => doc.select(target));
      b.classList.toggle(
        'active',
        sameSelection(doc.selection, target) ||
          (target.kind === 'floor' &&
            doc.selection?.kind === 'floor' &&
            doc.selection.index === target.index),
      );
      return b;
    };
    const label = spotLabels(interior);
    list.replaceChildren(
      el('h3', {}, 'Floor'),
      ...interior.walkable.map((polygon, index) =>
        item(`Floor ${index + 1} (${polygon.length} points)`, { kind: 'floor', index }),
      ),
      el('h3', {}, 'Doors'),
      ...interior.doors.map((door, index) => item(door.id, { kind: 'door', index })),
      el('h3', {}, 'Passengers (fill order)'),
      ...spotFillOrder(interior).map((index) => item(label(index), { kind: 'spot', index })),
      el('h3', {}, 'Crew'),
      item('Receveur start', { kind: 'receveurStart' }),
      item('Driver seat', { kind: 'driverSeat' }),
    );
    const seats = interior.spots.filter((spot) => spot.kind === 'seat').length;
    summary.textContent = `Capacity ${interior.spots.length}: ${seats} seats, ${interior.spots.length - seats} standing`;
  }

  function renderFloorHeight(): void {
    if (floorHeight.contains(document.activeElement)) return;
    floorHeight.replaceChildren(
      numberField('Floor height (m)', doc.interior.floorY, (value) =>
        edit((d) => {
          const by = value - d.floorY;
          d.floorY = value;
          // Spots and the driver's seat keep their height above the floor
          for (const spot of d.spots) spot.position[1] += by;
          d.driverSeat.position[1] += by;
        }),
      ),
    );
  }

  return {
    setVehicles(vehicles, current) {
      vehicleSelect.replaceChildren(
        ...vehicles.map((vehicle) => {
          const option = el('option', { value: vehicle.id });
          option.textContent = vehicle.hasInterior ? vehicle.id : `${vehicle.id} (new)`;
          option.selected = vehicle.id === current;
          return option;
        }),
      );
    },
    setStatus(text, kind = 'info') {
      status.textContent = text;
      status.dataset['kind'] = kind;
    },
    refresh(problems) {
      renderFloorHeight();
      renderProperties();
      renderList();
      problemList.replaceChildren(
        ...(problems.length === 0
          ? [el('li', { class: 'ok' }, 'None: ready to save')]
          : problems.map((problem) => {
              const li = el('li', {}, problem.message);
              const target = problem.target;
              if (target) {
                li.classList.add('link');
                li.addEventListener('click', () => doc.select(target));
              }
              return li;
            })),
      );
      saveButton.disabled = problems.length > 0;
      saveButton.textContent = doc.dirty ? 'Save *' : 'Save';
    },
  };
}

function selectionData(interior: VehicleInterior, s: Selection): unknown {
  switch (s.kind) {
    case 'floor':
      return interior.walkable[s.index];
    case 'door':
      return interior.doors[s.index];
    case 'spot':
      return interior.spots[s.index];
    case 'receveurStart':
      return interior.receveurStart;
    case 'driverSeat':
      return interior.driverSeat;
  }
}
