import { describe, expect, test } from "bun:test";
import { customerBelongsToAudience, filterCustomersByAudience } from "../src/lib/pos/customerAudience";

const customers = [
  { id: "inside-1", name: "Ahmad" },
  { id: "outside-1", name: "Sadia" },
  { id: "inside-2", name: "Omid" },
];
const openCustomerIds = ["inside-1", "inside-2"];

describe("POS customer audiences", () => {
  test("in-pool search lists only customers with an open visit", () => {
    expect(filterCustomersByAudience(customers, openCustomerIds, "pool").map((c) => c.id)).toEqual(["inside-1", "inside-2"]);
  });

  test("general search excludes every customer with an open visit", () => {
    expect(filterCustomersByAudience(customers, openCustomerIds, "general").map((c) => c.id)).toEqual(["outside-1"]);
  });

  test("an empty open-visit list makes pool search empty and general search include everyone", () => {
    expect(filterCustomersByAudience(customers, [], "pool")).toEqual([]);
    expect(filterCustomersByAudience(customers, [], "general")).toEqual(customers);
  });

  test("shared keys do not change the customer-level audience rule", () => {
    expect(customerBelongsToAudience("inside-1", ["inside-1", "inside-1"], "pool")).toBe(true);
    expect(customerBelongsToAudience("inside-1", ["inside-1", "inside-1"], "general")).toBe(false);
  });
});
