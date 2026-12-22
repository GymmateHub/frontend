import { describe, expect, it } from "vitest";
import { formatJoinDate } from "./dates";

describe("formatJoinDate", () => {
  it("formats a bare API date without shifting the day", () => {
    expect(formatJoinDate("2026-12-22")).toBe(new Date(2026, 11, 22).toLocaleDateString());
    expect(formatJoinDate("2026-01-01")).toBe(new Date(2026, 0, 1).toLocaleDateString());
  });
  it("shows a dash for missing or malformed dates", () => {
    expect(formatJoinDate(null)).toBe("—");
    expect(formatJoinDate(undefined)).toBe("—");
    expect(formatJoinDate("")).toBe("—");
    expect(formatJoinDate("not-a-date")).toBe("—");
  });
});
