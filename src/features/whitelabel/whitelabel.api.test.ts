import { beforeEach, describe, expect, it, vi } from "vitest";
import apiClient from "@/api/axios";
import { makeWhitelabelSettings } from "@/test/utils";
import { brandingFrom, buildBrandingSaveRequest, whitelabelAPI, type BrandingValues } from "./whitelabel.api";

vi.mock("@/api/axios", () => ({
  default: { get: vi.fn(), put: vi.fn() },
}));

const ok = <T,>(data: T) => ({ data: { success: true, message: "OK", data } });

const branding = (overrides: Partial<BrandingValues> = {}): BrandingValues => ({
  brandName: "Forge Fitness",
  logoUrl: "https://cdn.example.com/forge.png",
  primaryColor: "#ff5a1f",
  secondaryColor: "#1D3557",
  supportEmail: "help@forge.example.com",
  supportPhone: "+2348000000002",
  ...overrides,
});

/** An organisation that has its own SMTP and WhatsApp switched on, with stored secrets. */
const channelsOn = () =>
  makeWhitelabelSettings({
    smtpEnabled: true,
    smtpHost: "smtp.forge.example.com",
    smtpPort: 587,
    smtpUsername: "mailer",
    smtpPasswordMasked: "••••••••",
    whatsappEnabled: true,
    whatsappPhoneNumberId: "1234567890",
    whatsappApiKeyMasked: "••••••••",
    newsletterEnabled: true,
    newsletterApiKeyMasked: "••••••••",
  });

beforeEach(() => vi.clearAllMocks());

describe("buildBrandingSaveRequest", () => {
  it("sends the current channel flags back unchanged, so a branding save can't switch SMTP or WhatsApp off", () => {
    expect(buildBrandingSaveRequest(channelsOn(), branding())).toMatchObject({
      smtpEnabled: true,
      whatsappEnabled: true,
      newsletterEnabled: true,
    });
    expect(
      buildBrandingSaveRequest(
        makeWhitelabelSettings({ smtpEnabled: false, whatsappEnabled: true, newsletterEnabled: false }),
        branding()
      )
    ).toMatchObject({ smtpEnabled: false, whatsappEnabled: true, newsletterEnabled: false });
  });

  it("sends only branding and the flags: no secrets, no masked placeholders, no other channel settings", () => {
    const request = buildBrandingSaveRequest(channelsOn(), branding());
    expect(request).toEqual({
      brandName: "Forge Fitness",
      logoUrl: "https://cdn.example.com/forge.png",
      primaryColor: "#FF5A1F",
      secondaryColor: "#1D3557",
      supportEmail: "help@forge.example.com",
      supportPhone: "+2348000000002",
      smtpEnabled: true,
      whatsappEnabled: true,
      newsletterEnabled: true,
    });
    expect(JSON.stringify(request)).not.toContain("••••••••");
  });

  it("trims text and upper-cases colours", () => {
    const request = buildBrandingSaveRequest(
      makeWhitelabelSettings(),
      branding({ brandName: "  Forge  ", primaryColor: " #abcdef ", supportPhone: " +234 1 " })
    );
    expect(request).toMatchObject({ brandName: "Forge", primaryColor: "#ABCDEF", supportPhone: "+234 1" });
  });

  it("clears an emptied field with an empty string, since the backend ignores null", () => {
    const current = makeWhitelabelSettings({ brandName: "Old Name", logoUrl: "https://cdn.example.com/old.png" });
    const request = buildBrandingSaveRequest(current, { ...brandingFrom(current), brandName: "  ", logoUrl: "" });
    expect(request.brandName).toBe("");
    expect(request.logoUrl).toBe("");
  });

  it("leaves out fields that were never set and are still empty", () => {
    const current = makeWhitelabelSettings({ brandName: null, logoUrl: null, secondaryColor: null, supportPhone: null });
    const request = buildBrandingSaveRequest(current, branding({ brandName: "", logoUrl: "", secondaryColor: "", supportPhone: "" }));
    expect(request).not.toHaveProperty("brandName");
    expect(request).not.toHaveProperty("logoUrl");
    expect(request).not.toHaveProperty("secondaryColor");
    expect(request).not.toHaveProperty("supportPhone");
  });
});

describe("whitelabelAPI", () => {
  it("reads and writes organisation settings", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(ok(makeWhitelabelSettings()));
    vi.mocked(apiClient.put).mockResolvedValue(ok(makeWhitelabelSettings()));

    await whitelabelAPI.getOrganisationSettings();
    expect(apiClient.get).toHaveBeenCalledWith("/whitelabel/organisation");

    await whitelabelAPI.updateOrganisationSettings({ smtpEnabled: false, whatsappEnabled: false, newsletterEnabled: false });
    expect(apiClient.put).toHaveBeenCalledWith("/whitelabel/organisation", {
      smtpEnabled: false,
      whatsappEnabled: false,
      newsletterEnabled: false,
    });
  });

  it("saves branding by reading the stored flags first and sending them back with the edits", async () => {
    vi.mocked(apiClient.get).mockResolvedValue(ok(channelsOn()));
    vi.mocked(apiClient.put).mockResolvedValue(ok(channelsOn()));

    await whitelabelAPI.saveOrganisationBranding(branding({ brandName: "Forge Ikeja" }));

    expect(apiClient.get).toHaveBeenCalledWith("/whitelabel/organisation");
    expect(vi.mocked(apiClient.get).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(apiClient.put).mock.invocationCallOrder[0]
    );
    expect(apiClient.put).toHaveBeenCalledWith("/whitelabel/organisation", {
      brandName: "Forge Ikeja",
      logoUrl: "https://cdn.example.com/forge.png",
      primaryColor: "#FF5A1F",
      secondaryColor: "#1D3557",
      supportEmail: "help@forge.example.com",
      supportPhone: "+2348000000002",
      smtpEnabled: true,
      whatsappEnabled: true,
      newsletterEnabled: true,
    });
  });

  it("writes nothing when the current settings can't be read", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error("Network Error"));
    await expect(whitelabelAPI.saveOrganisationBranding(branding())).rejects.toThrow("Network Error");

    vi.mocked(apiClient.get).mockResolvedValue(ok(null));
    await expect(whitelabelAPI.saveOrganisationBranding(branding())).rejects.toThrow(/nothing was saved/);

    expect(apiClient.put).not.toHaveBeenCalled();
  });
});
