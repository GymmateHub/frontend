import { sanitizeExternalUrl } from "@/utils/url";
import { isHexColor } from "./brandColor";
import type { BrandingValues } from "./whitelabel.api";

export type BrandingErrors = Partial<Record<keyof BrandingValues, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The logo link as it will be saved, or null when it isn't a safe (https) URL. */
export function safeLogoUrl(raw: string): string | null {
  return sanitizeExternalUrl(raw, { allowHttpInDev: import.meta.env.DEV });
}

/** Problems with the branding form, by field. Empty fields are fine: every field is optional. */
export function validateBranding(values: BrandingValues): BrandingErrors {
  const errors: BrandingErrors = {};
  if (values.logoUrl.trim() && !safeLogoUrl(values.logoUrl)) {
    errors.logoUrl = "Use a link that starts with https://";
  }
  if (values.primaryColor.trim() && !isHexColor(values.primaryColor)) {
    errors.primaryColor = "Use a hex colour like #465FFF.";
  }
  if (values.secondaryColor.trim() && !isHexColor(values.secondaryColor)) {
    errors.secondaryColor = "Use a hex colour like #465FFF.";
  }
  if (values.supportEmail.trim() && !EMAIL.test(values.supportEmail.trim())) {
    errors.supportEmail = "Enter an email address like help@yourgym.com.";
  }
  return errors;
}
