// Template: the bus interior editor, assembled from the 3D viewport, the pointer tools and the side
// panel around one InteriorDoc, with keyboard shortcuts. Where vehicles and interiors come from and
// go to is given by the page (the Studio's API), so this works with any storage.
import type { VehicleInterior } from '@taxibe/shared';
import { el } from '../atoms/dom.ts';
import type { EditorSettings } from '../atoms/settings.ts';
import { checkInterior, type CheckOptions } from '../molecules/checks.ts';
import { blankInterior, createInteriorDoc, ops } from '../molecules/interior-doc.ts';
import { createPointerTools, TOOLS } from '../organisms/pointer-tools.ts';
import { createSidePanel } from '../organisms/side-panel.ts';
import { createViewport } from '../organisms/viewport.ts';

export interface EditorVehicle {
  readonly id: string;
  /** URL of the body model. */
  readonly model: string;
  /** Height of the model in the interior frame (body offset minus the ground under the body). */
  readonly modelY: number;
  readonly hasInterior: boolean;
}

export interface InteriorStore {
  listVehicles(): Promise<EditorVehicle[]>;
  /** The saved interior, or undefined when the vehicle has none yet. */
  loadInterior(id: string): Promise<VehicleInterior | undefined>;
  /** Saves; returns the problems that stopped it (empty when saved). */
  saveInterior(id: string, interior: VehicleInterior): Promise<string[]>;
}

export interface InteriorEditorOptions {
  readonly settings: EditorSettings;
  readonly checks: CheckOptions;
  readonly store: InteriorStore;
  /** Vehicle to open first (else the first one). */
  readonly vehicleId?: string;
  /** Called with the vehicle shown, e.g. to keep it in the URL. */
  readonly onVehicle?: (id: string) => void;
}

export async function createInteriorEditor(host: HTMLElement, options: InteriorEditorOptions) {
  const { settings, store } = options;
  const panelHost = el('aside', { class: 'panel' });
  const viewHost = el('main', { class: 'view' });
  host.replaceChildren(el('div', { class: 'interior-editor' }, panelHost, viewHost));

  const doc = createInteriorDoc(blankInterior('none', 0, settings.newFloor as [number, number][]));
  const viewport = createViewport(viewHost, settings);
  const redraw = () => {
    viewport.setFloorY(doc.interior.floorY);
    viewport.show({
      interior: doc.interior,
      selection: doc.selection,
      ...(tools.draft ? { draft: tools.draft } : {}),
    });
  };
  const tools = createPointerTools(viewport, doc, settings, redraw);

  let vehicles: EditorVehicle[] = [];
  let current: EditorVehicle | undefined;

  const panel = createSidePanel(panelHost, doc, tools, settings, {
    loadVehicle: (id) => void open(id),
    save: () => void save(),
    setXray: (on) => viewport.setXray(on),
    viewTop: () => viewport.viewTop(),
    view3d: () => viewport.view3d(),
    setSnap: (step) => tools.setSnap(step),
  });

  const problems = () => checkInterior(doc.interior, options.checks);
  doc.onChange(() => {
    redraw();
    panel.refresh(problems());
    document.title = `${doc.dirty ? '* ' : ''}${current?.id ?? ''} · Bus interior editor`;
  });

  async function open(id: string): Promise<void> {
    const vehicle = vehicles.find((v) => v.id === id);
    if (!vehicle) return;
    if (doc.dirty && current && !window.confirm(`Drop the unsaved changes to "${current.id}"?`)) {
      panel.setVehicles(vehicles, current.id);
      return;
    }
    panel.setStatus(`Loading ${id}…`);
    const [interior] = await Promise.all([
      store.loadInterior(id),
      viewport.loadModel(vehicle.model, vehicle.modelY),
    ]);
    current = vehicle;
    doc.load(
      interior ?? blankInterior(id, settings.newFloorY, settings.newFloor as [number, number][]),
    );
    tools.setTool('select');
    viewport.viewTop();
    panel.setVehicles(vehicles, id);
    panel.setStatus(interior ? `Loaded ${id}` : `${id} has no interior yet: draw one`, 'info');
    options.onVehicle?.(id);
  }

  async function save(): Promise<void> {
    if (!current) return;
    const found = problems();
    if (found.length > 0) {
      panel.setStatus('Fix the problems before saving', 'error');
      return;
    }
    const rounded = doc.rounded(settings.decimals);
    panel.setStatus('Saving…');
    try {
      const refused = await store.saveInterior(current.id, rounded);
      if (refused.length > 0) {
        panel.setStatus(`Not saved: ${refused.join('; ')}`, 'error');
        return;
      }
      doc.edit((draft) => Object.assign(draft, structuredClone(rounded)));
      doc.markSaved();
      current = { ...current, hasInterior: true };
      vehicles = vehicles.map((v) => (v.id === current!.id ? current! : v));
      panel.setVehicles(vehicles, current.id);
      panel.setStatus(`Saved shared/data/vehicle-interiors/${current.id}.json`, 'ok');
    } catch (error) {
      panel.setStatus(`Not saved: ${(error as Error).message}`, 'error');
    }
  }

  const onKey = (event: KeyboardEvent) => {
    const typing =
      event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
    const ctrl = event.ctrlKey || event.metaKey;
    if (ctrl && event.key.toLowerCase() === 's') {
      event.preventDefault();
      void save();
      return;
    }
    if (typing) return;
    const s = doc.selection;
    const turn = (settings.rotateStepDegrees * Math.PI) / 180;
    if (ctrl && event.key.toLowerCase() === 'z') doc.undo();
    else if (ctrl && event.key.toLowerCase() === 'y') doc.redo();
    else if (ctrl && event.key.toLowerCase() === 'd' && s?.kind === 'spot') {
      event.preventDefault();
      let at = s.index;
      const [ox, oz] = settings.duplicateOffset;
      doc.edit((d) => (at = ops.duplicateSpot(d, s.index, [ox!, oz!])));
      doc.select({ kind: 'spot', index: at });
    } else if (ctrl) return;
    else if (event.key >= '1' && event.key <= String(TOOLS.length))
      tools.setTool(TOOLS[Number(event.key) - 1]!);
    else if (event.key === 'Enter') tools.closeFloor();
    else if (event.key === 'Escape') tools.cancel();
    else if ((event.key === 'Delete' || event.key === 'Backspace') && s) {
      let removed = false;
      doc.edit((d) => (removed = ops.remove(d, s)));
      if (removed)
        doc.select(
          s.kind === 'floor' && s.vertex !== undefined
            ? { kind: 'floor', index: s.index }
            : undefined,
        );
    } else if ((event.key === 'q' || event.key === 'e') && s)
      doc.edit((d) => ops.turn(d, s, event.key === 'q' ? turn : -turn));
    else if (event.key === 't') viewport.viewTop();
    else if (event.key === 'v') viewport.view3d();
  };
  window.addEventListener('keydown', onKey);
  const onLeave = (event: BeforeUnloadEvent) => {
    if (doc.dirty) event.preventDefault();
  };
  window.addEventListener('beforeunload', onLeave);

  vehicles = await store.listVehicles();
  panel.setVehicles(vehicles, '');
  const first =
    options.vehicleId && vehicles.some((v) => v.id === options.vehicleId)
      ? options.vehicleId
      : vehicles[0]?.id;
  if (first) await open(first);
  else panel.setStatus('No vehicles in shared/data/vehicles/', 'error');

  return {
    doc,
    dispose() {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onLeave);
      tools.dispose();
      viewport.dispose();
    },
  };
}
