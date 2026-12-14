// Page: the bus interior editor filled with real content: the vehicles and interiors in
// shared/data/ (through the Studio's /api/ routes), the editor settings, and the receveur's reach
// from the game's own config (client/receveur.json), so the reach check matches the game.
import type { VehicleInterior } from '@taxibe/shared';
import receveur from '../../../../shared/config/client/receveur.json' with { type: 'json' };
import { editorSettings } from '../atoms/settings.ts';
import {
  createInteriorEditor,
  type EditorVehicle,
  type InteriorStore,
} from '../templates/interior-editor.ts';

interface VehicleSummary {
  readonly id: string;
  readonly model: string;
  readonly bodyOffsetY: number;
  readonly ground: number;
  readonly hasInterior: boolean;
}

const store: InteriorStore = {
  async listVehicles(): Promise<EditorVehicle[]> {
    const response = await fetch('/api/vehicles');
    const vehicles = (await response.json()) as VehicleSummary[];
    return vehicles.map((v) => ({
      id: v.id,
      model: `/${v.model}`,
      modelY: v.bodyOffsetY - v.ground,
      hasInterior: v.hasInterior,
    }));
  },
  async loadInterior(id) {
    const response = await fetch(`/api/interiors/${encodeURIComponent(id)}`);
    return response.ok ? ((await response.json()) as VehicleInterior) : undefined;
  },
  async saveInterior(id, interior) {
    const response = await fetch(`/api/interiors/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(interior),
    });
    const result = (await response.json()) as { ok: boolean; problems?: string[] };
    return result.ok ? [] : (result.problems ?? [`HTTP ${response.status}`]);
  },
};

export function openInteriorEditor(host: HTMLElement) {
  const vehicleId = new URLSearchParams(location.hash.slice(1)).get('vehicle') ?? undefined;
  return createInteriorEditor(host, {
    settings: editorSettings,
    checks: {
      reachMeters: receveur.reachMeters,
      doorMaxDistanceFromFloor: editorSettings.doorMaxDistanceFromFloor,
      minSpotGap: editorSettings.minSpotGap,
      sameLevelHeight: editorSettings.sameLevelHeight,
    },
    store,
    ...(vehicleId ? { vehicleId } : {}),
    onVehicle: (id) => history.replaceState(null, '', `#vehicle=${id}`),
  });
}
