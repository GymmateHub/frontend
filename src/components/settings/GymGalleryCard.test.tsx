import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GymGalleryCard from "./GymGalleryCard";
import { makeGym } from "../../test/utils";
import type { GymResponse } from "../../features/gyms/gyms.api";

const mutateAsync = vi.hoisted(() => vi.fn());
vi.mock("../../features/gyms/gyms.hooks", () => ({
  useUpdateGymGallery: () => ({ mutateAsync, isPending: false }),
}));
const toast = vi.hoisted(() => vi.fn());
vi.mock("../../hooks/use-toast", () => ({ useToast: () => ({ toast }) }));

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const photo = (n: number) => `https://cdn.example.com/gym/${n}.jpg`;
const gym = (overrides = {}) => makeGym(overrides) as unknown as GymResponse;
const withPhotos = (...urls: string[]) => gym({ galleryUrls: urls });

const linkField = () => screen.getByLabelText("Photo link");
const addButton = () => screen.getByRole("button", { name: "Add Photo" });
const saveButton = () => screen.getByRole("button", { name: "Save Gallery" });
/** The links shown in the list, in order. */
const shownPhotos = () =>
  within(screen.getByRole("list", { name: "Gallery photos" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("[title]")?.getAttribute("title"));

async function addPhoto(user: ReturnType<typeof userEvent.setup>, url: string) {
  await user.clear(linkField());
  await user.type(linkField(), url);
  await user.click(addButton());
}

beforeEach(() => {
  vi.clearAllMocks();
  mutateAsync.mockResolvedValue({});
});

describe("GymGalleryCard", () => {
  it("shows the saved photos in order with previews and tells owners where members see them", () => {
    render(<GymGalleryCard gym={withPhotos(photo(1), photo(2))} />);

    expect(screen.getByRole("heading", { name: "Gallery" })).toBeInTheDocument();
    expect(screen.getByText(/on your gym's page in the GymMateHub member app/)).toBeInTheDocument();
    expect(screen.getByText("2 of 12 photos")).toBeInTheDocument();
    expect(shownPhotos()).toEqual([photo(1), photo(2)]);
    expect(screen.getByAltText("Preview of photo 1")).toHaveAttribute("src", photo(1));
    expect(screen.getByAltText("Preview of photo 2")).toHaveAttribute("src", photo(2));
    expect(screen.getByText("Shown first")).toBeInTheDocument();
  });

  it("treats a gym without galleryUrls (older backend) as an empty gallery", () => {
    render(<GymGalleryCard gym={gym()} />);

    expect(screen.getByText("No photos yet")).toBeInTheDocument();
    expect(screen.getByText("0 of 12 photos")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Gallery photos" })).not.toBeInTheDocument();
  });

  it("adds a pasted link (trimmed) to the end of the list and clears the field", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1))} />);

    await addPhoto(user, `  ${photo(2)}  `);

    expect(shownPhotos()).toEqual([photo(1), photo(2)]);
    expect(linkField()).toHaveValue("");
    expect(linkField()).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Photo 2 added. 2 of 12 photos.");
  });

  it("adds with Enter in the link field", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={gym()} />);

    await user.type(linkField(), `${photo(1)}{Enter}`);

    expect(shownPhotos()).toEqual([photo(1)]);
  });

  it.each([
    ["", "Paste a link to a photo."],
    ["http://cdn.example.com/gym.jpg", "Photo links must start with https://"],
    [`https://cdn.example.com/${"a".repeat(480)}`, "Links can be at most 500 characters. This one has 504."],
    [photo(1), "This photo is already in the gallery."],
  ])("shows a field message instead of adding %j", async (url, message) => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1))} />);

    if (url) await user.type(linkField(), url);
    await user.click(addButton());

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(linkField()).toHaveAttribute("aria-invalid", "true");
    expect(linkField()).toHaveAccessibleDescription(new RegExp(escapeRegExp(message)));
    expect(shownPhotos()).toEqual([photo(1)]);
  });

  it("clears the field message as soon as the link is edited", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={gym()} />);

    await user.type(linkField(), "http://x.example.com/a.jpg");
    await user.click(addButton());
    expect(screen.getByRole("alert")).toBeInTheDocument();

    await user.type(linkField(), "g");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(linkField()).not.toHaveAttribute("aria-invalid");
  });

  it("disables adding at 12 photos with a note, and allows it again after a removal", async () => {
    const user = userEvent.setup();
    const twelve = Array.from({ length: 12 }, (_, i) => photo(i + 1));
    render(<GymGalleryCard gym={withPhotos(...twelve)} />);

    expect(screen.getByText("12 of 12 photos")).toBeInTheDocument();
    expect(linkField()).toBeDisabled();
    expect(addButton()).toBeDisabled();
    expect(linkField()).toHaveAccessibleDescription(/The gallery is full \(12 photos\)\. Remove a photo to add another\./);

    await user.click(screen.getByRole("button", { name: "Remove photo 12" }));
    expect(linkField()).toBeEnabled();
    expect(addButton()).toBeEnabled();
  });

  it("moves focus to the new photo when adding the 12th disables the field", async () => {
    const user = userEvent.setup();
    const eleven = Array.from({ length: 11 }, (_, i) => photo(i + 1));
    render(<GymGalleryCard gym={withPhotos(...eleven)} />);

    await addPhoto(user, photo(12));

    expect(linkField()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove photo 12" })).toHaveFocus();
  });

  it("removes a photo and keeps keyboard focus in the list", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1), photo(2), photo(3))} />);

    await user.click(screen.getByRole("button", { name: "Remove photo 2" }));

    expect(shownPhotos()).toEqual([photo(1), photo(3)]);
    // the photo that took its place
    expect(screen.getByRole("button", { name: "Remove photo 2" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Photo 2 removed. 2 of 12 photos.");
  });

  it("returns focus to the link field after removing the last photo", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1))} />);

    await user.click(screen.getByRole("button", { name: "Remove photo 1" }));

    expect(screen.getByText("No photos yet")).toBeInTheDocument();
    expect(linkField()).toHaveFocus();
  });

  it("reorders with the earlier/later buttons, which are disabled at the ends", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1), photo(2), photo(3))} />);

    expect(screen.getByRole("button", { name: "Move photo 1 earlier" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move photo 3 later" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Move photo 3 earlier" }));
    expect(shownPhotos()).toEqual([photo(1), photo(3), photo(2)]);
    // focus follows the photo to its new place
    expect(screen.getByRole("button", { name: "Move photo 2 earlier" })).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(shownPhotos()).toEqual([photo(3), photo(1), photo(2)]);
    // at the top "earlier" is disabled, so focus moves to its partner
    expect(screen.getByRole("button", { name: "Move photo 1 later" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Photo 2 moved to position 1. Members see it first.");

    await user.click(screen.getByRole("button", { name: "Move photo 1 later" }));
    expect(shownPhotos()).toEqual([photo(1), photo(3), photo(2)]);
  });

  it("saves the whole list in its new order with one PUT payload", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1), photo(2), photo(3))} />);

    await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
    await addPhoto(user, photo(4));
    await user.click(screen.getByRole("button", { name: "Move photo 3 earlier" }));
    await user.click(saveButton());

    expect(mutateAsync).toHaveBeenCalledTimes(1);
    expect(mutateAsync).toHaveBeenCalledWith({ id: "gym-1", galleryUrls: [photo(2), photo(4), photo(3)] });
  });

  it("saves an empty list to clear the gallery", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1))} />);

    await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
    await user.click(saveButton());

    expect(mutateAsync).toHaveBeenCalledWith({ id: "gym-1", galleryUrls: [] });
  });

  it("includes a pasted link that wasn't added yet when saving", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1))} />);

    await user.type(linkField(), photo(2));
    await user.click(saveButton());

    expect(mutateAsync).toHaveBeenCalledWith({ id: "gym-1", galleryUrls: [photo(1), photo(2)] });
    expect(shownPhotos()).toEqual([photo(1), photo(2)]);
  });

  it("does not save while the pasted link is invalid", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1))} />);

    await user.type(linkField(), "http://cdn.example.com/2.jpg");
    await user.click(saveButton());

    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Photo links must start with https://");
    expect(linkField()).toHaveFocus();
  });

  it("refuses to send a saved list the API would reject", async () => {
    const user = userEvent.setup();
    // e.g. a link saved before the backend enforced https
    render(<GymGalleryCard gym={withPhotos(photo(1), "http://old.example.com/a.jpg")} />);

    await user.click(saveButton());

    expect(mutateAsync).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Check the gallery", description: "Photo 2: Photo links must start with https://", variant: "destructive" })
    );
  });

  it("flags unsaved changes and can discard them", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1), photo(2))} />);
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Move photo 2 earlier" }));
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Discard Changes" }));
    expect(shownPhotos()).toEqual([photo(1), photo(2)]);
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  });

  it("shows a clear fallback when a link doesn't load an image", () => {
    render(<GymGalleryCard gym={withPhotos(photo(1), "https://example.com/not-an-image")} />);

    fireEvent.error(screen.getByAltText("Preview of photo 2"));

    expect(screen.queryByAltText("Preview of photo 2")).not.toBeInTheDocument();
    expect(screen.getByText("No preview")).toBeInTheDocument();
    expect(screen.getByText(/This link didn't load an image/)).toBeInTheDocument();
    // the working photo is unaffected
    expect(screen.getByAltText("Preview of photo 1")).toBeInTheDocument();
  });

  it("keeps the fallback on the right photo after reordering", async () => {
    const user = userEvent.setup();
    render(<GymGalleryCard gym={withPhotos(photo(1), "https://example.com/broken.jpg")} />);
    fireEvent.error(screen.getByAltText("Preview of photo 2"));

    await user.click(screen.getByRole("button", { name: "Move photo 2 earlier" }));

    expect(screen.queryByAltText("Preview of photo 1")).not.toBeInTheDocument();
    expect(screen.getByAltText("Preview of photo 2")).toHaveAttribute("src", photo(1));
  });
});
