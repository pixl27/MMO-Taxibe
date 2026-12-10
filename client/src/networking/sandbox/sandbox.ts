// Networking sandbox: connects to the local game server and draws every player as a dot.
// The local player is predicted (moves at once), the others are interpolated.
// Open with `pnpm dev:client`, then /src/networking/sandbox/index.html. Developer text only.
import {
  connectionStatusChanged,
  connectRequested,
  disconnectRequested,
  moveIntentChanged,
  playersRendered,
  type PlayerView,
} from '@taxibe/shared';
import { defineClientModule, startClient, type ClientContext } from '../../core/index.ts';
import { createNetworkingModule } from '../module.ts';

/** Sandbox drawing scale and dot size (developer page only). */
const PIXELS_PER_METER = 4;
const DOT_RADIUS_PX = 8;

const canvas = document.getElementById('view') as HTMLCanvasElement;
const draw = canvas.getContext('2d') as CanvasRenderingContext2D;
const statusLine = document.getElementById('status') as HTMLElement;
const keys = new Set<string>();
let context: ClientContext | undefined;

function drawPlayers(players: readonly PlayerView[]): void {
  draw.clearRect(0, 0, canvas.width, canvas.height);
  const me = players.find((p) => p.local);
  // Keep the local player in the middle
  const originX = canvas.width / 2 - (me?.x ?? 0) * PIXELS_PER_METER;
  const originY = canvas.height / 2 + (me?.z ?? 0) * PIXELS_PER_METER;
  for (const p of players) {
    const x = originX + p.x * PIXELS_PER_METER;
    const y = originY - p.z * PIXELS_PER_METER;
    draw.globalAlpha = p.connected ? 1 : 0.35;
    draw.fillStyle = p.local ? '#1565c0' : '#c62828';
    draw.beginPath();
    draw.arc(x, y, DOT_RADIUS_PX, 0, Math.PI * 2);
    draw.fill();
    draw.strokeStyle = '#222';
    draw.beginPath();
    draw.moveTo(x, y);
    draw.lineTo(
      x + Math.sin(p.heading) * DOT_RADIUS_PX * 2,
      y - Math.cos(p.heading) * DOT_RADIUS_PX * 2,
    );
    draw.stroke();
    draw.fillStyle = '#222';
    draw.fillText(p.connected ? p.name : `${p.name} (dropped)`, x + DOT_RADIUS_PX + 2, y - 4);
  }
  draw.globalAlpha = 1;
}

function sendIntent(): void {
  const forward = keys.has('w') || keys.has('arrowup') ? 1 : 0;
  const back = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
  const left = keys.has('a') || keys.has('arrowleft') ? 1 : 0;
  const right = keys.has('d') || keys.has('arrowright') ? 1 : 0;
  context?.events.emit(moveIntentChanged, { throttle: forward - back, steer: right - left });
}

const sandbox = defineClientModule({
  id: 'sandbox',
  init(ctx) {
    context = ctx;
    ctx.events.on(connectionStatusChanged, (s) => {
      const text = ctx.i18n.t(`networking.status.${s.status}`);
      statusLine.textContent = s.reasonKey ? `${text}: ${ctx.i18n.t(s.reasonKey)}` : text;
    });
    ctx.events.on(playersRendered, ({ players }) => drawPlayers(players));
  },
});

await startClient({
  root: document.getElementById('app') as HTMLElement,
  modules: [createNetworkingModule(), sandbox],
});

for (const type of ['keydown', 'keyup'] as const) {
  window.addEventListener(type, (event) => {
    if ((event.target as HTMLElement).tagName === 'INPUT') return;
    const key = event.key.toLowerCase();
    if (type === 'keydown') keys.add(key);
    else keys.delete(key);
    sendIntent();
  });
}
document.getElementById('connect')?.addEventListener('click', () => {
  const name = (document.getElementById('name') as HTMLInputElement).value;
  context?.events.emit(connectRequested, { name });
});
document
  .getElementById('leave')
  ?.addEventListener('click', () => context?.events.emit(disconnectRequested, {}));
