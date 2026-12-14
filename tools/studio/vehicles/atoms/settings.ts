// Atom: the editor's tunable settings (tools/studio/vehicles/editor.json): snapping, check
// thresholds, marker sizes and colors. Unit: meters unless the name says otherwise.
import settings from '../editor.json' with { type: 'json' };

export type EditorSettings = typeof settings;
export const editorSettings: EditorSettings = settings;
