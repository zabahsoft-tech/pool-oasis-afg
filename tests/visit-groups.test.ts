import { test, expect } from "bun:test";
import { groupOpenVisits } from "../src/lib/visits/groups";

test("customers sharing one key are shown as one group", () => {
  const g = groupOpenVisits([
    { id: "a", key_id: "k1", pool_keys: { key_code: "12" } },
    { id: "b", key_id: "k2", pool_keys: { key_code: "13" } },
    { id: "c", key_id: "k1", pool_keys: { key_code: "12" } },
  ]);
  expect(g.length).toBe(2);
  expect(g[0].visits.map((v) => v.id)).toEqual(["a", "c"]);
});
