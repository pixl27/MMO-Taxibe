// Public interface of Passengers (M7), server part. Other server modules use the events in
// @taxibe/shared (passengerBoarded, passengerAlighted, passengerFarePaid, ...).
export { createPassengersFeature, type PassengersFeatureDependencies } from './world-feature.ts';
