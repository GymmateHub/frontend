import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { addMinutes, format } from "date-fns";
import { Route, Routes } from "react-router";
import ClassCheckInPage from "./ClassCheckInPage";
import { renderWithProviders } from "../../test/utils";

const h = vi.hoisted(() => ({ codes: vi.fn(), bookings: vi.fn(), schedule: vi.fn(), qr: vi.fn() }));
vi.mock("qrcode.react", () => ({ QRCodeSVG: (p: { value: string }) => <svg role="img" aria-label="Check-in code" data-value={p.value} /> }));
vi.mock("../../features/classes/classes.hooks", () => ({ useClassSchedule: h.schedule, useClass: () => ({ data: { name: "Spin" } }) }));
vi.mock("../../features/bookings/bookings.api", () => ({ bookingsAPI: { getCheckInCodes: h.codes, getBySchedule: h.bookings } }));

const at = (minutes: number) => format(addMinutes(new Date(), minutes), "yyyy-MM-dd'T'HH:mm:ss");
const batch = (...codes: string[]) => ({ data: { codes, secondsPerCode: 30, secondsLeft: 10 } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const shown = () => screen.getByRole("img", { name: "Check-in code" }).getAttribute("data-value");

async function open() {
  renderWithProviders(<Routes><Route path="/class-check-in/:scheduleId" element={<ClassCheckInPage />} /></Routes>, {
    route: "/class-check-in/s-1",
  });
  await wait(1);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  h.schedule.mockReturnValue({ data: { id: "s-1", classId: "c-1", startTime: at(10), endTime: at(55) } });
  h.codes.mockResolvedValue(batch("one", "two", "three", "four"));
  h.bookings.mockResolvedValue({ data: [
    { id: "b-1", status: "CONFIRMED", checkedInAt: at(0) },
    { id: "b-2", status: "CONFIRMED", checkedInAt: null },
    { id: "b-3", status: "CANCELLED", checkedInAt: null },
  ] });
});
afterEach(() => vi.useRealTimers());

describe("Class check-in screen", () => {
  it("shows the class, the current code as a link and how many are in", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Spin" })).toBeInTheDocument();
    expect(shown()).toMatch(/^https:\/\/[^/]+\/check-in\/s-1\?code=one$/);
    expect(screen.getByText("1 of 2 checked in")).toBeInTheDocument();
  });

  it("changes the code on time, and asks for more before they run out", async () => {
    await open();
    await wait(11_000);
    expect(shown()).toMatch(/code=two$/);
    await wait(30_000);
    expect(shown()).toMatch(/code=three$/);
    expect(h.codes).toHaveBeenCalledTimes(1);
    h.codes.mockResolvedValue(batch("next"));
    await wait(30_000); // 71 s in; the last code ends at 100 s
    expect(h.codes).toHaveBeenCalledTimes(2);
    expect(shown()).toMatch(/code=next$/);
  });

  it("says why there is no code", async () => {
    h.codes.mockRejectedValue(new Error("Check-in opens at 17:30, 30 minutes before the class"));
    await open();
    expect(screen.getByRole("alert")).toHaveTextContent("Check-in opens at 17:30");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("stops when the class ends", async () => {
    h.schedule.mockReturnValue({ data: { id: "s-1", classId: "c-1", startTime: at(-45), endTime: at(-1) } });
    await open();
    expect(screen.getByRole("alert")).toHaveTextContent("This class is over.");
    expect(screen.queryByRole("img", { name: "Check-in code" })).not.toBeInTheDocument();
  });
});
