// Public interface of city generation's shared part (M20): the generated test city and its config.
export { cityConfig, type CityConfig } from './config.ts';
export {
  generateGridCity,
  PLACE_IDS,
  type CityBox,
  type CityLayout,
  type CityPlace,
  type CityStreets,
  type PlaceId,
} from './grid-city.ts';
export { createDoorWatch, type DoorChange, type DoorWatch } from './doors.ts';
export type { CityRoute, CityStop, GroundPoint } from './route-loop.ts';
export { cityOpened, TRAVEL_MESSAGE, travelOffered, travelRequested } from './events.ts';
export type { CityPortal, SpeedRoad } from './speed-road.ts';
export { routeGuide, type RouteGuideOptions } from './route-guide.ts';
