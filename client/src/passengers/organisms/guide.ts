// Organism: shows the crew where to go. An arrow above the bus points to the target stop (along
// the route when the bus is on it, see routeGuide), and a circle on the road marks where to stop:
// red at the terminus, blue at the other stops. Two meshes, unlit, no shadows.
import {
  Color,
  ConeGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Scene,
} from 'three';
import {
  routeGuide,
  type CityRoute,
  type GroundPoint,
  type PassengersConfig,
} from '@taxibe/shared';

export interface Guide {
  /** Target stop number (0 = terminus) and where the bus is now, once per frame. */
  update(stop: number, bus: readonly [number, number, number]): void;
  /** Free roam: no arrow, no circle until the next update. */
  hide(): void;
  dispose(): void;
}

export function createGuide(
  route: CityRoute,
  cfg: PassengersConfig,
  roadY: number,
  scene: Scene,
): Guide {
  const g = cfg.guide;
  const terminusColor = new Color(cfg.visuals.terminusColor);
  const stopColor = new Color(cfg.visuals.stopColor);

  const ringMaterial = new MeshBasicMaterial({ side: DoubleSide });
  const ring = new Mesh(
    new RingGeometry(g.ringRadius - g.ringWidth, g.ringRadius, g.ringSegments),
    ringMaterial,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = roadY + g.ringLift;
  ring.visible = false;

  // A cone lying down, tip toward +Z (yaw 0), three sides: reads as a flat arrow head
  const arrowGeometry = new ConeGeometry(g.arrowWidth / 2, g.arrowLength, 3);
  arrowGeometry.rotateX(Math.PI / 2);
  const arrowMaterial = new MeshBasicMaterial();
  const arrow = new Mesh(arrowGeometry, arrowMaterial);
  arrow.visible = false;
  scene.add(ring, arrow);

  let shownStop = -1;
  return {
    update(stop, bus) {
      const target = route.stops[stop];
      if (!target) return;
      ring.visible = true;
      if (stop !== shownStop) {
        shownStop = stop;
        const color = stop === 0 ? terminusColor : stopColor;
        ringMaterial.color.copy(color);
        arrowMaterial.color.copy(color);
        ring.position.x = target.position[0];
        ring.position.z = target.position[1];
      }
      const here: GroundPoint = [bus[0], bus[2]];
      const [x, z] = target.position;
      // Inside the circle the crew only has to stop: no arrow
      arrow.visible = Math.hypot(x - here[0], z - here[1]) > g.ringRadius;
      if (!arrow.visible) return;
      const [hx, hz] = routeGuide(route.path, here, target.position, g);
      arrow.position.set(bus[0], bus[1] + g.arrowHeight, bus[2]);
      arrow.rotation.y = Math.atan2(hx - here[0], hz - here[1]);
    },
    hide() {
      ring.visible = false;
      arrow.visible = false;
    },
    dispose() {
      ring.removeFromParent();
      arrow.removeFromParent();
      ring.geometry.dispose();
      arrowGeometry.dispose();
      ringMaterial.dispose();
      arrowMaterial.dispose();
    },
  };
}
