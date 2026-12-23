import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse } from "axios";
import ClassesPage from "./ClassesPage";
import { makeGym, renderWithProviders, lastOf } from "../../test/utils";

vi.mock("../../auth/auth.store", () => ({ useAuth: () => ({ user: { gymId: "gym-1", permissions: ["classes:manage"] } }) }));
vi.mock("../../features/gyms/gyms.hooks", () => ({ useMyGyms: () => ({ data: [makeGym()] }) }));

const h = vi.hoisted(() => ({
  classes: vi.fn(),
  stats: vi.fn(),
  categories: vi.fn(),
  create: vi.fn(),
  createCategory: vi.fn(),
}));
vi.mock("../../features/classes/classes.hooks", () => ({
  useClasses: h.classes,
  useClassStats: h.stats,
  useClassCategories: h.categories,
  useCreateClass: () => ({ mutateAsync: h.create, isPending: false }),
  useCreateClassCategory: () => ({ mutateAsync: h.createCategory, isPending: false }),
}));

const yoga = { id: "cat-yoga", gymId: "gym-1", name: "Yoga", description: null, color: null, icon: null };
const cardio = { id: "cat-cardio", gymId: "gym-1", name: "Cardio", description: null, color: null, icon: null };

beforeEach(() => {
  vi.clearAllMocks();
  h.classes.mockReturnValue({ data: [], isLoading: false });
  h.stats.mockReturnValue({ data: undefined });
  h.categories.mockReturnValue({ data: [] });
  h.create.mockResolvedValue({});
  h.createCategory.mockResolvedValue({ ...cardio, id: "cat-new", name: "Strength" });
});

async function openFormWithName(name: string) {
  const user = userEvent.setup();
  renderWithProviders(<ClassesPage />);
  await user.click(screen.getByRole("button", { name: "Add Class" }));
  await user.type(screen.getByPlaceholderText(/HIIT Power Hour/), name);
  return user;
}

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(lastOf(screen.getAllByRole("button", { name: "Add Class" })));

describe("ClassesPage", () => {
  it("Add Class opens the form", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ClassesPage />);

    await user.click(screen.getByRole("button", { name: "Add Class" }));

    expect(screen.getByRole("heading", { name: "Add New Class" })).toBeInTheDocument();
  });

  it("creates a class for the active gym and closes the form", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ClassesPage />);

    await user.click(screen.getByRole("button", { name: "Add Class" }));
    await user.type(screen.getByPlaceholderText(/HIIT Power Hour/), "  Morning Yoga ");
    await user.click(lastOf(screen.getAllByRole("button", { name: "Add Class" })));

    await waitFor(() =>
      expect(h.create).toHaveBeenCalledWith(
        expect.objectContaining({ gymId: "gym-1", name: "Morning Yoga", capacity: 20, durationMinutes: 60 })
      )
    );
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Add New Class" })).not.toBeInTheDocument());
  });

  it("won't submit a blank class name", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ClassesPage />);
    await user.click(screen.getByRole("button", { name: "Add Class" }));

    expect(lastOf(screen.getAllByRole("button", { name: "Add Class" }))).toBeDisabled();
    expect(h.create).not.toHaveBeenCalled();
  });

  it("shows the API's reason when creation fails, and keeps the form open", async () => {
    h.create.mockRejectedValue(
      new AxiosError("Request failed with status code 409", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 409,
        data: { message: "Class with this name already exists" },
      } as AxiosResponse)
    );
    const user = userEvent.setup();
    renderWithProviders(<ClassesPage />);
    await user.click(screen.getByRole("button", { name: "Add Class" }));
    await user.type(screen.getByPlaceholderText(/HIIT Power Hour/), "Yoga");
    await user.click(lastOf(screen.getAllByRole("button", { name: "Add Class" })));

    expect(await screen.findByText("Class with this name already exists")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Add New Class" })).toBeInTheDocument();
  });

  it("Avg Attendance shows a dash when there are no stats — never garbled characters", () => {
    renderWithProviders(<ClassesPage />);

    const card = screen.getByText("Avg Attendance").closest("div")!.parentElement!;
    expect(card).toHaveTextContent("—");
    expect(document.body.textContent).not.toMatch(/â€/);
  });

  it("Avg Attendance shows a rounded percentage when stats exist", () => {
    h.stats.mockReturnValue({ data: { totalClasses: 3, averageAttendance: 72.4 } });
    renderWithProviders(<ClassesPage />);
    expect(screen.getByText("72%")).toBeInTheDocument();
  });
});

describe("ClassesPage — category", () => {
  it("a class gets no category unless one is picked, even when the gym has some", async () => {
    h.categories.mockReturnValue({ data: [yoga, cardio] });
    const user = await openFormWithName("Spin");

    expect(screen.getByLabelText("Category")).toHaveValue("");
    await submit(user);

    await waitFor(() => expect(h.create).toHaveBeenCalledTimes(1));
    expect(h.create.mock.calls[0][0].categoryId).toBeUndefined();
    expect(h.createCategory).not.toHaveBeenCalled();
  });

  it("saves the category that was picked", async () => {
    h.categories.mockReturnValue({ data: [yoga, cardio] });
    const user = await openFormWithName("Spin");

    await user.selectOptions(screen.getByLabelText("Category"), "Cardio");
    await submit(user);

    await waitFor(() => expect(h.create).toHaveBeenCalledWith(expect.objectContaining({ categoryId: "cat-cardio" })));
  });

  it("creates a new category for the gym, then the class in it", async () => {
    const user = await openFormWithName("Deadlift Club");

    await user.selectOptions(screen.getByLabelText("Category"), "New category…");
    await user.type(screen.getByLabelText("New category name"), " Strength ");
    await submit(user);

    await waitFor(() => expect(h.create).toHaveBeenCalledWith(expect.objectContaining({ categoryId: "cat-new" })));
    expect(h.createCategory).toHaveBeenCalledWith({ gymId: "gym-1", name: "Strength" });
    expect(h.createCategory.mock.invocationCallOrder[0]).toBeLessThan(h.create.mock.invocationCallOrder[0]);
  });

  it("asks for the new category's name instead of saving without it", async () => {
    const user = await openFormWithName("Deadlift Club");

    await user.selectOptions(screen.getByLabelText("Category"), "New category…");
    await submit(user);

    expect(await screen.findByText("Name the new category, or pick another.")).toBeInTheDocument();
    expect(h.createCategory).not.toHaveBeenCalled();
    expect(h.create).not.toHaveBeenCalled();
  });

  it("trying again after the class fails to save doesn't create the category twice", async () => {
    h.create.mockRejectedValueOnce(new Error("Network Error"));
    const user = await openFormWithName("Deadlift Club");
    await user.selectOptions(screen.getByLabelText("Category"), "New category…");
    await user.type(screen.getByLabelText("New category name"), "Strength");

    await submit(user);
    await screen.findByText("Network Error");
    await submit(user);

    await waitFor(() => expect(h.create).toHaveBeenCalledTimes(2));
    expect(h.createCategory).toHaveBeenCalledTimes(1);
    expect(h.create.mock.calls[1][0].categoryId).toBe("cat-new");
  });

  it("class cards name their category, and show none for a category the gym doesn't have", () => {
    h.categories.mockReturnValue({ data: [yoga] });
    h.classes.mockReturnValue({
      data: [
        { id: "c1", name: "Morning Flow", categoryId: "cat-yoga" },
        { id: "c2", name: "HIIT", categoryId: "1406a02e-0000-4000-8000-000000000000" },
      ],
      isLoading: false,
    });
    renderWithProviders(<ClassesPage />);

    const card = (name: string) => screen.getByRole("heading", { name }).parentElement!;
    expect(card("Morning Flow")).toHaveTextContent("Yoga");
    expect(card("HIIT")).toHaveTextContent(/^HIIT$/);
  });
});

describe("ClassesPage — Total Classes", () => {
  it("counts the classes in the list, not this month's scheduled sessions", () => {
    h.classes.mockReturnValue({ data: [{ id: "c1", name: "Yoga" }, { id: "c2", name: "Spin" }], isLoading: false });
    h.stats.mockReturnValue({ data: { totalClasses: 0, averageAttendance: 0 } });
    renderWithProviders(<ClassesPage />);

    const card = screen.getByText("Total Classes").closest("div")!.parentElement!;
    expect(card).toHaveTextContent("2");
  });
});
