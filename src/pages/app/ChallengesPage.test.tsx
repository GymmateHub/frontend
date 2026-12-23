import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ChallengesPage from "./ChallengesPage";
import { lastOf, renderWithProviders } from "../../test/utils";
import { loadChallenges, saveChallenges } from "../../utils/challengesStore";

const h = vi.hoisted(() => ({
  gym: { gymId: "gym-1", isLoading: false },
  api: { getByGym: vi.fn(), getParticipants: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));
vi.mock("../../features/gyms/useActiveGym", () => ({ useActiveGym: () => h.gym }));
vi.mock("../../features/challenges/challenges.api", () => ({ challengesAPI: h.api }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/features/members/members.hooks", () => ({
  useMembers: () => ({ data: [{ id: "m-1", firstName: "Ada", lastName: "Obi", email: "ada@example.test" }], isLoading: false }),
}));

const challenge = (over = {}) => ({
  id: "ch-1", gymId: "gym-1", title: "Sprint Month", description: "Go", category: "Classes", targetClasses: 12,
  startDate: "2026-12-01", endDate: "2026-12-31", points: 100, status: "ACTIVE", participantCount: 2, ...over,
});
const old = {
  id: "old-1", title: "Summer Shred", description: "Sweat", category: "Strength", target: "20 Workouts",
  startDate: "2020-06-01", endDate: "2020-06-30", points: 50,
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  h.gym = { gymId: "gym-1", isLoading: false };
  h.api.getByGym.mockResolvedValue({ data: [challenge()] });
  h.api.create.mockResolvedValue({ data: challenge() });
  h.api.update.mockResolvedValue({ data: challenge() });
  h.api.delete.mockResolvedValue({});
});

const submit = () => fireEvent.submit(screen.getByLabelText(/Challenge Title/).closest("form")!);

describe("ChallengesPage", () => {
  it("lists the gym's challenges", async () => {
    renderWithProviders(<ChallengesPage />);
    expect(await screen.findByText("Sprint Month")).toBeInTheDocument();
    expect(h.api.getByGym).toHaveBeenCalledWith("gym-1");
    expect(screen.getByText("12 classes")).toBeInTheDocument();
    expect(screen.getByText("2 joined")).toBeInTheDocument();
    expect(screen.getByText("Running")).toBeInTheDocument();
    expect(screen.queryByText("Only in this browser")).not.toBeInTheDocument();
  });

  it("says when there are none, and when they couldn't be loaded", async () => {
    h.api.getByGym.mockResolvedValue({ data: [] });
    const { unmount } = renderWithProviders(<ChallengesPage />);
    expect(await screen.findByText("No challenges yet")).toBeInTheDocument();
    unmount();
    h.api.getByGym.mockRejectedValue(new Error("Server is down"));
    renderWithProviders(<ChallengesPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Server is down");
  });

  it("creates a challenge", async () => {
    renderWithProviders(<ChallengesPage />);
    await userEvent.click(screen.getByRole("button", { name: /Create Challenge/ }));
    await userEvent.type(screen.getByLabelText(/Challenge Title/), " New one ");
    await userEvent.type(screen.getByLabelText(/Classes to Attend/), "8");
    fireEvent.change(screen.getByLabelText("Start Date"), { target: { value: "2027-01-01" } });
    fireEvent.change(screen.getByLabelText("End Date"), { target: { value: "2027-01-31" } });
    await userEvent.click(lastOf(screen.getAllByRole("button", { name: "Create Challenge" })));
    await waitFor(() => expect(screen.queryByLabelText(/Challenge Title/)).not.toBeInTheDocument());
    expect(h.api.create).toHaveBeenCalledWith("gym-1", {
      title: "New one", description: undefined, category: "Consistency", targetClasses: 8,
      startDate: "2027-01-01", endDate: "2027-01-31", points: 250,
    });
  });

  it("refuses reversed dates and a target that isn't a number of classes", async () => {
    renderWithProviders(<ChallengesPage />);
    await userEvent.click(screen.getByRole("button", { name: /Create Challenge/ }));
    await userEvent.type(screen.getByLabelText(/Challenge Title/), "Backwards");
    fireEvent.change(screen.getByLabelText(/Classes to Attend/), { target: { value: "0" } });
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(/between 1 and 1,000/);
    fireEvent.change(screen.getByLabelText(/Classes to Attend/), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("End Date"), { target: { value: "2020-01-01" } });
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(/before the start date/);
    expect(h.api.create).not.toHaveBeenCalled();
  });

  it("edits a challenge, and keeps the form open with the server's reason when refused", async () => {
    h.api.update.mockRejectedValueOnce(new Error("Not allowed today"));
    renderWithProviders(<ChallengesPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Edit Sprint Month" }));
    fireEvent.change(screen.getByLabelText(/Classes to Attend/), { target: { value: "10" } });
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Not allowed today");
    submit();
    await waitFor(() => expect(screen.queryByLabelText(/Challenge Title/)).not.toBeInTheDocument());
    expect(h.api.update).toHaveBeenLastCalledWith("ch-1", expect.objectContaining({ title: "Sprint Month", category: "Classes", targetClasses: 10 }));
  });

  it("asks before deleting, saying how many joined", async () => {
    renderWithProviders(<ChallengesPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Edit Sprint Month" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("alert")).toHaveTextContent("2 members have joined");
    expect(h.api.delete).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete anyway" }));
    expect(h.api.delete).toHaveBeenCalledWith("ch-1");
  });

  it("shows who joined and how far they are", async () => {
    h.api.getParticipants.mockResolvedValue({
      data: [
        { memberId: "m-1", joinedAt: "2026-12-02T10:00:00", classesAttended: 12, completed: true },
        { memberId: "gone", joinedAt: "2026-12-02T10:00:00", classesAttended: 3, completed: false },
      ],
    });
    renderWithProviders(<ChallengesPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Participants of Sprint Month" }));
    expect((await screen.findByText("Ada Obi")).closest("li")).toHaveTextContent("12 of 12 classesCompleted");
    expect(screen.getByText("Former member").closest("li")).toHaveTextContent("3 of 12 classes");
  });

  it("publishes a challenge that was only in this browser, then forgets the local copy", async () => {
    saveChallenges("gym-1", [old]);
    h.api.create.mockRejectedValueOnce(new Error("Offline"));
    renderWithProviders(<ChallengesPage />);
    await userEvent.click(screen.getByRole("button", { name: "Publish Summer Shred" }));
    expect(screen.getByLabelText(/Challenge Title/)).toHaveValue("Summer Shred");
    // Its dates have passed, so the form starts from today; the free-text target isn't guessed.
    expect(screen.getByLabelText("End Date")).not.toHaveValue("2020-06-30");
    expect(screen.getByLabelText(/Classes to Attend/)).toHaveValue(null);
    await userEvent.type(screen.getByLabelText(/Classes to Attend/), "20");
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
    expect(loadChallenges("gym-1")).toHaveLength(1);
    submit();
    await waitFor(() => expect(loadChallenges("gym-1")).toEqual([]));
    expect(screen.queryByText("Only in this browser")).not.toBeInTheDocument();
  });

  it("removes a browser-only challenge without publishing it", async () => {
    saveChallenges("gym-1", [old]);
    renderWithProviders(<ChallengesPage />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Summer Shred" }));
    expect(loadChallenges("gym-1")).toEqual([]);
    expect(h.api.create).not.toHaveBeenCalled();
  });

  it("asks for nothing until the active gym is known", () => {
    h.gym = { gymId: "", isLoading: true };
    renderWithProviders(<ChallengesPage />);
    expect(h.api.getByGym).not.toHaveBeenCalled();
  });
});
