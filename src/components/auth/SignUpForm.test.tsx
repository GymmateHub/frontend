import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import SignUpForm from "./SignUpForm";

const register = vi.hoisted(() => vi.fn());
vi.mock("../../auth/auth.store", () => ({ registerGymOwner: register }));

beforeEach(() => {
  vi.clearAllMocks();
  register.mockResolvedValue({ userId: "u1", message: "ok" });
});

async function fillValid(user: ReturnType<typeof userEvent.setup>, password: string) {
  await user.type(screen.getByPlaceholderText("Enter your first name"), "Ada");
  await user.type(screen.getByPlaceholderText("Enter your last name"), "Obi");
  await user.type(screen.getByPlaceholderText("Enter your email"), "ada@example.test");
  await user.type(screen.getByPlaceholderText("Enter your password"), password);
  await user.click(screen.getByRole("checkbox"));
}

const renderForm = () =>
  render(
    <MemoryRouter>
      <SignUpForm />
    </MemoryRouter>
  );

describe("SignUpForm password guidance", () => {
  it("shows every rule up front and ticks them off as the password improves", async () => {
    const user = userEvent.setup();
    renderForm();
    const list = screen.getByRole("list", { name: "Password requirements" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(7);

    await user.type(screen.getByPlaceholderText("Enter your password"), "Vx8!pQw3#Rt6Zb5n");

    for (const item of within(list).getAllByRole("listitem")) {
      expect(item).toHaveAttribute("data-met", "true");
    }
  });

  it("marks the rule a sequential password breaks", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByPlaceholderText("Enter your password"), "Zq7!kLm9#Rt4vWp2");

    const item = screen.getByText("No sequences like abc or 123").closest("li")!;
    expect(item).toHaveAttribute("data-met", "false");
  });

  it("blocks submit with a message naming the missing rules, without calling the API", async () => {
    const user = userEvent.setup();
    renderForm();
    await fillValid(user, "Zq7!kLm9#Rt4vWp2");
    await user.click(screen.getByRole("button", { name: /sign up/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/sequences/);
    expect(register).not.toHaveBeenCalled();
  });

  it("submits a strong password", async () => {
    const user = userEvent.setup();
    renderForm();
    await fillValid(user, "Vx8!pQw3#Rt6Zb5n");
    await user.click(screen.getByRole("button", { name: /sign up/i }));

    await waitFor(() => expect(register).toHaveBeenCalled());
    expect(register.mock.calls[0][1]).toBe("Vx8!pQw3#Rt6Zb5n");
  });
});
