import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Calendar from "./Calendar";
import { makeGym, renderWithProviders } from "../test/utils";

const h = vi.hoisted(() => ({ permissions: [] as string[], session: {} as Record<string, unknown>, update: vi.fn(), remove: vi.fn() }));
vi.mock("../auth/auth.store", () => ({ useAuth: () => ({ user: { gymId: "gym-1", permissions: h.permissions } }) }));
vi.mock("../features/gyms/gyms.hooks", () => ({ useMyGyms: () => ({ data: [makeGym()] }) }));
vi.mock("../components/bookings/SessionBookings", () => ({
  default: (p: { scheduleId: string; capacity: number | null }) => <p>{`bookings of ${p.scheduleId}, room for ${p.capacity}`}</p>,
}));
vi.mock("../features/classes/classes.hooks", () => ({
  useClasses: () => ({ data: [{ id: "c-1", name: "Spin", capacity: 20 }] }),
  useClassSchedules: () => ({ data: [h.session] }),
  useCreateClassSchedule: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateClassSchedule: () => ({ mutate: h.update, isPending: false }),
  useDeleteClassSchedule: () => ({ mutate: h.remove, isPending: false }),
}));
// The calendar itself needs a real layout; its events are what this page is about.
vi.mock("@fullcalendar/react", () => ({
  default: ({ events, eventClick }: { events: { id: string; title: string }[]; eventClick: (a: unknown) => void }) =>
    events.map((e) => <button key={e.id} onClick={() => eventClick({ event: { id: e.id } })}>{e.title}</button>),
}));

const open = async () => {
  renderWithProviders(<Calendar />);
  await userEvent.click(screen.getByRole("button", { name: "Spin" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  h.permissions = ["classes:manage", "bookings:manage"];
  h.session = {
    id: "s-1", classId: "c-1", trainerId: "t-1", areaId: "a-1", startTime: "2030-01-07T18:00:00", endTime: "2030-01-07T19:00:00",
    capacityOverride: 12, priceOverride: 5, bookedCount: 0, status: "SCHEDULED",
  };
});

describe("Calendar session", () => {
  it("keeps the trainer, room, capacity and price when the times are saved", async () => {
    await open();
    expect(screen.getByText("bookings of s-1, room for 12")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(h.update.mock.calls[0][0]).toMatchObject({
      id: "s-1",
      data: { trainerId: "t-1", areaId: "a-1", capacityOverride: 12, priceOverride: 5 },
    });
  });

  it("warns before deleting a session people are booked on", async () => {
    h.session.bookedCount = 2;
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(h.remove).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("2 members are booked");
    await userEvent.click(screen.getByRole("button", { name: "Delete anyway" }));
    expect(h.remove).toHaveBeenCalledWith("s-1", expect.anything());
  });

  it("shows the front desk the bookings, without the editing buttons", async () => {
    h.permissions = ["bookings:manage"];
    await open();
    expect(screen.getByText(/bookings of s-1/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save Changes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });
});
