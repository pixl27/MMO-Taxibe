// Browser entry point, loaded by index.html: starts the app shell, which discovers every
// client/src/<module>/module.ts.
import { startClient } from './core/index.ts';

const root = document.getElementById('app');
if (!root) throw new Error('index.html must contain an element with id "app"');

void startClient({ root });
