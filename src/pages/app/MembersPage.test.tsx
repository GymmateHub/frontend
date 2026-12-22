import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MembersPage from "./MembersPage";
import { renderWithProviders, lastOf } from "../../test/utils";

const h = vi.hoisted(() => ({
  create: vi.fn(),
  invite: vi.fn(),
  gymId: "gym-1",
  members: [] as Record<string, unknown>[],
  user: { permissions: ["members:view", "members:manage"] } as { permissions: string[]; organisationId?: string },
  orgKeys: [] as string[],
}));
vi.mock("../../features/members/members.hooks", () => ({
  useMembers: () => ({ data: h.members, isLoading: false }),
  useActivateMember: () => ({ mutate: vi.fn() }),
  useSuspendMember: () => ({ mutate: vi.fn() }),
  useCancelMember: () => ({ mutate: vi.fn() }),
  useCreateMember: () => ({ mutateAsync: h.create, isPending: false }),
  useInviteMember: () => ({ mutateAsync: h.invite, isPending: false }),
}));
vi.mock("../../features/gyms/useActiveGym", () => ({ useActiveGym: () => ({ gymId: h.gymId }) }));
vi.mock("../../auth/auth.store", () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock("../../features/organisation/organisation.hooks", () => ({
  useCurrentOrganisation: (orgKey: string) => {
    h.orgKeys.push(orgKey);
    return { data: { id: "org-1", name: "Gym Kink Ltd", slug: "gym-kink" }, isLoading: false, isError: false, refetch: vi.fn() };
  },
}));
vi.mock("../../features/whitelabel/whitelabel.hooks", () => ({ useOrganisationWhitelabel: () => ({ data: undefined }) }));

function member(overrides: Record<string, unknown> = {}) {
  return {
    id: "mem-1",
    firstName: "Ada",
    lastName: "Obi",
    email: "ada@example.com",
    status: "ACTIVE",
    membershipNumber: "GM-0001",
    joinDate: "2026-12-01",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  h.gymId = "gym-1";
  h.members = [];
  h.user = { permissions: ["members:view", "members:manage"] };
  h.orgKeys = [];
  h.create.mockResolvedValue({ member: member() });
  h.invite.mockResolvedValue({ email: "ada@example.com", expiresAt: "2026-12-29T10:00:00Z" });
});

async function openAndFill() {
  const user = userEvent.setup();
  renderWithProviders(<MembersPage />);
  await user.click(screen.getByRole("button", { name: "Add Member" }));
  await user.type(screen.getByPlaceholderText("First name"), " Ada ");
  await user.type(screen.getByPlaceholderText("Last name"), "Obi");
  await user.type(screen.getByPlaceholderText("member@email.com"), "ada@example.com");
  return user;
}

async function fillAndSubmit() {
  const user = await openAndFill();
  await user.click(lastOf(screen.getAllByRole("button", { name: "Add Member" })));
  return user;
}

const loginDetailsBox = () => screen.getByRole("checkbox", { name: "Email login details for the app" });

describe("MembersPage — Add Member", () => {
  it("sends the gym with the new member (its absence caused the 500)", async () => {
    await fillAndSubmit();

    await waitFor(() =>
      expect(h.create).toHaveBeenCalledWith({
        email: "ada@example.com",
        firstName: "Ada",
        lastName: "Obi",
        phone: undefined,
        gymId: "gym-1",
        sendLoginDetails: true,
      })
    );
  });

  it("omits gymId rather than sending an empty string when no gym is known", async () => {
    h.gymId = "";
    await fillAndSubmit();

    await waitFor(() => expect(h.create).toHaveBeenCalled());
    expect(h.create.mock.calls[0][0].gymId).toBeUndefined();
  });

  it("keeps the dialog open when creation fails", async () => {
    h.create.mockRejectedValue(new Error("Gym ID is required"));
    await fillAndSubmit();

    await waitFor(() => expect(h.create).toHaveBeenCalled());
    expect(screen.getByRole("heading", { name: "Add New Member" })).toBeInTheDocument();
  });

  it("offers to email login details for the app, ticked by default", async () => {
    await openAndFill();

    expect(loginDetailsBox()).toBeChecked();
    expect(loginDetailsBox()).toHaveAccessibleDescription(
      "They'll get a temporary password and a link to download the GymMateHub app. The app asks them to choose their own password the first time they sign in."
    );
  });

  it("doesn't ask for login details when the box is unticked", async () => {
    const user = await openAndFill();
    await user.click(loginDetailsBox());
    await user.click(lastOf(screen.getAllByRole("button", { name: "Add Member" })));

    await waitFor(() => expect(h.create).toHaveBeenCalled());
    expect(h.create.mock.calls[0][0].sendLoginDetails).toBe(false);
  });

  it("closes the dialog once the member exists, even if their login details weren't sent", async () => {
    // The hook resolves (and toasts the partial success) when only the email failed.
    h.create.mockResolvedValue({ member: member(), loginDetailsError: "Account is not active" });
    await fillAndSubmit();

    await waitFor(() => expect(screen.queryByRole("heading", { name: "Add New Member" })).not.toBeInTheDocument());
  });

  it("ticks the box again for the next member", async () => {
    const user = await openAndFill();
    await user.click(loginDetailsBox());
    await user.click(lastOf(screen.getAllByRole("button", { name: "Add Member" })));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Add New Member" })).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Add Member" }));
    expect(loginDetailsBox()).toBeChecked();
  });
});

describe("MembersPage — Send login details", () => {
  async function openActions(name = "Ada Obi") {
    const user = userEvent.setup();
    renderWithProviders(<MembersPage />);
    await user.click(screen.getByRole("button", { name: `Actions for ${name}` }));
    return user;
  }

  it("sends a member's login details from their row", async () => {
    h.members = [member({ lastLoginAt: null, passwordChangeRequired: false })];
    const user = await openActions();
    await user.click(screen.getByRole("button", { name: "Send login details" }));

    expect(h.invite).toHaveBeenCalledWith("mem-1");
  });

  it("disables the action while the request is on its way", async () => {
    h.members = [member({ lastLoginAt: null })];
    let finish!: () => void;
    h.invite.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const user = await openActions();
    await user.click(screen.getByRole("button", { name: "Send login details" }));
    await user.click(screen.getByRole("button", { name: "Actions for Ada Obi" }));

    expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();

    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: "Send login details" })).toBeEnabled());
    expect(h.invite).toHaveBeenCalledTimes(1);
  });

  it("keeps the action usable after a failed send (the hook shows why)", async () => {
    h.members = [member({ lastLoginAt: null })];
    h.invite.mockRejectedValue(new Error("Login details were sent less than a minute ago"));
    const user = await openActions();
    await user.click(screen.getByRole("button", { name: "Send login details" }));
    await user.click(screen.getByRole("button", { name: "Actions for Ada Obi" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Send login details" })).toBeEnabled());
  });

  it.each([
    ["has never signed in", { lastLoginAt: null, passwordChangeRequired: true }, true, "Not on the app yet"],
    ["still has a temporary password", { lastLoginAt: "2026-12-20T08:00:00", passwordChangeRequired: true }, true, "Hasn't set a password yet"],
    ["uses the app with their own password", { lastLoginAt: "2026-12-20T08:00:00", passwordChangeRequired: false }, false, null],
    ["comes from a backend without the fields", {}, true, null],
  ])("when the member %s", async (_case, fields, offered, hint) => {
    h.members = [member(fields)];
    await openActions();

    expect(screen.queryByRole("button", { name: "Send login details" }) !== null).toBe(offered);
    for (const text of ["Not on the app yet", "Hasn't set a password yet"]) {
      if (text === hint) expect(screen.getByText(text)).toBeInTheDocument();
      else expect(screen.queryByText(text)).not.toBeInTheDocument();
    }
  });
});

describe("MembersPage — Joined column", () => {
  it("shows the member's join date from the API's joinDate field", () => {
    h.members = [{ id: "m1", firstName: "Ada", lastName: "Obi", email: "ada@example.test", phone: "+2348011111111", membershipNumber: "GM-1", status: "ACTIVE", joinDate: "2026-12-22" }];
    renderWithProviders(<MembersPage />);

    expect(screen.getByText(new Date(2026, 11, 22).toLocaleDateString())).toBeInTheDocument();
  });
});

describe("MembersPage — Join code", () => {
  const staff = { organisationId: "org-1", permissions: ["org:view", "members:view", "members:manage"] };

  it("opens the member app join code, with its QR code, for front desk staff", async () => {
    h.user = staff;
    const user = userEvent.setup();
    renderWithProviders(<MembersPage />);

    await user.click(screen.getByRole("button", { name: "Join code" }));

    const dialog = screen.getByRole("region", { name: "Member app join code" });
    expect(within(dialog).getByText("gym-kink")).toBeInTheDocument();
    expect(within(dialog).getByRole("img", { name: "QR code that opens https://gymmatehub.com/join/gym-kink" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Print poster" })).toBeInTheDocument();
    expect(h.orgKeys).toContain("org-1");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Member app join code" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("join-poster")).not.toBeInTheDocument();
  });

  it("shows it to trainers too, who can't add members", () => {
    h.user = { organisationId: "org-1", permissions: ["org:view", "members:view"] };
    renderWithProviders(<MembersPage />);

    expect(screen.getByRole("button", { name: "Join code" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Member" })).not.toBeInTheDocument();
  });

  it("isn't there without org:view, and fetches nothing", () => {
    renderWithProviders(<MembersPage />);

    expect(screen.queryByRole("button", { name: "Join code" })).not.toBeInTheDocument();
    expect(h.orgKeys).toEqual([]);
  });
});
