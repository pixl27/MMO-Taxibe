// Atom: the Web Audio context. Browsers keep it silent until the player touches or clicks the
// page, so it resumes on the first input.
export function createAudioContext(): AudioContext {
  const context = new AudioContext();
  const unlock = (): void => {
    void context.resume().then(() => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    });
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  return context;
}
