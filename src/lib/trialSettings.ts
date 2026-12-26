export type AfterTrial = "locked" | "free";

export type TrialSettings = {
  trial_enabled: boolean;
  trial_days: number;
  trial_plan_id: string | null;
  trial_plan_code: string | null;
  trial_plan_name: string | null;
  trial_full_access: boolean;
  after_trial: AfterTrial;
  updated_at: string | null;
};

export const TRIAL_DAYS_MIN = 1;
export const TRIAL_DAYS_MAX = 365;

export const DEFAULT_TRIAL: TrialSettings = {
  trial_enabled: true, trial_days: 30, trial_plan_id: null, trial_plan_code: null,
  trial_plan_name: null, trial_full_access: true, after_trial: "locked", updated_at: null,
};

/** Mirrors the database check: a trial lasts a whole number of days from 1 to 365. */
export function trialDaysValid(days: number) {
  return Number.isInteger(days) && days >= TRIAL_DAYS_MIN && days <= TRIAL_DAYS_MAX;
}

/** What a pool created now would get, for the preview line under the form. */
export function trialEndFor(settings: Pick<TrialSettings, "trial_enabled" | "trial_days">, createdAt: Date) {
  if (!settings.trial_enabled || !trialDaysValid(settings.trial_days)) return null;
  return new Date(createdAt.getTime() + settings.trial_days * 86_400_000);
}
