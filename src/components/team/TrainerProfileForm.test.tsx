import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TrainerProfileForm from "./TrainerProfileForm";
import { renderWithProviders } from "../../test/utils";

const client = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@/api/axios", () => ({ default: client, getErrorMessage: (e: Error) => e.message }));

const profile = {
  id: "tr-1",
  firstName: "Zara",
  lastName: "Adams",
  profilePhotoUrl: null,
  bio: "Coach",
  specializations: ["Yoga"],
  certifications: ["NASM CPT"],
  acceptingClients: true,
};
const answer = (data: unknown) => ({ data: { success: true, message: "ok", data } });

beforeEach(() => {
  vi.clearAllMocks();
  client.get.mockResolvedValue(answer(profile));
  client.put.mockResolvedValue(answer(profile));
});

describe("TrainerProfileForm", () => {
  it("saves every field, with names typed but not added yet", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    renderWithProviders(<TrainerProfileForm userId="user-1" onSaved={onSaved} />);

    await user.type(await screen.findByLabelText("Photo link"), " https://cdn.test/zara.jpg ");
    await user.clear(screen.getByLabelText("Bio"));
    await user.type(screen.getByLabelText("Bio"), "Ten years coaching");
    await user.click(screen.getByRole("button", { name: "Remove Yoga" }));
    await user.type(screen.getByLabelText("Specialties", { selector: "input" }), "Boxing{Enter}");
    expect(client.put).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Qualifications", { selector: "input" }), "First aid");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(client.get).toHaveBeenCalledWith("/trainers/user/user-1/profile");
    expect(client.put).toHaveBeenCalledWith("/trainers/user/user-1/profile", {
      profilePhotoUrl: "https://cdn.test/zara.jpg",
      bio: "Ten years coaching",
      specializations: ["Boxing"],
      certifications: ["NASM CPT", "First aid"],
    });
  });

  it("sends null for a cleared bio and photo", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TrainerProfileForm userId="user-1" />);
    await user.clear(await screen.findByLabelText("Bio"));
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() =>
      expect(client.put).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ profilePhotoUrl: null, bio: null }))
    );
  });

  it("explains a bad link and a repeated name instead of saving", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TrainerProfileForm userId="user-1" />);
    await user.type(await screen.findByLabelText("Photo link"), "http://cdn.test/zara.jpg");
    await user.type(screen.getByLabelText("Specialties", { selector: "input" }), "yoga");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(screen.getByText("Photo links must start with https://")).toBeInTheDocument();
    expect(screen.getByText("Already in the list.")).toBeInTheDocument();
    expect(client.put).not.toHaveBeenCalled();
  });

  it("only shows the profile when read-only", async () => {
    renderWithProviders(<TrainerProfileForm userId="user-1" readOnly />);
    expect(await screen.findByLabelText("Bio")).toBeDisabled();
    expect(screen.getByText("NASM CPT")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers a retry when the profile can't be read", async () => {
    client.get.mockRejectedValueOnce(new Error("Network Error"));
    renderWithProviders(<TrainerProfileForm userId="user-1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the trainer profile");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Bio")).toHaveValue("Coach");
  });
});
