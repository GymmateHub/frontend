import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addMinutes, format } from "date-fns";
import SessionBookings from "./SessionBookings";
import type { SessionTimes } from "../../features/bookings/checkIn";
import { renderWithProviders } from "../../test/utils";

const h = vi.hoisted(() => ({ bookings: vi.fn(), create: vi.fn(), cancel: vi.fn(), checkIn: vi.fn(), checkOut: vi.fn(), noShow: vi.fn() }));
vi.mock("@/features/members/members.hooks", () => ({
  useMembers: () => ({
    data: [
      { id: "m-1", firstName: "Ada", lastName: "Obi", email: "ada@example.test" },
      { id: "m-2", firstName: "Bola", lastName: "Ade", email: "bola@example.test" },
    ],
  }),
}));
vi.mock("@/features/bookings", async () => ({
  ...(await vi.importActual("../../features/bookings/checkIn")),
  useSessionBookings: h.bookings,
  useCreateBooking: () => ({ mutate: h.create, isPending: false }),
  useCancelBooking: () => ({ mutate: h.cancel, isPending: false }),
  useCheckInBooking: () => ({ mutate: h.checkIn, isPending: false }),
  useCheckOutBooking: () => ({ mutate: h.checkOut, isPending: false }),
  useMarkNoShow: () => ({ mutate: h.noShow, isPending: false }),
}));

const booking = (over = {}) => ({
  id: "b-1", memberId: "m-1", classScheduleId: "s-1", status: "CONFIRMED", checkedInAt: null, checkedOutAt: null, ...over,
});
/** A 45 minute class starting this many minutes from now. */
const startingIn = (minutes: number) => {
  const at = (m: number) => format(addMinutes(new Date(), m), "yyyy-MM-dd'T'HH:mm:ss");
  return { startTime: at(minutes), endTime: at(minutes + 45), checkInOpensAt: at(minutes - 30) };
};
const show = (rows: unknown[], capacity: number | null = 2, session?: SessionTimes) => {
  h.bookings.mockReturnValue({ data: rows, isLoading: false, isError: false });
  renderWithProviders(<SessionBookings gymId="gym-1" scheduleId="s-1" capacity={capacity} session={session} />);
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

  it("offers the check-in code from when it opens until the class ends", () => {
    const code = () => screen.queryByRole("link", { name: "Show check-in code" });
    for (const [minutes, shown] of [[60, false], [20, true], [-20, true], [-50, false]] as const) {
      h.bookings.mockReturnValue({ data: [], isLoading: false, isError: false });
      const { unmount } = renderWithProviders(
        <SessionBookings gymId="gym-1" scheduleId="s-1" capacity={2} session={startingIn(minutes)} />,
      );
      if (shown) expect(code()).toHaveAttribute("href", "/class-check-in/s-1");
      else expect(code()).not.toBeInTheDocument();
      unmount();
    }
  });

  it("marks who didn't come once the class has started, and undoes it by checking in", async () => {
    show([booking(), booking({ id: "b-2", memberId: "m-2", status: "NO_SHOW" })], 5, startingIn(-10));
    await userEvent.click(screen.getByRole("button", { name: "Ada Obi didn't come" }));
    expect(h.noShow).toHaveBeenCalledWith("b-1");
    await userEvent.click(screen.getByRole("button", { name: "Check in Bola Ade" }));
    expect(h.checkIn).toHaveBeenCalledWith("b-2");
  });

  it("corrects someone settled as attended", async () => {
    show([booking({ status: "COMPLETED", checkedInAt: "2026-12-23T18:00:00" })], 5, startingIn(-120));
    await userEvent.click(screen.getByRole("button", { name: "Ada Obi didn't come" }));
    expect(h.noShow).toHaveBeenCalledWith("b-1");
  });

  it("can't say someone didn't come before it starts", () => {
    show([booking()], 5, startingIn(10));
    expect(screen.queryByRole("button", { name: /didn't come/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel Ada Obi's booking" })).toBeInTheDocument();
  });
});
