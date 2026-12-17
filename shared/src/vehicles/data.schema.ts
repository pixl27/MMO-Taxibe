// Schema for vehicle definitions (M4). Files: shared/data/vehicles/<id>.json, one per vehicle.
// A vehicle is data: models, dimensions, mass, engine, steering, assists, gearbox. Code never
// hard-codes a vehicle (CLAUDE.md rule 10).
import { LIVERY_SLOTS } from '../livery/index.ts';
import { ANY_DATA_FILE, defineDataSchema, z } from '../schema.ts';
import { interiorProblems } from './interior.ts';
import { interiorSchema, type VehicleInterior } from './interior.schema.ts';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and dashes');
const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const positive = z.number().positive();
/** What a vehicle can sound like; each maps to a sound id of shared/data/audio/. */
export const VEHICLE_SOUND_ROLES = [
  'engineOnLoad',
  'engineOffLoad',
  'idle',
  'turbo',
  'skid',
  'road',
  'impact',
  'startup',
  'brake',
  'handbrake',
] as const;
export type VehicleSoundRole = (typeof VEHICLE_SOUND_ROLES)[number];

const modelUrl = z
  .string()
  .regex(/^models\/[a-z0-9/_-]+\.glb$/, 'path under client/public/, e.g. "models/driving/x.glb"');

export const vehicleSpecSchema = z.strictObject({
  /** Same as the file name. */
  id,
  /** Translation key of the name shown to players (fictional names only, design-notes 1.13). */
  nameKey: z.string().regex(/^vehicles\.[a-zA-Z0-9.]+$/, 'key in shared/i18n/vehicles/'),
  models: z.strictObject({
    body: modelUrl.describe('Body model: faces +Z, ground at y = 0.'),
    wheel: modelUrl.describe('One left-side wheel, centred, axle along X.'),
  }),
  materialSlots: z
    .record(z.string().min(1), z.enum(LIVERY_SLOTS))
    .optional()
    .describe(
      'Livery slot of each model material not already named after a slot (shared/src/livery/), so skins fit this vehicle.',
    ),
  bodyOffsetY: z.number().describe('Moves the body model down onto the tyres. Unit: meters.'),
  performance: z.strictObject({
    maxSpeedKmh: positive.describe('Top speed forwards. Unit: km/h.'),
    reverseSpeedKmh: positive.describe('Top speed in reverse. Unit: km/h.'),
    engineForce: positive.describe('Drive force per driven wheel. Unit: newtons.'),
    brakeForce: positive.describe('Brake strength per wheel (physics engine units).'),
    mass: positive.describe('Unit: kilograms.'),
    drive: z.enum(['front', 'rear']).describe('Which axle the engine drives.'),
  }),
  steering: z.strictObject({
    maxSteer: positive.describe('Wheel angle at low speed. Unit: radians.'),
    highSpeedSteer: positive.describe('Wheel angle at top speed. Unit: radians.'),
    steerSpeed: positive.describe('How fast the wheels turn in. Unit: radians per second.'),
    steerReturnSpeed: positive.describe(
      'How fast they return to centre. Unit: radians per second.',
    ),
  }),
  assists: z.strictObject({
    yawAssist: z.number().min(0).describe('Helps the vehicle turn the way the player steers.'),
    slideAssist: z.number().min(0).describe('Removes sideways sliding (grip feel).'),
    downforce: z.number().min(0).describe('Extra grip that grows with speed squared.'),
    stability: z
      .number()
      .min(0)
      .describe('Turns the vehicle back upright in the air, so it lands on its wheels.'),
  }),
  wheels: z.strictObject({
    radius: positive.describe('Unit: meters.'),
    trackHalfWidth: positive.describe('Distance from the centre line to each wheel. Unit: meters.'),
    frontAxleZ: z.number().describe('Front axle position along the body. Unit: meters.'),
    rearAxleZ: z.number().describe('Rear axle position along the body. Unit: meters.'),
    mountY: z.number().describe('Height of the suspension mount on the body. Unit: meters.'),
    suspensionRest: positive.describe('Suspension length at rest. Unit: meters.'),
    suspensionTravel: positive.describe('Longest suspension travel. Unit: meters.'),
    suspensionStiffness: positive.describe('Spring stiffness (physics engine units, × mass).'),
    dampingCompression: positive.describe('Damping when compressing (physics engine units).'),
    dampingRelaxation: positive.describe('Damping when extending (physics engine units).'),
    maxSuspensionForcePerKg: positive.describe('Strongest spring force per kg of vehicle mass.'),
    antiRollFront: z
      .number()
      .min(0)
      .describe('Front anti-roll bar stiffness: less body roll. Unit: newtons per meter.'),
    antiRollRear: z
      .number()
      .min(0)
      .describe('Rear anti-roll bar stiffness: less body roll. Unit: newtons per meter.'),
    grip: positive.describe('Tyre friction coefficient (road tyres about 0.9 to 1.1).'),
  }),
  body: z.strictObject({
    collisionSize: vec3.describe('Collision box size. Unit: meters.'),
    collisionCenter: vec3.describe('Collision box centre in the body frame. Unit: meters.'),
    centerOfMass: vec3.describe('Centre of mass in the body frame. Unit: meters.'),
    cabCameraPosition: vec3.describe('Driver eye position for the cab camera. Unit: meters.'),
  }),
  sounds: z
    .partialRecord(z.enum(VEHICLE_SOUND_ROLES), z.string().min(1))
    .optional()
    .describe(
      "This vehicle's own sounds (ids from shared/data/audio/); the others come from audio.json.",
    ),
  gearbox: z.strictObject({
    gearTopSpeedsKmh: z
      .array(positive)
      .min(1)
      .describe('Speed where each gear tops out, lowest gear first. Unit: km/h.'),
    idleRpm: positive.describe('Engine speed at idle. Unit: rpm.'),
    redlineRpm: positive.describe('Highest engine speed. Unit: rpm.'),
  }),
});

export type VehicleSpec = z.infer<typeof vehicleSpecSchema>;

/** Checks across files: each id matches its file name, gears go up, axles are in order. */
export function checkVehiclesData(files: ReadonlyMap<string, unknown>): string[] {
  const problems: string[] = [];
  for (const [file, value] of files) {
    const spec = value as VehicleSpec;
    if (spec.id !== file) problems.push(`${file}.json: id "${spec.id}" must match the file name`);
    const gears = spec.gearbox.gearTopSpeedsKmh;
    if (gears.some((speed, i) => i > 0 && speed <= (gears[i - 1] ?? 0))) {
      problems.push(`${file}.json: gearTopSpeedsKmh must go up`);
    }
    if (spec.gearbox.redlineRpm <= spec.gearbox.idleRpm) {
      problems.push(`${file}.json: redlineRpm must be above idleRpm`);
    }
    if (spec.wheels.frontAxleZ <= spec.wheels.rearAxleZ) {
      problems.push(`${file}.json: frontAxleZ must be in front of rearAxleZ (+Z is forward)`);
    }
  }
  return problems;
}

/** Checks of interior files: each names its vehicle by its file name, and its shape is sound. */
export function checkInteriorsData(files: ReadonlyMap<string, unknown>): string[] {
  const problems: string[] = [];
  for (const [file, value] of files) {
    const interior = value as VehicleInterior;
    if (interior.vehicleId !== file) {
      problems.push(`${file}.json: vehicleId "${interior.vehicleId}" must match the file name`);
    }
    for (const problem of interiorProblems(interior)) problems.push(`${file}.json: ${problem}`);
  }
  return problems;
}

export const dataSchemas = [
  defineDataSchema({
    module: 'vehicles',
    files: { [ANY_DATA_FILE]: vehicleSpecSchema },
    check: checkVehiclesData,
  }),
  // Interiors (design notes 1.20): shared/data/vehicle-interiors/<vehicle id>.json
  defineDataSchema({
    module: 'vehicle-interiors',
    files: { [ANY_DATA_FILE]: interiorSchema },
    check: checkInteriorsData,
  }),
];
