import { describe, expect, it } from "vitest";
import { countryFromPhone, countryFromTimezone, detectCountry } from "./locale";

describe("countryFromPhone", () => {
  it("maps international dial codes", () => {
    expect(countryFromPhone("+2348167469327")).toBe("NG");
    expect(countryFromPhone("+233 24 000 0000")).toBe("GH");
    expect(countryFromPhone("+447700900123")).toBe("GB");
    expect(countryFromPhone("+353 1 234 5678")).toBe("IE");
  });

  it("prefers the longest matching prefix (+27 vs +2xx)", () => {
    expect(countryFromPhone("+27821234567")).toBe("ZA");
    expect(countryFromPhone("+254712345678")).toBe("KE");
  });

  it("is undefined without a leading + or for unknown/shared codes", () => {
    expect(countryFromPhone("08167469327")).toBeUndefined();
    expect(countryFromPhone("+12025550123")).toBeUndefined(); // +1 is US and Canada
    expect(countryFromPhone("+999123456")).toBeUndefined();
    expect(countryFromPhone(undefined)).toBeUndefined();
    expect(countryFromPhone("")).toBeUndefined();
  });
});

describe("countryFromTimezone", () => {
  it("maps IANA timezones", () => {
    expect(countryFromTimezone("Africa/Lagos")).toBe("NG");
    expect(countryFromTimezone("America/Chicago")).toBe("US");
    expect(countryFromTimezone("America/Indiana/Indianapolis")).toBe("US");
    expect(countryFromTimezone("America/Toronto")).toBe("CA");
    expect(countryFromTimezone("Europe/London")).toBe("GB");
  });

  it("is undefined for UTC and unmapped zones, instead of guessing", () => {
    expect(countryFromTimezone("UTC")).toBeUndefined();
    expect(countryFromTimezone("Asia/Tokyo")).toBeUndefined();
    expect(countryFromTimezone(undefined)).toBeUndefined();
  });
});

describe("detectCountry", () => {
  it("trusts the phone over the timezone (a Nigerian owner travelling or on a VPN)", () => {
    expect(detectCountry("+2348012345678", "America/New_York")).toBe("NG");
  });

  it("falls back to the timezone when the phone is blank or local-format", () => {
    expect(detectCountry("", "Africa/Lagos")).toBe("NG");
    expect(detectCountry("0801 234 5678", "Africa/Accra")).toBe("GH");
  });

  it("is undefined when neither signal is usable", () => {
    expect(detectCountry(undefined, "UTC")).toBeUndefined();
  });
});
