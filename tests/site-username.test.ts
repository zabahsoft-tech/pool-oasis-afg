import { describe, expect, it } from "vitest";
import { normalizeUsername, usernameError } from "../src/features/site/theme";

describe("pool website username", () => {
  it("strips the leading @ and lowercases", () => expect(normalizeUsername(" @AmuPool ")).toBe("amupool"));
  it("requires 3 to 30 allowed characters", () => {
    expect(usernameError("ab")).toBe("invalid");
    expect(usernameError("amu-pool")).toBe("invalid");
    expect(usernameError("amu_pool.kabul")).toBeNull();
  });
  it("blocks reserved names", () => expect(usernameError("@admin")).toBe("reserved"));
});
