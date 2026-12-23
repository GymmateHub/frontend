import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ReviewsPage from "./ReviewsPage";
import { renderWithProviders } from "../../test/utils";

const h = vi.hoisted(() => ({ permissions: [] as string[], get: vi.fn(), put: vi.fn() }));
vi.mock("../../auth/auth.store", () => ({ useAuth: () => ({ user: { permissions: h.permissions } }) }));
vi.mock("../../features/gyms/useActiveGym", () => ({ useActiveGym: () => ({ gymId: "g-1" }) }));
vi.mock("../../features/classes/classes.hooks", () => ({
  trainerName: (t: { firstName: string }) => t.firstName,
  useTeamTrainers: () => ({ data: [{ id: "t-1", firstName: "Zara" }], isSuccess: true }),
}));
vi.mock("@/api/axios", () => ({ default: { get: h.get, put: h.put } }));

const review = (id: string, over = {}) => ({
  id, memberId: "m", memberName: `Member ${id}`, className: "Spin", classStartTime: "2026-12-20T18:00:00",
  trainerId: "t-1", gymRating: 4, gymComment: `Gym words ${id}`, trainerRating: 5, trainerComment: null,
  commentsHidden: false, createdAt: "2026-12-21T09:00:00", ...over,
});
let pages: unknown[];

beforeEach(() => {
  h.permissions = ["members:view"];
  h.put.mockReset().mockResolvedValue({ data: { success: true } });
  pages = [{ reviews: [review("1")], hasMore: false }];
  h.get.mockReset().mockImplementation(async (url: string, config?: { params: { page: number } }) => ({
    data: {
      data: url.endsWith("/ratings")
        ? { gym: { average: 4.5, count: 2 }, trainers: [{ trainerId: "t-1", average: 5, count: 1 }] }
        : pages[config!.params.page],
    },
  }));
});

describe("ReviewsPage", () => {
  it("shows staff who reviewed which class and trainer, without a way to hide it", async () => {
    renderWithProviders(<ReviewsPage />);
    expect(await screen.findByText("Member 1")).toBeInTheDocument();
    expect(screen.getByText("Spin · Sun 20 Dec 2026, 18:00")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "5 out of 5 stars" })).toBeInTheDocument();
    expect(await screen.findByText("4.5")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Hide/ })).not.toBeInTheDocument();
  });

  it("lets an owner hide comments and show them again", async () => {
    h.permissions = ["members:view", "staff:manage"];
    pages = [{ reviews: [review("1"), review("2", { commentsHidden: true })], hasMore: false }];
    renderWithProviders(<ReviewsPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Hide Member 1's comments" }));
    await waitFor(() => expect(h.put).toHaveBeenCalledWith("/reviews/1/visibility", { commentsHidden: true }));
    await userEvent.click(screen.getByRole("button", { name: "Show Member 2's comments" }));
    await waitFor(() => expect(h.put).toHaveBeenCalledWith("/reviews/2/visibility", { commentsHidden: false }));
  });

  it("offers no hiding for stars alone, and no trainer part without a trainer", async () => {
    h.permissions = ["members:view", "staff:manage"];
    pages = [{ reviews: [review("1", { gymComment: null, trainerId: null, trainerRating: null })], hasMore: false }];
    renderWithProviders(<ReviewsPage />);
    expect(await screen.findByText("Member 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Hide/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "5 out of 5 stars" })).not.toBeInTheDocument();
  });

  it("loads more, showing a review that moved to the next page once", async () => {
    pages = [{ reviews: [review("1")], hasMore: true }, { reviews: [review("1"), review("2")], hasMore: false }];
    renderWithProviders(<ReviewsPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findByText("Member 2")).toBeInTheDocument();
    expect(screen.getAllByText("Member 1")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
  });

  it("says so when reviews can't be read", async () => {
    h.get.mockRejectedValue(new Error("Down"));
    renderWithProviders(<ReviewsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the reviews: Down");
  });
});
