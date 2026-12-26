import { describe, expect, it } from "vitest";
import { trialDaysValid, trialEndFor } from "../src/lib/trialSettings";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const headers = { apikey: key ?? "", Authorization: `Bearer ${key ?? ""}`, "Content-Type": "application/json" };
const rpc = (name: string, body: object) =>
  fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });

describe("free trial settings", () => {
  it("accepts a trial of 1 to 365 whole days only", () => {
    expect(trialDaysValid(1)).toBe(true);
    expect(trialDaysValid(30)).toBe(true);
    expect(trialDaysValid(365)).toBe(true);
    expect(trialDaysValid(0)).toBe(false);
    expect(trialDaysValid(366)).toBe(false);
    expect(trialDaysValid(7.5)).toBe(false);
    expect(trialDaysValid(NaN)).toBe(false);
  });

  it("gives a new pool a one-month trial when on and none when off", () => {
    const created = new Date("2026-12-26T00:00:00Z");
    expect(trialEndFor({ trial_enabled: true, trial_days: 30 }, created)?.toISOString()).toBe("2027-01-25T00:00:00.000Z");
    expect(trialEndFor({ trial_enabled: false, trial_days: 30 }, created)).toBeNull();
  });

  it.skipIf(!url || !key)("lets anyone read the trial offer but not change it", async () => {
    const read = await rpc("get_trial_settings", {});
    expect(read.status).toBe(200);
    const settings = await read.json();
    expect(typeof settings.trial_enabled).toBe("boolean");
    expect(["locked", "free"]).toContain(settings.after_trial);

    const write = await rpc("set_trial_settings", { _enabled: false, _days: 1, _plan_id: null, _after: "free" });
    expect(write.status).toBeGreaterThanOrEqual(400);
    const after = await (await rpc("get_trial_settings", {})).json();
    expect(after).toEqual(settings);
  });
});
