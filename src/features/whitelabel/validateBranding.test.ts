import { describe, expect, it } from "vitest";
import { validateBranding } from "./validateBranding";
import type { BrandingValues } from "./whitelabel.api";

const empty: BrandingValues = {
  brandName: "",
  logoUrl: "",
  primaryColor: "",
  secondaryColor: "",
  supportEmail: "",
  supportPhone: "",
};

describe("validateBranding", () => {
  it("accepts an empty form: every field is optional", () => {
    expect(validateBranding(empty)).toEqual({});
  });

  it("accepts valid values", () => {
    expect(
      validateBranding({
        brandName: "Forge",
        logoUrl: "https://cdn.example.com/logo.png",
        primaryColor: "#ff5a1f",
        secondaryColor: " #1D3557 ",
        supportEmail: "help@forge.example.com",
        supportPhone: "+234 800 000 0000",
      })
    ).toEqual({});
  });

  it("requires colours as #RRGGBB", () => {
    expect(validateBranding({ ...empty, primaryColor: "ff5a1f" }).primaryColor).toMatch(/hex colour/);
    expect(validateBranding({ ...empty, primaryColor: "#f5a" }).primaryColor).toMatch(/hex colour/);
    expect(validateBranding({ ...empty, secondaryColor: "#12345G" }).secondaryColor).toMatch(/hex colour/);
  });

  it("rejects logo links that aren't web URLs", () => {
    expect(validateBranding({ ...empty, logoUrl: "javascript:alert(1)" }).logoUrl).toMatch(/https:\/\//);
    expect(validateBranding({ ...empty, logoUrl: "logo.png" }).logoUrl).toMatch(/https:\/\//);
  });

  it("checks the support email's shape", () => {
    expect(validateBranding({ ...empty, supportEmail: "help@" }).supportEmail).toBeDefined();
    expect(validateBranding({ ...empty, supportEmail: "help forge@x.com" }).supportEmail).toBeDefined();
  });
});
