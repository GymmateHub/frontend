import { describe, expect, it } from "vitest";
import { isJoinCode, joinLink } from "./joinCode";

describe("isJoinCode", () => {
  it("accepts what the member app accepts", () => {
    expect(isJoinCode("gym-kink")).toBe(true);
    expect(isJoinCode("iron-temple-2")).toBe(true);
    expect(isJoinCode("gym")).toBe(true);
  });

  it("refuses codes the app would refuse", () => {
    for (const code of ["", "Gym-Kink", "gym kink", "gym--kink", "-gym", "gym-", "gym_kink", "gym/kink", "gym.kink", "café"]) {
      expect(isJoinCode(code), code).toBe(false);
    }
    expect(isJoinCode(null)).toBe(false);
    expect(isJoinCode(undefined)).toBe(false);
    expect(isJoinCode("a".repeat(101))).toBe(false);
  });
});

describe("joinLink", () => {
  it("points at the public join page on the site's canonical origin", () => {
    expect(joinLink("gym-kink")).toBe("https://gymmatehub.com/join/gym-kink");
  });
});
