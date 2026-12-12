// Config schema for driving (M4): shared/config/client/driving.json.
// Per-vehicle values live in the vehicle data (shared/data/vehicles/); these are the rules and
// settings common to every vehicle. Each value says what it does and its unit (rule 11).
import { defineConfigSchema, z } from '../schema.ts';
import { DRIVE_ACTIONS, DRIVING_LEVELS } from './actions.ts';

const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const positive = z.number().positive();
const fraction = z.number().min(0).max(1);
const keyCodes = z
  .array(z.string().min(1))
  .min(1)
  .describe('KeyboardEvent.code values, e.g. "KeyW", "ArrowUp".');

export const drivingConfigSchema = z.strictObject({
  defaultLevel: z
    .enum(DRIVING_LEVELS)
    .describe('Level opened when the page URL has no valid ?level=.'),
  testTrack: z.strictObject({
    levelUrl: z
      .string()
      .regex(/^models\/[a-z0-9/_-]+\.glb$/)
      .describe('Level model, path under client/public/.'),
    vehicleId: z
      .string()
      .min(1)
      .describe('Vehicle driven on the test track (shared/data/vehicles/).'),
    spawnPosition: vec3.describe('Where the vehicle starts. Unit: meters.'),
    spawnYaw: z.number().describe('Starting heading around the up axis. Unit: radians.'),
    offroadMeshPrefixes: z
      .array(z.string().min(1))
      .describe('Level meshes whose name starts with one of these count as off-road (dirt).'),
  }),
  physics: z.strictObject({
    gravity: z.number().negative().describe('Downward acceleration. Unit: m/s².'),
    substeps: z
      .number()
      .int()
      .min(1)
      .max(8)
      .describe('Physics steps per game loop step (the loop runs at client/loop rate).'),
  }),
  keyboard: z.record(z.enum(DRIVE_ACTIONS), keyCodes).describe('Keys for each driving action.'),
  controls: z.strictObject({
    engineBrake: z.number().min(0).describe('Brake applied when no pedal is pressed.'),
    powerFadeFraction: fraction.describe(
      'Engine power fades to zero over this last fraction of top speed.',
    ),
    overspeedBrake: z.number().min(0).describe('Brake applied above top speed (downhill).'),
    reverseEngineFactor: fraction.describe('Engine force in reverse, as a fraction of forwards.'),
    reverseSwitchSpeedKmh: positive.describe(
      'Below this forward speed, the brake pedal drives in reverse. Unit: km/h.',
    ),
    brakeStopSpeedKmh: positive.describe(
      'Above this speed, the brake pedal brakes instead of reversing. Unit: km/h.',
    ),
    handbrakeBrakeFactor: positive.describe('Rear brake with the handbrake, × brakeForce.'),
    handbrakeGripFactor: fraction.describe('Rear grip with the handbrake, × grip (lets it slide).'),
  }),
  assists: z.strictObject({
    stabilityGain: z.number().min(0).describe('Strength of the pull back upright.'),
    stabilityDamping: z.number().min(0).describe('Damping of roll and pitch rotation.'),
    handbrakeYawFactor: fraction.describe('Yaw assist kept while the handbrake is on.'),
    minGroundedWheels: z.number().int().min(1).max(4).describe('Wheels on the ground for assists.'),
    flipUpDot: fraction.describe('Counts as flipped when the roof points less up than this.'),
    flipMaxSpeed: positive.describe('Only stuck vehicles are flipped back. Unit: m/s.'),
    flipSeconds: positive.describe('Time flipped before the vehicle is reset. Unit: seconds.'),
  }),
  reset: z.strictObject({
    fallHeight: z
      .number()
      .describe('Below this height the vehicle returns to spawn. Unit: meters.'),
    liftHeight: positive.describe('How high a reset lifts the vehicle. Unit: meters.'),
  }),
  gearbox: z.strictObject({
    movingSpeedKmh: positive.describe('Below this speed the gearbox stays in first. Unit: km/h.'),
    downshiftFactor: fraction.describe('Shift down below this fraction of the lower gear top.'),
    gearOverlap: fraction.describe('Each gear starts at this fraction of the lower gear top.'),
    idleOffsetRpm: z.number().min(0).describe('Rpm above idle at the bottom of a gear. Unit: rpm.'),
    standstillSpeedKmh: positive.describe('Below this speed the engine revs freely. Unit: km/h.'),
    standstillRevRpm: positive.describe('Rpm added by full throttle at a standstill. Unit: rpm.'),
    shiftSeconds: positive.describe('Length of a gear change. Unit: seconds.'),
    shiftRpmFactor: fraction.describe('Rpm drop during a gear change.'),
    shiftThrottleFactor: fraction.describe('Throttle kept during a gear change.'),
    rpmRiseRate: positive.describe('How fast rpm climbs. Unit: 1/second.'),
    rpmFallRate: positive.describe('How fast rpm drops. Unit: 1/second.'),
    loadRate: positive.describe('How fast engine load follows the throttle. Unit: 1/second.'),
  }),
  skid: z.strictObject({
    lateralStartSpeed: z
      .number()
      .min(0)
      .describe('Sideways speed where tyres start to squeal. Unit: m/s.'),
    lateralRange: positive.describe('Extra sideways speed to full squeal. Unit: m/s.'),
    handbrakeMinSpeedKmh: positive.describe('Handbrake squeals above this speed. Unit: km/h.'),
    handbrakeFullSpeedKmh: positive.describe('Handbrake squeal is full at this speed. Unit: km/h.'),
    handbrakeMinAmount: fraction.describe('Lowest handbrake squeal.'),
    brakeInputThreshold: fraction.describe('Brake pedal above this makes the tyres squeal.'),
    brakeStartSpeedKmh: positive.describe('Hard braking squeals above this speed. Unit: km/h.'),
    brakeRangeKmh: positive.describe('Extra speed to the strongest braking squeal. Unit: km/h.'),
    brakeMaxAmount: fraction.describe('Strongest braking squeal.'),
    minSpeedKmh: positive.describe('No squeal below this speed. Unit: km/h.'),
    offroadFactor: fraction.describe('Squeal kept on dirt (it crunches instead).'),
  }),
  impact: z.strictObject({
    minDeltaV: positive.describe('Speed change in one step that counts as a hit. Unit: m/s.'),
    fullDeltaV: positive.describe('Speed change of the hardest hit. Unit: m/s.'),
    spawnQuietSeconds: z
      .number()
      .min(0)
      .describe('No hits reported right after spawning. Unit: seconds.'),
    cooldownSeconds: z.number().min(0).describe('Shortest time between two hits. Unit: seconds.'),
  }),
  camera: z.strictObject({
    fovDegrees: z.number().min(30).max(120).describe('Vertical field of view. Unit: degrees.'),
    near: positive.describe('Unit: meters.'),
    far: positive.describe('View distance. Unit: meters.'),
    chaseDistance: positive.describe('Default chase camera distance. Unit: meters.'),
    chaseDistanceMin: positive.describe('Unit: meters.'),
    chaseDistanceMax: positive.describe('Unit: meters.'),
    zoomStep: positive.describe('Distance change per mouse wheel notch. Unit: meters.'),
    farDistanceFactor: positive.describe('Far camera distance, × chase distance.'),
    chasePitch: z.number().describe('Chase camera height angle. Unit: radians.'),
    farPitch: z.number().describe('Far camera height angle. Unit: radians.'),
    pitchMin: z.number().describe('Lowest camera angle. Unit: radians.'),
    pitchMax: z.number().describe('Highest camera angle. Unit: radians.'),
    lookPitchLimit: positive.describe('Largest up/down look offset. Unit: radians.'),
    pivotHeight: z.number().describe('Point the camera looks at, above the vehicle. Unit: meters.'),
    followRate: positive.describe('How fast the camera catches up. Unit: 1/second.'),
    snapDistance: positive.describe('Farther behind than this, it jumps there. Unit: meters.'),
    speedFeel: z
      .strictObject({
        startKmh: z.number().min(0).describe('No effect below this speed. Unit: km/h.'),
        fullKmh: positive.describe('Full effect from this speed. Unit: km/h.'),
        fovDegrees: z.number().min(0).max(30).describe('View widened by this. Unit: degrees.'),
        followRate: positive.describe(
          'Replaces followRate, so the vehicle does not shrink away. Unit: 1/second.',
        ),
        shakeRadians: z.number().min(0).max(0.02).describe('Largest shake. Unit: radians.'),
        shakeHz: positive.describe('Shakes per second.'),
        easeRate: positive.describe('How fast the effect follows the speed. Unit: 1/second.'),
      })
      .refine((feel) => feel.fullKmh > feel.startKmh, 'fullKmh must be above startKmh')
      .describe('What speed does to the camera.'),
    recenterDelaySeconds: positive.describe('Idle look time before recentring. Unit: seconds.'),
    recenterRate: positive.describe('How fast it swings back behind. Unit: 1/second.'),
    recenterMinSpeedKmh: positive.describe('Recentres only above this speed. Unit: km/h.'),
    cabPitchFactor: fraction.describe('Up/down look in the cab, × look offset.'),
    cabLookAhead: positive.describe('Cab camera aim distance. Unit: meters.'),
    cabLookDown: z.number().describe('Cab camera aim drop. Unit: meters.'),
    collisionPadding: z
      .number()
      .min(0)
      .describe('Gap kept in front of hills and walls. Unit: meters.'),
    collisionLift: z.number().min(0).describe('Lift when pulled in by a hit. Unit: meters.'),
    mouseSensitivity: positive.describe('Look speed with the mouse. Unit: radians per pixel.'),
    touchSensitivity: positive.describe('Look speed with a finger. Unit: radians per pixel.'),
  }),
  nameTags: z
    .strictObject({
      aboveRoof: z.number().min(0).describe('Gap between the roof and the tag. Unit: meters.'),
      screenHeight: positive
        .max(1)
        .describe(
          'Tag height on screen, the same at any distance. Unit: fraction of the screen height.',
        ),
      maxDistance: positive.describe('Tags farther from the camera are hidden. Unit: meters.'),
      fontPx: z
        .number()
        .int()
        .min(8)
        .max(128)
        .describe('Text size in the tag texture (sharpness, and texture memory). Unit: pixels.'),
      paddingPx: z.number().int().min(0).max(64).describe('Space around the text. Unit: pixels.'),
      backgroundOpacity: fraction.describe('Opacity of the dark plate behind the name.'),
      droppedOpacity: fraction.describe('Whole tag opacity while the player is disconnected.'),
    })
    .describe("Other players' names above their vehicles (online)."),
});

export type DrivingConfig = z.infer<typeof drivingConfigSchema>;

/** Driving on the server (authoritative vehicles in the world room). */
export const serverDrivingConfigSchema = z.strictObject({
  spawnSpacingMeters: z
    .number()
    .positive()
    .max(50)
    .describe(
      'Gap between players spawned at the test city spawn, alternately behind and ahead. Unit: meters.',
    ),
  spawnSlots: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe('Spawn spots at the test city spawn; later players reuse them in turn.'),
});

export type ServerDrivingConfig = z.infer<typeof serverDrivingConfigSchema>;

export const configSchemas = [
  defineConfigSchema('client', 'driving', drivingConfigSchema),
  defineConfigSchema('server', 'driving', serverDrivingConfigSchema),
];
