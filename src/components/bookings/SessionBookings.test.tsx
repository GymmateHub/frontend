import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SessionBookings from "./SessionBookings";
import { renderWithProviders } from "../../test/utils";

const h = vi.hoisted(() => ({ bookings: vi.fn(), create: vi.fn(), cancel: vi.fn(), checkIn: vi.fn(), checkOut: vi.fn() }));
vi.mock("@/features/members/members.hooks", () => ({
  useMembers: () => ({
    data: [
      { id: "m-1", firstName: "Ada", lastName: "Obi", email: "ada@example.test" },
      { id: "m-2", firstName: "Bola", lastName: "Ade", email: "bola@example.test" },
    ],
  }),
}));
vi.mock("@/features/bookings", () => ({
  useSessionBookings: h.bookings,
  useCreateBooking: () => ({ mutate: h.create, isPending: false }),
  useCancelBooking: () => ({ mutate: h.cancel, isPending: false }),
  useCheckInBooking: () => ({ mutate: h.checkIn, isPending: false }),
  useCheckOutBooking: () => ({ mutate: h.checkOut, isPending: false }),
}));

const booking = (over = {}) => ({
  id: "b-1", memberId: "m-1", classScheduleId: "s-1", status: "CONFIRMED", checkedInAt: null, checkedOutAt: null, ...over,
});
const show = (rows: unknown[], capacity: number | null = 2) => {
  h.bookings.mockReturnValue({ data: rows, isLoading: false, isError: false });
  renderWithProviders(<SessionBookings gymId="gym-1" scheduleId="s-1" capacity={capacity} />);
};

beforeEach(() => vi.clearAllMocks());

describe("SessionBookings", () => {
  it("only shows who is booked when read-only", () => {
    h.bookings.mockReturnValue({ data: [booking()], isLoading: false, isError: false });
    renderWithProviders(<SessionBookings gymId="gym-1" scheduleId="s-1" capacity={2} readOnly />);
    expect(screen.getByText("Ada Obi")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Book a member")).not.toBeInTheDocument();
  });

  it("lists who is booked, not cancelled bookings, and checks a member in", async () => {
    show([booking(), booking({ id: "b-2", memberId: "m-2", status: "CANCELLED" })]);
    expect(screen.getByText("1 of 2 booked")).toBeInTheDocument();
    expect(screen.getByText("Ada Obi")).toBeInTheDocument();
    expect(screen.queryByText("Bola Ade")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Check in Ada Obi" }));
    expect(h.checkIn).toHaveBeenCalledWith("b-1");
  });

  it("offers check-out once checked in, and nothing once attended", async () => {
    show([booking({ checkedInAt: "2026-12-23T18:00:00" }), booking({ id: "b-2", memberId: "m-2", status: "COMPLETED" })], 5);
    await userEvent.click(screen.getByRole("button", { name: "Check out Ada Obi" }));
    expect(h.checkOut).toHaveBeenCalledWith("b-1");
    const attended = screen.getByText("Attended").closest("li")!;
    expect(within(attended).queryByRole("button")).not.toBeInTheDocument();
  });

  it("asks before cancelling", async () => {
    show([booking()]);
    await userEvent.click(screen.getByRole("button", { name: "Cancel Ada Obi's booking" }));
    expect(h.cancel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Yes, cancel it" }));
    expect(h.cancel).toHaveBeenCalledWith("b-1", expect.anything());
  });

  it("books a member found by name, and never offers one already booked", async () => {
    show([booking()]);
    const search = screen.getByLabelText("Book a member");
    await userEvent.type(search, "ada obi");
    expect(screen.getByText("No other members match.")).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, "BOLA");
    await userEvent.click(screen.getByRole("button", { name: "Book Bola Ade" }));
    expect(h.create).toHaveBeenCalledWith(
      { gymId: "gym-1", memberId: "m-2", scheduleId: "s-1" },
      expect.anything(),
    );
  });

  it("stops booking when full", () => {
    show([booking()], 1);
    expect(screen.getByText("1 of 1 booked · Full")).toBeInTheDocument();
    expect(screen.queryByLabelText("Book a member")).not.toBeInTheDocument();
  });
});
