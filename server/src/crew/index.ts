// Public interface of crews (M8), server part. Other modules follow crews through the events in
// @taxibe/shared (crewMemberJoined, crewMemberLeft) and add roles with crewRoleRegistered.
export { createCrewFeature, type CrewFeatureDependencies } from './world-feature.ts';
