// Taxi-be Studio (design notes 7): internal tools that save game data. One tool so far, the bus
// interior editor (M29, tools/studio/vehicles/); later tools get their own folder and a menu here.
import './studio.css';
import { openInteriorEditor } from './vehicles/pages/interior-editor-page.ts';

void openInteriorEditor(document.getElementById('app')!);
