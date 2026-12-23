import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import apiClient from "../../api/axios";
import DirectoryListingCard from "./DirectoryListingCard";
import { renderWithProviders } from "../../test/utils";

// Real hooks and API modules; only the HTTP client is faked.
vi.mock("../../api/axios", () => ({ default: { get: vi.fn(), put: vi.fn() } }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("../../hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const get = vi.mocked(apiClient.get);
const put = vi.mocked(apiClient.put);
const org = (directoryListed?: boolean) => ({
  data: { success: true, message: "OK", data: { id: "org-1", name: "Gym Kink Ltd", slug: "gym-kink", directoryListed } },
});
const LISTING = "/organisations/current/directory-listing";
const renderCard = () => renderWithProviders(<DirectoryListingCard orgKey="org-1" />);
const findSwitch = () => screen.findByRole("switch", { name: "List my gym in the GymMateHub directory" });

beforeEach(() => vi.resetAllMocks());

describe("DirectoryListingCard", () => {
  it("says what becomes public, and lists the gym only once the owner agrees", async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(org(false));
    put.mockResolvedValue(org(true));
    renderCard();

    await user.click(await findSwitch());
    const dialog = screen.getByRole("dialog", { name: "Make your gym public?" });
    expect(dialog).toHaveTextContent("plans, with their prices");
    expect(dialog).toHaveTextContent("trainers' names, photos");
    expect(put).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "List my gym" }));

    expect(put).toHaveBeenCalledExactlyOnceWith(LISTING, { listed: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await findSwitch()).toBeChecked();
    expect(screen.getByText(/^Listed\./)).toBeInTheDocument();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "You're in the directory" }));
  });

  it("changes nothing when the owner cancels", async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(org(false));
    renderCard();

    await user.click(await findSwitch());
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
    expect(await findSwitch()).not.toBeChecked();
  });

  it("takes the gym out at once, without asking", async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(org(true));
    put.mockResolvedValue(org(false));
    renderCard();

    await user.click(await findSwitch());

    expect(put).toHaveBeenCalledExactlyOnceWith(LISTING, { listed: false });
    await waitFor(async () => expect(await findSwitch()).not.toBeChecked());
  });

  it("keeps the switch as it was and says why when saving fails", async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(org(false));
    put.mockRejectedValue(new Error("No connection"));
    renderCard();

    await user.click(await findSwitch());
    await user.click(screen.getByRole("button", { name: "List my gym" }));

    expect(await within(screen.getByRole("dialog")).findByRole("alert")).toHaveTextContent("No connection");
    expect(await findSwitch()).not.toBeChecked();
    expect(toast).not.toHaveBeenCalled();
  });

  it("offers to try again when the setting can't be read, without a switch that might be wrong", async () => {
    const user = userEvent.setup();
    get.mockRejectedValueOnce(new Error("down")).mockResolvedValue(org(true));
    renderCard();

    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await findSwitch()).toBeChecked();
  });

  it("is hidden on a backend without the directory", async () => {
    get.mockResolvedValue(org(undefined));
    renderCard();

    await waitFor(() => expect(screen.queryByRole("region")).not.toBeInTheDocument());
  });
});
