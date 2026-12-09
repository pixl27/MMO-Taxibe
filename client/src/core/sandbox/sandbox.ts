// Core sandbox: starts the app shell with a test module and shows what Core provides.
// Open with `pnpm dev:client`, then /src/core/sandbox/index.html. Developer text only.
import { defineEvent, loopConfig } from '@taxibe/shared';
import { defineClientModule, startClient, type ClientContext } from '../index.ts';

const sandboxTick = defineEvent<{ steps: number }>('sandbox.tick');
const REPORT_EVERY_STEPS = 30;

let context: ClientContext | undefined;
let steps = 0;
let frames = 0;
let elapsed = 0;
let eventsReceived = 0;

const testModule = defineClientModule({
  id: 'sandbox',
  init(ctx) {
    context = ctx;
    ctx.events.on(sandboxTick, () => eventsReceived++);
    ctx.logger.info('Test module initialized');
  },
  fixedUpdate() {
    steps++;
    if (steps % REPORT_EVERY_STEPS === 0) context?.events.emit(sandboxTick, { steps });
  },
  frame(dt) {
    frames++;
    elapsed += dt;
  },
});

const root = document.getElementById('app') as HTMLElement;
const client = await startClient({ root, modules: [testModule] });

const render = (): void => {
  if (!context) return;
  const loop = context.config.get(loopConfig);
  const rng = context.rng.fork('demo');
  root.textContent = [
    `Language:            ${context.i18n.language}`,
    `core.loading:        ${context.i18n.t('core.loading')}`,
    `core.loadingProgress ${context.i18n.t('core.loadingProgress', { percent: 42 })}`,
    `Missing key:         ${context.i18n.t('core.doesNotExist')}`,
    '',
    `Loop config:         ${loop.fixedStepsPerSecond} steps/s, max frame ${loop.maxFrameSeconds} s`,
    `Fixed steps:         ${steps}  (≈ ${(steps / Math.max(elapsed, Number.EPSILON)).toFixed(1)}/s)`,
    `Frames:              ${frames}  (≈ ${(frames / Math.max(elapsed, Number.EPSILON)).toFixed(1)}/s)`,
    `Events received:     ${eventsReceived} (one every ${REPORT_EVERY_STEPS} steps)`,
    '',
    `Seeded RNG "sandbox/demo", always the same: ${[1, 2, 3, 4, 5].map(() => rng.int(1, 100)).join(', ')}`,
  ].join('\n');
};
setInterval(render, 250);

document
  .getElementById('lang-mg')
  ?.addEventListener('click', () => context?.i18n.setLanguage('mg'));
document
  .getElementById('lang-fr')
  ?.addEventListener('click', () => context?.i18n.setLanguage('fr'));
document.getElementById('stop')?.addEventListener('click', () => client.stop());
