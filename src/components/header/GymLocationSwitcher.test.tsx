import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GymLocationSwitcher from "./GymLocationSwitcher";
import { makeGym } from "../../test/utils";

const switchGym = vi.hoisted(() => vi.fn());
vi.mock("../../auth/auth.store", () => ({ useAuth: () => ({ switchGym }) }));
const activeGym = vi.hoisted(() => vi.fn());
vi.mock("../../features/gyms/useActiveGym", () => ({ useActiveGym: activeGym }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("../../hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const lekki = makeGym({ id: "gym-1", name: "Iron Temple Lekki" });
const ikeja = makeGym({ id: "gym-2", name: "Iron Temple Ikeja" });
const closed = makeGym({ id: "gym-3", name: "Iron Temple Yaba", active: false });
const picker = () => screen.getByRole("combobox", { name: "Gym location" });

beforeEach(() => {
  vi.clearAllMocks();
  switchGym.mockResolvedValue(undefined);
  activeGym.mockReturnValue({ gym: lekki, gyms: [lekki, ikeja, closed] });
});

describe("GymLocationSwitcher", () => {
  it("lists the organisation's locations with the current one picked", () => {
    render(<GymLocationSwitcher />);

    expect(picker()).toHaveValue("gym-1");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Iron Temple Lekki",
      "Iron Temple Ikeja",
      "Iron Temple Yaba (inactive)",
    ]);
  });

  it("is hidden while there is only one location", () => {
    activeGym.mockReturnValue({ gym: lekki, gyms: [lekki] });
    render(<GymLocationSwitcher />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("is hidden while the locations load", () => {
    activeGym.mockReturnValue({ gym: undefined, gyms: [] });
    render(<GymLocationSwitcher />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("switches the whole dashboard to the picked location", async () => {
    const user = userEvent.setup();
    render(<GymLocationSwitcher />);

    await user.selectOptions(picker(), "gym-2");

    expect(switchGym).toHaveBeenCalledWith("gym-2");
    expect(toast).not.toHaveBeenCalled();
  });

  it("says so when the switch fails", async () => {
    switchGym.mockRejectedValue(new Error("The selected gym does not belong to your organisation"));
    const user = userEvent.setup();
    render(<GymLocationSwitcher />);

    await user.selectOptions(picker(), "gym-2");

    expect(toast).toHaveBeenCalledWith({
      title: "Couldn't switch location",
      description: "The selected gym does not belong to your organisation",
      variant: "destructive",
    });
    expect(picker()).toBeEnabled();
  });
});
