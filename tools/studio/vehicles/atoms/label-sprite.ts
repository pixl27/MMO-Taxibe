// Atom: a text label that always faces the camera (spot numbers in fill order).
import { CanvasTexture, Sprite, SpriteMaterial } from 'three';

const PIXELS = 64;

export function labelSprite(text: string, color: string, size: number): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = PIXELS * 2;
  canvas.height = PIXELS;
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'rgba(0, 0, 0, 0.65)';
  context.beginPath();
  context.roundRect(PIXELS / 2, 4, PIXELS, PIXELS - 8, 10);
  context.fill();
  context.fillStyle = color;
  context.font = `bold ${PIXELS * 0.55}px sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, PIXELS, PIXELS / 2 + 2);
  const material = new SpriteMaterial({ map: new CanvasTexture(canvas), depthTest: false });
  const sprite = new Sprite(material);
  sprite.scale.set(size * 2, size, 1);
  sprite.renderOrder = 10;
  return sprite;
}
