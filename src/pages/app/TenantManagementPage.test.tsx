import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TenantManagementPage from "./TenantManagementPage";
import { renderWithProviders } from "../../test/utils";

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("@/api/axios", () => ({ default: api }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("../../auth/auth.store", () => ({ useAuth: () => ({ startActingAs: vi.fn() }) }));

const tenant = {
  id: "org-1", name: "Iron Temple", slug: "iron-temple", ownerName: "Ada Obi", contactEmail: "ada@example.com",
  gymCount: 2, memberCount: 40, plan: "starter", status: "active", createdAt: "2026-01-01T00:00:00",
};
const tiers = [
  { id: "t1", name: "starter", displayName: "Starter", price: 29, maxLocations: 1, maxMembers: 200, maxStaff: 5 },
  { id: "t2", name: "professional", displayName: "Professional", price: 79, maxLocations: 3, maxMembers: 1000, maxStaff: 25 },
];
const organisation = (subscription: object | null) => ({
  details: {
    organisation: { ...tenant, ownerUserId: "u1", subscriptionPlan: "starter", subscriptionStatus: "trial", active: true },
    gymCount: 2, maxGyms: 1, memberCount: 40, maxMembers: 200, staffCount: 3, maxStaff: 10,
  },
  subscription,
});
const starter = {
  tierName: "starter", tierDisplayName: "Starter", status: "TRIAL",
  currentPeriodEnd: "2027-01-10T00:00:00", hasStripeSubscription: false,
};

function serve(subscription: object | null = starter) {
  api.get.mockImplementation(async (url: string) => {
    const data = { "/admin/organisations": [tenant], "/admin/organisations/org-1": organisation(subscription), "/subscriptions/tiers": tiers }[url];
    if (!data) throw new Error(`unexpected GET ${url}`);
    return { data: { success: true, data } };
  });
}

async function open(item: string) {
  const user = userEvent.setup();
  renderWithProviders(<TenantManagementPage />);
  await user.click(await screen.findByRole("button", { name: "Actions for Iron Temple" }));
  await user.click(screen.getByRole("button", { name: item }));
  return { user, dialog: await screen.findByRole("dialog") };
}

beforeEach(() => {
  vi.clearAllMocks();
  serve();
  api.put.mockResolvedValue({
    data: { success: true, data: organisation({ ...starter, tierName: "professional", tierDisplayName: "Professional" }) },
  });
});

describe("TenantManagementPage", () => {
  it("shows an organisation's plan and usage, and leads to changing the plan", async () => {
    const { user, dialog } = await open("View Details");

    expect(await within(dialog).findByText("ada@example.com")).toBeInTheDocument();
    expect(within(dialog).getByText("Starter")).toBeInTheDocument();
    expect(within(dialog).getByText("2 of 1")).toHaveTextContent("(full)");
    expect(within(dialog).getByText("40 of 200")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Change plan" }));
    expect(await screen.findByRole("radio", { name: /Professional/ })).toBeInTheDocument();
  });

  it("puts the organisation on the picked plan until the chosen date", async () => {
    const { user } = await open("Change Plan");
    expect(await screen.findByRole("radio", { name: /Starter/ })).toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("They have 2 gyms");

    await user.click(screen.getByRole("radio", { name: /Professional/ }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Plan ends on"), { target: { value: "2090-12-31" } });
    await user.click(screen.getByRole("button", { name: "Save plan" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.put).toHaveBeenCalledExactlyOnceWith("/admin/organisations/org-1/plan", {
      tierName: "professional",
      expiresAt: "2090-12-31T23:59:59",
    });
    expect(toast).toHaveBeenCalledWith({ title: "Plan updated", description: "Iron Temple is now on Professional." });
  });

  it("won't save a date in the past", async () => {
    await open("Change Plan");
    fireEvent.change(await screen.findByLabelText("Plan ends on"), { target: { value: "2020-01-01" } });
    expect(screen.getByRole("button", { name: "Save plan" })).toBeDisabled();
  });

  it("stays open and says why when the change is refused", async () => {
    api.put.mockRejectedValue(new Error("Stripe bills this organisation."));
    const { user } = await open("Change Plan");
    await user.click(await screen.findByRole("button", { name: "Save plan" }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: "Stripe bills this organisation.", variant: "destructive" }))
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("doesn't offer plans for an organisation Stripe bills", async () => {
    serve({ ...starter, hasStripeSubscription: true });
    const { dialog } = await open("Change Plan");
    expect(await within(dialog).findByText(/Stripe bills this organisation/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save plan" })).not.toBeInTheDocument();
  });

  it("lets a plan be picked when there is no subscription", async () => {
    serve(null);
    const { user } = await open("Change Plan");
    expect(await screen.findByRole("button", { name: "Save plan" })).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: /Professional/ }));
    expect(screen.getByRole("button", { name: "Save plan" })).toBeEnabled();
  });
});
