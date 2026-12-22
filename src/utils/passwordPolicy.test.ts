import { describe, expect, it } from "vitest";
import { failedPasswordRules, passwordPolicyError } from "./passwordPolicy";

const failedIds = (p: string) => failedPasswordRules(p).map((r) => r.id);

describe("password policy (mirrors the backend)", () => {
  it("accepts a strong password", () => {
    expect(failedIds("Vx8!pQw3#Rt6Zb5n")).toEqual([]);
    expect(passwordPolicyError("Vx8!pQw3#Rt6Zb5n")).toBeNull();
  });

  it("flags each missing class", () => {
    expect(failedIds("alllowercase!!9x")).toContain("upper");
    expect(failedIds("ALLUPPERCASE!!9X")).toContain("lower");
    expect(failedIds("NoDigitsHere!!xZ")).toContain("digit");
    expect(failedIds("NoSpecialChar9xZq")).toContain("special");
    expect(failedIds("Sh0rt!x")).toContain("length");
  });

  it("flags ascending sequences, case-insensitively — the one that rejected a real signup", () => {
    expect(failedIds("Zq7!kLm9#Rt4vWp2")).toContain("sequential"); // k-L-m
    expect(failedIds("Pass!word123xQ")).toContain("sequential"); // 1-2-3
    expect(failedIds("E2eTest#Pass2026xyz")).toContain("sequential"); // x-y-z
  });

  it("does not flag descending runs or non-adjacent letters (the server only checks ascending)", () => {
    expect(failedIds("Vx8!pQw3#Rt6Zb5n")).not.toContain("sequential");
    expect(failedIds("Cba!Zyx9#Qwer1")).not.toContain("sequential");
  });

  it("flags three repeated characters", () => {
    expect(failedIds("Aaa!Bbb9#CcccD")).toContain("repeated");
    expect(failedIds("Vx8!pQw3#Rt6Zb5n")).not.toContain("repeated");
  });

  it("explains everything that is wrong in one message", () => {
    const message = passwordPolicyError("abc")!;
    expect(message).toMatch(/at least 12 characters/);
    expect(message).toMatch(/uppercase/);
    expect(message).toMatch(/sequences/);
  });
});
