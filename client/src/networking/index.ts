// Public interface of Networking (M5), client part. Other modules use the events in
// @taxibe/shared (connectRequested, moveIntentChanged, playersRendered, ...), not this folder.
export { serverEndpoint, type PageLocation } from './endpoint.ts';
export { createNetworkingModule, type NetworkingModuleOptions } from './module.ts';
export { joinErrorKey, openSession, type Session, type SessionOptions } from './session.ts';
