/**
 * Colour helpers for gym branding. They mirror the member app's theme
 * (gymmate_mobile `lib/core/design/gym_mate_theme.dart`), so the dashboard's
 * preview and warnings match what members actually see.
 */

/** Brand colours are stored as `#RRGGBB`, the format the member app reads. */
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** GymMateHub's own brand colour. Members see it until their gym sets one. */
export const DEFAULT_BRAND_COLOR = "#465FFF";

/** The two text colours the app puts on a brand fill: white or GymMateHub's near-black (gray-950). */
export const TEXT_ON_FILL_LIGHT = "#FFFFFF";
export const TEXT_ON_FILL_DARK = "#0C111D";

/**
 * How far a brand fill must stand from the page to read as a shape. Below this the
 * app shifts the fill slightly (darker on light screens, lighter on dark ones).
 */
export const MIN_FILL_CONTRAST = 1.4;

/** The app's page and card colours, light mode then dark mode. */
const LIGHT_SURFACES = ["#F9FAFB", "#FFFFFF"];
const DARK_SURFACES = ["#0C111D", "#101828"];

export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value.trim());
}

/** Trimmed and upper-cased, e.g. " #465fff " → "#465FFF". */
export function normalizeHexColor(value: string): string {
  return value.trim().toUpperCase();
}

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  const h = hex.trim().replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or near-black, whichever contrasts more with `fill`. */
export function textColorOn(fill: string): string {
  return contrastRatio(TEXT_ON_FILL_LIGHT, fill) >= contrastRatio(TEXT_ON_FILL_DARK, fill)
    ? TEXT_ON_FILL_LIGHT
    : TEXT_ON_FILL_DARK;
}

/** `amount` of the way from `from` to `to` (0 to 1). */
export function mixColors(from: string, to: string, amount: number): string {
  const a = toRgb(from);
  const b = toRgb(to);
  return toHex(a.map((c, i) => c + (b[i] - c) * amount) as Rgb);
}

export const lighten = (hex: string, amount: number) => mixColors(hex, "#FFFFFF", amount);
export const darken = (hex: string, amount: number) => mixColors(hex, "#000000", amount);

export type FillVisibility = "ok" | "too-light" | "too-dark";

/** Whether a brand fill stands out from the app's light and dark pages. */
export function fillVisibility(fill: string): FillVisibility {
  if (LIGHT_SURFACES.some((page) => contrastRatio(fill, page) < MIN_FILL_CONTRAST)) return "too-light";
  if (DARK_SURFACES.some((page) => contrastRatio(fill, page) < MIN_FILL_CONTRAST)) return "too-dark";
  return "ok";
}

/** Up to two initials for the logo fallback, as in the app: "Iron Temple" → "IT". */
export function brandInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0].toUpperCase())
    .join("");
}
