import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import apiClient from "../../api/axios";
import JoinCodeCard, { PRINT_POSTER_CLASS } from "./JoinCodeCard";
import { downloadSvgAsPng } from "../../utils/svgImage";
import { makeWhitelabelSettings, renderWithProviders } from "../../test/utils";

// Real hooks and API modules; only the HTTP client is faked.
vi.mock("../../api/axios", () => ({ default: { get: vi.fn() } }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("../../hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("../../utils/svgImage", () => ({ downloadSvgAsPng: vi.fn() }));
const h = vi.hoisted(() => ({ user: { permissions: ["org:view", "org:manage"] } as { permissions: string[] } }));
vi.mock("../../auth/auth.store", () => ({ useAuth: () => ({ user: h.user }) }));

const ok = <T,>(data: T) => ({ data: { success: true, message: "OK", data } });
const get = vi.mocked(apiClient.get);
const download = vi.mocked(downloadSvgAsPng);

const organisation = { id: "org-1", name: "Gym Kink Ltd", slug: "gym-kink" };

function serve({ org = organisation, branding = makeWhitelabelSettings({ brandName: "Gym Kink" }) } = {}) {
  get.mockImplementation(async (url: string) => {
    if (url === "/organisations/current") return ok(org);
    if (url === "/whitelabel/organisation") return ok(branding);
    throw new Error(`unexpected GET ${url}`);
  });
}

const renderCard = () => renderWithProviders(<JoinCodeCard orgKey="org-1" />);
const card = () => screen.getByRole("region", { name: "Member app join code" });

beforeEach(() => {
  vi.clearAllMocks();
  h.user = { permissions: ["org:view", "org:manage"] };
  serve();
});
afterEach(() => document.body.classList.remove(PRINT_POSTER_CLASS));

describe("JoinCodeCard", () => {
  it("shows the organisation's join code, its link and a QR code for the link", async () => {
    renderCard();

    expect(await within(card()).findByText("gym-kink")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/organisations/current");
    expect(within(card()).getByText("https://gymmatehub.com/join/gym-kink")).toBeInTheDocument();
    const qr = within(card()).getByRole("img", { name: "QR code that opens https://gymmatehub.com/join/gym-kink" });
    expect(qr.tagName.toLowerCase()).toBe("svg");
    expect(within(card()).getByText(/tap/i)).toHaveTextContent("In the app, members tap Join my gym and enter the code.");
  });

  it("copies the code and the link, and says so on the button", async () => {
    const user = userEvent.setup();
    renderCard();
    await within(card()).findByText("gym-kink");

    await user.click(screen.getByRole("button", { name: "Copy code" }));
    expect(await navigator.clipboard.readText()).toBe("gym-kink");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await navigator.clipboard.readText()).toBe("https://gymmatehub.com/join/gym-kink");
  });

  it("says when the browser won't copy, so the code can be copied by hand", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
    renderCard();
    await within(card()).findByText("gym-kink");

    await user.click(screen.getByRole("button", { name: "Copy code" }));

    expect(await screen.findByRole("button", { name: "Couldn't copy" })).toBeInTheDocument();
    expect(screen.getByText(/select the text and copy it yourself/i)).toBeInTheDocument();
  });

  it("prints a poster with the brand name, the QR code and the code, then goes back to normal printing", async () => {
    const user = userEvent.setup();
    let printedPosterOnly = false;
    const print = vi.spyOn(window, "print").mockImplementation(() => {
      printedPosterOnly = document.body.classList.contains(PRINT_POSTER_CLASS);
    });
    renderCard();
    await within(card()).findByText("gym-kink");

    const poster = screen.getByTestId("join-poster");
    expect(poster.parentElement).toBe(document.body);
    await waitFor(() => expect(within(poster).getByText("Gym Kink")).toBeInTheDocument());
    expect(within(poster).getByText("gym-kink")).toBeInTheDocument();
    expect(poster.querySelector("svg")).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Print poster" }));
    expect(print).toHaveBeenCalledOnce();
    expect(printedPosterOnly).toBe(true);

    window.dispatchEvent(new Event("afterprint"));
    expect(document.body.classList.contains(PRINT_POSTER_CLASS)).toBe(false);
  });

  it("puts the brand logo on the poster when it's an https link", async () => {
    serve({ branding: makeWhitelabelSettings({ brandName: null, logoUrl: "https://cdn.example.com/kink.png" }) });
    renderCard();
    await within(card()).findByText("gym-kink");

    const poster = screen.getByTestId("join-poster");
    await waitFor(() => expect(poster.querySelector("img")).toHaveAttribute("src", "https://cdn.example.com/kink.png"));
    // No brand name: the organisation's name.
    expect(within(poster).getByText("Gym Kink Ltd")).toBeInTheDocument();
  });

  it("uses the organisation's name, without asking for branding, when the user can't read branding", async () => {
    h.user = { permissions: ["org:view"] };
    renderCard();
    await within(card()).findByText("gym-kink");

    expect(within(screen.getByTestId("join-poster")).getByText("Gym Kink Ltd")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith("/whitelabel/organisation");
  });

  it("downloads the QR code as a PNG named after the code", async () => {
    const user = userEvent.setup();
    download.mockResolvedValue();
    renderCard();
    await within(card()).findByText("gym-kink");

    await user.click(screen.getByRole("button", { name: "Download QR code" }));

    expect(download).toHaveBeenCalledWith(expect.any(SVGSVGElement), "gym-kink-join-qr.png");
    const [svg] = download.mock.calls[0];
    expect(svg).toBe(within(card()).getByRole("img", { name: /QR code that opens/ }));
  });

  it("tells the user when the PNG can't be made", async () => {
    const user = userEvent.setup();
    download.mockRejectedValue(new Error("This browser can't draw images."));
    renderCard();
    await within(card()).findByText("gym-kink");

    await user.click(screen.getByRole("button", { name: "Download QR code" }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: "Couldn't download the QR code",
        description: "This browser can't draw images.",
        variant: "destructive",
      })
    );
  });

  it("warns instead of showing a QR code when the code is one the app won't accept", async () => {
    serve({ org: { ...organisation, slug: "gym-kink-" } });
    renderCard();

    const alert = await within(card()).findByRole("alert");
    expect(alert).toHaveTextContent("Your organisation's code (gym-kink-) has characters the member app doesn't accept");
    expect(within(alert).getByRole("link", { name: "support@gymmatehub.com" })).toHaveAttribute(
      "href",
      "mailto:support@gymmatehub.com"
    );
    expect(within(card()).queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Print poster" })).not.toBeInTheDocument();
  });

  it("offers a retry when the organisation can't be loaded", async () => {
    const user = userEvent.setup();
    get.mockRejectedValueOnce(new Error("offline"));
    renderCard();

    const alert = await within(card()).findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't load your join code.");

    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await within(card()).findByText("gym-kink")).toBeInTheDocument();
  });

  it("stops printing only the poster when the page closes mid-print", async () => {
    vi.spyOn(window, "print").mockImplementation(() => {});
    const user = userEvent.setup();
    const { unmount } = renderCard();
    await within(card()).findByText("gym-kink");

    await user.click(screen.getByRole("button", { name: "Print poster" }));
    expect(document.body.classList.contains(PRINT_POSTER_CLASS)).toBe(true);

    unmount();
    expect(document.body.classList.contains(PRINT_POSTER_CLASS)).toBe(false);
    expect(screen.queryByTestId("join-poster")).not.toBeInTheDocument();
  });
});
