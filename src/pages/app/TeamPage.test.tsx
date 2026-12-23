import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TeamPage from "./TeamPage";
import { renderWithProviders } from "../../test/utils";

const h = vi.hoisted(() => ({ permissions: [] as string[] }));
vi.mock("../../auth/auth.store", () => ({
  useAuth: () => ({ user: { userId: "me", role: "GYM_OWNER", permissions: h.permissions } }),
}));
vi.mock("../../features/gyms/useActiveGym", () => ({ useActiveGym: () => ({ gymId: "gym-1" }) }));
vi.mock("../../components/team/TrainerProfileForm", () => ({
  default: ({ userId, readOnly }: { userId: string; readOnly: boolean }) => (
    <p>{`${userId} ${readOnly ? "read-only" : "editable"}`}</p>
  ),
}));
vi.mock("../../features/team/team.hooks", () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false });
  const person = { email: "a@b.c", status: "ACTIVE", active: true, lastLoginAt: null };
  return {
    useTeam: () => ({
      data: [
        { ...person, id: "u-1", firstName: "Zara", lastName: "Adams", role: "TRAINER" },
        { ...person, id: "u-2", firstName: "Stu", lastName: "Staff", role: "STAFF" },
      ],
      isLoading: false,
    }),
    useInvites: () => ({ data: [] }),
    useInviteMember: mutation,
    useResendInvite: mutation,
    useRevokeInvite: mutation,
    useSetMemberActive: mutation,
  };
});

beforeEach(() => {
  h.permissions = ["staff:view"];
});

describe("TeamPage trainer profiles", () => {
  it("lets an owner edit a trainer's profile, and offers it for trainers only", async () => {
    h.permissions = ["staff:view", "staff:manage"];
    renderWithProviders(<TeamPage />);
    expect(screen.getAllByRole("button", { name: /profile of/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Edit profile of Zara Adams" }));
    expect(screen.getByText("u-1 editable")).toBeInTheDocument();
  });

  it("shows managers the profile without editing", async () => {
    renderWithProviders(<TeamPage />);
    await userEvent.click(screen.getByRole("button", { name: "View profile of Zara Adams" }));
    expect(screen.getByText("u-1 read-only")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
  });
});
