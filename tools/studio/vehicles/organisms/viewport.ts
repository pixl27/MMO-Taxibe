// Organism: the 3D view of the editor. The vehicle's body model (see-through on demand), a grid at
// floor height, the interior markers, an orbit camera and a top view. Draws only when something
// changes. Coordinates are the interior frame: the ground under the vehicle at rest is y = 0.
import {
  AmbientLight,
  Color,
  DirectionalLight,
  GridHelper,
  Mesh,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type Group,
  type Material,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { FloorPoint } from '@taxibe/shared';
import { objectsUnder, pointOnPlane } from '../atoms/floor-pointer.ts';
import type { EditorSettings } from '../atoms/settings.ts';
import type { Selection } from '../molecules/interior-doc.ts';
import { disposeMarkers, drawInterior, type MarkerInput } from '../molecules/scene-markers.ts';

const XRAY_OPACITY = 0.25;

export interface Viewport {
  readonly element: HTMLCanvasElement;
  readonly controls: OrbitControls;
  /** Loads the body model; y places it in the interior frame. */
  loadModel(url: string, y: number): Promise<void>;
  setXray(on: boolean): void;
  setFloorY(y: number): void;
  show(input: MarkerInput): void;
  viewTop(): void;
  view3d(): void;
  /** The marker under the mouse, if any. */
  pick(event: PointerEvent | MouseEvent): Selection | undefined;
  /** The [x, z] point under the mouse at height y. */
  pointAt(event: PointerEvent | MouseEvent, y: number): FloorPoint | undefined;
  dispose(): void;
}

export function createViewport(host: HTMLElement, settings: EditorSettings): Viewport {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  host.append(renderer.domElement);
  const scene = new Scene();
  scene.background = new Color(settings.colors.background);
  scene.add(new AmbientLight(0xffffff, 1.6));
  const sun = new DirectionalLight(0xffffff, 2);
  sun.position.set(3, 6, 4);
  scene.add(sun);

  const { camera: cameraSettings } = settings;
  const camera = new PerspectiveCamera(cameraSettings.fov, 1, 0.05, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  let grid = new GridHelper(10, 40, settings.colors.grid, settings.colors.grid);
  scene.add(grid);

  let model: Object3D | undefined;
  let markers: Group | undefined;
  let xray = true;
  let floorY = 0;

  const render = () => renderer.render(scene, camera);
  controls.addEventListener('change', render);

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const applyXray = () => {
    model?.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      for (const material of (Array.isArray(node.material)
        ? node.material
        : [node.material]) as Material[]) {
        material.transparent = xray;
        material.opacity = xray ? XRAY_OPACITY : 1;
        material.depthWrite = !xray;
        material.needsUpdate = true;
      }
    });
  };

  const view3d = () => {
    const d = cameraSettings.distance;
    camera.up.set(0, 1, 0);
    controls.enableRotate = true;
    camera.position.set(-d * 0.6, floorY + d * 0.7, -d * 0.6);
    controls.target.set(0, floorY, 0);
    controls.update();
    render();
  };
  view3d();

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

  return {
    element: renderer.domElement,
    controls,
    async loadModel(url, y) {
      const gltf = await loader.loadAsync(url);
      if (model) scene.remove(model);
      model = gltf.scene;
      model.position.y = y;
      scene.add(model);
      applyXray();
      render();
    },
    setXray(on) {
      xray = on;
      applyXray();
      render();
    },
    setFloorY(y) {
      if (y === floorY) return;
      floorY = y;
      scene.remove(grid);
      grid.dispose();
      grid = new GridHelper(10, 40, settings.colors.grid, settings.colors.grid);
      grid.position.y = y - 0.002;
      scene.add(grid);
      render();
    },
    show(input) {
      if (markers) {
        scene.remove(markers);
        disposeMarkers(markers);
      }
      markers = drawInterior(input, settings);
      scene.add(markers);
      render();
    },
    viewTop() {
      // Looking down with +Z (forward) up the screen: the vehicle's left (+X) is on the left
      camera.position.set(0, floorY + cameraSettings.topHeight, 0.001);
      // OrbitControls orbits around +Y only, so the top view pans and zooms but doesn't turn
      camera.up.set(0, 0, 1);
      controls.enableRotate = false;
      controls.target.set(0, floorY, 0);
      camera.lookAt(controls.target);
      controls.update();
      render();
    },
    view3d,
    pick(event) {
      if (!markers) return undefined;
      // Only meshes marked with a selection are pickable; labels, arrows and lines are skipped
      const hit = objectsUnder(event, renderer.domElement, camera, markers.children).find(
        (object) => object.userData['selection'],
      );
      return hit?.userData['selection'] as Selection | undefined;
    },
    pointAt(event, y) {
      return pointOnPlane(event, renderer.domElement, camera, y);
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      if (markers) disposeMarkers(markers);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
