import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import apiClient from "../../api/axios";
import BrandingCard from "./BrandingCard";
import { makeWhitelabelSettings, renderWithProviders } from "../../test/utils";

// Real hooks and API module; only the HTTP client is faked, so these tests cover the request bodies.
vi.mock("../../api/axios", () => ({ default: { get: vi.fn(), put: vi.fn() } }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("../../hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const ok = <T,>(data: T) => ({ data: { success: true, message: "OK", data } });
const get = vi.mocked(apiClient.get);
const put = vi.mocked(apiClient.put);

const renderCard = (props: { fallbackName?: string } = {}) =>
  renderWithProviders(<BrandingCard orgKey="org-1" {...props} />);

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue(ok(makeWhitelabelSettings()));
  put.mockImplementation(async (_url, body) => ok(makeWhitelabelSettings(body as object)));
});

describe("BrandingCard", () => {
  it("loads the organisation's branding into the form and says it covers every gym", async () => {
    renderCard();

    expect(await screen.findByLabelText("Brand Name")).toHaveValue("Iron Temple Fitness");
    expect(get).toHaveBeenCalledWith("/whitelabel/organisation");
    expect(screen.getByLabelText("Primary Colour")).toHaveValue("#E63946");
    expect(screen.getByLabelText("Secondary Colour")).toHaveValue("#1D3557");
    expect(screen.getByLabelText("Support Email")).toHaveValue("help@irontemple.example.com");
    expect(screen.getByLabelText("Support Phone")).toHaveValue("+2348000000001");
    expect(screen.getByText(/applies to every gym in your organisation/i)).toBeInTheDocument();
  });

  it("saves branding with the stored SMTP, WhatsApp and newsletter flags, read fresh before the write", async () => {
    // The page loads with channels off; by the time the owner saves, another admin has switched
    // SMTP and WhatsApp on. The save must send those back as they are now, not as they were.
    get
      .mockResolvedValueOnce(ok(makeWhitelabelSettings()))
      .mockResolvedValueOnce(
        ok(makeWhitelabelSettings({ smtpEnabled: true, smtpPasswordMasked: "••••••••", whatsappEnabled: true }))
      );
    const user = userEvent.setup();
    renderCard();

    const name = await screen.findByLabelText("Brand Name");
    await user.clear(name);
    await user.type(name, "Iron Temple Ikeja");
    await user.click(screen.getByRole("button", { name: "Save Branding" }));

    await vi.waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(get).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenCalledWith("/whitelabel/organisation", {
      brandName: "Iron Temple Ikeja",
      primaryColor: "#E63946",
      secondaryColor: "#1D3557",
      supportEmail: "help@irontemple.example.com",
      supportPhone: "+2348000000001",
      smtpEnabled: true,
      whatsappEnabled: true,
      newsletterEnabled: false,
    });
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Branding saved" }));
  });

  it("shows a hex error and doesn't save an invalid colour", async () => {
    const user = userEvent.setup();
    renderCard();

    const primary = await screen.findByLabelText("Primary Colour");
    await user.clear(primary);
    await user.type(primary, "#E639");
    await user.tab();

    expect(screen.getByText("Use a hex colour like #465FFF.")).toBeInTheDocument();
    expect(primary).toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByRole("button", { name: "Save Branding" }));
    expect(put).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("rejects a logo link that isn't https on save", async () => {
    const user = userEvent.setup();
    renderCard();

    await user.type(await screen.findByLabelText("Logo URL"), "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Save Branding" }));

    expect(screen.getByText("Use a link that starts with https://")).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });

  it("keeps the colour picker and the hex field in step, and the preview follows", async () => {
    renderCard();

    const picker = await screen.findByLabelText("Primary Colour picker");
    expect(picker).toHaveValue("#e63946");
    fireEvent.input(picker, { target: { value: "#2a9d8f" } });

    expect(screen.getByLabelText("Primary Colour")).toHaveValue("#2A9D8F");
    expect(screen.getByTestId("preview-header")).toHaveStyle({ backgroundColor: "#2A9D8F" });
    expect(screen.getByTestId("preview-button")).toHaveStyle({ backgroundColor: "#2A9D8F" });
  });

  it("gently warns when the primary colour is too light to stand out", async () => {
    const user = userEvent.setup();
    renderCard();

    const primary = await screen.findByLabelText("Primary Colour");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await user.clear(primary);
    await user.type(primary, "#FAFAFA");

    expect(screen.getByRole("status")).toHaveTextContent(/very light/i);
    // A warning, not an error: the colour can still be saved.
    await user.click(screen.getByRole("button", { name: "Save Branding" }));
    await vi.waitFor(() => expect(put).toHaveBeenCalled());
  });

  it("previews the gym's name and GymMateHub blue when nothing is set yet", async () => {
    get.mockResolvedValue(
      ok(makeWhitelabelSettings({ brandName: null, primaryColor: null, secondaryColor: null, supportEmail: null, supportPhone: null }))
    );
    renderCard({ fallbackName: "Iron Temple" });

    const preview = await screen.findByRole("figure", { name: /member app preview for iron temple/i });
    expect(within(preview).getByTestId("preview-initials")).toHaveTextContent("IT");
    expect(within(preview).getByTestId("preview-header")).toHaveStyle({ backgroundColor: "#465FFF" });
    expect(screen.getByLabelText("Brand Name")).toHaveAttribute("placeholder", "Iron Temple");
  });

  it("explains a load failure and retries", async () => {
    get.mockRejectedValueOnce(new Error("Network Error"));
    const user = userEvent.setup();
    renderCard();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't load your branding.");
    expect(screen.queryByRole("button", { name: "Save Branding" })).not.toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Brand Name")).toHaveValue("Iron Temple Fitness");
  });
});
