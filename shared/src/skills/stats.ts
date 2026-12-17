// What skills change (M17). Every effect is a small benefit, never raw speed (design notes 1.22):
// a percent saving or reduction, extra warning seconds, or an information tier. Percents and
// seconds add up across equipped skills; tiers take the best one. Caps are in skills.json.
export const SKILL_STAT_UNITS = {
  fuelSaving: 'percent',
  tireSaving: 'percent',
  brakeSaving: 'percent',
  wearSaving: 'percent',
  heatSaving: 'percent',
  collisionPenalty: 'percent',
  incidentPenalty: 'percent',
  boardingTime: 'percent',
  fareTime: 'percent',
  income: 'percent',
  teamDowntime: 'percent',
  passengerComfort: 'percent',
  reputationGain: 'percent',
  hazardWarningSeconds: 'seconds',
  breakdownWarningSeconds: 'seconds',
  routeInformation: 'tier',
  demandInformation: 'tier',
  maintenanceWarning: 'tier',
} as const;

export type SkillStat = keyof typeof SKILL_STAT_UNITS;
export type SkillStatUnit = (typeof SKILL_STAT_UNITS)[SkillStat];

export const SKILL_STATS = Object.keys(SKILL_STAT_UNITS) as [SkillStat, ...SkillStat[]];

export const SKILL_ROLES = ['driver', 'receveur', 'cooperative'] as const;
export type SkillRole = (typeof SKILL_ROLES)[number];

/** Trained, Experienced, Mastered. */
export const SKILL_MAX_LEVEL = 3;
