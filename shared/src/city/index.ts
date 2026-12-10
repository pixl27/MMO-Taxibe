// Public interface of city generation's shared part (M20): the generated test city and its config.
export { cityConfig, type CityConfig } from './config.ts';
export { generateGridCity, type CityBox, type CityLayout } from './grid-city.ts';
export type { CityRoute, CityStop, GroundPoint } from './route-loop.ts';
export { cityOpened } from './events.ts';
export { routeGuide, type RouteGuideOptions } from './route-guide.ts';
