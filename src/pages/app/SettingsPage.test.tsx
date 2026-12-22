import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import SettingsPage from "./SettingsPage";
import { makeGym, renderWithProviders } from "../../test/utils";

const activeGym = vi.hoisted(() => vi.fn());
vi.mock("../../features/gyms/useActiveGym", () => ({ useActiveGym: activeGym }));
vi.mock("../../features/gyms/gyms.hooks", () => ({
  useUpdateGym: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateGymBusinessSettings: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateGymGallery: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
const auth = vi.hoisted(() => vi.fn());
vi.mock("../../auth/auth.store", () => ({ authAPI: { changePassword: vi.fn() }, useAuth: auth }));

const OWNER_PERMISSIONS = ["org:view", "org:manage", "org:billing", "staff:view", "members:view", "analytics:view"];
const signedInAs = (permissions: string[], extra: Record<string, unknown> = {}) =>
  auth.mockReturnValue({ user: { userId: "u-1", organisationId: "org-1", gymId: "gym-1", permissions, ...extra } });

beforeEach(() => {
  vi.clearAllMocks();
  signedInAs(OWNER_PERMISSIONS);
});

describe("SettingsPage", () => {
  it("shows every settings section for the active gym", () => {
    const gym = makeGym();
    activeGym.mockReturnValue({ gym, gymId: gym.id, gyms: [gym], isLoading: false });
    renderWithProviders(<SettingsPage />);

    expect(screen.getByRole("heading", { name: "Gym Profile" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gallery" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Business Hours" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Notification Preferences" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Message Templates" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Manage Templates/i })).toHaveAttribute("href", "/message-templates");
    expect(screen.getByRole("heading", { name: "Security" })).toBeInTheDocument();
    expect(screen.getByLabelText("Gym Name")).toHaveValue("Iron Temple");
  });

  it("re-seeds the forms when the active gym changes", () => {
    const first = makeGym();
    activeGym.mockReturnValue({ gym: first, gymId: first.id, gyms: [first], isLoading: false });
    const { rerender } = renderWithProviders(<SettingsPage />);
    expect(screen.getByLabelText("Gym Name")).toHaveValue("Iron Temple");

    const second = makeGym({ id: "gym-2", name: "Second Gym" });
    activeGym.mockReturnValue({ gym: second, gymId: second.id, gyms: [first, second], isLoading: false });
    rerender(<SettingsPage />);
    expect(screen.getByLabelText("Gym Name")).toHaveValue("Second Gym");
  });

  it("does not fake a save when the account has no gym — it explains and links to Gym Management", () => {
    activeGym.mockReturnValue({ gym: undefined, gymId: "", gyms: [], isLoading: false });
    renderWithProviders(<SettingsPage />);

    expect(screen.getByText("No gym found for your account")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save Profile" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Gym Management" })).toHaveAttribute("href", "/gym-management");
    // account-level settings stay available
    expect(screen.getByRole("button", { name: "Change Password" })).toBeInTheDocument();
  });

  it("shows a loading state instead of placeholder values while the gym loads", () => {
    activeGym.mockReturnValue({ gym: undefined, gymId: "", gyms: [], isLoading: true });
    renderWithProviders(<SettingsPage />);

    expect(document.querySelector("[aria-busy='true']")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("GymMate Center")).not.toBeInTheDocument();
    expect(screen.queryByText("No gym found for your account")).not.toBeInTheDocument();
  });

  describe("Gallery", () => {
    it("sits right after the gym profile for users who can manage the organisation", () => {
      const gym = makeGym({ galleryUrls: ["https://cdn.example.com/1.jpg"] });
      activeGym.mockReturnValue({ gym, gymId: gym.id, gyms: [gym], isLoading: false });
      renderWithProviders(<SettingsPage />);

      const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
      expect(headings.indexOf("Gallery")).toBe(headings.indexOf("Gym Profile") + 1);
      expect(screen.getByAltText("Preview of photo 1")).toHaveAttribute("src", "https://cdn.example.com/1.jpg");
    });

    it("is hidden without org:manage, leaving the rest of the page alone", () => {
      signedInAs(["org:view", "members:view", "notifications:view"]);
      const gym = makeGym();
      activeGym.mockReturnValue({ gym, gymId: gym.id, gyms: [gym], isLoading: false });
      renderWithProviders(<SettingsPage />);

      expect(screen.queryByRole("heading", { name: "Gallery" })).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Photo link")).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Gym Profile" })).toBeInTheDocument();
    });

    it("needs a gym, so it is absent when the account has none", () => {
      activeGym.mockReturnValue({ gym: undefined, gymId: "", gyms: [], isLoading: false });
      renderWithProviders(<SettingsPage />);

      expect(screen.queryByRole("heading", { name: "Gallery" })).not.toBeInTheDocument();
    });

    it("shows a platform admin the gallery of the organisation they are acting inside", () => {
      signedInAs([...OWNER_PERMISSIONS, "platform:admin"], { actingOrg: { id: "org-1", name: "Iron Temple" } });
      const gym = makeGym();
      activeGym.mockReturnValue({ gym, gymId: gym.id, gyms: [gym], isLoading: false });
      renderWithProviders(<SettingsPage />);

      expect(screen.getByRole("heading", { name: "Gallery" })).toBeInTheDocument();
    });
  });
});
