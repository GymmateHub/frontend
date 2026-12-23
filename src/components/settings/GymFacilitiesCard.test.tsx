import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GymFacilitiesCard from "./GymFacilitiesCard";
import { makeGym } from "../../test/utils";
import type { GymResponse } from "../../features/gyms/gyms.api";

const mutateAsync = vi.hoisted(() => vi.fn());
const pending = vi.hoisted(() => ({ value: false }));
vi.mock("../../features/gyms/gyms.hooks", () => ({
  useUpdateGymFacilities: () => ({ mutateAsync, isPending: pending.value }),
}));

const gym = (overrides = {}) => makeGym(overrides) as unknown as GymResponse;
const saveButton = () => screen.getByRole("button", { name: "Save Facilities" });

beforeEach(() => {
  vi.clearAllMocks();
  pending.value = false;
  mutateAsync.mockResolvedValue({});
});

describe("GymFacilitiesCard", () => {
  it("shows the catalog by group, with the saved facilities ticked", () => {
    render(<GymFacilitiesCard gym={gym({ facilities: ["sauna", "parking"] })} />);

    expect(screen.getByRole("heading", { name: "Facilities" })).toBeInTheDocument();
    expect(screen.getByText(/Tick what Iron Temple offers/)).toBeInTheDocument();
    for (const group of ["Training", "Sports", "Wellness", "Comfort", "Access and services"]) {
      expect(screen.getByRole("group", { name: group })).toBeInTheDocument();
    }
    expect(screen.getByRole("checkbox", { name: "Sauna" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Parking" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Showers" })).not.toBeChecked();
    expect(screen.getByText("2 selected")).toBeInTheDocument();
  });

  it("treats a gym without facilities (older backend) as none ticked", () => {
    render(<GymFacilitiesCard gym={gym()} />);

    expect(screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked)).toHaveLength(0);
    expect(screen.getByText("None selected")).toBeInTheDocument();
  });

  it("can only save after a change", async () => {
    const user = userEvent.setup();
    render(<GymFacilitiesCard gym={gym({ facilities: ["sauna"] })} />);
    expect(saveButton()).toBeDisabled();

    await user.click(screen.getByRole("checkbox", { name: "Wi-Fi" }));
    expect(saveButton()).toBeEnabled();

    await user.click(screen.getByRole("checkbox", { name: "Wi-Fi" }));
    expect(saveButton()).toBeDisabled();
  });

  it("saves the whole list in catalog order", async () => {
    const user = userEvent.setup();
    render(<GymFacilitiesCard gym={gym({ facilities: ["parking"] })} />);

    await user.click(screen.getByRole("checkbox", { name: "Prayer room" }));
    await user.click(screen.getByRole("checkbox", { name: "Changing rooms" }));
    await user.click(saveButton());

    expect(mutateAsync).toHaveBeenCalledWith({ id: "gym-1", facilities: ["changing_rooms", "parking", "prayer_room"] });
  });

  it("saves an empty list when everything is unticked", async () => {
    const user = userEvent.setup();
    render(<GymFacilitiesCard gym={gym({ facilities: ["sauna"] })} />);

    await user.click(screen.getByRole("checkbox", { name: "Sauna" }));
    await user.click(saveButton());

    expect(mutateAsync).toHaveBeenCalledWith({ id: "gym-1", facilities: [] });
  });

  it("keeps a saved facility this dashboard doesn't list yet", async () => {
    const user = userEvent.setup();
    render(<GymFacilitiesCard gym={gym({ facilities: ["ice_bath"] })} />);

    await user.click(screen.getByRole("checkbox", { name: "Lockers" }));
    await user.click(saveButton());

    expect(mutateAsync).toHaveBeenCalledWith({ id: "gym-1", facilities: ["lockers", "ice_bath"] });
  });

  it("keeps the ticks when saving fails (the hook shows the error)", async () => {
    mutateAsync.mockRejectedValue(new Error("facilities[0] is not a known facility"));
    const user = userEvent.setup();
    render(<GymFacilitiesCard gym={gym()} />);

    await user.click(screen.getByRole("checkbox", { name: "Sauna" }));
    await user.click(saveButton());

    expect(screen.getByRole("checkbox", { name: "Sauna" })).toBeChecked();
    expect(saveButton()).toBeEnabled();
  });

  it("disables Save while saving", () => {
    pending.value = true;
    render(<GymFacilitiesCard gym={gym()} />);
    expect(saveButton()).toBeDisabled();
  });
});
