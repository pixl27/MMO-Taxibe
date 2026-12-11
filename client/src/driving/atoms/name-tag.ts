// Atom: a player's name floating above their vehicle. The name is painted once into a small
// canvas texture (as plain text: it's player input, never HTML) and shown on a sprite that keeps
// the same size on screen at any distance, hidden by buildings in front of it.
import { CanvasTexture, LinearFilter, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';
import type { DrivingConfig } from '@taxibe/shared';

type NameTagConfig = DrivingConfig['nameTags'];

/** Drawn after the world so it isn't hidden by transparent things such as glass. */
const RENDER_ORDER = 10;
const FONT_FAMILY = 'system-ui, sans-serif';
const FONT_WEIGHT = 600;
/** Plate corner radius, × its height. */
const CORNER_RADIUS = 0.3;

export interface NameTag {
  readonly sprite: Sprite;
  /** Dims the tag while the player is disconnected. */
  setConnected(connected: boolean): void;
  dispose(): void;
}

/** Size of the tag texture for a measured text width. Pure, for tests. */
export function nameTagSize(
  textWidthPx: number,
  cfg: Pick<NameTagConfig, 'fontPx' | 'paddingPx'>,
): { width: number; height: number } {
  return {
    width: Math.ceil(textWidthPx) + cfg.paddingPx * 2,
    height: cfg.fontPx + cfg.paddingPx * 2,
  };
}

export function createNameTag(name: string, cfg: NameTagConfig): NameTag {
  const canvas = document.createElement('canvas');
  const draw = canvas.getContext('2d') as CanvasRenderingContext2D;
  const font = `${FONT_WEIGHT} ${cfg.fontPx}px ${FONT_FAMILY}`;
  draw.font = font;
  const { width, height } = nameTagSize(draw.measureText(name).width, cfg);
  canvas.width = width;
  canvas.height = height;
  // Resizing the canvas resets its state
  draw.font = font;
  draw.fillStyle = `rgba(0, 0, 0, ${cfg.backgroundOpacity})`;
  draw.beginPath();
  draw.roundRect(0, 0, width, height, height * CORNER_RADIUS);
  draw.fill();
  draw.fillStyle = '#fff';
  draw.textAlign = 'center';
  draw.textBaseline = 'middle';
  draw.fillText(name, width / 2, height / 2);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  const material = new SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: false,
  });
  const sprite = new Sprite(material);
  sprite.name = 'NameTag';
  sprite.renderOrder = RENDER_ORDER;
  sprite.center.set(0.5, 0);
  // Without size attenuation the scale is in screen heights
  sprite.scale.set((cfg.screenHeight * width) / height, cfg.screenHeight, 1);

  return {
    sprite,
    setConnected(connected) {
      material.opacity = connected ? 1 : cfg.droppedOpacity;
    },
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}
