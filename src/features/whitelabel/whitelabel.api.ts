import apiClient, { type ApiResponse } from "@/api/axios";
import { WHITELABEL } from "@/api/endpoints";
import { normalizeHexColor } from "./brandColor";

// Mirror backend whitelabel.internal.domain enums
export type SmtpSecurity = "STARTTLS" | "SSL" | "NONE";
export type WhatsAppProvider = "META_CLOUD_API" | "TWILIO" | "CUSTOM";
export type NewsletterProvider = "CUSTOM_SMTP" | "WHATSAPP" | "MAILCHIMP" | "SENDGRID" | "BREVO";

/**
 * Mirrors backend WhitelabelSettingsResponse. Secrets come back masked ("••••••••") or null.
 * Settings that were never saved come back with every field null and every channel off.
 */
export interface WhitelabelSettingsResponse {
  id: string | null;
  organisationId: string | null;
  gymId: string | null;
  // Branding
  brandName: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  customDomain: string | null;
  emailHeaderLogoUrl: string | null;
  emailFooterText: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  // SMTP
  smtpEnabled: boolean;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUsername: string | null;
  smtpPasswordMasked: string | null;
  smtpSecurity: SmtpSecurity | null;
  smtpFromEmail: string | null;
  smtpFromName: string | null;
  // WhatsApp
  whatsappEnabled: boolean;
  whatsappProvider: WhatsAppProvider | null;
  whatsappPhoneNumber: string | null;
  whatsappPhoneNumberId: string | null;
  whatsappBusinessId: string | null;
  whatsappApiKeyMasked: string | null;
  // Newsletter
  newsletterEnabled: boolean;
  newsletterProvider: NewsletterProvider | null;
  newsletterApiKeyMasked: string | null;
  newsletterListId: string | null;
  newsletterSenderEmail: string | null;
  newsletterSenderName: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

/**
 * The part of backend WhitelabelSettingsRequest this dashboard sends.
 *
 * The backend's save (WhitelabelSettingsService.updateSettingsFromRequest) writes a text field
 * only when it is non-null, but it ALWAYS writes the three `*Enabled` flags: they are primitive
 * booleans, so a flag left out arrives as `false` and switches that channel off. Every save must
 * therefore send the flags' current values. Build branding saves with `buildBrandingSaveRequest`.
 *
 * The secret fields (smtpPassword, whatsappApiKey, newsletterApiKey) are left out on purpose:
 * omitted, the backend keeps the stored secret.
 */
export interface WhitelabelSettingsRequest {
  brandName?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  supportEmail?: string;
  supportPhone?: string;
  smtpEnabled: boolean;
  whatsappEnabled: boolean;
  newsletterEnabled: boolean;
}

/** What the Branding settings edit. Empty string means "not set". */
export interface BrandingValues {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  supportEmail: string;
  supportPhone: string;
}

const BRANDING_FIELDS = [
  "brandName",
  "logoUrl",
  "primaryColor",
  "secondaryColor",
  "supportEmail",
  "supportPhone",
] as const satisfies readonly (keyof BrandingValues)[];

/** Maximum lengths of the backend's whitelabel_settings columns (V15 migration). */
export const BRANDING_MAX_LENGTH: Record<keyof BrandingValues, number> = {
  brandName: 100,
  logoUrl: 500,
  primaryColor: 20,
  secondaryColor: 20,
  supportEmail: 255,
  supportPhone: 50,
};

export function brandingFrom(settings: WhitelabelSettingsResponse): BrandingValues {
  return {
    brandName: settings.brandName ?? "",
    logoUrl: settings.logoUrl ?? "",
    primaryColor: settings.primaryColor ?? "",
    secondaryColor: settings.secondaryColor ?? "",
    supportEmail: settings.supportEmail ?? "",
    supportPhone: settings.supportPhone ?? "",
  };
}

/**
 * The PUT body for a branding-only save.
 *
 * - The channel flags go back exactly as `current` has them (see WhitelabelSettingsRequest).
 * - A filled-in field is sent trimmed (colours upper-cased).
 * - A field the owner emptied is sent as "": the backend ignores null, so "" is the only way
 *   to clear it. A field that was never set and is still empty is left out.
 * - Nothing else is sent, so SMTP, WhatsApp and newsletter details and secrets stay as stored.
 */
export function buildBrandingSaveRequest(
  current: WhitelabelSettingsResponse,
  branding: BrandingValues
): WhitelabelSettingsRequest {
  const request: WhitelabelSettingsRequest = {
    smtpEnabled: current.smtpEnabled,
    whatsappEnabled: current.whatsappEnabled,
    newsletterEnabled: current.newsletterEnabled,
  };
  for (const field of BRANDING_FIELDS) {
    const trimmed = branding[field].trim();
    const next = field === "primaryColor" || field === "secondaryColor" ? normalizeHexColor(trimmed) : trimmed;
    if (next) {
      request[field] = next;
    } else if (current[field]?.trim()) {
      request[field] = "";
    }
  }
  return request;
}

async function getOrganisationSettings(): Promise<ApiResponse<WhitelabelSettingsResponse>> {
  const response = await apiClient.get<ApiResponse<WhitelabelSettingsResponse>>(WHITELABEL.ORGANISATION);
  return response.data;
}

async function updateOrganisationSettings(
  data: WhitelabelSettingsRequest
): Promise<ApiResponse<WhitelabelSettingsResponse>> {
  const response = await apiClient.put<ApiResponse<WhitelabelSettingsResponse>>(WHITELABEL.ORGANISATION, data);
  return response.data;
}

/**
 * Saves organisation branding without touching channel settings. It reads the settings
 * right before writing, so the flags sent back are the stored ones, not a copy from when
 * the page loaded. If that read fails, nothing is written.
 */
async function saveOrganisationBranding(
  branding: BrandingValues
): Promise<ApiResponse<WhitelabelSettingsResponse>> {
  const { data: current } = await getOrganisationSettings();
  if (!current) {
    throw new Error("Couldn't read your current settings, so nothing was saved. Try again.");
  }
  return updateOrganisationSettings(buildBrandingSaveRequest(current, branding));
}

export const whitelabelAPI = {
  getOrganisationSettings,
  updateOrganisationSettings,
  saveOrganisationBranding,
};
