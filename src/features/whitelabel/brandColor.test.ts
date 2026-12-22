import { describe, expect, it } from "vitest";
import {
  DEFAULT_BRAND_COLOR,
  TEXT_ON_FILL_DARK,
  TEXT_ON_FILL_LIGHT,
  brandInitials,
  contrastRatio,
  darken,
  fillVisibility,
  isHexColor,
  lighten,
  mixColors,
  normalizeHexColor,
  relativeLuminance,
  textColorOn,
} from "./brandColor";

describe("isHexColor", () => {
  it("accepts #RRGGBB in either case, ignoring surrounding spaces", () => {
    expect(isHexColor("#465FFF")).toBe(true);
    expect(isHexColor("#465fff")).toBe(true);
    expect(isHexColor(" #0c111d ")).toBe(true);
  });

  it("rejects anything else", () => {
    for (const value of ["", "465FFF", "#465FF", "#465FFFF", "#fff", "#GGGGGG", "rgb(0,0,0)", "#465FFF80", "# 465FFF"]) {
      expect(isHexColor(value), value).toBe(false);
    }
  });

  it("normalizes to trimmed upper case", () => {
    expect(normalizeHexColor(" #465fff ")).toBe("#465FFF");
  });
});

describe("contrast", () => {
  it("computes WCAG relative luminance and contrast ratio", () => {
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
    expect(relativeLuminance("#000000")).toBe(0);
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#465FFF", "#465FFF")).toBe(1);
    // GymMateHub blue on white, a known value
    expect(contrastRatio(DEFAULT_BRAND_COLOR, "#FFFFFF")).toBeCloseTo(4.84, 1);
  });
});

describe("textColorOn", () => {
  it("puts white on dark and saturated fills", () => {
    for (const fill of ["#000000", "#465FFF", "#1D3557", "#0C111D", "#777777", "#C1121F"]) {
      expect(textColorOn(fill), fill).toBe(TEXT_ON_FILL_LIGHT);
    }
  });

  it("puts near-black on light fills", () => {
    for (const fill of ["#FFFFFF", "#FFD600", "#F4F4F4", "#7FFFD4", "#FFB3C1"]) {
      expect(textColorOn(fill), fill).toBe(TEXT_ON_FILL_DARK);
    }
  });

  it("always picks the colour with more contrast", () => {
    for (const fill of ["#808080", "#E63946", "#00A86B", "#FF6B00", "#8A2BE2", "#20B2AA"]) {
      const chosen = textColorOn(fill);
      const other = chosen === TEXT_ON_FILL_LIGHT ? TEXT_ON_FILL_DARK : TEXT_ON_FILL_LIGHT;
      expect(contrastRatio(chosen, fill)).toBeGreaterThanOrEqual(contrastRatio(other, fill));
    }
  });
});

describe("fillVisibility", () => {
  it("is fine for colours that stand out on light and dark pages", () => {
    for (const fill of [DEFAULT_BRAND_COLOR, "#E63946", "#1D3557", "#F5A623", "#00A86B"]) {
      expect(fillVisibility(fill), fill).toBe("ok");
    }
  });

  it("flags colours too light to stand out on a light page (below 1.4:1)", () => {
    // Bright yellow too: it is under 1.4:1 against the app's light grey page.
    for (const fill of ["#FFFFFF", "#F5F5F5", "#FFF8E1", "#E8F0FF", "#FFD600"]) {
      expect(fillVisibility(fill), fill).toBe("too-light");
    }
  });

  it("flags colours too dark to stand out on a dark page (below 1.4:1)", () => {
    for (const fill of ["#000000", "#0C111D", "#151A24", "#1A1A2E"]) {
      expect(fillVisibility(fill), fill).toBe("too-dark");
    }
  });
});

describe("shades", () => {
  it("mixes towards white and black", () => {
    expect(mixColors("#000000", "#FFFFFF", 0.5)).toBe("#808080");
    expect(lighten("#465FFF", 0)).toBe("#465FFF");
    expect(lighten("#465FFF", 1)).toBe("#FFFFFF");
    expect(darken("#465FFF", 1)).toBe("#000000");
    expect(relativeLuminance(lighten("#E63946", 0.2))).toBeGreaterThan(relativeLuminance("#E63946"));
    expect(relativeLuminance(darken("#E63946", 0.2))).toBeLessThan(relativeLuminance("#E63946"));
  });
});

describe("brandInitials", () => {
  it("takes the first letter of up to two words, like the app", () => {
    expect(brandInitials("Iron Temple")).toBe("IT");
    expect(brandInitials("  iron   temple gym ")).toBe("IT");
    expect(brandInitials("Forge")).toBe("F");
    expect(brandInitials("Ömer Gym")).toBe("ÖG");
    expect(brandInitials("")).toBe("");
  });
});
