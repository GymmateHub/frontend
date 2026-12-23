import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addDays, format, subDays } from "date-fns";
import MyClassesPage from "./MyClassesPage";
import { makeGym, renderWithProviders } from "../../test/utils";

const h = vi.hoisted(() => ({ mine: {} as Record<string, unknown>, timetable: vi.fn(), claim: vi.fn(), handBack: vi.fn(), gyms: [] as unknown[] }));
vi.mock("../../features/gyms/useActiveGym", () => ({ useActiveGym: () => ({ gyms: h.gyms, gymId: "gym-1", isLoading: false }) }));
vi.mock("../../components/bookings/SessionBookings", () => ({ default: (p: { scheduleId: string }) => <p>{`bookings of ${p.scheduleId}`}</p> }));
vi.mock("../../features/classes/classes.hooks", () => ({
  useMySchedules: () => h.mine,
  useClassSchedules: h.timetable,
  useClassesById: () => new Map([["c-1", { id: "c-1", name: "Spin", capacity: 20 }], ["c-2", { id: "c-2", name: "Yoga", capacity: null }]]),
  useClaimSchedule: () => ({ mutate: h.claim, isPending: false }),
  useHandBackSchedule: () => ({ mutate: h.handBack, isPending: false }),
}));

const day = (n: number) => format(n < 0 ? subDays(new Date(), -n) : addDays(new Date(), n), "yyyy-MM-dd");
const session = (id: string, at: string, over = {}) => ({
  id, gymId: "gym-1", classId: "c-1", trainerId: null, startTime: `${at}:00:00`, endTime: `${at}:45:00`, capacityOverride: null,
  bookedCount: 3, status: "SCHEDULED", ...over,
});
const loaded = (data: unknown[]) => ({ data, isLoading: false, isError: false });
const region = (name: string) => screen.getByRole("region", { name });

beforeEach(() => {
  vi.clearAllMocks();
  h.gyms = [makeGym()];
  h.mine = loaded([session("past", `${day(-2)}T18`), session("next", `${day(2)}T18`)]);
  h.timetable.mockReturnValue(loaded([]));
});

describe("My classes", () => {
  it("shows what is coming up and what was taught, and opens the bookings", async () => {
    renderWithProviders(<MyClassesPage />);
    expect(within(region("Coming up")).getAllByRole("listitem")).toHaveLength(1);
    expect(within(region("Coming up")).getByText("3 of 20 booked")).toBeInTheDocument();
    expect(within(region("Last 7 days")).queryByRole("button", { name: /Hand back/ })).not.toBeInTheDocument();
    await userEvent.click(within(region("Last 7 days")).getByRole("button", { name: /Bookings/ }));
    expect(screen.getByText("bookings of past")).toBeInTheDocument();
  });

  it("asks before handing a class back", async () => {
    renderWithProviders(<MyClassesPage />);
    await userEvent.click(screen.getByRole("button", { name: /^Hand back Spin/ }));
    expect(h.handBack).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Yes, hand it back" }));
    expect(h.handBack).toHaveBeenCalledWith("next", expect.anything());
  });

  it("offers upcoming sessions without a trainer, except those that clash", async () => {
    h.timetable.mockReturnValue(loaded([
      session("free", `${day(3)}T18`, { classId: "c-2" }),
      session("clash", `${day(2)}T18`, { classId: "c-2" }),
      session("taken", `${day(3)}T10`, { trainerId: "t-9" }),
      session("gone", `${day(-1)}T10`),
      session("off", `${day(4)}T10`, { status: "CANCELLED" }),
    ]));
    renderWithProviders(<MyClassesPage />);
    const free = region("Free to take");
    expect(within(free).getAllByRole("listitem")).toHaveLength(2);
    expect(within(free).getByText(/^Clashes with your Spin/)).toBeInTheDocument();
    await userEvent.click(within(free).getByRole("button", { name: /^Take Yoga/ }));
    expect(h.claim).toHaveBeenCalledWith("free");
  });

  it("lets a trainer look at the organisation's other gyms", async () => {
    h.gyms = [makeGym(), makeGym({ id: "gym-2", name: "Iron Island" })];
    renderWithProviders(<MyClassesPage />);
    await userEvent.selectOptions(screen.getByLabelText("Gym"), "Iron Island");
    expect(h.timetable).toHaveBeenLastCalledWith("gym-2");
  });

  it("says why when the account has no trainer profile", () => {
    h.mine = { data: undefined, isLoading: false, isError: true, error: new Error("Your account has no active trainer profile.") };
    renderWithProviders(<MyClassesPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("no active trainer profile");
  });
});
